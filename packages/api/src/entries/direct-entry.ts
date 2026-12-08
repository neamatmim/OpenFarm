import { DIRECT_MILKINGS } from "@OpenFarm/domain";
import { z } from "zod";

import type { Tx } from "../audit";
import { writeFeedingDirectOn } from "../direct-entry-store";
import { writeMilkingDirectOn } from "../direct-milking-store";
import { farmDay } from "../farm-clock";
import { requirePenInScope } from "../scope";
import type { EntryKind } from "./entry";
import { feedingLine } from "./step-completion";

// Direct Entry by Barn Staff (the Owner, 2026-12-07): a Pen's day of feed or one of its milkings, written without the
// Playbook — with signal by its procedure, and from a phone's Outbox when the shed had none — the same Entry either way
// (ADR 0004), judged at when it was written on the phone.

/** A Pen's day of feed as it was given, per Feed Item. */
export const directFeedingInput = z.object({
  penId: z.string().min(1),
  day: farmDay,
  lines: z.array(feedingLine.omit({ leftoverKg: true })).max(40),
});
export type DirectFeedingInput = z.infer<typeof directFeedingInput>;

/** One of a Pen's milkings: each cow's liters or why she was passed, and the tank. */
export const directMilkingInput = z.object({
  penId: z.string().min(1),
  day: farmDay,
  session: z.enum(
    Object.keys(DIRECT_MILKINGS) as [keyof typeof DIRECT_MILKINGS]
  ),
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
});
export type DirectMilkingInput = z.infer<typeof directMilkingInput>;

/** The work a direct entry raised and wrote through, as the trail keeps it. */
const workAsWritten = (tx: Tx, instanceId: string) =>
  tx.query.sopInstance.findFirst({
    where: { id: instanceId },
    columns: {
      penId: true,
      dueAt: true,
      state: true,
      cause: true,
      definitionId: true,
    },
  });

/**
 * A Pen's day of feed written directly: by the Owner or the Manager as far back as they may write, and by Barn Staff
 * in their own Pens today and yesterday — yesterday as it was when the phone wrote it.
 */
export const directFeedingEntry: EntryKind<
  DirectFeedingInput,
  { instanceId: string }
> = {
  roles: ["owner", "manager", "staff"],
  visitingVet: false,
  trail: () => ({
    entity: "sop_instance",
    action: "create",
    reason: "feeding written directly",
    entityId: ({ instanceId }) => instanceId,
    after: async (tx, { instanceId }) =>
      (await workAsWritten(tx, instanceId)) ?? null,
  }),
  apply: async (
    tx,
    context,
    { penId, ...day },
    { doneAt, doneAtByTheFarm, receivedAt }
  ) => {
    requirePenInScope(context.scope, penId);
    const instanceId = await writeFeedingDirectOn(tx, context, penId, day, {
      now: receivedAt,
      doneAt,
      doneAtByTheFarm,
    });
    return { instanceId };
  },
};

/** One of a Pen's milkings written directly, by the same people as far back as the feed. */
export const directMilkingEntry: EntryKind<
  DirectMilkingInput,
  { instanceId: string }
> = {
  roles: ["owner", "manager", "staff"],
  visitingVet: false,
  trail: () => ({
    entity: "sop_instance",
    action: "create",
    reason: "milking written directly",
    entityId: ({ instanceId }) => instanceId,
    after: async (tx, { instanceId }) =>
      (await workAsWritten(tx, instanceId)) ?? null,
  }),
  apply: async (
    tx,
    context,
    { penId, ...session },
    { doneAt, doneAtByTheFarm, receivedAt }
  ) => {
    requirePenInScope(context.scope, penId);
    const instanceId = await writeMilkingDirectOn(tx, context, penId, session, {
      now: receivedAt,
      doneAt,
      doneAtByTheFarm,
    });
    return { instanceId };
  },
};
