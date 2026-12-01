import type { Database } from "@OpenFarm/db";
import type { BoughtFromRow, EarlyLosses } from "@OpenFarm/domain";
import {
  boughtFrom,
  earlyLosses,
  exitOf,
  gainCountsFrom,
  gainOverStayOf,
} from "@OpenFarm/domain";

/** A year of buying: every Eid's worth of livestock markets and the sellers met at them. */
export const EARLY_LOSSES_DAYS = 365;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The animals bought since `from`, read once for both the early losses and the fuller comparison. */
const readBuying = async (
  db: Pick<Database, "query">,
  farm: { id: string; gainReadDays: number },
  from: Date,
  now: Date
) => {
  const farmId = farm.id;
  const bought = await db.query.intake.findMany({
    where: { farmId, arrivedAt: { gte: from } },
    columns: {
      animalId: true,
      arrivedAt: true,
      weightKg: true,
      purchasePriceMoney: true,
    },
    with: {
      seller: { columns: { name: true } },
      buyingTrip: { columns: { wentTo: true } },
      animal: { columns: { state: true, stateChangedAt: true } },
    },
  });
  const ids = bought.map((one) => one.animalId);
  const [deaths, diagnoses, readings] = await Promise.all([
    db.query.mortality.findMany({
      where: { farmId, animalId: { in: ids } },
      columns: { animalId: true, kind: true, happenedAt: true },
    }),
    db.query.diagnosis.findMany({
      where: { farmId, animalId: { in: ids } },
      columns: { animalId: true, diagnosedAt: true },
    }),
    // Every reading of these animals, oldest first, so the first of each is her first Weigh-in: one query, not one each.
    db.query.weighIn.findMany({
      where: { farmId, animalId: { in: ids }, flaggedNote: { isNull: true } },
      columns: { animalId: true, weightKg: true, weighedAt: true },
      orderBy: { weighedAt: "asc", id: "asc" },
    }),
  ]);
  const readingsOf = new Map<string, { weightKg: number; weighedAt: Date }[]>();
  for (const one of readings) {
    const hers = readingsOf.get(one.animalId) ?? [];
    hers.push({ weightKg: Number(one.weightKg), weighedAt: one.weighedAt });
    readingsOf.set(one.animalId, hers);
  }
  const animals = bought.map((one) => {
    const hers = readingsOf.get(one.animalId) ?? [];
    const [first] = hers;
    // From the end of her settling in to her last reading — or the day she left — as a Ration's gain is read.
    const gain = gainOverStayOf(hers, {
      from: gainCountsFrom({
        arrivedAt: one.arrivedAt,
        onRationSince: one.arrivedAt,
      }),
      until: exitOf(one.animal)?.at ?? now,
      readDays: farm.gainReadDays,
    });
    return {
      animalId: one.animalId,
      seller: one.seller?.name ?? null,
      livestockMarket: one.buyingTrip?.wentTo ?? null,
      arrivedAt: one.arrivedAt,
      arrivalKg: Number(one.weightKg),
      firstWeighIn: first
        ? { weightKg: first.weightKg, at: first.weighedAt }
        : null,
      priceMoney: one.purchasePriceMoney,
      dailyGainKg: gain?.dailyGainKg ?? null,
    };
  });
  return {
    animals,
    deaths: deaths.map((one) => ({
      animalId: one.animalId,
      kind: one.kind,
      at: one.happenedAt,
    })),
    diagnoses: diagnoses.map((one) => ({
      animalId: one.animalId,
      at: one.diagnosedAt,
    })),
  };
};

/**
 * The animals bought over the last year, by seller and by livestock market, that died, were culled or were diagnosed within their
 * first thirty days, or whose first Weigh-in came under what they were bought at past the Owner's line — the Owner's
 * to read, never written on the animal.
 */
export const earlyLossesOf = async (
  db: Pick<Database, "query">,
  farm: { id: string; arrivalShortPercent: number; gainReadDays: number },
  now: Date
): Promise<{
  bySeller: EarlyLosses[];
  byLivestockMarket: EarlyLosses[];
  days: number;
}> => {
  const from = new Date(now.getTime() - EARLY_LOSSES_DAYS * DAY_MS);
  const read = await readBuying(db, farm, from, now);
  const losses = earlyLosses(read.animals, read.deaths, read.diagnoses, {
    from,
    until: now,
    shortPercent: farm.arrivalShortPercent,
  });
  return { ...losses, days: EARLY_LOSSES_DAYS };
};

/**
 * Every seller and livestock market the farm bought from over the last year, compared (`boughtFrom`): how many, what they
 * cost a kilo, how they have grown since, and what was lost early. The Owner's to read, never written on an animal.
 */
export const boughtFromOf = async (
  db: Pick<Database, "query">,
  farm: { id: string; arrivalShortPercent: number; gainReadDays: number },
  now: Date
): Promise<{
  bySeller: BoughtFromRow[];
  byLivestockMarket: BoughtFromRow[];
  days: number;
}> => {
  const from = new Date(now.getTime() - EARLY_LOSSES_DAYS * DAY_MS);
  const read = await readBuying(db, farm, from, now);
  const compared = boughtFrom(read.animals, read.deaths, read.diagnoses, {
    from,
    until: now,
    shortPercent: farm.arrivalShortPercent,
  });
  return { ...compared, days: EARLY_LOSSES_DAYS };
};
