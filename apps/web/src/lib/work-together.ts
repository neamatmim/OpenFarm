/** As much of a piece of work as tells whether it goes with others. */
interface AlikeWork {
  id: string;
  definitionId: string;
  penId: string | null;
  animalId: string | null;
  dueAt: Date | string;
}

/** Fewer than this of one kind are as easily read apart. */
const FEWEST_TOGETHER = 3;

const kindOf = (work: AlikeWork): string | null =>
  work.animalId === null
    ? null
    : [work.definitionId, work.penId, new Date(work.dueAt).getTime()].join("|");

/**
 * The day's work with the same job for one animal after another in one Pen, due at one time, put together: fifteen bulls out of
 * quarantine are one thing to do and fifteen to record, not fifteen cards. Each run stands where its first did, and everything
 * else is on its own as it was.
 */
export const workTogether = <T extends AlikeWork>(
  work: readonly T[]
): T[][] => {
  const runs = new Map<string, T[]>();
  for (const one of work) {
    const kind = kindOf(one);
    if (kind !== null) {
      runs.set(kind, [...(runs.get(kind) ?? []), one]);
    }
  }
  const shown: T[][] = [];
  for (const one of work) {
    const kind = kindOf(one);
    const run = kind === null ? [] : (runs.get(kind) ?? []);
    if (run.length < FEWEST_TOGETHER) {
      shown.push([one]);
    } else if (run[0] === one) {
      shown.push(run);
    }
  }
  return shown;
};
