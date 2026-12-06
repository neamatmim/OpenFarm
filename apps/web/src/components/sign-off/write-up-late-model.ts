import { NOT_IN_THE_PAPER } from "@OpenFarm/domain";

// Work written up late (the Owner, 2026-12-06), as the sheet holds it while it is typed: what each piece of work says,
// and what is said once for all of them, turned into the answers the farm takes.

/** One Evidence slot as the sheet reads it. */
export interface SlotSaid {
  type: string;
  required: boolean;
  choices?: readonly { value: string }[];
}

/** One Step as the sheet reads it. */
export interface StepSaid {
  id: string;
  repeatPerAnimal: boolean;
  evidence: readonly SlotSaid[];
  skipReasons: readonly { bn: string }[];
  effect: string | null;
}

/** One piece of work as the sheet reads it. */
export interface WorkSaid {
  id: string;
  done: readonly { stepId: string; animalId: string | null }[];
  owed: readonly { id: string; tagNumber: string }[];
  feed: {
    lines: readonly { feedItemId: string; targetKg: number }[];
  } | null;
}

/**
 * Where a Step is answered on the sheet: once for every piece of work (a tick, a choice), on each piece's own line (the
 * feed it was given, a figure, a word), or for each animal on it.
 */
export type StepPlace = "shared" | "row" | "animal";

export const placeOf = (step: StepSaid): StepPlace => {
  if (step.repeatPerAnimal) {
    return "animal";
  }
  return step.evidence.some(
    (slot) => slot.type === "number" || slot.type === "note"
  )
    ? "row"
    : "shared";
};

/** What one piece of work says as it is typed. */
export interface Typed {
  /** Written now, or left for another day. */
  on: boolean;
  /** Each Feed Item's kilos, as typed. */
  feed: Record<string, string>;
  /** Each Step answered on the line, each slot as typed. */
  row: Record<string, string[]>;
  /** Each per-animal Step, each animal's answer as typed: nothing for one the paper does not have. */
  animals: Record<string, Record<string, string>>;
}

/** What is said once for every piece of work. */
export interface Shared {
  /** Each Step answered once, each slot as typed. */
  steps: Record<string, string[]>;
  /** Each per-animal Step: the reason an animal left empty is passed with. */
  skipWith: Record<string, string>;
}

/** A Step's slot typed as the farm takes it: a tick, a figure, or words. */
const valueOf = (slot: SlotSaid, typed: string | undefined) => {
  if (slot.type === "tick") {
    return typed === "true";
  }
  if (slot.type === "number") {
    return Number(typed ?? "");
  }
  return typed ?? "";
};

/** What a Step answered once for all says, slot by slot: a tick ticked, the first choice, unless typed otherwise. */
export const sharedDefault = (step: StepSaid): string[] =>
  step.evidence.map((slot) => {
    if (slot.type === "tick") {
      return "true";
    }
    return slot.type === "choice" ? (slot.choices?.[0]?.value ?? "") : "";
  });

/** A figure as it starts on the sheet: the Ration's own for that session, to a tenth. */
export const kgSaid = (kg: number) => String(Math.round(kg * 10) / 10);

/** A piece of work as it starts: on, fed as its Ration owed, each animal ticked where a tick is asked. */
export const typedAtFirst = (
  steps: readonly StepSaid[],
  work: WorkSaid
): Typed => ({
  on: true,
  feed: Object.fromEntries(
    (work.feed?.lines ?? []).map((line) => [
      line.feedItemId,
      kgSaid(line.targetKg),
    ])
  ),
  row: {},
  animals: Object.fromEntries(
    steps
      .filter((step) => placeOf(step) === "animal")
      .map((step) => [
        step.id,
        Object.fromEntries(
          work.owed.map((beast) => [
            beast.id,
            step.evidence[0]?.type === "tick" ? "true" : "",
          ])
        ),
      ])
  ),
});

const doneOnce = (work: WorkSaid, stepId: string) =>
  work.done.some((one) => one.stepId === stepId && one.animalId === null);

const filled = (value: string | undefined) => (value ?? "").trim() !== "";

/** Whether a figure typed is one: nought or more. */
const isFigure = (value: string | undefined) =>
  filled(value) && Number.isFinite(Number(value)) && Number(value) >= 0;

/** Whether a piece of work typed can be sent: every slot it must answer on its own line answered, each kilo a figure. */
export const isWhole = (
  steps: readonly StepSaid[],
  work: WorkSaid,
  typed: Typed
): boolean =>
  steps.every((step) => {
    if (doneOnce(work, step.id)) {
      return true;
    }
    if (step.effect === "feeding") {
      return Object.values(typed.feed).every(isFigure);
    }
    if (placeOf(step) !== "row") {
      return true;
    }
    return step.evidence.every((slot, index) => {
      const value = typed.row[step.id]?.[index];
      if (slot.type === "number") {
        return slot.required
          ? isFigure(value)
          : !filled(value) || isFigure(value);
      }
      return !slot.required || filled(value);
    });
  });

/** Whether what is said once for all is whole: each slot it must answer answered. */
export const isSharedWhole = (steps: readonly StepSaid[], shared: Shared) =>
  steps
    .filter((step) => placeOf(step) === "shared")
    .every((step) =>
      step.evidence.every(
        (slot, index) =>
          !slot.required ||
          (slot.type === "tick"
            ? (shared.steps[step.id] ?? sharedDefault(step))[index] === "true"
            : filled((shared.steps[step.id] ?? sharedDefault(step))[index]))
      )
    );

/** The reason an animal the paper leaves empty is passed with: the farm's own word, unless another is chosen. */
export const skipReasonOf = (shared: Shared, stepId: string) =>
  shared.skipWith[stepId] ?? NOT_IN_THE_PAPER.bn;

/** One Step's answer as the farm takes it. */
export interface LateAnswer {
  stepId: string;
  animalTag?: string;
  evidence: (boolean | number | string)[];
  skipReason?: string;
  feeding?: { feedItemId: string; givenKg: number }[];
}

/** One animal's answer to a per-animal Step: what was typed, or passed as the paper does not have her. */
const animalAnswer = (
  step: StepSaid,
  beast: { id: string; tagNumber: string },
  typed: string | undefined,
  skipReason: string
): LateAnswer => {
  const [slot] = step.evidence;
  const answered = slot?.type === "tick" ? typed === "true" : filled(typed);
  return answered && slot
    ? {
        stepId: step.id,
        animalTag: beast.tagNumber,
        evidence: [valueOf(slot, typed)],
      }
    : {
        stepId: step.id,
        animalTag: beast.tagNumber,
        evidence: [],
        skipReason,
      };
};

/** Every answer one piece of work sends: each Step not already written, as the sheet says it. */
export const answersOf = (
  steps: readonly StepSaid[],
  work: WorkSaid,
  typed: Typed,
  shared: Shared
): LateAnswer[] =>
  steps.flatMap((step): LateAnswer[] => {
    const place = placeOf(step);
    if (place === "animal") {
      const done = new Set(
        work.done
          .filter((one) => one.stepId === step.id)
          .map((one) => one.animalId)
      );
      return work.owed
        .filter((beast) => !done.has(beast.id))
        .map((beast) =>
          animalAnswer(
            step,
            beast,
            typed.animals[step.id]?.[beast.id],
            skipReasonOf(shared, step.id)
          )
        );
    }
    if (doneOnce(work, step.id)) {
      return [];
    }
    const said =
      place === "row"
        ? (typed.row[step.id] ?? [])
        : (shared.steps[step.id] ?? sharedDefault(step));
    const answer: LateAnswer = {
      stepId: step.id,
      evidence: step.evidence.map((slot, index) => valueOf(slot, said[index])),
    };
    return [
      step.effect === "feeding"
        ? {
            ...answer,
            feeding: Object.entries(typed.feed).map(([feedItemId, kg]) => ({
              feedItemId,
              givenKg: Number(kg),
            })),
          }
        : answer,
    ];
  });

/**
 * A total given over several sessions, shared as each session's own Ration owed — more where more stood — to a tenth,
 * the last taking what rounding left so they add up to what was typed. Evenly where nothing was owed at all.
 */
export const spreadTotal = (
  total: number,
  owed: readonly number[]
): number[] => {
  if (owed.length === 0) {
    return [];
  }
  const sum = owed.reduce((all, one) => all + one, 0);
  const weights = sum > 0 ? owed : owed.map(() => 1);
  const weightSum = sum > 0 ? sum : owed.length;
  const tenths = Math.round(total * 10);
  const shares = weights.map((one) => Math.floor((tenths * one) / weightSum));
  const left = tenths - shares.reduce((all, one) => all + one, 0);
  shares[shares.length - 1] = (shares.at(-1) ?? 0) + left;
  return shares.map((one) => one / 10);
};
