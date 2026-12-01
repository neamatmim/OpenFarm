import type { BoughtIn, LostEarly } from "./early-losses";
import { lostEarlyOf, nameKey } from "./early-losses";

/**
 * Where the farm's animals come from, compared: for each seller and each livestock market the farm buys from, how
 * many it bought, what they cost a kilo coming off the lorry, how they have grown since, and how many were lost or fell
 * ill in their first thirty days. Most of the farm's animals come from a few sellers and a few livestock markets (the
 * Owner, 2026-12-01); this says which of them are worth going back to. Read for the Owner, never written on an animal.
 */

/** One animal the farm bought, with what she cost and what she has put on since. */
export interface BoughtFromAnimal extends BoughtIn {
  /** What the farm paid for her, without the livestock market's toll: the seller's price. */
  priceMoney: number;
  /** What she weighed coming off the lorry. */
  arrivalKg: number;
  /** Her gain a day from the end of her settling in to her last reading, where the scale has two far enough apart. */
  dailyGainKg: number | null;
}

/** One seller's, or one livestock market's, animals, compared. */
export interface BoughtFromRow {
  name: string;
  bought: number;
  /** When the last of them came. */
  lastArrivedAt: Date;
  /** What they cost a kilo coming off the lorry, all of them together. */
  moneyPerKg: number | null;
  /** The middle one's gain a day, of those the scale has measured; nothing while none has been. */
  dailyGainKg: number | null;
  /** How many of them the daily gain is said from. */
  gainAnimals: number;
  died: number;
  culled: number;
  diagnosed: number;
  weighedShort: number;
}

const middleOf = (sorted: readonly number[]): number | null => {
  if (sorted.length === 0) {
    return null;
  }
  const half = Math.floor(sorted.length / 2);
  const upper = sorted[half] ?? 0;
  return sorted.length % 2 === 1
    ? upper
    : ((sorted[half - 1] ?? upper) + upper) / 2;
};

const rowsBy = (
  bought: readonly BoughtFromAnimal[],
  nameOf: (one: BoughtFromAnimal) => string | null,
  lost: (one: BoughtIn) => LostEarly
): BoughtFromRow[] => {
  const groups = new Map<string, { name: string; all: BoughtFromAnimal[] }>();
  for (const one of bought) {
    const name = nameOf(one)?.trim();
    if (!name) {
      continue;
    }
    const key = nameKey(name);
    const group = groups.get(key) ?? { name, all: [] };
    group.all.push(one);
    groups.set(key, group);
  }
  return [...groups.values()]
    .map(({ name, all }) => {
      const kg = all.reduce((sum, one) => sum + one.arrivalKg, 0);
      const paid = all.reduce((sum, one) => sum + one.priceMoney, 0);
      const gains = all
        .flatMap((one) => (one.dailyGainKg === null ? [] : [one.dailyGainKg]))
        .toSorted((a, b) => a - b);
      const middle = middleOf(gains);
      const losses = all.map((one) => lost(one));
      const many = (said: keyof LostEarly) =>
        losses.filter((one) => one[said]).length;
      return {
        name,
        bought: all.length,
        lastArrivedAt: new Date(
          Math.max(...all.map((one) => one.arrivedAt.getTime()))
        ),
        moneyPerKg: kg > 0 ? Math.round((paid / kg) * 100) / 100 : null,
        dailyGainKg: middle === null ? null : Math.round(middle * 100) / 100,
        gainAnimals: gains.length,
        died: many("died"),
        culled: many("culled"),
        diagnosed: many("diagnosed"),
        weighedShort: many("weighedShort"),
      };
    })
    .toSorted(
      (a, b) =>
        b.bought - a.bought ||
        b.lastArrivedAt.getTime() - a.lastArrivedAt.getTime() ||
        a.name.localeCompare(b.name)
    );
};

/**
 * The animals bought in `from`–`until`, by seller and by livestock market, the most bought from first. Every seller
 * and livestock market is named, lost anything or not, so the good ones stand beside the rest. Early losses are
 * counted as `earlyLosses` counts them.
 */
export const boughtFrom = (
  bought: readonly BoughtFromAnimal[],
  deaths: readonly { animalId: string; kind: "died" | "culled"; at: Date }[],
  diagnoses: readonly { animalId: string; at: Date }[],
  {
    from,
    until,
    shortPercent = 5,
  }: { from: Date; until: Date; shortPercent?: number }
): { bySeller: BoughtFromRow[]; byLivestockMarket: BoughtFromRow[] } => {
  const inTheStretch = bought.filter(
    (one) => one.arrivedAt >= from && one.arrivedAt < until
  );
  const lost = lostEarlyOf(deaths, diagnoses, shortPercent);
  return {
    bySeller: rowsBy(inTheStretch, (one) => one.seller, lost),
    byLivestockMarket: rowsBy(inTheStretch, (one) => one.livestockMarket, lost),
  };
};
