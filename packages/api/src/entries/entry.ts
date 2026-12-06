import { uuidv7 } from "@OpenFarm/db/ids";
import type { AuditAction } from "@OpenFarm/db/schema/audit";
import type { RoleName } from "@OpenFarm/db/schema/farm";
import { farmDayOf, isExitState, tagNumberAsWritten } from "@OpenFarm/domain";
import type { AuditEntity } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { SnapshotValue, Tx } from "../audit";
import { audited } from "../audit";
import type { Recorder } from "../completion-store";
import type { CoverDay } from "../cover-store";
import { coverDayOf, coveredPensIn } from "../cover-store";
import { requireAnimal } from "../herd-store";
import { isLate, lateEntry } from "../late";
import {
  forbidden,
  PERSONAL_PHONE_ONLY,
  roleFor,
  VISITING_VET,
} from "../roles";
import { workingAs } from "../scope";
import { takenNow } from "./taken-once";

/**
 * How the farm sorted an Entry it did not simply take (ADR 0004): late, when the world moved under it; not theirs, when
 * it was never the person's to record; wrong, when it could never have been taken. With the refusal's own word where
 * the Entry gave one, so a phone can say it in the reader's language rather than show the server's English.
 */
export interface EntryRefusal {
  category: "late" | "wrong" | "not_yours";
  word?: string;
}

export const refusalOf = (error: unknown): EntryRefusal => {
  const word = (error as { data?: { refusal?: unknown } } | undefined)?.data
    ?.refusal;
  const worded = typeof word === "string" ? { word } : {};
  if (isLate(error)) {
    return { category: "late", ...worded };
  }
  if (error instanceof ORPCError && error.code === "FORBIDDEN") {
    return { category: "not_yours", ...worded };
  }
  return { category: "wrong", ...worded };
};

/**
 * The animal an Entry is about, as long as she is still on the farm. One that has left since the Entry was made is the
 * world moving under it — she was sold while the phone was in the shed — so it is late, not wrong (ADR 0004).
 */
export const requireAnimalStillHere = async (
  tx: Tx,
  farmId: string,
  tagNumber: string
) => {
  const beast = await requireAnimal(tx, farmId, tagNumberAsWritten(tagNumber));
  if (isExitState(beast.state)) {
    throw lateEntry(
      `Animal ${beast.tagNumber} has left the farm (${beast.state})`,
      { refusal: "she_is_gone" }
    );
  }
  return beast;
};

/** Which Entry this is, and when it happened and was heard of (ADR 0004). */
export interface EntryTimes {
  /** Its own id — the phone's, for work it held — so a replay is the same fact rather than a second one. */
  id: string;
  /** When the work was done: now, with signal; the phone's own time, for work it held. */
  doneAt: Date;
  receivedAt: Date;
  /** When it was done by the farm's clock, where the phone that held it was found behind the farm's by more than the
   *  farm allows: its own time put forward by as much. Which of the two is true the farm cannot tell — the clock may
   *  have been put back before the work or after it — so a gate that must hold asks at both. */
  doneAtByTheFarm?: Date;
  /** Held for a person and taken into the records by the Owner or the Manager from Needs Review: they have looked at
   *  it, and say it was done. A Step is then written on work they had closed as Missed meanwhile — the dose was given,
   *  whatever the work's state says. */
  takenIn?: boolean;
  /** Written up late from the paper by the Owner or the Manager (the Owner, 2026-12-06): dated when the work fell due,
   *  its animals those that stood in its Pen then, and an animal the paper says nothing of passed as not in it. */
  writtenUpLate?: boolean;
}

/** The Audit Event an Entry is written under: what it is about, what it did, and that thing as it stood either side.
 *  Readers run on the Entry's own transaction; the one after it, and the id, see what the Entry wrote. */
export interface EntryTrail<Result> {
  entity: AuditEntity;
  action: AuditAction;
  reason?: string;
  entityId: (result: Result) => string;
  before?: (tx: Tx) => Promise<SnapshotValue>;
  after: (tx: Tx, result: Result) => Promise<SnapshotValue>;
}

/**
 * One kind of thing a person records, taken the same way however it reaches the farm (ADR 0004): which Roles may
 * record it, how the trail describes it, and what it writes. Its procedure and the Batch are its two callers, and
 * neither says anything about it the Entry does not.
 */
export interface EntryKind<Input, Result> {
  roles: readonly RoleName[];
  /** Whether a Vet called in for a visit may record it at all — they still reach only the animals on their cases. Said
   *  here, so a phone's Batch is held to it as the procedure is. */
  visitingVet: boolean;
  /** Whether this one must come from the person's own phone, never a shared Shed Phone (ADR 0003): the Registration's
   *  renewal is the Owner's own act. */
  needsPersonalSession?: (input: Input) => boolean;
  trail: (
    context: Recorder,
    input: Input,
    times: EntryTimes
  ) => EntryTrail<Result>;
  /** Writes it. Refuses with `lateEntry` when the world has moved since it was recorded — the animal has left, someone
   *  else took the work — so a phone's Batch keeps it for a person rather than refusing it. */
  apply: (
    tx: Tx,
    context: Recorder,
    input: Input,
    times: EntryTimes & {
      /** The Audit Event it will be written under, for work that has to point at its own trail. */
      eventId: string;
    }
  ) => Promise<Result>;
  /** Says an Entry changed nothing — the work was already finished, by this phone's earlier send or by somebody else —
   *  so no Audit Event is written: a trail entry for a transition that did not happen is a trail that lies. */
  unchanged?: (result: Result) => boolean;
  /** Why this one cannot come from a phone's Outbox at all, when it cannot — the Registration's renewal is the Owner's
   *  own act on their own phone, with its certificate — or nothing. */
  heldRefusal?: (input: Input) => string | undefined;
}

/** Thrown inside the write to roll back an Entry that changed nothing, taking its Audit Event with it. */
class NothingChangedError extends Error {
  override name = "NothingChangedError";
}

/** Refuses an Entry that may not come from where it came from: a shared Shed Phone, for one that must come from the
 *  person's own. The same on both paths. */
const assertFromTheRightPhone = <Input, Result>(
  context: Recorder,
  kind: EntryKind<Input, Result>,
  input: Input
) => {
  if (context.device && kind.needsPersonalSession?.(input)) {
    throw forbidden(PERSONAL_PHONE_ONLY);
  }
};

const recordAt = async <Input, Result>(
  context: Recorder,
  kind: EntryKind<Input, Result>,
  input: Input,
  entryId?: string
): Promise<Result | undefined> => {
  assertFromTheRightPhone(context, kind, input);
  const now = context.clock.now();
  const times = { id: entryId ?? uuidv7(now), doneAt: now, receivedAt: now };
  let result: Result | undefined;
  const trail = kind.trail(context, input, times);
  try {
    return await audited(context).write(
      {
        entity: trail.entity,
        action: trail.action,
        reason: trail.reason,
        entityId: () => trail.entityId(result as Result),
        before: trail.before,
        after: (tx) => trail.after(tx, result as Result),
      },
      async (tx, eventId) => {
        if (
          entryId &&
          !(await takenNow(tx, context, {
            id: entryId,
            entity: trail.entity,
            at: now,
          }))
        ) {
          throw new NothingChangedError("taken from the Outbox already");
        }
        result = await kind.apply(tx, context, input, { ...times, eventId });
        if (kind.unchanged?.(result)) {
          throw new NothingChangedError("nothing changed");
        }
        return result;
      }
    );
  } catch (error) {
    if (error instanceof NothingChangedError) {
      return result;
    }
    throw error;
  }
};

/** Recorded with signal, by its procedure: done now, and heard of now. The procedure's own Role gate has already
 *  chosen the Role, from the same Roles. */
export const recordNow = async <Input, Result>(
  context: Recorder,
  kind: EntryKind<Input, Result>,
  input: Input
): Promise<Result> => (await recordAt(context, kind, input)) as Result;

/** The same, for what the phone keeps under this id if no answer comes: nothing is given back for one the farm has already
 *  from its Outbox (`takenNow`). */
export const recordNowOnce = <Input, Result>(
  context: Recorder,
  kind: EntryKind<Input, Result>,
  input: Input,
  entryId: string | undefined
): Promise<Result | undefined> => recordAt(context, kind, input, entryId);

/**
 * Each recorder's Covers by farm day, read once for a Batch: one person's two hundred entries of a day ask the same
 * question two hundred times. Keyed on the recorder the Batch holds for them, so it goes when the Batch does.
 */
const coverDaysOf = new WeakMap<object, Map<string, Promise<CoverDay>>>();

/** The recorder's Covers of the farm day `doneAt` falls in, from the Batch's memory when it has asked already. */
const coverDayFor = (
  tx: Tx,
  context: Recorder,
  doneAt: Date,
  memoryOf: object
): Promise<CoverDay> => {
  const days = coverDaysOf.get(memoryOf) ?? new Map();
  coverDaysOf.set(memoryOf, days);
  const day = farmDayOf(doneAt);
  const known = days.get(day);
  if (known) {
    return known;
  }
  const asked = coverDayOf(tx, context.farm.id, context.actor.id, day);
  days.set(day, asked);
  return asked;
};

/**
 * A Staff member's Scope as it stood when the work was done: a Pen handed to somebody else after she milked it, while
 * the phone was still out of signal, was hers when she did the work. The world moved after it, and work is not refused
 * for that (ADR 0004). And a Cover is read for the day the work was done, never for today: Pens covered that day were
 * theirs to work in that day however late the phone brings it in, and Pens covered today were not theirs on an
 * earlier day. Every held path shares this — the Batch, a held Correction and work taken in from Needs Review.
 */
export const withPensHeldThen = async (
  tx: Tx,
  context: Recorder,
  doneAt: Date,
  memoryOf: object = context
): Promise<Recorder> => {
  const { scope } = context;
  if (scope.kind !== "pens" && scope.kind !== "pens_or_cases") {
    return context;
  }
  const [since, coverDay] = await Promise.all([
    tx.query.penAssignment.findMany({
      where: {
        farmId: context.farm.id,
        userId: context.actor.id,
        createdAt: { lte: doneAt },
        endedAt: { gt: doneAt },
      },
      columns: { penId: true },
    }),
    coverDayFor(tx, context, doneAt, memoryOf),
  ]);
  const covered = coveredPensIn(coverDay, doneAt);
  if (since.length === 0 && covered.length === 0) {
    return context;
  }
  const penIds = [
    ...new Set([...scope.penIds, ...since.map((one) => one.penId), ...covered]),
  ];
  return { ...context, scope: { ...scope, penIds } };
};

/**
 * Recorded from a phone's Outbox, on the Batch's transaction: under the Role it would have been done under with signal,
 * dated when it was done — never later than the farm heard of it, whatever the phone's clock says — and with the
 * phone and its Sequence Number in the trail.
 */
export const recordHeld = async <Input, Result>(
  tx: Tx,
  recorder: Recorder,
  kind: EntryKind<Input, Result>,
  input: Input,
  held: {
    recordedAt: Date;
    receivedAt: Date;
    id: string;
    eventId: string;
    /** The phone and its Sequence Number; none for work written up late from a screen. */
    device?: { id: string | null; seq: number };
    /** How far behind the farm's the phone's clock was when it sent, where by more than the farm allows. */
    phoneBehindMs?: number;
    /** See `EntryTimes.takenIn`. */
    takenIn?: boolean;
    /** See `EntryTimes.writtenUpLate`. */
    writtenUpLate?: boolean;
  }
): Promise<Result> => {
  const roleUsed = roleFor(recorder, kind.roles);
  if (!roleUsed) {
    // The same answer its procedure's Role gate gives: a phone's queue is no way round it.
    throw new ORPCError("FORBIDDEN", {
      message: "This is not this person's to record",
    });
  }
  // What the procedure's Role gate checks by the procedure's name, checked here by the kind: a phone's queue is no way
  // round the visit either.
  if (roleUsed === "vet" && recorder.visiting && !kind.visitingVet) {
    throw forbidden(VISITING_VET);
  }
  assertFromTheRightPhone(recorder, kind, input);
  const refused = kind.heldRefusal?.(input);
  if (refused) {
    throw new ORPCError("BAD_REQUEST", { message: refused });
  }
  const doneAt =
    held.recordedAt > held.receivedAt ? held.receivedAt : held.recordedAt;
  const context = await withPensHeldThen(
    tx,
    { ...recorder, ...workingAs(recorder, roleUsed) },
    doneAt,
    recorder
  );
  const times: EntryTimes = {
    id: held.id,
    doneAt,
    receivedAt: held.receivedAt,
    ...(held.takenIn ? { takenIn: true } : {}),
    ...(held.writtenUpLate ? { writtenUpLate: true } : {}),
    ...(held.phoneBehindMs
      ? {
          doneAtByTheFarm: new Date(
            Math.min(
              doneAt.getTime() + held.phoneBehindMs,
              held.receivedAt.getTime()
            )
          ),
        }
      : {}),
  };
  const trail = kind.trail(context, input, times);
  const before = (await trail.before?.(tx)) ?? null;
  const result = await kind.apply(tx, context, input, {
    ...times,
    eventId: held.eventId,
  });
  if (kind.unchanged?.(result)) {
    return result;
  }
  await audited(context).recordEvent(
    tx,
    {
      entity: trail.entity,
      entityId: trail.entityId(result),
      action: trail.action,
      reason: trail.reason,
      // The phone's own clock, as it said it, beside the farm's receipt (ADR 0002): the record is dated no later than the
      // farm heard of it, but the trail keeps what the phone claimed.
      recordedAt: held.recordedAt,
      device: held.device,
    },
    {
      before,
      after: await trail.after(tx, result),
      eventId: held.eventId,
      receivedAt: held.receivedAt,
    }
  );
  return result;
};
