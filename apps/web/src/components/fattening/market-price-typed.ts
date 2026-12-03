import type { MarketPriceBand, PriceRange } from "@OpenFarm/domain";

import { aFigure, figureOf } from "@/lib/typed-figure";

/** One price a kilo as the sheet holds it while it is typed: its low and high, and the weight it starts from — empty for
 *  the first, which is the price of every weight the others leave. */
export interface TypedPrice {
  key: number;
  from: string;
  low: string;
  high: string;
}

let nextKey = 0;

/** A price with nothing typed yet. */
export const blankPrice = (): TypedPrice => {
  nextKey += 1;
  return { key: nextKey, from: "", low: "", high: "" };
};

/** A price as it stands, ready to be changed; nothing typed where none is set. */
export const typedFrom = (
  said: (PriceRange & { fromKg?: number }) | null
): TypedPrice =>
  said
    ? {
        ...blankPrice(),
        from: said.fromKg === undefined ? "" : String(said.fromKg),
        low: String(said.lowMoneyPerKg),
        high: String(said.highMoneyPerKg),
      }
    : blankPrice();

/** What is wrong with a price as typed: its low above its high. Nothing while either is still to come. */
export const wrongWith = (
  price: TypedPrice
): "projection.lowAboveHigh" | null => {
  const low = figureOf(price.low);
  const high = figureOf(price.high);
  return low !== null && high !== null && low > high
    ? "projection.lowAboveHigh"
    : null;
};

/** The weights typed and their prices, lightest first, as the farm is sent them: nothing while any figure is missing or
 *  wrong, or two start at one weight, which is said. */
export const bandsFrom = (
  typed: readonly TypedPrice[]
): { bands: MarketPriceBand[] | null; twice: boolean } => {
  const bands = typed.flatMap((one): MarketPriceBand[] => {
    const fromKg = figureOf(one.from);
    const lowMoneyPerKg = figureOf(one.low);
    const highMoneyPerKg = figureOf(one.high);
    return aFigure(fromKg) &&
      aFigure(lowMoneyPerKg) &&
      aFigure(highMoneyPerKg) &&
      wrongWith(one) === null
      ? [{ fromKg, lowMoneyPerKg, highMoneyPerKg }]
      : [];
  });
  const starts = typed
    .map((one) => figureOf(one.from))
    .filter((kg) => kg !== null);
  const twice = new Set(starts).size < starts.length;
  return {
    bands:
      twice || bands.length < typed.length
        ? null
        : bands.toSorted((a, b) => a.fromKg - b.fromKg),
    twice,
  };
};
