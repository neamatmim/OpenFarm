import type { Database } from "@OpenFarm/db";
import type { OverheadMoney, PenHistoryLine } from "@OpenFarm/domain";
import {
  farmDayOf,
  headDaysIn,
  overheadsOver,
  startOfFarmDay,
} from "@OpenFarm/domain";

import { herdCostOf } from "./cost-store";
import { advancesMetCropsBills, spentOnCrops } from "./crop-month-store";
import {
  isOutsideTheResults,
  mayBeEnteredByHand,
  THE_FARMS_PURSE,
} from "./money-store";

type Db = Pick<Database, "query">;

/** Money that went on the place and the people, and the day it moved. */
export type OverheadMoneyOn = OverheadMoney & { occurredAt: Date };

/** Money booked under its Category, as an Overhead is told. */
const asOverhead = (one: {
  amountMoney: number;
  occurredAt: Date;
  category: { id: string; nameBn: string; nameEn: string | null };
}): OverheadMoneyOn => ({
  categoryId: one.category.id,
  categoryBn: one.category.nameBn,
  categoryEn: one.category.nameEn,
  amount: one.amountMoney,
  occurredAt: one.occurredAt,
});

/**
 * What suppliers paid back in a stretch of money given them ahead for the place — cement never sent — each less than nothing
 * under what it was for, since the advance was counted the month it was given (ADR 0042). Feed's and medicine's are the
 * animals' by what they ate and were dosed with, and no Overhead either way.
 */
const paidBackIn = async (
  db: Db,
  farmId: string,
  { from, until }: { from: Date; until: Date }
): Promise<OverheadMoneyOn[]> => {
  const rows = await db.query.supplierHeldUse.findMany({
    where: {
      farmId,
      invoiceId: { isNull: true },
      categoryId: { isNotNull: true },
      usedOn: { gte: farmDayOf(from), lte: farmDayOf(until) },
    },
    columns: { amountMoney: true, usedOn: true },
    with: {
      category: {
        columns: { id: true, key: true, nameBn: true, nameEn: true },
      },
    },
  });
  return rows.flatMap(({ amountMoney, usedOn, category }) => {
    const occurredAt = startOfFarmDay(usedOn);
    return category &&
      occurredAt >= from &&
      occurredAt < until &&
      mayBeEnteredByHand(category.key) &&
      !isOutsideTheResults(category.key)
      ? [
          {
            categoryId: category.id,
            categoryBn: category.nameBn,
            categoryEn: category.nameEn,
            amount: 0 - amountMoney,
            occurredAt,
          },
        ]
      : [];
  });
};

/**
 * Every Overhead in a stretch (CONTEXT.md: **Overhead**): money going out of the Farm's purse, entered by hand or drawn
 * against a wage or paid on a supplier's bill for anything but feed and medicine, that no animal carries — a month's wage cost is its Wage Draws and what payday paid, never either
 * alone. A Herd Cost is the animals' — split across those who stood that month — so it is left out; money
 * under a marked Category that named no Side reached no animal, so it is in. A record's money (feed, medicine, cattle)
 * is the animals' by its record — but for a Vet's visit that named none and a Buying Trip that brought none home,
 * which are in — and a Venture's money was never the Farm's. Money outside the results (ADR 0027) is no Overhead.
 *
 * What of it was spent on a **Crop** is told apart, and is no Overhead either (ADR 0045): the animals are charged for what
 * grew. The two together are what they were before a Crop could be named, whichever records are said to be one's.
 */
export const overheadMoneyIn = async (
  db: Db,
  farmId: string,
  { from, until }: { from: Date; until: Date }
): Promise<{ overheads: OverheadMoneyOn[]; onCrops: OverheadMoneyOn[] }> => {
  const rows = await db.query.moneyEvent.findMany({
    where: {
      farmId,
      purseVentureId: THE_FARMS_PURSE,
      source: {
        in: ["by_hand", "wage_draw", "supplier_payment", "supplier_advance"],
      },
      direction: "out",
      occurredAt: { gte: from, lt: until },
    },
    columns: {
      id: true,
      source: true,
      sourceId: true,
      amountMoney: true,
      occurredAt: true,
      side: true,
      categoryId: true,
    },
    with: {
      category: {
        columns: {
          id: true,
          key: true,
          nameBn: true,
          nameEn: true,
          chargedToAnimals: true,
        },
      },
    },
  });
  // Money a record booked that reached no animal — no Side to split it over, nobody to charge — is the place's, as
  // marked money naming no Side is. Left out of both, it was in no figure at all.
  const reachedNoAnimal = async (
    source: "vet_fee" | "buying_trip",
    ids: string[]
  ) => {
    const booked =
      ids.length === 0
        ? []
        : await db.query.moneyEvent.findMany({
            where: {
              farmId,
              purseVentureId: THE_FARMS_PURSE,
              source,
              sourceId: { in: ids },
              direction: "out",
            },
            columns: { amountMoney: true, occurredAt: true },
            with: {
              category: { columns: { id: true, nameBn: true, nameEn: true } },
            },
          });
    return booked.map(asOverhead);
  };
  // A Vet's own fee for a visit that named no animal.
  const fees = await db.query.vetFee.findMany({
    where: { farmId, visitedOn: { gte: from, lt: until } },
    columns: { id: true },
    with: { animals: { columns: { animalId: true }, limit: 1 } },
  });
  const visits = await reachedNoAnimal(
    "vet_fee",
    fees.filter((one) => one.animals.length === 0).map((one) => one.id)
  );
  // A Buying Trip that brought nothing home: the day at the livestock market cost the lorry and the men all the same.
  // Once an Intake names it, it is that animal's, and leaves here.
  const trips = await db.query.buyingTrip.findMany({
    where: { farmId, wentOn: { gte: from, lt: until } },
    columns: { id: true },
    with: { intakes: { columns: { id: true }, limit: 1 } },
  });
  const emptyOutings = await reachedNoAnimal(
    "buying_trip",
    trips.filter((one) => one.intakes.length === 0).map((one) => one.id)
  );
  const ofCrops = await spentOnCrops(db, farmId);
  const isACrops = (one: { id: string; source: string; sourceId: string }) =>
    ofCrops.has(one.source === "supplier_payment" ? one.sourceId : one.id);
  const entered = rows
    // Money outside the results (ADR 0027) — a loan, its principal paid back, a machine, the Owner's own — moved the
    // cash and cost the place nothing.
    .filter((one) => !isOutsideTheResults(one.category.key))
    // Paid on a supplier's bill, feed and medicine are the animals' by what came of them; a repair or a load of cement is
    // the place's, as one paid for on the day is.
    .filter((one) => mayBeEnteredByHand(one.category.key))
    // Asked of the one rule that says what a Herd Cost is, so the costing and this can never disagree about a taka.
    .filter(
      (one) =>
        herdCostOf({
          at: one.occurredAt,
          side: one.side,
          categoryId: one.categoryId,
          chargedToAnimals: one.category.chargedToAnimals,
          amount: one.amountMoney,
        }) === null
    );
  const given = await advancesMetCropsBills(db, farmId, { from, until });
  return {
    overheads: [
      ...entered.filter((one) => !isACrops(one)).map(asOverhead),
      ...visits,
      ...emptyOutings,
      ...(await paidBackIn(db, farmId, { from, until })),
      ...given.map((one) => ({ ...one, amount: 0 - one.amount })),
    ],
    onCrops: [...entered.filter(isACrops).map(asOverhead), ...given],
  };
};

/**
 * What running the place cost over a stretch, and a head a day over the days every Animal stood here in it — up to
 * now and no further, so this month's figure is over the days it has had and not the ones still to come.
 */
export const overheadsOf = (
  money: readonly OverheadMoneyOn[],
  history: readonly PenHistoryLine[],
  { from, until }: { from: Date; until: Date },
  now: Date
) =>
  overheadsOver({
    money: money.filter(
      (one) => one.occurredAt >= from && one.occurredAt < until
    ),
    headDays: headDaysIn(history, {
      from,
      until: until < now ? until : now,
    }),
  });
