import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import type { SyncKind } from "@OpenFarm/db/schema/sync";
import type { AuditEntity } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import { audited } from "./audit";
import { monthKeyOf } from "./closed-month-store";
import type { Recorder } from "./completion-store";
import { correct } from "./corrections/correction";
import { stepCorrection } from "./corrections/step-completion";
import { animalPhotoEntry } from "./entries/animal-photo";
import { claimEntry } from "./entries/claim";
import { directFeedingEntry, directMilkingEntry } from "./entries/direct-entry";
import type { EntryKind, EntryRefusal } from "./entries/entry";
import { recordHeld, refusalOf, withPensHeldThen } from "./entries/entry";
import { finishEntry } from "./entries/finish";
import { moveEntry } from "./entries/move";
import { observationEntry } from "./entries/observation";
import { stepCompletionEntry } from "./entries/step-completion";
import { stepPhotoEntry } from "./entries/step-photo";
import { takenNow } from "./entries/taken-once";
import { lockTheFarm } from "./farm-lock";
import type { RaisedAlert } from "./instances-store";
import { tell } from "./notice";
import { isPassingFault } from "./passing-fault";
import { workingAs } from "./scope";
import type { Entry, EntryResult } from "./sync-entries";
import { entryInput } from "./sync-entries";
import {
  batchUnder,
  clockIsOut,
  entrySeen,
  highestSeq,
  missingSeqs,
  recordBatchResponse,
  rememberEntry,
  reserveBatch,
  seqTaken,
} from "./sync-store";
import { asLogged } from "./thrown";
import { seenWhenDone } from "./writes-seen";

/** What to tell the phone about an entry the farm could not take: the farm's own words for a refusal, and never what a
 *  failure underneath said — a database's error carries its statement and the values it was given, which belong in the
 *  server's log and not on a Shed Phone or the Manager's screen. */
const message = (error: unknown): string => {
  if (error instanceof ORPCError) {
    return error.message;
  }
  // oxlint-disable-next-line no-console -- the server's log is where the cause is read
  console.error("an entry the farm could not take", asLogged(error));
  return "could not be recorded";
};

/** Each kind a phone can send, and the Entry that records it (ADR 0004) — but a Correction, which is put right as the
 *  office puts one right (`correctHeld`). */
const ENTRIES = {
  instance_claim: claimEntry,
  instance_complete: finishEntry,
  step_completion: stepCompletionEntry,
  completion_photo: stepPhotoEntry,
  animal_move: moveEntry,
  observation: observationEntry,
  animal_photo: animalPhotoEntry,
  direct_feeding: directFeedingEntry,
  direct_milking: directMilkingEntry,
} as const satisfies Record<Exclude<SyncKind, "step_correction">, unknown>;

/** The kinds a phone sends to their own procedure when it thinks it has signal, and what each is in the trail. */
const SENT_AT_ONCE: Partial<Record<SyncKind, AuditEntity>> = {
  animal_move: "animal",
  observation: "observation",
  // A Pen's day of feed or one of its milkings written directly: sent at once and kept too, under the one id.
  direct_feeding: "sop_instance",
  direct_milking: "sop_instance",
};

/**
 * A Correction a phone made with no signal and sent behind the Step it puts right (the Owner, 2026-10-07): the
 * Correction itself, as the office makes it — whose window, the screen it was made from, its reason and its trail — on
 * this entry's own savepoint, and judged at when it was made: the phone's time, put forward by as much as the phone
 * was found behind, and never later than the farm heard of it.
 */
const correctHeld = async (
  tx: Tx,
  context: Recorder,
  entry: Extract<Entry, { kind: "step_correction" }>,
  receivedAt: Date,
  phoneBehindMs: number
): Promise<unknown> => {
  const madeAt = new Date(
    Math.min(receivedAt.getTime(), entry.recordedAt.getTime() + phoneBehindMs)
  );
  // Their Pens as they were when they made it, a Cover of that day among them, as every held entry is read: worked out
  // afresh from their own Pens, never from the Scope the gate gave this request, which holds today's Cover.
  const own = context.roleUsed
    ? { ...context, ...workingAs(context, context.roleUsed) }
    : context;
  const asThen = await withPensHeldThen(tx, own, madeAt);
  return await correct(
    {
      ...asThen,
      db: tx as unknown as Database,
      clock: { now: () => madeAt },
      // Whether a month is closed is asked as the farm stands when it hears of it, not as the phone stood.
      heardAt: receivedAt,
    },
    stepCorrection,
    { id: entry.completionId, reason: entry.reason, changes: entry.changes }
  );
};

/** One entry, recorded by its Entry on the transaction the caller holds, with its Audit Event. */
const applyEntry = (
  tx: Tx,
  context: Recorder,
  entry: Entry,
  receivedAt: Date,
  /** Made before the entry is applied, because an effect may have to hang a Needs Review on
   *  it inside this same transaction. The Audit Event is then written under the same id. */
  eventId: string,
  phoneBehindMs: number
): Promise<unknown> =>
  entry.kind === "step_correction"
    ? correctHeld(tx, context, entry, receivedAt, phoneBehindMs)
    : recordHeld(
        tx,
        context,
        ENTRIES[entry.kind] as EntryKind<Entry, unknown>,
        entry,
        {
          recordedAt: entry.recordedAt,
          receivedAt,
          id: entry.id,
          eventId,
          device: { id: context.device?.id ?? null, seq: entry.seq },
          phoneBehindMs,
        }
      );

/** What the phone sent, as the trail records it. The photo is left out: it is a row of its own
 *  where the entry was taken, or held whole on the entry where it was not (heldWhole), and a
 *  megabyte of base64 in an Audit Event would make the trail unreadable to the people who most
 *  need to read it. */
const entryAfter = (entry: Entry): Record<string, unknown> => {
  // The image itself never goes in the trail: a megabyte of base64 in an Audit Event would
  // make it unreadable to the people who most need to read it. What it was, and which slot
  // it answered, is the part worth keeping.
  let rest: Record<string, unknown> = entry;
  if (entry.kind === "completion_photo") {
    rest = { ...entry, data: undefined };
  } else if (entry.kind === "animal_photo") {
    rest = { ...entry, data: undefined, thumb: undefined };
  }
  // Nor the switch token: it proves who recorded it, and a proof written into a record anybody can read is a proof
  // anybody can use.
  return {
    ...rest,
    switchToken: undefined,
    recordedAt: entry.recordedAt.toISOString(),
  };
};

/** What the phone sent, as an entry the farm could not take holds it: the whole of it, the picture
 *  included — the phone that took it may be wiped tomorrow, and "kept" has to mean the farm has it.
 *  Never the switch token, for the same reason as the trail. */
const heldWhole = (entry: Entry): Record<string, unknown> => ({
  ...entry,
  switchToken: undefined,
  recordedAt: entry.recordedAt.toISOString(),
});

/** The animal an entry is about, by her tag, where it names one. */
const tagOfEntry = (entry: Entry): string | null => {
  if (entry.kind === "step_completion") {
    return entry.animalTag ?? null;
  }
  if (
    entry.kind === "animal_move" ||
    entry.kind === "observation" ||
    entry.kind === "animal_photo"
  ) {
    return entry.tagNumber;
  }
  return null;
};

/** Records that the entry was read, holding what the phone sent whenever the farm could not
 *  take it into its records as it stands — so nothing written down is lost. */
const keep = async (
  tx: Tx,
  context: Recorder,
  entry: Entry,
  {
    input,
    sourceKey,
    receivedAt,
    outcome,
    reason,
    refusal,
  }: {
    input: { key: string };
    sourceKey: string;
    receivedAt: Date;
    outcome: EntryResult["outcome"];
    reason: string | null;
    /** How the farm sorted one it could not take, kept with it so the same entry asked about again is answered the
     *  same way, in the reader's language. Null for one it took. */
    refusal: EntryRefusal | null;
  }
): Promise<void> => {
  const held = outcome === "kept" || outcome === "rejected";
  await rememberEntry(tx, {
    id: entry.id,
    farmId: context.farm.id,
    sourceKey,
    seq: entry.seq,
    kind: entry.kind,
    outcome,
    batchKey: input.key,
    payload: held ? heldWhole(entry) : null,
    reason,
    refusal,
    recordedAt: entry.recordedAt,
    receivedAt,
  });
  if (outcome !== "kept") {
    return;
  }
  // The world moved while the phone was out of signal. What it recorded is held whole on
  // the entry above; a person is asked what to do with it.
  const audit = audited(context);
  const eventId = await audit.recordEvent(
    tx,
    {
      entity: "sync_entry",
      entityId: entry.id,
      action: "create",
      recordedAt: entry.recordedAt,
      reason: reason ?? undefined,
      after: entryAfter(entry),
    },
    { receivedAt }
  );
  await tell(
    tx,
    context.farm.id,
    {
      kind: "needs_review",
      about: { id: entry.id, entity: "sync_entry", auditEventId: eventId },
      facts: {
        reason: "late_entry",
        kind: entry.kind,
        seq: entry.seq,
        why: reason,
        // Whose it was and which phone held it, so the notice names what to look at.
        tag: tagOfEntry(entry),
        phone: context.device?.name ?? null,
      },
    },
    receivedAt
  );
};

/** One notice about a phone, not one per entry it sent. */
const flagSource = async (
  tx: Tx,
  context: Recorder,
  {
    sourceKey,
    reason,
    receivedAt,
    params,
  }: {
    sourceKey: string;
    reason: "clock_skew" | "sync_gap";
    receivedAt: Date;
    params: Record<string, unknown>;
  }
): Promise<void> => {
  const entityId = `${sourceKey}:${reason}:${receivedAt.toISOString()}`;
  const eventId = await audited(context).recordEvent(
    tx,
    {
      entity: "sync_entry",
      entityId,
      action: "create",
      after: params,
    },
    { receivedAt }
  );
  await tell(
    tx,
    context.farm.id,
    {
      kind: "needs_review",
      about: { id: entityId, entity: "sync_entry", auditEventId: eventId },
      facts: { ...params, reason, phone: context.device?.name ?? null },
    },
    receivedAt
  );
};

/**
 * Every entry in the batch, in the order the phone sent them — which is the order they
 * happened.
 *
 * Each is applied inside its own savepoint, so an entry the farm cannot take rolls back
 * whatever it had half-written rather than leaving a row behind with nothing in the trail to
 * account for it — and so one failure does not abort the transaction the rest of the batch
 * is riding on.
 */
const applyEntries = async (
  tx: Tx,
  context: Recorder,
  input: { key: string; entries: Entry[]; sentAt?: Date },
  {
    receivedAt,
    sourceKey,
    recorderFor,
  }: { receivedAt: Date; sourceKey: string; recorderFor: RecorderFor }
): Promise<EntryResult[]> => {
  // Asked once, of the phone, not of each entry: it is one clock.
  const skewed =
    input.sentAt !== undefined &&
    clockIsOut(input.sentAt, receivedAt, context.farm.clockSkewMinutes);
  // A phone behind the farm dates its work early, and a gate asked only at the phone's time would let through what a
  // dose already on the farm's books holds back — a Shed Phone put back a day when its battery died.
  const phoneBehindMs =
    skewed && input.sentAt && input.sentAt < receivedAt
      ? receivedAt.getTime() - input.sentAt.getTime()
      : 0;
  const seen = await highestSeq(tx, sourceKey);
  const missing = missingSeqs(
    seen,
    input.entries.map((entry) => entry.seq)
  );
  const results: EntryResult[] = [];

  for (const entry of input.entries) {
    // Deliberately sequential: entries are in the order they happened, and a later one can
    // depend on an earlier one — a Move before the Completion that follows it.
    // oxlint-disable-next-line no-await-in-loop
    const before = await entrySeen(tx, context.farm.id, entry.id);
    if (before) {
      // The same entry, read already — under this key or another one. Its answer stands, and so does the reason it
      // was refused for: a phone asking again is told what it was told the first time.
      results.push({
        id: entry.id,
        seq: entry.seq,
        outcome: before.outcome,
        reason: before.reason ?? "already recorded",
        ...(before.refusal ? { refusal: before.refusal as EntryRefusal } : {}),
      });
      continue;
    }
    // oxlint-disable-next-line no-await-in-loop
    const clash = await seqTaken(tx, sourceKey, entry.seq);
    if (clash) {
      // Two different entries under one number: the phone's own count is wrong, and taking
      // the second would leave the farm unable to say which is which.
      // oxlint-disable-next-line no-await-in-loop
      await keep(tx, context, entry, {
        input,
        // Kept under a key of its own: its number is the other entry's, and under the phone's key the row meant to hold
        // what it said would be swallowed by the one already there — losing what somebody wrote down.
        sourceKey: `${sourceKey}:clash:${entry.id}`,
        receivedAt,
        outcome: "rejected",
        reason: `sequence ${entry.seq} is already used by another entry`,
        refusal: { category: "wrong" },
      });
      results.push({
        id: entry.id,
        seq: entry.seq,
        outcome: "rejected",
        reason: `sequence ${entry.seq} is already used by another entry`,
        refusal: { category: "wrong" },
      });
      continue;
    }

    let outcome: EntryResult["outcome"] = "applied";
    let reason: string | null = null;
    let refusal: EntryRefusal | null = null;
    const eventId = uuidv7(receivedAt);
    try {
      // oxlint-disable-next-line no-await-in-loop
      const recorder = await recorderFor(entry);
      // An Entry that changed nothing — a claim already theirs, work already finished — writes nothing down; the
      // entry is still read, which is what stops it being offered for ever.
      // oxlint-disable-next-line no-await-in-loop
      await tx.transaction(async (entryTx) => {
        // Sent at once on a slow signal, and kept here too when no answer came: one fact, whichever arrived first.
        const sentAtOnce = SENT_AT_ONCE[entry.kind];
        if (
          sentAtOnce &&
          !(await takenNow(entryTx, recorder, {
            id: entry.id,
            entity: sentAtOnce,
            at: receivedAt,
          }))
        ) {
          return;
        }
        await applyEntry(
          entryTx,
          recorder,
          entry,
          receivedAt,
          eventId,
          phoneBehindMs
        );
      });
    } catch (error) {
      // The database faltered, not the Entry: the whole Batch is let go unanswered and the phone offers it again under
      // the same key. Answered here, it was kept as refused, and every offering after was told so for good.
      if (isPassingFault(error)) {
        throw error;
      }
      refusal = refusalOf(error);
      outcome = refusal.category === "late" ? "kept" : "rejected";
      reason = message(error);
    }
    if (outcome === "applied" && skewed) {
      // The liters are still the liters; the phone's clock is the thing to look at.
      outcome = "flagged";
    }
    // oxlint-disable-next-line no-await-in-loop
    await keep(tx, context, entry, {
      input,
      sourceKey,
      receivedAt,
      outcome,
      reason,
      refusal,
    });
    results.push({
      id: entry.id,
      seq: entry.seq,
      outcome,
      ...(reason ? { reason } : {}),
      ...(refusal ? { refusal } : {}),
    });
  }

  if (input.sentAt && skewed) {
    // One notice about one phone, however many entries its clock stamped.
    await flagSource(tx, context, {
      sourceKey,
      reason: "clock_skew",
      receivedAt,
      params: {
        sourceKey,
        entries: input.entries.length,
        sentAt: input.sentAt.toISOString(),
        receivedAt: receivedAt.toISOString(),
      },
    });
  }
  if (missing.length > 0) {
    // Entries this phone made and the farm has never read. Worth saying out loud; never a
    // reason to refuse what did arrive.
    await flagSource(tx, context, {
      sourceKey,
      reason: "sync_gap",
      receivedAt,
      params: { sourceKey, missing },
    });
  }
  return results;
};

/** Who an entry is to be written as: the person who recorded it, which on a Shed Phone need not be whoever sent it. */
export type RecorderFor = (entry: Entry) => Promise<Recorder>;

/** Whether any of a batch's entries was made in a month gone by: one that may reach a Closed Month (ADR 0028). */
const madeInAPastMonth = (entries: readonly Entry[], receivedAt: Date) =>
  entries.some(
    (entry) => monthKeyOf(entry.recordedAt) < monthKeyOf(receivedAt)
  );

/**
 * A whole batch, in one transaction. Held here rather than in the router because a router
 * that opens its own transaction is a router that can write without a trail — the rule the
 * audit guard exists to keep.
 */
export const applyBatch = async (
  db: Database,
  context: Recorder,
  input: { key: string; entries: Entry[]; sentAt?: Date },
  {
    receivedAt,
    sourceKey,
    requestHash,
    recorderFor,
  }: {
    receivedAt: Date;
    sourceKey: string;
    requestHash: string;
    recorderFor: RecorderFor;
  }
): Promise<{
  results: EntryResult[];
  /** The notice raised for whoever sent the batch, when the farm refused any of it. */
  told: RaisedAlert[];
}> =>
  await seenWhenDone(
    db.transaction(async (tx) => {
      // The Farm first, before any row, only where an entry was made in a month gone by: a Cash Count held across a
      // month's end asks whether that month is closed. Today's work never waits on the Farm (`lockTheFarm`).
      if (madeInAPastMonth(input.entries, receivedAt)) {
        await lockTheFarm(tx, context.farm.id);
      }
      const reserved = await reserveBatch(tx, {
        key: input.key,
        farmId: context.farm.id,
        actorId: context.actor.id,
        requestHash,
        receivedAt,
      });
      if (!reserved) {
        // Taken by the same batch asked for a moment before — its answer lost on a weak signal — and waited on until it
        // was written: its stored answer, as any replay is answered, rather than work the farm took handed back as
        // refused.
        const taken = await batchUnder(tx, input.key);
        const sameBatch =
          taken?.farmId === context.farm.id &&
          taken.requestHash === requestHash &&
          taken.response;
        if (sameBatch) {
          return {
            results: (taken.response as { results: EntryResult[] }).results,
            told: [],
          };
        }
        throw new ORPCError("CONFLICT", {
          message: "That batch is already being applied",
          data: { refusal: "still_applying" },
        });
      }
      const applied = await applyEntries(tx, context, input, {
        receivedAt,
        sourceKey,
        recorderFor,
      });
      await recordBatchResponse(tx, input.key, context.farm.id, {
        results: applied,
      });
      // An entry the farm would not take is work somebody believes they have done. They are told
      // at once, in the app, because the alternative is a phone quietly holding an entry nobody
      // will ever look at again.
      const refused = applied.filter((one) => one.outcome === "rejected");
      // The whole notice, not its id: whoever pushes it needs what it says, and rebuilding it at
      // the call site is how the count and the reason got lost.
      const told =
        refused.length > 0
          ? await tell(
              tx,
              context.farm.id,
              {
                kind: "entry_rejected",
                about: { id: input.key, person: context.actor.id },
                facts: {
                  count: refused.length,
                  reason: refused[0]?.reason ?? "",
                  why:
                    refused[0]?.refusal?.category === "not_yours"
                      ? "not_yours"
                      : "wrong",
                },
              },
              receivedAt
            )
          : [];
      return { results: applied, told };
    })
  );

/**
 * An entry a phone sent that the farm held for a person — the world had moved, or nothing showed who was switched in —
 * taken into the records by the Owner or the Manager from Needs Review, who have looked at it and say it was done. It is
 * written as it would have been: under the person who recorded it, dated when they did it, on the phone it came from,
 * by its own Entry. Their saying so is the Needs Review's resolution, on the caller's own transaction. Refused, with the
 * Entry's own reason, where the farm still cannot take it — she has left, somebody else's answer stands.
 */
export const takeInHeld = async (
  tx: Tx,
  held: {
    id: string;
    farmId: string;
    payload: unknown;
    sourceKey: string;
    seq: number;
    sentBy: string;
  },
  {
    recorderOf,
    now,
  }: {
    /** Who it was recorded by, read as they were on the phone it came from. */
    recorderOf: (actorId: string, deviceId: string | null) => Promise<Recorder>;
    now: Date;
  }
): Promise<void> => {
  const entry = entryInput.parse(held.payload);
  const phone = await tx.query.shedPhone.findFirst({
    where: { id: held.sourceKey, farmId: held.farmId },
    columns: { id: true },
  });
  const recorder = await recorderOf(
    entry.actorId ?? held.sentBy,
    phone?.id ?? null
  );
  // A held Correction is put right now, by whoever takes it in, as they would put it right themselves.
  await tx.transaction((entryTx) =>
    entry.kind === "step_correction"
      ? correctHeld(entryTx, recorder, entry, now, 0)
      : recordHeld(
          entryTx,
          recorder,
          ENTRIES[entry.kind] as EntryKind<Entry, unknown>,
          entry,
          {
            recordedAt: entry.recordedAt,
            receivedAt: now,
            id: entry.id,
            eventId: uuidv7(now),
            device: { id: phone?.id ?? null, seq: held.seq },
            takenIn: true,
          }
        )
  );
};
