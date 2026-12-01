import { roundMoney } from "./money";

/** Whose money: a Venture's id, or the empty string for the Farm's own purse. */
export type PurseKey = string;

/** The Farm's own purse, as a {@link PurseKey}. */
export const THE_FARMS_PURSE_KEY: PurseKey = "";

/** One purse on an outing: the animals it bought there, and whether its Float went on it. */
export interface PurseOnAnOuting {
  purse: PurseKey;
  heads: number;
  floated: boolean;
}

const inPaisa = (money: number): number => Math.round(money * 100);

/**
 * What each purse on an outing pays of what the outing cost beyond the animals — the broker, the lorry, keeping the
 * men — split by head across every animal it brought home, as the cost of each animal already is (ADR 0038). An
 * outing that brought nobody home is split evenly between the purses whose Float went on it, and is the Farm's where
 * none did. Rounded to the paisa, the remainder going to the largest fractions, so the shares add up to the cost.
 * Purses with no share are left out; the order is the Farm first, then by id, so the same outing always books the same.
 */
export const outingCostByPurse = (
  costMoney: number,
  purses: readonly PurseOnAnOuting[]
): { purse: PurseKey; amountMoney: number }[] => {
  const carrying = purses.filter((one) => one.heads > 0);
  let weights: { purse: PurseKey; weight: number }[] = carrying.map((one) => ({
    purse: one.purse,
    weight: one.heads,
  }));
  if (weights.length === 0) {
    const floated = purses.filter((one) => one.floated);
    weights =
      floated.length === 0
        ? [{ purse: THE_FARMS_PURSE_KEY, weight: 1 }]
        : floated.map((one) => ({ purse: one.purse, weight: 1 }));
  }
  const merged = new Map<PurseKey, number>();
  for (const one of weights) {
    merged.set(one.purse, (merged.get(one.purse) ?? 0) + one.weight);
  }
  const ordered = [...merged.entries()].toSorted(([a], [b]) =>
    a.localeCompare(b)
  );
  const total = ordered.reduce((sum, [, weight]) => sum + weight, 0);
  const paisa = inPaisa(costMoney);
  const exact = ordered.map(([purse, weight]) => ({
    purse,
    raw: (paisa * weight) / total,
  }));
  const floored = exact.map((one) => ({ ...one, paisa: Math.floor(one.raw) }));
  let left = paisa - floored.reduce((sum, one) => sum + one.paisa, 0);
  const byFraction = floored
    .map((one, index) => ({ index, fraction: one.raw - one.paisa }))
    .toSorted((a, b) => b.fraction - a.fraction || a.index - b.index);
  for (const { index } of byFraction) {
    if (left <= 0) {
      break;
    }
    const one = floored[index];
    if (one) {
      one.paisa += 1;
      left -= 1;
    }
  }
  return floored
    .filter((one) => one.paisa > 0)
    .map((one) => ({ purse: one.purse, amountMoney: one.paisa / 100 }));
};

/** One purse's Float on an outing, as it is counted home: what went, what it bought there, and what came back already. */
export interface FloatToCount {
  purse: PurseKey;
  handedMoney: number;
  /** Its animals, their Market Toll and its share of what the outing cost. */
  boughtMoney: number;
  backMoney: number;
}

/** What counting an outing home once comes to, before anything is written. */
export interface OutingCount {
  /** What each purse's Float has to come back: what went, less what it bought and what came back already. */
  parts: { purse: PurseKey; backMoney: number }[];
  /** What the cash counted is over (negative) or short (positive) of every part added up. */
  gapMoney: number;
  /** The purses that bought more than their own Float held: the rest was another purse's money. */
  overspent: { purse: PurseKey; overMoney: number }[];
}

/**
 * Counts an outing's cash home once for every purse whose Float went on it (ADR 0038): each Float should bring back
 * what it was given less what it bought — its animals, their Market Toll and its share of the outing's cost — and the
 * cash counted must be all of those added up, to the paisa. A Float that bought more than it was given was paid for
 * out of somebody else's Float in the same pocket, and is said, never quietly netted off.
 */
export const outingCountOf = (
  floats: readonly FloatToCount[],
  cashBackMoney: number
): OutingCount => {
  const parts = floats.map((one) => ({
    purse: one.purse,
    backMoney: roundMoney(one.handedMoney - one.boughtMoney - one.backMoney),
  }));
  const due = parts.reduce((sum, one) => sum + one.backMoney, 0);
  return {
    parts,
    gapMoney: roundMoney(due - cashBackMoney),
    overspent: parts
      .filter((one) => one.backMoney < 0)
      .map((one) => ({ purse: one.purse, overMoney: -one.backMoney })),
  };
};
