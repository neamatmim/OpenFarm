import { roundMoney } from "./money";

// A **Reservation** (ADR 0046): Animals promised to a buyer before they leave, and the Earnest Money he paid on them.

/** What was agreed for one Animal: a price for her as she stands, or a rate a kilo for what she weighs the day she goes. */
export interface Agreed {
  priceMoney: number | null;
  perKgMoney: number | null;
}

/** What she comes to as agreed, at this weight; nothing where she goes by the kilo and nobody has weighed her. */
export const agreedMoney = (
  { priceMoney, perKgMoney }: Agreed,
  kg: number | null
): number | null => {
  if (priceMoney !== null) {
    return priceMoney;
  }
  return perKgMoney === null || kg === null
    ? null
    : roundMoney(perKgMoney * kg);
};

/** What the farm holds of a buyer's Earnest Money: what came, less what met the price of an Animal and what went back. */
export const earnestHeld = (
  sums: readonly {
    kind: "taken" | "used" | "returned";
    amountMoney: number;
  }[]
): number => {
  let held = 0;
  for (const one of sums) {
    held += one.kind === "taken" ? one.amountMoney : 0 - one.amountMoney;
  }
  return roundMoney(held);
};

/** One Animal of several going to one buyer together. */
export interface GoingTogether {
  priceMoney: number;
  /** A Venture's leaves paid in full: Investors' money is never lent to a buyer. */
  isAVentures: boolean;
  /** Promised on the Reservation the Earnest Money was paid on: it meets the price of no other. */
  isReserved: boolean;
}

/** How one Animal's price was met as she went. The three add up to it. */
export interface MetBy {
  earnestMoney: number;
  paidMoney: number;
  owedMoney: number;
}

/**
 * One buyer's Earnest Money and what he paid there and then, set against several Animals going together. The Earnest Money,
 * which is in the Farm's hands already, meets the Farm's own before a Venture's; what he paid meets the Ventures' first,
 * who are owed the whole of their price, and then the Farm's in the order they are listed. What is left he owes. Nothing
 * said of what he paid, he paid all of it. Refused where he would have paid more than they came to.
 */
export const metTogether = (
  animals: readonly GoingTogether[],
  { earnestMoney, paidMoney }: { earnestMoney: number; paidMoney?: number }
): MetBy[] | { refusal: "paid_more_than_price" } => {
  const met = animals.map((one) => ({
    ...one,
    left: one.priceMoney,
    earnestMoney: 0,
    paidMoney: 0,
  }));
  let earnest = earnestMoney;
  for (const one of met
    .filter((each) => each.isReserved)
    .toSorted((a, b) => Number(a.isAVentures) - Number(b.isAVentures))) {
    one.earnestMoney = roundMoney(Math.min(earnest, one.left));
    one.left = roundMoney(one.left - one.earnestMoney);
    earnest = roundMoney(earnest - one.earnestMoney);
  }
  let paid = paidMoney ?? Number.POSITIVE_INFINITY;
  for (const one of met.toSorted(
    (a, b) => Number(b.isAVentures) - Number(a.isAVentures)
  )) {
    one.paidMoney = roundMoney(Math.min(paid, one.left));
    one.left = roundMoney(one.left - one.paidMoney);
    paid = roundMoney(paid - one.paidMoney);
  }
  if (earnest > 0 || (paidMoney !== undefined && paid > 0)) {
    return { refusal: "paid_more_than_price" };
  }
  return met.map((one) => ({
    earnestMoney: one.earnestMoney,
    paidMoney: one.paidMoney,
    owedMoney: one.left,
  }));
};
