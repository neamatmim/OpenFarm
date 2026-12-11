import { roundMoney } from "./money";

/** One month of a Venture's keep as its months are set side by side: what the Farm is owed for it, over how many head. */
export interface KeepMonth {
  month: string;
  /** What its Animals were charged that the Farm is owed back: feed, medicine, the vet, Herd Costs and selling. */
  totalMoney: number;
  /** Its Animals' days on the farm over the month's days: twenty bulls all month is twenty, ten for half of it five. */
  headMonths: number;
  /** This month, still running: read, never averaged. */
  soFar: boolean;
}

/** What a month of keep has come to over a run of months, and a head's month of it. */
export interface KeepAverage {
  /** How many months it is over. */
  months: number;
  monthlyMoney: number;
  /** A head's month: the money over every head's months, so a month of twenty bulls weighs more than one of five. */
  perHeadMoney: number | null;
}

/** The months the Owner reads ahead from (the Owner, 2026-12-11): the latest few are what the animals eat now. */
const LATELY = 3;

const averageOver = (months: readonly KeepMonth[]): KeepAverage | null => {
  if (months.length === 0) {
    return null;
  }
  const money = months.reduce((sum, one) => sum + one.totalMoney, 0);
  const heads = months.reduce((sum, one) => sum + one.headMonths, 0);
  return {
    months: months.length,
    monthlyMoney: roundMoney(money / months.length),
    perHeadMoney: heads > 0 ? roundMoney(money / heads) : null,
  };
};

/**
 * What a month of a Venture's keep comes to, for the Owner to judge a Prepayment by: over its latest three whole months,
 * and over all of them. Only whole months with animals in them — this month is not over, and a month before any bull
 * came, or after the last left, says nothing of what a month costs.
 */
export const keepAverages = (
  months: readonly KeepMonth[]
): { lately: KeepAverage | null; whole: KeepAverage | null } => {
  const counted = months
    .filter((one) => !one.soFar && one.headMonths > 0)
    .toSorted((a, b) => a.month.localeCompare(b.month));
  return {
    lately: averageOver(counted.slice(-LATELY)),
    whole: averageOver(counted),
  };
};
