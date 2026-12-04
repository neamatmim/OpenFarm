/** How many Categories are offered as those the farm writes under most. */
const OFTEN = 5;

interface Ordered {
  direction: string;
  /** Missing from an answer kept from before the farm counted them. */
  timesLately?: number | undefined;
}

/**
 * The Categories money one way may be entered under, those the farm writes under most first and apart — a wage every month is
 * not hunted for among twenty — and the rest in the order they were given.
 */
export const categoriesFor = <T extends Ordered>(
  categories: readonly T[],
  direction: "in" | "out"
): { often: T[]; rest: T[] } => {
  const all = categories.filter((one) => one.direction === direction);
  const often = all
    .filter((one) => (one.timesLately ?? 0) > 0)
    .toSorted((a, b) => (b.timesLately ?? 0) - (a.timesLately ?? 0))
    .slice(0, OFTEN);
  return { often, rest: all.filter((one) => !often.includes(one)) };
};
