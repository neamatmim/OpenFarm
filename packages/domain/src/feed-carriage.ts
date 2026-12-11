import { roundMoney } from "./money";

/** A lot a Feed Carriage brought, as its cost is shared: how much of it came, in its own unit. */
export interface CarriedLot {
  id: string;
  quantity: number;
}

/**
 * What each lot a Feed Carriage brought carries of what it cost (the Owner, 2026-12-11): by how much of each came, so
 * the lorry that brought forty bags of bran and ten of oil cake puts four-fifths of its fare on the bran. To the paisa,
 * the paisa left over by rounding on the lot there was most of, so the shares always come to the carriage. Lots of
 * nothing share it alike.
 */
export const carriageShares = (
  amountMoney: number,
  lots: readonly CarriedLot[]
): { id: string; shareMoney: number }[] => {
  if (lots.length === 0) {
    return [];
  }
  const total = lots.reduce((sum, one) => sum + Math.max(one.quantity, 0), 0);
  const weightOf = (one: CarriedLot) =>
    total > 0 ? Math.max(one.quantity, 0) / total : 1 / lots.length;
  const shares = lots.map((one) => ({
    id: one.id,
    shareMoney: roundMoney(amountMoney * weightOf(one)),
  }));
  const short = roundMoney(
    amountMoney - shares.reduce((sum, one) => sum + one.shareMoney, 0)
  );
  if (short !== 0) {
    let most = 0;
    for (const [index, one] of lots.entries()) {
      if (one.quantity > (lots[most]?.quantity ?? 0)) {
        most = index;
      }
    }
    const share = shares[most];
    if (share) {
      share.shareMoney = roundMoney(share.shareMoney + short);
    }
  }
  return shares;
};

/** What a lot cost the farm to have here: its price, and its share of every Feed Carriage that brought it. Nothing
 *  where it has no price — a carriage alone says nothing of what the feed was worth. */
export const landedPriceOf = (
  priceMoney: number | null,
  carriedMoney: number
): number | null =>
  priceMoney === null ? null : roundMoney(priceMoney + carriedMoney);
