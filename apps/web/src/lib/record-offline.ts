import type { QueryClient } from "@tanstack/react-query";

import type { client } from "@/utils/orpc";

import type { EntryBody } from "./outbox";
import { phoneOutbox } from "./outbox-client";
import { answeredOrGoOn, SAVING_PATIENCE_MS } from "./patience";
import { pinAnswerOf } from "./pin-answer";
import { completionShown } from "./work-as-it-stands";

/**
 * For a save that writes only to this phone: run it whatever the network says. React Query otherwise parks a mutation
 * while the browser says it is offline — which it does on walking into a shed with no coverage — and the tap is never
 * written down: the tile does not turn green, nothing says why, and the work is gone if the tab is (ADR 0002).
 */
export const keptOnThePhone = { networkMode: "always" } as const;

/** A Completion as the pen board reads it back, before the farm has seen it. */
interface OptimisticCompletion {
  id: string;
  stepId: string;
  animalId: string | null;
  status: string;
  skipReason: string | null;
  evidence: unknown;
  destination: string | null;
  outOfRange: string | null;
  /** What was fed or counted with it, as it was typed: a Correction made from this says it was shown them. */
  facts: Pick<StepRecord, "feeding" | "counts" | "medicineCounts">;
}

/** A Step as the pen board records it: what the farm takes for a Step, which animal's tile it belongs on, and the
 *  pictures taken in the shed, which go as Step photos of their own against the slots they answer. */
export type StepRecord = Omit<EntryBody<"step_completion">, "photoSlots"> & {
  animalId?: string | null;
  photos?: Omit<EntryBody<"completion_photo">, "completionId">[];
};

/** One Feed Item as a count found it. */
export type StockCountEntry = NonNullable<
  EntryBody<"step_completion">["counts"]
>[number];

/** One medicine as the monthly count found it, in doses. */
export type MedicineCountEntry = NonNullable<
  EntryBody<"step_completion">["medicineCounts"]
>[number];

/** The queue, or a refusal. A device with no storage at all cannot be trusted with a
 *  morning's work, and saying so is better than appearing to take it. */
const held = () => {
  const outbox = phoneOutbox();
  if (!outbox) {
    throw Object.assign(
      new Error("This device cannot keep work; nothing was recorded"),
      { data: { refusal: "cannot_keep_work" } }
    );
  }
  return outbox;
};

const newId = (): string =>
  globalThis.crypto?.randomUUID?.() ??
  `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/** Puts an answer on the pen board as the person gave it, in place of whatever the board showed for that Step and
 *  animal: the farm has not seen it yet, and refetching would ask about work it has not been told of. */
const showOnTheBoard = (
  queryClient: QueryClient,
  instanceKey: readonly unknown[],
  shown: OptimisticCompletion
) => {
  queryClient.setQueryData(
    instanceKey,
    (current: { completions?: OptimisticCompletion[] } | undefined) => {
      if (!current) {
        return current;
      }
      const others = (current.completions ?? []).filter(
        (row) =>
          !(row.stepId === shown.stepId && row.animalId === shown.animalId)
      );
      return { ...current, completions: [...others, shown] };
    }
  );
};

/**
 * Records a Step the way a barn phone has to: into the Outbox first, then onto the screen.
 *
 * The order is the whole point. A person in a shed with no signal taps Done, and the work is
 * on the device before the tile turns green — so if the app is closed, the battery goes, or
 * the phone spends the rest of the day out of range, the morning's milking is still there
 * when it comes back (ADR 0002).
 */
export const recordStep = async (
  queryClient: QueryClient,
  instanceKey: readonly unknown[],
  record: StepRecord
): Promise<string> => {
  const id = newId();
  const { instanceId, animalId, photos, ...body } = record;
  // The queue first, and if there is no queue there is nothing to record into: a tile that
  // turns green over work nothing is holding is the one failure this whole file exists to
  // prevent. The figures go as one entry, declaring which slots have photos coming; the
  // images follow as entries of their own.
  const outbox = held();
  await outbox.add(
    "step_completion",
    {
      instanceId,
      ...body,
      ...(photos?.length
        ? { photoSlots: photos.map((photo) => photo.slot) }
        : {}),
    },
    id
  );
  for (const photo of photos ?? []) {
    // Sequential: each takes the next number in the phone's own count.
    // oxlint-disable-next-line no-await-in-loop
    await outbox.add(
      "completion_photo",
      {
        completionId: id,
        slot: photo.slot,
        contentType: photo.contentType,
        data: photo.data,
      },
      newId()
    );
  }

  // Now the screen. The Completion the farm will write is not here yet, so the board shows
  // what the person just did, keyed on the same id the farm will use.
  const optimistic = completionShown(id, record, animalId ?? null);
  showOnTheBoard(queryClient, instanceKey, optimistic);
  return id;
};

/**
 * Takes the Instance, on the device first. A milker in a shed with no signal still has to be
 * able to start: the claim travels ahead of the work it covers, and the farm settles who
 * actually had it when the phone gets back in range.
 */
export const claimInstance = async (
  queryClient: QueryClient,
  instanceKey: readonly unknown[],
  instanceId: string
): Promise<void> => {
  await held().add("instance_claim", { instanceId }, newId());
  queryClient.setQueryData(
    instanceKey,
    (current: { state?: string } | undefined) =>
      current ? { ...current, state: "in_progress" } : current
  );
};

/** Finishes it, the same way. The farm checks the Pen again when the entry lands — a cow may
 *  have joined it since the phone last saw it. */
export const finishInstance = async (
  queryClient: QueryClient,
  instanceKey: readonly unknown[],
  instanceId: string
): Promise<void> => {
  await held().add("instance_complete", { instanceId }, newId());
  queryClient.setQueryData(
    instanceKey,
    (current: { state?: string } | undefined) =>
      current ? { ...current, state: "completed" } : current
  );
};

/** Moves an animal into the Outbox, for a phone out of signal: the farm moves her when the phone is back in range,
 *  and refuses it then — as it would now — if the Pen or the animal is not what the phone thought. */
export const queueMove = async (
  move: EntryBody<"animal_move">,
  entryId: string
): Promise<void> => {
  await held().add("animal_move", move, entryId);
};

/** What somebody saw, as an Observation into the Outbox for a phone out of signal: it is seen when it was written down, and reaches the
 *  Vet when the phone is back in range. */
export const queueObservation = async (
  seen: EntryBody<"observation">,
  entryId: string
): Promise<void> => {
  await held().add("observation", seen, entryId);
};

/** A Pen's day of feed or one of its milkings written directly, into the Outbox for a shed with no signal: written when
 *  it was put down here, and with the farm when the phone is back in range (the Owner, 2026-12-07). */
export const queueDirect = async <
  K extends "direct_feeding" | "direct_milking",
>(
  kind: K,
  body: EntryBody<K>,
  entryId: string
): Promise<void> => {
  await held().add(kind, body, entryId);
};

/** A fresh id for something the phone may keep: the same id sent and kept is one fact to the farm. */
export const keptEntryId = (): string => newId();

/** An animal's photo into the Outbox, for the tagging walk through a shed with no signal: it is on the phone before the
 *  person walks on, and on her page when the phone is back in range. */
export const queueAnimalPhoto = async (
  photo: EntryBody<"animal_photo">
): Promise<void> => {
  await held().add("animal_photo", photo, newId());
};

/**
 * Sends a sighting, a Move or an animal's photo now when the farm answers, and keeps it on the phone when it does not.
 * Asking the browser first is not enough: a phone with bars and no data says it is online, the send fails, and the
 * person had to type it again. Only the farm's own no comes back as a refusal; not being answered is kept, as one made
 * out of signal is — and nor is being answered only after a wait nobody in a shed stands through.
 *
 * What was sent may still arrive after the wait: it goes under the id it is kept under, and the farm takes it once, whichever
 * comes first. Something the farm has no such id for — a Correction — is waited for as long as it takes (`outright`): sent and
 * kept, the second came back as changed by somebody else.
 */
export const sendOrKeep = async ({
  online,
  send,
  keep,
  outright = false,
}: {
  online: boolean;
  send: (entryId: string) => Promise<unknown>;
  keep: (entryId: string) => Promise<void>;
  outright?: boolean;
}): Promise<"sent" | "kept"> => {
  const entryId = newId();
  if (!online) {
    await keep(entryId);
    return "kept";
  }
  try {
    await (outright
      ? send(entryId)
      : answeredOrGoOn(() => send(entryId), SAVING_PATIENCE_MS));
    return "sent";
  } catch (error) {
    if (pinAnswerOf(error) !== "no_signal") {
      throw error;
    }
    await keep(entryId);
    return "kept";
  }
};

/**
 * Her photo, sent now when the farm answers and kept on the phone when it does not — for a screen that takes it after
 * something of its own the farm had to answer first: an arrival is recorded with signal, and only then her photo, which
 * the lorry's signal may already have dropped. A screen whose save is the photo alone calls `sendOrKeep` in a mutation
 * that is `keptOnThePhone`.
 */
export const sendOrKeepAnimalPhoto = (
  photo: EntryBody<"animal_photo">,
  send: (photo: EntryBody<"animal_photo">) => Promise<unknown>
): Promise<"sent" | "kept"> =>
  sendOrKeep({
    online: navigator.onLine,
    send: () => send(photo),
    keep: () => queueAnimalPhoto(photo),
  });

/** A Correction of a Step as the work screen asks for it: which Completion, why, and the answer shown beside the one
 *  it should hold now. */
export type StepCorrection = Parameters<typeof client.work.correctStep>[0];
type Corrected = Awaited<ReturnType<typeof client.work.correctStep>>;

/**
 * Puts a Step right from the phone, wherever the entry is (the Owner, 2026-10-07): still waiting on the phone, it is
 * replaced there and the farm only ever hears the corrected figure; already with the farm, the Correction is sent —
 * and with no answer, kept in the Outbox behind the Step it puts right, judged by the farm at when it was made.
 */
export const correctOnThePhone = async (
  queryClient: QueryClient,
  instanceKey: readonly unknown[],
  correction: StepCorrection,
  {
    online,
    send,
    animalId,
  }: {
    online: boolean;
    send: (correction: StepCorrection) => Promise<Corrected>;
    animalId: string | null;
  }
): Promise<{ how: "replaced" | "sent" | "kept"; corrected?: Corrected }> => {
  const outbox = held();
  const to = correction.changes?.answer?.to;
  if (to) {
    let stepId = "";
    const replaced = await outbox.replaceWaiting(
      correction.id,
      "step_completion",
      (was) => {
        ({ stepId } = was);
        return {
          instanceId: was.instanceId,
          stepId: was.stepId,
          animalTag: was.animalTag,
          ...(was.photoSlots ? { photoSlots: was.photoSlots } : {}),
          ...to,
        };
      }
    );
    if (replaced) {
      showOnTheBoard(
        queryClient,
        instanceKey,
        completionShown(correction.id, { ...to, stepId }, animalId)
      );
      return { how: "replaced" };
    }
  }
  const keep = async () => {
    await outbox.add(
      "step_correction",
      {
        completionId: correction.id,
        reason: correction.reason,
        changes: correction.changes,
      },
      newId()
    );
  };
  // Still on the phone, on its way in a Batch the farm has not answered: the farm does not have it yet, so the
  // Correction goes behind it rather than ahead of it.
  const waiting = await outbox.pending();
  if (waiting.some((entry) => entry.id === correction.id)) {
    await keep();
    return { how: "kept" };
  }
  let corrected: Corrected | undefined;
  const how = await sendOrKeep({
    online,
    send: async () => {
      corrected = await send(correction);
    },
    keep,
    outright: true,
  });
  return { how, corrected };
};
