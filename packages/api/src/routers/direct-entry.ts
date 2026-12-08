import {
  DIRECT_BREEDING,
  DIRECT_COUNTS,
  DIRECT_MILKINGS,
  farmDayOf,
  startOfFarmDay,
  tagNumberAsWritten,
} from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { audited } from "../audit";
import type { OpenedByHand } from "../direct-breeding-store";
import { openBreedingWork } from "../direct-breeding-store";
import { countLookOf, writeCountDirect } from "../direct-count-store";
import {
  DIRECT_DAYS_AT_ONCE,
  directReachOf,
  feedingDaysOf,
} from "../direct-entry-store";
import { milkingSessionOf } from "../direct-milking-store";
import {
  directFeedingEntry,
  directMilkingInput,
  directFeedingInput,
  directMilkingEntry,
} from "../entries/direct-entry";
import { recordNowOnce } from "../entries/entry";
import { countLine, medicineCountLine } from "../entries/step-completion";
import { entryIdInput } from "../entries/taken-once";
import { farmDay, timeOfDay } from "../farm-clock";
import { protectedProcedure } from "../index";
import type { RefusalReason, RoleName } from "../roles";
import { forbidden, requireRole } from "../roles";
import { requireAnimalInScope, requirePenInScope } from "../scope";
import { sopsInForce } from "../sops-in-force";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The morning's or the evening's Milking Session. */
const milkingOf = z.enum(
  Object.keys(DIRECT_MILKINGS) as [keyof typeof DIRECT_MILKINGS]
);

/** Her breeding opened from her page: her calving is opened as the Calving record is. */
const openedByHand = z.enum(
  DIRECT_BREEDING.filter((kind) => kind !== "calving") as [
    OpenedByHand,
    ...OpenedByHand[],
  ]
);

/** Who opens each about her: whoever records it — the Vet's check the Vet's, a service the Manager's or the Owner's,
 *  a dry-off or a weaning anybody who handles her — and what a Vet who may not is told: the barn's work. */
const OPENERS: Record<
  OpenedByHand,
  { roles: readonly RoleName[]; reason: RefusalReason }
> = {
  service: { roles: ["owner", "manager"], reason: "manager_only" },
  pregnancyCheck: { roles: ["vet"], reason: "vet_only" },
  dryOff: {
    roles: ["owner", "manager", "staff"],
    reason: "manager_only",
  },
  weaning: {
    roles: ["owner", "manager", "staff"],
    reason: "manager_only",
  },
};

/** The moment a count was made: its day and its time. */
const countedThen = { day: farmDay, time: timeOfDay };

/** The earliest whoever asks may write: the Manager's Correction Window, Barn Staff's yesterday; nothing for the Owner. */
const reachOf = (context: {
  roles: string[];
  farm: { managerCorrectionDays: number };
  clock: { now: () => Date };
}) => directReachOf(context, context.clock.now());

/** Why one day was not written, as the screen says it beside the day. */
const refusalOf = (error: ORPCError<string, unknown>) => {
  const data = (error.data ?? {}) as Record<string, unknown>;
  const fallback = error.code === "NOT_FOUND" ? "not_found" : "direct_entry";
  const word = typeof data.refusal === "string" ? data.refusal : fallback;
  return { refusal: word, message: error.message };
};

/** Refuses days asked backwards, or more of them than one look holds. */
const assertDays = (from: string, to: string) => {
  if (to < from) {
    throw new ORPCError("BAD_REQUEST", {
      message: "The last day comes before the first",
      data: { refusal: "late_days_backwards" },
    });
  }
  const days =
    (startOfFarmDay(to).getTime() - startOfFarmDay(from).getTime()) / DAY_MS +
    1;
  if (days > DIRECT_DAYS_AT_ONCE) {
    throw new ORPCError("BAD_REQUEST", {
      message: "Too many days at once",
      data: { refusal: "late_too_many_days", days: DIRECT_DAYS_AT_ONCE },
    });
  }
};

/**
 * Direct Entry (the Owner, 2026-12-06): the farm's records written without the Playbook, by forms. The Owner's and the
 * Manager's — the Manager's as far back as they may put an entry right.
 */
export const directEntryRouter = {
  /**
   * Which of a Pen's routine this farm writes directly (the Owner, 2026-12-08): its feeding while no procedure of the
   * Playbook in force feeds a Pen, its milking while none records a cow's milk. Where the Playbook keeps it, its work is
   * where it is written, and the forms are not offered.
   */
  writesDirectly: protectedProcedure
    .use(requireRole("owner", "manager", "staff"))
    .handler(async ({ context }) => {
      const inForce = await sopsInForce(context.db, context.farm.id);
      const kept = (kind: string) =>
        inForce.some((one) =>
          one.content.steps.some((step) => step.effect?.kind === kind)
        );
      return { feeding: !kept("feeding"), milking: !kept("milk_record") };
    }),

  /** A Pen's days: what its Ration owed it each day, and whether each may be written. */
  feedingDays: protectedProcedure
    .use(requireRole("owner", "manager", "staff"))
    .input(z.object({ penId: z.string().min(1), from: farmDay, to: farmDay }))
    .handler(({ context, input }) => {
      requirePenInScope(context.scope, input.penId);
      const now = context.clock.now();
      assertDays(input.from, input.to);
      const today = farmDayOf(now);
      return feedingDaysOf(context.db, context.farm.id, {
        penId: input.penId,
        from: input.from,
        to: input.to > today ? today : input.to,
        now,
        reachFrom: reachOf(context),
      });
    }),

  /** Writes a Pen's feed on the days given, each day all of it or none: which were written, and why any was not. */
  writeFeeding: protectedProcedure
    .use(requireRole(...directFeedingEntry.roles))
    .input(
      z.object({
        penId: z.string().min(1),
        days: z
          .array(
            directFeedingInput
              .omit({ penId: true })
              // The id the phone keeps the day under: sent again after an answer that never came, the same day.
              .extend({ entryId: entryIdInput })
          )
          .min(1)
          .max(DIRECT_DAYS_AT_ONCE),
      })
    )
    .handler(async ({ context, input }) => {
      requirePenInScope(context.scope, input.penId);
      const written: string[] = [];
      const refused: ({ day: string } & ReturnType<typeof refusalOf>)[] = [];
      for (const { entryId, ...one } of input.days) {
        try {
          // oxlint-disable-next-line no-await-in-loop -- one day after another, each its own transaction
          await recordNowOnce(
            context,
            directFeedingEntry,
            { penId: input.penId, ...one },
            entryId
          );
          written.push(one.day);
        } catch (error) {
          if (!(error instanceof ORPCError) || error.code === "FORBIDDEN") {
            throw error;
          }
          refused.push({ day: one.day, ...refusalOf(error) });
        }
      }
      return { written, refused };
    }),

  /** A Pen's morning or evening on a day: whether it may be written, and the cows that stood there in milk then. */
  milkingSession: protectedProcedure
    .use(requireRole("owner", "manager", "staff"))
    .input(
      z.object({ penId: z.string().min(1), day: farmDay, session: milkingOf })
    )
    .handler(({ context, input }) => {
      requirePenInScope(context.scope, input.penId);
      return milkingSessionOf(context.db, context.farm.id, {
        ...input,
        now: context.clock.now(),
        reachFrom: reachOf(context),
      });
    }),

  /** Writes a Pen's morning or evening, all of it or none: each cow's liters or why she was passed, and the tank. */
  writeMilking: protectedProcedure
    .use(requireRole(...directMilkingEntry.roles))
    .input(directMilkingInput.extend({ entryId: entryIdInput }))
    .handler(async ({ context, input: { entryId, ...milked } }) => {
      requirePenInScope(context.scope, milked.penId);
      await recordNowOnce(context, directMilkingEntry, milked, entryId);
      return { written: true };
    }),

  /**
   * A count at a moment, blind: whether it may be written, whether the Playbook's count of it is open that day — the
   * farm's, or which Pens' — and the Feed Items or medicines to count.
   */
  countLook: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(z.object({ kind: z.enum(DIRECT_COUNTS), ...countedThen }))
    .handler(({ context, input }) =>
      countLookOf(context.db, context.farm.id, {
        ...input,
        now: context.clock.now(),
        reachFrom: reachOf(context),
      })
    ),

  /** Writes the store's count, every Feed Item, at the moment it was counted. */
  writeStockCount: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z.object({ ...countedThen, counts: z.array(countLine).min(1).max(200) })
    )
    .handler(async ({ context, input }) => {
      await writeCountDirect(
        context,
        { kind: "stockCount", ...input },
        context.clock.now()
      );
      return { written: true };
    }),

  /** Writes the medicine's count, every product in doses, at the moment it was counted. */
  writeMedicineCount: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z.object({
        ...countedThen,
        medicineCounts: z.array(medicineCountLine).min(1).max(500),
      })
    )
    .handler(async ({ context, input }) => {
      await writeCountDirect(
        context,
        { kind: "medicineCount", ...input },
        context.clock.now()
      );
      return { written: true };
    }),

  /** Writes the cash counted in the writer's own hand, at the moment it was counted. */
  writeCashCount: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z.object({
        ...countedThen,
        counted: z.number().min(0).max(10_000_000),
        note: z.string().trim().max(500).optional(),
      })
    )
    .handler(async ({ context, input }) => {
      await writeCountDirect(
        context,
        { kind: "cashCount", ...input },
        context.clock.now()
      );
      return { written: true };
    }),

  /**
   * Opens her service, the Vet's check of it, her dry-off or a calf's weaning, now, for the work's page to record — or
   * the work about her that records it, open already.
   */
  openBreeding: protectedProcedure
    .use(requireRole("owner", "manager", "staff", "vet"))
    .input(z.object({ kind: openedByHand, tagNumber: z.string().min(1) }))
    .handler(async ({ context, input }) => {
      const openers = OPENERS[input.kind];
      if (!openers.roles.some((role) => context.roles.includes(role))) {
        throw forbidden({
          message: "This work is not yours to open",
          reason: openers.reason,
        });
      }
      const her = await context.db.query.animal.findFirst({
        where: {
          farmId: context.farm.id,
          tagNumber: tagNumberAsWritten(input.tagNumber),
        },
        columns: { id: true, sex: true, side: true, state: true, penId: true },
      });
      if (!her) {
        throw new ORPCError("NOT_FOUND", {
          message: `No animal with tag ${input.tagNumber}`,
        });
      }
      requireAnimalInScope(context.scope, her);
      const now = context.clock.now();
      let opened = { id: "" };
      await audited(context).write(
        {
          entity: "sop_instance",
          entityId: `${input.kind}:${her.id}:${now.toISOString()}`,
          action: "create",
          after: { animalId: her.id, penId: her.penId, kind: input.kind },
        },
        async (tx) => {
          opened = await openBreedingWork(tx, context, input.kind, her, now);
        }
      );
      return opened;
    }),

  /** Writes the Pens' head counted at one moment, each Pen all or none: which were written, and why any was not. */
  writeHeadCounts: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z.object({
        ...countedThen,
        pens: z
          .array(
            z.object({
              penId: z.string().min(1),
              counted: z.number().int().min(0).max(500),
            })
          )
          .min(1)
          .max(200),
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const written: string[] = [];
      const refused: ({ penId: string } & ReturnType<typeof refusalOf>)[] = [];
      for (const pen of input.pens) {
        try {
          // oxlint-disable-next-line no-await-in-loop -- one Pen after another, each its own transaction
          await writeCountDirect(
            context,
            { kind: "headCount", day: input.day, time: input.time, ...pen },
            now
          );
          written.push(pen.penId);
        } catch (error) {
          if (!(error instanceof ORPCError) || error.code === "FORBIDDEN") {
            throw error;
          }
          refused.push({ penId: pen.penId, ...refusalOf(error) });
        }
      }
      return { written, refused };
    }),
};
