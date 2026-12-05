import { OWNERS_TRAIL, startOfFarmDay } from "@OpenFarm/domain";
import { z } from "zod";

import { farmDay } from "../farm-clock";
import { protectedProcedure } from "../index";
import { olderThan, olderThanInput } from "../older-rows";
import {
  saysMoreThanTheOwners,
  withoutTheOwnersFigures,
} from "../owners-figures";
import { requireRole } from "../roles";
import { contentOf } from "../sop-content";

const LIMIT_MAX = 200;
const LIMIT_DEFAULT = 50;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/** A snapshot of the Farm's settings less the Owner's figures in it; anything else as it was written. */
const lessTheOwners = (snapshot: unknown) =>
  snapshot !== null && typeof snapshot === "object"
    ? withoutTheOwnersFigures(snapshot as Record<string, unknown>)
    : snapshot;

/** Whether a Farm's settings event changed anything but the Owner's figures — the market price alone says nothing. */
const saysMoreThanTheOwnersOf = (row: { before: unknown; after: unknown }) =>
  [row.before, row.after].some(
    (snapshot) =>
      snapshot !== null &&
      typeof snapshot === "object" &&
      saysMoreThanTheOwners(snapshot as Record<string, unknown>)
  );

/** The tag of the animal a death's or a Sale's snapshot names, where it names one. */
const animalNamedIn = (snapshot: unknown): string | null => {
  const tag = (snapshot as { animal?: { tagNumber?: unknown } } | null)?.animal
    ?.tagNumber;
  return typeof tag === "string" ? tag : null;
};

/** What names a piece of work: its procedure's name as the Version it was raised from has it, where, and for which animal. */
const WORK_NAMED = {
  version: { columns: { content: true } },
  pen: { columns: { name: true } },
  animal: { columns: { tagNumber: true } },
} as const;

const workNamed = (
  work:
    | {
        version: { content: unknown };
        pen: { name: string } | null;
        animal: { tagNumber: string } | null;
      }
    | undefined
) => {
  if (!work) {
    return null;
  }
  const { name } = contentOf(work.version);
  return {
    nameBn: name.bn,
    nameEn: name.en ?? null,
    where: work.animal?.tagNumber ?? work.pen?.name ?? null,
  };
};

/** The audit log. Owner and Manager see everyone's actions, less the Owner's own records for the Manager; every
 *  other Role sees only their own actions. Day filters are farm-local, half-open: [fromDay 00:00, toDay + 1 day
 *  00:00). */
export const auditRouter = {
  list: protectedProcedure
    .use(requireRole("owner", "manager", "staff", "vet", { visitingVet: true }))
    .input(
      z
        .object({
          entity: z.string().min(1).optional(),
          entityId: z.string().min(1).optional(),
          actorId: z.string().min(1).optional(),
          fromDay: farmDay.optional(),
          toDay: farmDay.optional(),
          limit: z.number().int().min(1).max(LIMIT_MAX).default(LIMIT_DEFAULT),
          /** The last event read: the part older than it. */
          before: olderThanInput,
        })
        .default({ limit: LIMIT_DEFAULT })
    )
    .handler(async ({ context, input }) => {
      const seesAll =
        context.roleUsed === "owner" || context.roleUsed === "manager";
      // The Owner as the investor procedures know her: holding the Role, and on her own phone rather than a
      // Shed Phone somebody could pick up.
      const seesTheMoney = context.roles.includes("owner") && !context.device;
      const hidden: readonly string[] = seesTheMoney ? [] : OWNERS_TRAIL;
      if (input.entity && hidden.includes(input.entity)) {
        return [];
      }
      const actorId = seesAll ? input.actorId : context.actor.id;
      const from = input.fromDay ? startOfFarmDay(input.fromDay) : undefined;
      const toExclusive = input.toDay
        ? new Date(startOfFarmDay(input.toDay).getTime() + ONE_DAY_MS)
        : undefined;
      // What an Investor did — in the portal, under their own account — is the Owner's alone: that somebody has an
      // account there at all says who has money in a Venture, which the People page keeps from the Manager.
      const investors = seesTheMoney
        ? []
        : await context.db.query.investorAccess.findMany({
            where: { farmId: context.farm.id, userId: { isNotNull: true } },
            columns: { userId: true },
          });
      const investorIds = investors.flatMap((one) => one.userId ?? []);
      const rows = await context.db.query.auditEvent.findMany({
        where: {
          farmId: context.farm.id,
          entity:
            input.entity ??
            (hidden.length > 0 ? { notIn: [...hidden] } : undefined),
          entityId: input.entityId,
          actorId,
          receivedAt: { gte: from, lt: toExclusive },
          ...olderThan("receivedAt", input.before),
          ...(investorIds.length > 0
            ? {
                OR: [
                  { actorId: { isNull: true } },
                  { actorId: { notIn: investorIds } },
                ],
              }
            : {}),
        },
        // The id breaks the tie: two events can share a received instant — an entry and the Correction
        // that follows it in the same second — and uuidv7 carries a counter so ids made in one
        // millisecond still sort in the order they were made. Without it the trail reads back in
        // whatever order the rows happen to lie in.
        orderBy: { receivedAt: "desc", id: "desc" },
        limit: input.limit,
        with: { actor: { columns: { name: true } } },
      });
      // An Animal's page is found by her tag, not her id: the tag of each one the trail names, gone or not,
      // so an event about her leads to her.
      const idsOf = (entity: string) => [
        ...new Set(
          rows.flatMap((row) => (row.entity === entity ? [row.entityId] : []))
        ),
      ];
      const animalIds = idsOf("animal");
      // Work is named by its id, but not everything written under its name is a piece of it: the day's
      // raising of work is recorded as one event for the whole schedule. Only work that exists leads anywhere.
      const workIds = idsOf("sop_instance");
      const entryIds = idsOf("step_completion");
      const [animals, work, entries] = await Promise.all([
        animalIds.length === 0
          ? []
          : context.db.query.animal.findMany({
              where: { farmId: context.farm.id, id: { in: animalIds } },
              columns: { id: true, tagNumber: true },
            }),
        workIds.length === 0
          ? []
          : context.db.query.sopInstance.findMany({
              where: { farmId: context.farm.id, id: { in: workIds } },
              columns: { id: true },
              with: WORK_NAMED,
            }),
        entryIds.length === 0
          ? []
          : context.db.query.stepCompletion.findMany({
              where: {
                id: { in: entryIds },
                instance: { farmId: context.farm.id },
              },
              columns: { id: true, instanceId: true },
              with: {
                animal: { columns: { tagNumber: true } },
                instance: { columns: { id: true }, with: WORK_NAMED },
              },
            }),
      ]);
      const tagOf = new Map(animals.map((one) => [one.id, one.tagNumber]));
      const workOf = new Map(work.map((one) => [one.id, one]));
      const entryOf = new Map(entries.map((one) => [one.id, one]));
      // The Farm's settings are the farm's trail, but the Owner's figures in them are the Owner's alone (owners-figures).
      const shown = seesTheMoney
        ? rows
        : rows
            .filter(
              (row) => row.entity !== "farm" || saysMoreThanTheOwnersOf(row)
            )
            .map((row) =>
              row.entity === "farm"
                ? {
                    ...row,
                    before: lessTheOwners(row.before),
                    after: lessTheOwners(row.after),
                  }
                : row
            );
      return shown.map((row) => ({
        ...row,
        /** Which work an event about work or one of its Steps is of — "Morning milking, Pen 1" — so a page of them is not the
         *  same three words over and over to whoever did it. */
        work: workNamed(
          row.entity === "step_completion"
            ? entryOf.get(row.entityId)?.instance
            : workOf.get(row.entityId)
        ),
        /** Her tag, where the event is about an Animal — or about her death or her Sale, whose snapshot names her. */
        tagNumber:
          row.entity === "animal"
            ? (tagOf.get(row.entityId) ?? null)
            : (entryOf.get(row.entityId)?.animal?.tagNumber ??
              animalNamedIn(row.after ?? row.before)),
        /** The work, where the event is about a piece of it that exists. */
        instanceId:
          row.entity === "sop_instance" && workOf.has(row.entityId)
            ? row.entityId
            : null,
      }));
    }),
};
