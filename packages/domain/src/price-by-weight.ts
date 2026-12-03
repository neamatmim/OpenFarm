import type { PriceRange } from "./animal-price";

/** From this weight up to the next band's, another price a kilo. */
export interface PriceBand extends PriceRange {
  fromKg: number;
}

/**
 * What a kilo of live weight fetches, low and high, and — where a heavy animal's kilo fetches another price than a light
 * one's — the weights from which it is another. Its own low and high are those of an animal under the lightest band, and
 * of every animal where there are none. The farm's **Market Price** is one; what a **Venture Plan** sells at is another.
 */
export interface PriceByWeight extends PriceRange {
  bands: readonly PriceBand[];
}

/** The most weights a price may change at: a market has a handful of sizes, not a price list. */
export const MOST_PRICE_BANDS = 8;

/** The band an animal's weight falls in: the heaviest she has reached, or nothing while she is under them all. */
export const bandAtWeight = <Band extends { fromKg: number }>(
  bands: readonly Band[],
  kg: number
): Band | null => {
  let reached: Band | null = null;
  for (const band of bands) {
    if (
      band.fromKg <= kg &&
      (reached === null || reached.fromKg < band.fromKg)
    ) {
      reached = band;
    }
  }
  return reached;
};

const rangeAt = (price: PriceByWeight, kg: number): PriceRange => {
  const { lowMoneyPerKg, highMoneyPerKg } =
    bandAtWeight(price.bands, kg) ?? price;
  return { lowMoneyPerKg, highMoneyPerKg };
};

/** What a kilo of an animal this heavy fetches. Nothing while no price is set, or while one set by weight is asked about
 *  an animal nobody has weighed. */
export const rangeAtWeight = (
  price: PriceByWeight | null,
  kg: number | null
): PriceRange | null =>
  price === null || (kg === null && price.bands.length > 0)
    ? null
    : rangeAt(price, kg ?? 0);

/** Some animals and what each weighs when they are sold. */
export interface ToSell {
  animals: number;
  kgEach: number;
}

/** What some animals weigh between them. */
export const kgOf = (herd: readonly ToSell[]): number =>
  herd.reduce((sum, one) => sum + one.animals * one.kgEach, 0);

/** What some animals fetch at each end of a price, each at the one for her own weight. Not rounded: the sum it goes into
 *  is. */
export const fetchedBy = (
  herd: readonly ToSell[],
  price: PriceByWeight
): { lowMoney: number; highMoney: number } => {
  let lowMoney = 0;
  let highMoney = 0;
  for (const one of herd) {
    const kg = one.animals * one.kgEach;
    const { lowMoneyPerKg, highMoneyPerKg } = rangeAt(price, one.kgEach);
    lowMoney += kg * lowMoneyPerKg;
    highMoney += kg * highMoneyPerKg;
  }
  return { lowMoney, highMoney };
};
