import type { PriceBand, PriceByWeight, PriceRange } from "@OpenFarm/domain";

import { aFigure, figureOf } from "@/lib/typed-figure";

/** One price a kilo as the sheet holds it while it is typed: its low and high, and the weight it starts from — empty for
 *  the first, which is the price of every weight the others leave. */
export interface TypedPrice {
  key: number;
  from: string;
  low: string;
  high: string;
}

/** A price by weight as a sheet holds it: the one under the lightest weight, or of every animal, and the others. */
export interface TypedPrices {
  first: TypedPrice;
  bands: TypedPrice[];
}

let nextKey = 0;

/** A price with nothing typed yet. */
export const blankPrice = (): TypedPrice => {
  nextKey += 1;
  return { key: nextKey, from: "", low: "", high: "" };
};

/** One price as it stands, ready to be changed; nothing typed where none is set. */
const typedFrom = (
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

/** A price by weight as it stands, ready to be changed; nothing typed where none is set. */
export const typedPricesFrom = (said: PriceByWeight | null): TypedPrices => ({
  first: typedFrom(said),
  bands: (said?.bands ?? []).map(typedFrom),
});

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

const rangeFrom = (price: TypedPrice): PriceRange | null => {
  const lowMoneyPerKg = figureOf(price.low);
  const highMoneyPerKg = figureOf(price.high);
  return aFigure(lowMoneyPerKg) &&
    aFigure(highMoneyPerKg) &&
    wrongWith(price) === null
    ? { lowMoneyPerKg, highMoneyPerKg }
    : null;
};

/** The weights typed so far, lightest first, whatever order they were added in. */
export const startsOf = ({ bands }: TypedPrices): number[] =>
  bands
    .map((band) => figureOf(band.from))
    .filter((kg) => aFigure(kg))
    .toSorted((a, b) => a - b);

/** Whether two of the prices typed start from one weight. */
export const startsTwice = (typed: TypedPrices): boolean => {
  const starts = startsOf(typed);
  return new Set(starts).size < starts.length;
};

/** The price as the farm is sent it, its weights lightest first: nothing while any figure is missing or wrong, or two
 *  start at one weight. */
export const priceFrom = (typed: TypedPrices): PriceByWeight | null => {
  const first = rangeFrom(typed.first);
  const bands = typed.bands.flatMap((one): PriceBand[] => {
    const fromKg = figureOf(one.from);
    const range = rangeFrom(one);
    return aFigure(fromKg) && range ? [{ fromKg, ...range }] : [];
  });
  return first === null ||
    bands.length < typed.bands.length ||
    startsTwice(typed)
    ? null
    : { ...first, bands: bands.toSorted((a, b) => a.fromKg - b.fromKg) };
};
