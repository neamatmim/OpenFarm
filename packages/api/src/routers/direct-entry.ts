import { DIRECT_MILKINGS, farmDayOf, startOfFarmDay } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import {
  DIRECT_DAYS_AT_ONCE,
  feedingDaysOf,
  writeFeedingDirect,
} from "../direct-entry-store";
import { milkingSessionOf, writeMilkingDirect } from "../direct-milking-store";
import { feedingLine } from "../entries/step-completion";
import { farmDay } from "../farm-clock";
import { protectedProcedure } from "../index";
import { requireRole } from "../roles";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The morning's or the evening's Milking Session. */
const milkingOf = z.enum(
  Object.keys(DIRECT_MILKINGS) as [keyof typeof DIRECT_MILKINGS]
);

/** The earliest whoever asks may write: the Manager's Correction Window; nothing for the Owner. */
const reachOf = (context: {
  roles: string[];
  farm: { managerCorrectionDays: number };
  clock: { now: () => Date };
}) =>
  context.roles.includes("owner")
    ? null
    : new Date(
        context.clock.now().getTime() -
          context.farm.managerCorrectionDays * DAY_MS
      );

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
  /** A Pen's days: what its Ration owed it each day, and whether each may be written. */
  feedingDays: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(z.object({ penId: z.string().min(1), from: farmDay, to: farmDay }))
    .handler(({ context, input }) => {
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
    .use(requireRole("owner", "manager"))
    .input(
      z.object({
        penId: z.string().min(1),
        days: z
          .array(
            z.object({
              day: farmDay,
              lines: z.array(feedingLine.omit({ leftoverKg: true })).max(40),
            })
          )
          .min(1)
          .max(DIRECT_DAYS_AT_ONCE),
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const written: string[] = [];
      const refused: ({ day: string } & ReturnType<typeof refusalOf>)[] = [];
      for (const one of input.days) {
        try {
          // oxlint-disable-next-line no-await-in-loop -- one day after another, each its own transaction
          await writeFeedingDirect(context, input.penId, one, now);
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
    .use(requireRole("owner", "manager"))
    .input(
      z.object({ penId: z.string().min(1), day: farmDay, session: milkingOf })
    )
    .handler(({ context, input }) =>
      milkingSessionOf(context.db, context.farm.id, {
        ...input,
        now: context.clock.now(),
        reachFrom: reachOf(context),
      })
    ),

  /** Writes a Pen's morning or evening, all of it or none: each cow's liters or why she was passed, and the tank. */
  writeMilking: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z.object({
        penId: z.string().min(1),
        day: farmDay,
        session: milkingOf,
        cows: z
          .array(
            z.object({
              animalId: z.string().min(1),
              liters: z.number().min(0).max(100).nullable(),
              skipReason: z.string().trim().max(120).optional(),
            })
          )
          .max(500),
        tankLiters: z.number().min(0).max(100_000),
      })
    )
    .handler(async ({ context, input }) => {
      const { penId, ...session } = input;
      await writeMilkingDirect(context, penId, session, context.clock.now());
      return { written: true };
    }),
};
