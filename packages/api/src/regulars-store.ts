import type { Database } from "@OpenFarm/db";
import { nameAsCompared } from "@OpenFarm/domain";

/** Two years of buying: the sellers and livestock markets the farm goes back to, not every name it ever wrote. */
const REGULAR_DAYS = 730;

/** As many of each as a list typed into can offer. */
const OFFERED = 60;

const DAY_MS = 24 * 60 * 60 * 1000;

/** A seller the farm keeps buying from: who, where and how to reach him, and how often and lately he sold to it. */
export interface RegularSeller {
  name: string;
  address: string | null;
  phone: string | null;
  bought: number;
  lastArrivedAt: Date;
}

/** A livestock market the farm keeps going to, as its outings wrote it: how often, and when last. */
export interface RegularMarket {
  name: string;
  outings: number;
  lastWentOn: Date;
}

/** The most often first, then the most lately. */
const byHowOften = <T extends { name: string }>(
  rows: readonly T[],
  often: (one: T) => number,
  lately: (one: T) => Date
): T[] =>
  rows
    .toSorted(
      (a, b) =>
        often(b) - often(a) ||
        lately(b).getTime() - lately(a).getTime() ||
        a.name.localeCompare(b.name)
    )
    .slice(0, OFFERED);

/**
 * The sellers and livestock markets the farm buys from most, for the Intake sheet and the outing sheet to offer as they
 * are typed (the Owner, 2026-12-01: most animals come from a few of each). A seller is the Counterparty his Intakes
 * name, with the place and phone the farm has for him; a livestock market is what the outings wrote, however it was
 * spaced or capitalised, shown as first written.
 */
export const regularsOf = async (
  db: Pick<Database, "query">,
  farmId: string,
  now: Date
): Promise<{ sellers: RegularSeller[]; livestockMarkets: RegularMarket[] }> => {
  const since = new Date(now.getTime() - REGULAR_DAYS * DAY_MS);
  const [bought, outings] = await Promise.all([
    db.query.intake.findMany({
      where: { farmId, arrivedAt: { gte: since } },
      columns: { arrivedAt: true },
      with: {
        seller: {
          columns: { id: true, name: true, address: true, phone: true },
        },
      },
    }),
    db.query.buyingTrip.findMany({
      where: { farmId, wentOn: { gte: since } },
      columns: { wentTo: true, wentOn: true },
      orderBy: { wentOn: "asc", id: "asc" },
    }),
  ]);
  const sellers = new Map<string, RegularSeller>();
  for (const one of bought) {
    if (!one.seller) {
      continue;
    }
    const known = sellers.get(one.seller.id);
    sellers.set(one.seller.id, {
      name: one.seller.name,
      address: one.seller.address,
      phone: one.seller.phone,
      bought: (known?.bought ?? 0) + 1,
      lastArrivedAt:
        known && known.lastArrivedAt > one.arrivedAt
          ? known.lastArrivedAt
          : one.arrivedAt,
    });
  }
  const markets = new Map<string, RegularMarket>();
  for (const one of outings) {
    const name = one.wentTo.trim();
    if (!name) {
      continue;
    }
    const key = nameAsCompared(name);
    const known = markets.get(key);
    markets.set(key, {
      name: known?.name ?? name,
      outings: (known?.outings ?? 0) + 1,
      lastWentOn: one.wentOn,
    });
  }
  return {
    sellers: byHowOften(
      [...sellers.values()],
      (one) => one.bought,
      (one) => one.lastArrivedAt
    ),
    livestockMarkets: byHowOften(
      [...markets.values()],
      (one) => one.outings,
      (one) => one.lastWentOn
    ),
  };
};
