import { roundMoney } from "./money";

// What a **Crop** came to (ADR 0044): what was cut, at the farm's own price for its fodder, what it sold for above that, and
// what was taken for it straight off the field, less what it cost.

/** One cut of it brought into the store: its worth at the Fodder Price, or nothing where the feed had none. */
export interface CropCut {
  feedItemId: string;
  quantity: number;
  worthMoney: number | null;
  /** The farm day it came in. */
  cutOn: string;
}

/** Feed of it sold out of the store. */
export interface CropSold {
  feedItemId: string;
  quantity: number;
  worthMoney: number;
  /** The farm day it was sold. */
  soldOn: string;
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

/**
 * What a unit of a feed a Crop gave was worth as it was cut, over its cuts up to the day it was sold: what was cut unpriced
 * and then sold is worth all it fetched, and once only. A cut that came in later is no part of it, or the next month's
 * cutting would change what this month's sale came to, in a month that may be closed.
 */
export const cutWorthEach = (
  cuts: readonly CropCut[],
  soldOn: string
): number => {
  const by = cuts.filter((one) => one.cutOn <= soldOn);
  let quantity = 0;
  let worth = 0;
  // Said to be sold before any of it was cut: its cuts are all there is to read it by.
  for (const cut of by.length > 0 ? by : cuts) {
    quantity += cut.quantity;
    worth += cut.worthMoney ?? 0;
  }
  return quantity > 0 ? worth / quantity : 0;
};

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
  let soldAsCutMoney = 0;
  for (const one of sold) {
    soldQuantity += one.quantity;
    soldMoney += one.worthMoney;
    soldAsCutMoney += cutWorthEach(cuts, one.soldOn) * one.quantity;
  }
  return {
    feedItemId,
    cutQuantity: Math.round(cutQuantity * 10) / 10,
    unpricedQuantity: Math.round(unpricedQuantity * 10) / 10,
    cutWorthMoney: roundMoney(cutWorthMoney),
    soldQuantity: Math.round(soldQuantity * 10) / 10,
    soldMoney: roundMoney(soldMoney),
    soldOverMoney: roundMoney(soldMoney - soldAsCutMoney),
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

/** What one record gave the Crops, as a stretch of days adds them up. */
export interface CropGave {
  /** A cut, at the Fodder Price. */
  cutWorthMoney: number;
  /** Feed of it sold out of the store: all it fetched, and what that was over its worth as it was cut. */
  soldMoney: number;
  soldOverMoney: number;
  /** Taken for it straight off the field. */
  takingsMoney: number;
}

/** What the Crops came to over a stretch (ADR 0045): what they gave in it, less what was spent on them in it. */
export interface CropsOver extends CropGave {
  /** What came from outside the farm: feed sold, and what was taken straight off the field. */
  broughtInMoney: number;
  /** All they gave: the cuts at the Fodder Price, what was sold over it, and what was taken off the field. */
  gaveMoney: number;
  costMoney: number;
  resultMoney: number;
}

/** What all the Crops together came to over a stretch, from what each record of theirs gave or cost in it. */
export const cropsOver = (
  gave: readonly CropGave[],
  costs: readonly number[]
): CropsOver => {
  const cutWorthMoney = sumOf(gave.map((one) => one.cutWorthMoney));
  const soldMoney = sumOf(gave.map((one) => one.soldMoney));
  const soldOverMoney = sumOf(gave.map((one) => one.soldOverMoney));
  const takingsMoney = sumOf(gave.map((one) => one.takingsMoney));
  const costMoney = sumOf(costs);
  const gaveMoney = sumOf([cutWorthMoney, soldOverMoney, takingsMoney]);
  return {
    cutWorthMoney,
    soldMoney,
    soldOverMoney,
    takingsMoney,
    broughtInMoney: sumOf([soldMoney, takingsMoney]),
    gaveMoney,
    costMoney,
    resultMoney: roundMoney(gaveMoney - costMoney),
  };
};

/** Whether the Crops gave or cost anything in a stretch: where they did neither, nothing is said of them. */
export const cropsDidAnything = (
  crops: Pick<CropsOver, "gaveMoney" | "costMoney"> | undefined
): boolean =>
  crops !== undefined && (crops.gaveMoney !== 0 || crops.costMoney !== 0);
