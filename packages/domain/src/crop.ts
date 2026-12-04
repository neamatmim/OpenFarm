import { roundMoney } from "./money";

// What a **Crop** came to (ADR 0044): what was cut, at the farm's own price for its fodder, what it sold for above that, and
// what was taken for it straight off the field, less what it cost.

/** One cut of it brought into the store: its worth at the Fodder Price, or nothing where the feed had none. */
export interface CropCut {
  feedItemId: string;
  quantity: number;
  worthMoney: number | null;
}

/** Feed of it sold out of the store. */
export interface CropSold {
  feedItemId: string;
  quantity: number;
  worthMoney: number;
}

/** One feed a Crop gave. */
export interface CropFeed {
  feedItemId: string;
  cutQuantity: number;
  /** Cut before the feed had a Fodder Price, and so worth nothing in the books yet. */
  unpricedQuantity: number;
  /** What was cut came to at the Fodder Price, the sold of it included. */
  cutWorthMoney: number;
  soldQuantity: number;
  soldMoney: number;
  /** What the sold of it fetched over what the same quantity was cut at; below nothing where it went for less. */
  soldOverMoney: number;
}

export interface CropResult {
  feeds: CropFeed[];
  cutWorthMoney: number;
  soldOverMoney: number;
  takingsMoney: number;
  /** All it gave. */
  gaveMoney: number;
  costMoney: number;
  /** What it gave less what it cost. */
  resultMoney: number;
  /** What one unit of it cost to grow: only where it gave one feed, since what straw and grain cost apart nobody can say. */
  costPerUnitMoney: number | null;
}

const ofOneFeed = (
  feedItemId: string,
  cuts: readonly CropCut[],
  sold: readonly CropSold[]
): CropFeed => {
  let cutQuantity = 0;
  let unpricedQuantity = 0;
  let cutWorthMoney = 0;
  for (const cut of cuts) {
    cutQuantity += cut.quantity;
    if (cut.worthMoney === null) {
      unpricedQuantity += cut.quantity;
    } else {
      cutWorthMoney += cut.worthMoney;
    }
  }
  let soldQuantity = 0;
  let soldMoney = 0;
  for (const one of sold) {
    soldQuantity += one.quantity;
    soldMoney += one.worthMoney;
  }
  // Over the whole of what was cut, so what was cut unpriced and then sold is worth all it fetched, and once only.
  const each = cutQuantity > 0 ? cutWorthMoney / cutQuantity : 0;
  return {
    feedItemId,
    cutQuantity: Math.round(cutQuantity * 10) / 10,
    unpricedQuantity: Math.round(unpricedQuantity * 10) / 10,
    cutWorthMoney: roundMoney(cutWorthMoney),
    soldQuantity: Math.round(soldQuantity * 10) / 10,
    soldMoney: roundMoney(soldMoney),
    soldOverMoney: roundMoney(soldMoney - each * soldQuantity),
  };
};

const sumOf = (figures: readonly number[]): number => {
  let sum = 0;
  for (const one of figures) {
    sum += one;
  }
  return roundMoney(sum);
};

/** What a Crop came to, from every record said to be its. */
export const cropResultOf = (crop: {
  cuts: readonly CropCut[];
  sold: readonly CropSold[];
  /** Money taken for it that was never in the store: a field of grass sold standing. */
  takings: readonly number[];
  costs: readonly number[];
}): CropResult => {
  const feeds = [
    ...new Set([...crop.cuts, ...crop.sold].map((one) => one.feedItemId)),
  ].map((id) =>
    ofOneFeed(
      id,
      crop.cuts.filter((one) => one.feedItemId === id),
      crop.sold.filter((one) => one.feedItemId === id)
    )
  );
  const cutWorthMoney = sumOf(feeds.map((one) => one.cutWorthMoney));
  const soldOverMoney = sumOf(feeds.map((one) => one.soldOverMoney));
  const takingsMoney = sumOf(crop.takings);
  const costMoney = sumOf(crop.costs);
  const gaveMoney = sumOf([cutWorthMoney, soldOverMoney, takingsMoney]);
  const [only] = feeds;
  return {
    feeds,
    cutWorthMoney,
    soldOverMoney,
    takingsMoney,
    gaveMoney,
    costMoney,
    resultMoney: roundMoney(gaveMoney - costMoney),
    costPerUnitMoney:
      feeds.length === 1 && only && only.cutQuantity > 0
        ? roundMoney(costMoney / only.cutQuantity)
        : null,
  };
};
