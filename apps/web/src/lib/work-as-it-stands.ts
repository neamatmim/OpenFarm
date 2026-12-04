import type { Completion } from "@/components/work/work-types";
import { orpc } from "@/utils/orpc";

import type { OutboxEntry, EntryBody } from "./outbox";
import { phoneOutbox } from "./outbox-client";

type Work = Awaited<ReturnType<typeof orpc.work.get.call>>;

/** What the board shows of an answer the farm has not seen. */
export const completionShown = (
  id: string,
  body: Pick<
    EntryBody<"step_completion">,
    | "stepId"
    | "skipReason"
    | "evidence"
    | "destination"
    | "outOfRange"
    | "feeding"
    | "counts"
    | "medicineCounts"
  >,
  animalId: string | null
) => ({
  id,
  stepId: body.stepId,
  animalId,
  status: body.skipReason ? "skipped" : "done",
  skipReason: body.skipReason ?? null,
  evidence: body.evidence,
  destination: body.destination ?? null,
  outOfRange: body.outOfRange ?? null,
  facts: {
    ...(body.feeding ? { feeding: body.feeding } : {}),
    ...(body.counts ? { counts: body.counts } : {}),
    ...(body.medicineCounts ? { medicineCounts: body.medicineCounts } : {}),
  },
});

/** The part of a piece of work the Outbox can be ahead of. */
interface Standing {
  id: string;
  state: string;
  animals: readonly { id: string; tagNumber: string }[];
  completions: readonly Pick<Completion, "id" | "stepId" | "animalId">[];
}

/**
 * A piece of work as it stands: what the farm says of it, and over that what this phone holds and the farm has not been told.
 *
 * Read again in the moment's signal at a shed's door, the board used to be the farm's answer alone, and twelve cows milked in
 * the shed went back to not done — with no signal left to put it right, and a second dose the likely end of it. Where the
 * farm already has an answer for that Step and animal it stands: whose is whose is for the farm to settle when both are in.
 */
export const withWhatIsWaiting = <One extends Standing>(
  work: One,
  entries: readonly OutboxEntry[]
): One => {
  let { state } = work;
  let completions = [...work.completions] as ReturnType<
    typeof completionShown
  >[];
  for (const entry of entries) {
    if (entry.kind === "step_correction") {
      const to = entry.body.changes?.answer?.to;
      completions = completions.map((one) =>
        to && one.id === entry.body.completionId
          ? completionShown(one.id, { ...to, stepId: one.stepId }, one.animalId)
          : one
      );
      continue;
    }
    if (!("instanceId" in entry.body) || entry.body.instanceId !== work.id) {
      continue;
    }
    if (entry.kind === "instance_claim" && state === "due") {
      state = "in_progress";
    }
    if (entry.kind === "instance_complete") {
      state = "completed";
    }
    if (entry.kind === "step_completion") {
      const { animalTag, stepId } = entry.body;
      const animal = animalTag
        ? work.animals.find((one) => one.tagNumber === animalTag)
        : null;
      // Of an animal no longer in the Pen there is no tile to show it on.
      if (animal === undefined) {
        continue;
      }
      const animalId = animal?.id ?? null;
      const answered = completions.some(
        (one) => one.stepId === stepId && one.animalId === animalId
      );
      if (!answered) {
        completions.push(completionShown(entry.id, entry.body, animalId));
      }
    }
  }
  return { ...work, state, completions } as unknown as One;
};

/** How a piece of work is asked for, wherever it is: the farm's answer with what this phone still holds over it. */
export const workAsItStands = (id: string) => {
  const asked = orpc.work.get.queryOptions({ input: { id } });
  return {
    ...asked,
    queryFn: async (context: { signal: AbortSignal }): Promise<Work> => {
      const work = await orpc.work.get.call({ id }, { signal: context.signal });
      // Read after the farm has answered: what was recorded while it was being asked is in there too.
      return withWhatIsWaiting(work, (await phoneOutbox()?.pending()) ?? []);
    },
  };
};
