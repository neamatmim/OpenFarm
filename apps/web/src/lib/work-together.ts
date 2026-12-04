/** As much of a piece of work as tells whether it goes with others. */
interface AlikeWork {
  id: string;
  definitionId: string;
  penId: string | null;
  animalId: string | null;
  dueAt: Date | string;
  /** Work somebody has begun stands on its own: it is what they come back to, and is not looked for inside a card. */
  state: string;
}

/** Fewer than this of one kind are as easily read apart. */
const FEWEST_TOGETHER = 3;

/** What makes two pieces of work one round: the same procedure due at one time, for animals of one Pen or for Pens. The whole
 *  farm's work is nobody's round. */
const kindOf = (work: AlikeWork): string | null => {
  if (work.penId === null || work.state !== "due") {
    return null;
  }
  const at = new Date(work.dueAt).getTime();
  return work.animalId === null
    ? [work.definitionId, "pens", at].join("|")
    : [work.definitionId, work.penId, at].join("|");
};

/**
 * The day's work with the same job over and over put together: fifteen bulls out of quarantine, or the morning feed of six
 * Pens, are one thing to do and several to record, not as many cards. Each run stands where its first did, and everything else
 * is on its own as it was.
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
