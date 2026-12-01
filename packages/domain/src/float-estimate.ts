import { nameAsCompared } from "./names";

/**
 * How much to send to the livestock market with an outing, worked out before the lorry goes (the Owner, 2026-12-01):
 * the animals meant to be bought, at what the farm's own recent buys there cost a kilo and weighed, their Market Toll,
 * what the outing will cost beyond them, and a cushion for a dear day — rounded up to a thousand. Only a suggestion: the
 * Owner types the Float, and whatever is not spent comes home and is counted.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** How far back the buys it is read from go: two months, as the Intake sheet's price check reads them. */
export const FLOAT_ESTIMATE_DAYS = 60;

/** The fewest buys at the outing's own livestock market it will read a price from; fewer, and it reads all the farm's. */
export const FEWEST_AT_THE_MARKET = 3;

/** The share added for a dearer day than the last ones, so the Manager is not left short at the market. */
export const FLOAT_CUSHION_SHARE = 0.1;

/** What a Float is rounded up to: notes the Owner can count out. */
const ROUNDED_TO = 1000;

/** One animal the farm bought: where, what she weighed and cost, and her toll. */
export interface RecentBuy {
  arrivedAt: Date;
  /** The livestock market as her outing wrote it; nothing for one bought at the farm gate. */
  livestockMarket: string | null;
  weightKg: number;
  priceMoney: number;
  marketTollMoney: number;
}

/** One outing the farm made: where, when, and what it cost beyond the animals. */
export interface RecentOuting {
  wentOn: Date;
  livestockMarket: string;
  costMoney: number;
}

/** What the estimate was read from, so the sheet can say it. */
export interface FloatEstimateBasis {
  /** The livestock market the prices were read from, or nothing where they are the farm's buys everywhere. */
  livestockMarket: string | null;
  /** How many buys the price, the weight and the toll are read from. */
  buys: number;
  moneyPerKg: number;
  /** The weight each animal is reckoned at: the one asked, else the middle of the buys read. */
  weightKg: number;
  tollPerHeadMoney: number;
  /** What the outing is reckoned to cost, and from what: its own written costs, or the average of recent outings. */
  outingMoney: number;
  outingFrom: "its_own" | "recent" | "none";
}

export interface FloatEstimate {
  animalsMoney: number;
  tollMoney: number;
  outingMoney: number;
  cushionMoney: number;
  /** All of it, rounded up to a thousand. */
  totalMoney: number;
  basis: FloatEstimateBasis;
}

const middleOf = (values: readonly number[]): number => {
  const sorted = values.toSorted((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  const upper = sorted[half] ?? 0;
  return sorted.length % 2 === 1
    ? upper
    : ((sorted[half - 1] ?? upper) + upper) / 2;
};

const atTheMarket =
  (market: string | null) => (one: { livestockMarket: string | null }) =>
    market !== null &&
    one.livestockMarket !== null &&
    nameAsCompared(one.livestockMarket) === nameAsCompared(market);

/** What the outing is reckoned to cost: its own costs once written, else the average of recent outings there or anywhere. */
const outingReckoned = (
  outings: readonly RecentOuting[],
  market: string | null,
  ownCostMoney: number
): { outingMoney: number; outingFrom: FloatEstimateBasis["outingFrom"] } => {
  if (ownCostMoney > 0) {
    return { outingMoney: ownCostMoney, outingFrom: "its_own" };
  }
  const there = outings.filter(atTheMarket(market));
  const read = there.length > 0 ? there : outings;
  if (read.length === 0) {
    return { outingMoney: 0, outingFrom: "none" };
  }
  return {
    outingMoney: Math.round(
      read.reduce((sum, one) => sum + one.costMoney, 0) / read.length
    ),
    outingFrom: "recent",
  };
};

/**
 * The Float suggested for `heads` animals on an outing to `market` (nothing for one not written up yet), read from the
 * farm's buys and outings of the last two months before `now`. Nothing where the farm has bought nothing lately to
 * read a price from, or no animal is meant to be bought.
 */
export const floatEstimateOf = (
  {
    heads,
    weightKg,
    market,
    outingCostMoney = 0,
    now,
  }: {
    heads: number;
    /** The weight each is meant to be, where the Owner said one. */
    weightKg?: number;
    market: string | null;
    /** What the chosen outing's own written costs come to, where it has any. */
    outingCostMoney?: number;
    now: Date;
  },
  buys: readonly RecentBuy[],
  outings: readonly RecentOuting[]
): FloatEstimate | null => {
  if (!(heads > 0)) {
    return null;
  }
  const since = now.getTime() - FLOAT_ESTIMATE_DAYS * DAY_MS;
  const recent = buys.filter(
    (one) => one.arrivedAt.getTime() >= since && one.weightKg > 0
  );
  const there = recent.filter(atTheMarket(market));
  const fromTheMarket = there.length >= FEWEST_AT_THE_MARKET;
  const read = fromTheMarket ? there : recent;
  if (read.length === 0) {
    return null;
  }
  const kg = read.reduce((sum, one) => sum + one.weightKg, 0);
  const paid = read.reduce((sum, one) => sum + one.priceMoney, 0);
  const moneyPerKg = paid / kg;
  const each =
    weightKg !== undefined && weightKg > 0
      ? weightKg
      : middleOf(read.map((one) => one.weightKg));
  const tollPerHeadMoney =
    read.reduce((sum, one) => sum + one.marketTollMoney, 0) / read.length;
  const reckoned = outingReckoned(
    outings.filter((one) => one.wentOn.getTime() >= since),
    market,
    outingCostMoney
  );
  const animalsMoney = Math.round(heads * each * moneyPerKg);
  const tollMoney = Math.round(heads * tollPerHeadMoney);
  const cushionMoney = Math.round(
    (animalsMoney + tollMoney + reckoned.outingMoney) * FLOAT_CUSHION_SHARE
  );
  const all = animalsMoney + tollMoney + reckoned.outingMoney + cushionMoney;
  return {
    animalsMoney,
    tollMoney,
    outingMoney: reckoned.outingMoney,
    cushionMoney,
    totalMoney: Math.ceil(all / ROUNDED_TO) * ROUNDED_TO,
    basis: {
      livestockMarket: fromTheMarket ? market : null,
      buys: read.length,
      moneyPerKg: Math.round(moneyPerKg * 100) / 100,
      weightKg: Math.round(each * 10) / 10,
      tollPerHeadMoney: Math.round(tollPerHeadMoney),
      ...reckoned,
    },
  };
};
