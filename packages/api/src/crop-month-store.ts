import type { Database } from "@OpenFarm/db";
import type { ClosedMonthSource } from "@OpenFarm/db/schema/money";
import type { CropGave, OverheadMoney } from "@OpenFarm/domain";
import { cutWorthEach, farmDayOf, startOfFarmDay } from "@OpenFarm/domain";
import { givenAheadOf } from "@OpenFarm/domain/supplier-credit";

import type { Tx } from "./audit";
import type { ChangeBy } from "./closed-month-store";
import { aboutMoney, answerToClosedMonths } from "./closed-month-store";

// What the **Crops** came to in a stretch of days (the Owner, 2026-12-04; ADR 0045): what was spent on them, moved out of the
// Overheads and nowhere else, and what they gave, on the day each record of it stands.

type Db = Pick<Database, "query"> | Tx;

interface Stretch {
  from: Date;
  until: Date;
}

/** The bills that are some Crop's. */
const cropsBills = async (db: Db, farmId: string): Promise<string[]> => {
  const lines = await db.query.cropLine.findMany({
    where: { farmId, supplierInvoiceId: { isNotNull: true } },
    columns: { supplierInvoiceId: true },
  });
  return lines.flatMap((one) => one.supplierInvoiceId ?? []);
};

/**
 * Which of the farm's money is a Crop's cost: what was entered by hand as its, and what was paid on a bill that is its, by
 * the Money Event's id and the payment's.
 */
export const spentOnCrops = async (
  db: Db,
  farmId: string
): Promise<ReadonlySet<string>> => {
  const lines = await db.query.cropLine.findMany({
    where: { farmId, moneyEventId: { isNotNull: true } },
    columns: { moneyEventId: true },
  });
  const bills = await cropsBills(db, farmId);
  const payments =
    bills.length === 0
      ? []
      : await db.query.supplierPayment.findMany({
          where: { farmId, invoiceId: { in: bills } },
          columns: { id: true },
        });
  return new Set([
    ...lines.flatMap((one) => one.moneyEventId ?? []),
    ...payments.map((one) => one.id),
  ]);
};

/**
 * Money given a supplier ahead that met a Crop's bill in a stretch. It was the place's cost the day it was given (ADR 0042),
 * when nobody yet knew what it would buy; the day it meets the bill it goes from there to the Crop. A sum he let off was
 * never money, and is nobody's cost.
 */
export const advancesMetCropsBills = async (
  db: Db,
  farmId: string,
  { from, until }: Stretch
): Promise<(OverheadMoney & { occurredAt: Date })[]> => {
  const bills = await cropsBills(db, farmId);
  if (bills.length === 0) {
    return [];
  }
  const met = await db.query.supplierHeldUse.findMany({
    where: {
      farmId,
      invoiceId: { in: bills },
      usedOn: { gte: farmDayOf(from), lte: farmDayOf(until) },
    },
    with: {
      category: {
        columns: { id: true, nameBn: true, nameEn: true },
      },
    },
  });
  const within = met.filter((one) => {
    const at = startOfFarmDay(one.usedOn);
    return at >= from && at < until;
  });
  if (within.length === 0) {
    return [];
  }
  // All each of these suppliers ever held for that thing, since what he let off goes before what he was given.
  const whose = {
    farmId,
    counterpartyId: { in: within.map((one) => one.counterpartyId) },
  };
  const came = await db.query.supplierHeld.findMany({ where: whose });
  const gone = await db.query.supplierHeldUse.findMany({ where: whose });
  return within.flatMap((one) => {
    const same = (row: { counterpartyId: string; categoryId: string | null }) =>
      row.counterpartyId === one.counterpartyId &&
      row.categoryId === one.categoryId;
    const amount =
      givenAheadOf(came.filter(same), gone.filter(same)).get(one.id) ?? 0;
    return one.category && amount > 0
      ? [
          {
            categoryId: one.category.id,
            categoryBn: one.category.nameBn,
            categoryEn: one.category.nameEn,
            amount,
            occurredAt: startOfFarmDay(one.usedOn),
          },
        ]
      : [];
  });
};

const GAVE_NOTHING: CropGave = {
  cutWorthMoney: 0,
  soldMoney: 0,
  soldOverMoney: 0,
  takingsMoney: 0,
};

/**
 * What the Crops gave in a stretch, record by record: a cut at the Fodder Price the day it came in, feed of it sold the day
 * it was, what was taken for it off the field. What a sale fetched over the cut's worth is told as the Crop's own page tells
 * it, over that Crop's cuts up to the day of the sale, so its months add up to it and stay as they were.
 */
export const cropsGaveIn = async (
  db: Db,
  farmId: string,
  { from, until }: Stretch
): Promise<(CropGave & { occurredAt: Date })[]> => {
  const lines = await db.query.cropLine.findMany({
    where: { farmId },
    columns: { cropId: true },
    with: {
      feedIn: {
        columns: {
          feedItemId: true,
          quantity: true,
          priceMoney: true,
          receivedOn: true,
        },
      },
      sale: {
        columns: {
          feedItemId: true,
          quantity: true,
          worthMoney: true,
          soldOn: true,
        },
      },
      receivable: { columns: { amountMoney: true, owedOn: true } },
      money: {
        columns: { direction: true, amountMoney: true, occurredAt: true },
      },
    },
  });
  const eachOf = (
    cropId: string,
    { feedItemId, soldOn }: { feedItemId: string | null; soldOn: string }
  ) =>
    cutWorthEach(
      lines.flatMap(({ cropId: whose, feedIn }) =>
        feedIn && whose === cropId && feedIn.feedItemId === feedItemId
          ? [
              {
                feedItemId: feedIn.feedItemId,
                quantity: Number(feedIn.quantity),
                worthMoney: feedIn.priceMoney,
                cutOn: farmDayOf(feedIn.receivedOn),
              },
            ]
          : []
      ),
      soldOn
    );
  const took = (amountMoney: number, occurredAt: Date) => ({
    ...GAVE_NOTHING,
    takingsMoney: amountMoney,
    occurredAt,
  });
  return lines
    .flatMap(({ cropId, feedIn, sale, receivable, money }) => [
      ...(feedIn
        ? [
            {
              ...GAVE_NOTHING,
              cutWorthMoney: feedIn.priceMoney ?? 0,
              occurredAt: feedIn.receivedOn,
            },
          ]
        : []),
      ...(sale
        ? [
            {
              ...GAVE_NOTHING,
              soldMoney: sale.worthMoney,
              soldOverMoney:
                sale.worthMoney - eachOf(cropId, sale) * Number(sale.quantity),
              occurredAt: startOfFarmDay(sale.soldOn),
            },
          ]
        : []),
      ...(receivable
        ? [took(receivable.amountMoney, startOfFarmDay(receivable.owedOn))]
        : []),
      ...(money?.direction === "in"
        ? [took(money.amountMoney, money.occurredAt)]
        : []),
    ])
    .filter((one) => one.occurredAt >= from && one.occurredAt < until);
};

/** A figure of a month that moves between the Overheads and the Crops, or into what they gave, with whose record it is. */
interface Moved {
  id: string;
  source: ClosedMonthSource;
  at: Date;
  amountMoney: number;
  counterpartyId: string | null;
}

/** The figures that move as a record is said to be a Crop's or no Crop's, on the days they stand: a bill's are its payments
 *  and what else met it, and manure has none. */
const movedBy = {
  money: async (tx: Tx, farmId: string, id: string): Promise<Moved[]> => {
    const one = await tx.query.moneyEvent.findFirst({ where: { id, farmId } });
    return one ? [{ ...one, source: "by_hand", at: one.occurredAt }] : [];
  },
  bill: async (tx: Tx, farmId: string, id: string): Promise<Moved[]> => {
    const one = await tx.query.supplierInvoice.findFirst({
      where: { id, farmId },
      columns: { counterpartyId: true },
      with: { payments: true, heldUses: true },
    });
    return one
      ? [
          ...one.payments.map((paid) => ({
            id: paid.id,
            source: "supplier_payment" as const,
            at: startOfFarmDay(paid.paidOn),
            amountMoney: paid.amountMoney,
            counterpartyId: one.counterpartyId,
          })),
          ...one.heldUses.map((used) => ({
            id: used.id,
            source: "supplier_held" as const,
            at: startOfFarmDay(used.usedOn),
            amountMoney: used.amountMoney,
            counterpartyId: one.counterpartyId,
          })),
        ]
      : [];
  },
  receivable: async (tx: Tx, farmId: string, id: string): Promise<Moved[]> => {
    const one = await tx.query.statedReceivable.findFirst({
      where: { id, farmId },
    });
    return one
      ? [
          {
            ...one,
            source: "stated_receivable",
            at: startOfFarmDay(one.owedOn),
          },
        ]
      : [];
  },
  cut: async (tx: Tx, farmId: string, id: string): Promise<Moved[]> => {
    const one = await tx.query.feedIn.findFirst({ where: { id, farmId } });
    return one
      ? [
          {
            id,
            source: "feed_in",
            at: one.receivedOn,
            amountMoney: one.priceMoney ?? 0,
            counterpartyId: null,
          },
        ]
      : [];
  },
  sale: async (tx: Tx, farmId: string, id: string): Promise<Moved[]> => {
    const one = await tx.query.storeSale.findFirst({ where: { id, farmId } });
    return one
      ? [
          {
            id,
            source: "feed_sale",
            at: startOfFarmDay(one.soldOn),
            amountMoney: one.worthMoney,
            counterpartyId: one.counterpartyId,
          },
        ]
      : [];
  },
  manure: (): Promise<Moved[]> => Promise.resolve([]),
};

/**
 * A record said to be a Crop's, or no Crop's any more, as a **Closed Month** has its say: the months its figures stand in
 * then read otherwise, though no taka moved. From one Crop to another they read the same, since a month says the Crops
 * together.
 */
export const answerForACrops = async (
  tx: Tx,
  by: ChangeBy,
  record: { what: keyof typeof movedBy; id: string },
  isNow: boolean
): Promise<void> => {
  const moved = await movedBy[record.what](tx, by.farmId, record.id);
  await answerToClosedMonths(
    tx,
    by,
    moved.map((one) => {
      const stands = (ofACrop: boolean) => ({
        at: one.at,
        amountMoney: one.amountMoney,
        purseVentureId: null,
        rest: ofACrop ? "crop" : "",
      });
      return {
        recordId: one.id,
        source: one.source,
        before: stands(!isNow),
        after: stands(isNow),
        about: aboutMoney(by.farmId, {
          source: "stated",
          sourceId: one.id,
          counterpartyId: one.counterpartyId,
        }),
      };
    })
  );
};
