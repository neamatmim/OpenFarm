import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import { eq } from "@OpenFarm/db/operators";
import { farm } from "@OpenFarm/db/schema/farm";
import { marketPriceBand } from "@OpenFarm/db/schema/fattening";
import type {
  MarketPrice,
  MarketPriceBand,
  PriceRange,
} from "@OpenFarm/domain";

import type { Tx } from "./audit";
import { lockTheFarm } from "./farm-lock";

// The farm's Market Price: its low and high a kilo on the Farm itself, and the weights from which it is another beside
// them. Read and written here alone, so nothing prices an animal at the one without the other.

/** The weights from which the price is another, lightest first. */
const bandsOf = async (
  db: Pick<Database, "query">,
  farmId: string
): Promise<MarketPriceBand[]> => {
  const rows = await db.query.marketPriceBand.findMany({
    where: { farmId },
    columns: { fromKg: true, lowMoneyPerKg: true, highMoneyPerKg: true },
    orderBy: { fromKg: "asc" },
  });
  return rows.map((one) => ({ ...one, fromKg: Number(one.fromKg) }));
};

/** The farm's Market Price, or nothing while the Owner has set none. */
export const marketPriceOf = async (
  db: Pick<Database, "query">,
  its: {
    id: string;
    marketLowMoneyPerKg: number | null;
    marketHighMoneyPerKg: number | null;
  }
): Promise<MarketPrice | null> =>
  its.marketLowMoneyPerKg === null || its.marketHighMoneyPerKg === null
    ? null
    : {
        lowMoneyPerKg: its.marketLowMoneyPerKg,
        highMoneyPerKg: its.marketHighMoneyPerKg,
        bands: await bandsOf(db, its.id),
      };

/** The Market Price as the audit trail keeps it. `marketPriceBands` is the Owner's alone there, as the rest of it is
 *  (`owners-figures.ts`). */
export const marketPriceKept = async (
  tx: Pick<Database, "query">,
  farmId: string
) => {
  const its = await tx.query.farm.findFirst({
    where: { id: farmId },
    columns: { marketLowMoneyPerKg: true, marketHighMoneyPerKg: true },
  });
  return {
    marketLowMoneyPerKg: its?.marketLowMoneyPerKg ?? null,
    marketHighMoneyPerKg: its?.marketHighMoneyPerKg ?? null,
    marketPriceBands: await bandsOf(tx, farmId),
  };
};

/** Sets the Market Price: its low and high, and the weights from which it is another — those said and no others, or as
 *  they were where the screen said nothing of them. */
export const setTheMarketPrice = async (
  tx: Tx,
  farmId: string,
  said: PriceRange & { bands?: readonly MarketPriceBand[] },
  now: Date
) => {
  await lockTheFarm(tx, farmId);
  await tx
    .update(farm)
    .set({
      marketLowMoneyPerKg: said.lowMoneyPerKg,
      marketHighMoneyPerKg: said.highMoneyPerKg,
      marketPriceSetAt: now,
    })
    .where(eq(farm.id, farmId));
  if (said.bands === undefined) {
    return;
  }
  await tx.delete(marketPriceBand).where(eq(marketPriceBand.farmId, farmId));
  if (said.bands.length > 0) {
    await tx.insert(marketPriceBand).values(
      said.bands.map((band) => ({
        id: uuidv7(now),
        farmId,
        fromKg: band.fromKg.toFixed(2),
        lowMoneyPerKg: band.lowMoneyPerKg,
        highMoneyPerKg: band.highMoneyPerKg,
      }))
    );
  }
};
