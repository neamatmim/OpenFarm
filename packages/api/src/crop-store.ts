import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import { eq } from "@OpenFarm/db/operators";
import { cropLine } from "@OpenFarm/db/schema/crop";
import type { CategoryKey } from "@OpenFarm/db/schema/money";
import { addDays, cropResultOf, farmDayOf } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import { audited } from "./audit";
import { changeByOf } from "./closed-month-store";
import type { Context } from "./context";
import { answerForACrops } from "./crop-month-store";
import { lockTheFarm } from "./farm-lock";
import {
  isOutsideTheResults,
  mayBeEnteredByHand,
  THE_FARMS_PURSE,
} from "./money-store";
import { seenWhenDone } from "./writes-seen";

// **Crops** (the Owner, 2026-12-04; ADR 0044): what each sowing cost and gave. Every figure is read off records the farm keeps
// already — money by hand, a bill, a cut brought in, feed sold — and all a Crop keeps of its own is which of them are its.

type Db = Pick<Database, "query"> | Tx;

type Farming = Context & {
  farm: { id: string };
  actor: { id: string };
  roles: readonly string[];
};

/** The kinds of record a Crop may have, and where each stands in its line. */
export const CROP_RECORDS = [
  "money",
  "bill",
  "receivable",
  "cut",
  "sale",
  "manure",
] as const;
export type CropRecordKind = (typeof CROP_RECORDS)[number];

export interface CropRecord {
  what: CropRecordKind;
  id: string;
}

const COLUMN = {
  money: "moneyEventId",
  bill: "supplierInvoiceId",
  receivable: "receivableId",
  cut: "feedInId",
  sale: "storeSaleId",
  manure: "productMovementId",
} as const satisfies Record<CropRecordKind, keyof typeof cropLine.$inferInsert>;

const refuse = (
  message: string,
  refusal: string,
  more: Record<string, unknown> = {}
) => new ORPCError("BAD_REQUEST", { message, data: { refusal, ...more } });

/** Whether money under this Category may be a Crop's: the farm's own cost or income entered by hand, but no wage — a
 *  month's is the person's for everything they did in it — nor a Side's. */
const mayBeACrops = (one: {
  side: string | null;
  category: { key: CategoryKey | null } | null;
}): boolean =>
  one.side === null &&
  one.category !== null &&
  one.category.key !== "wages" &&
  mayBeEnteredByHand(one.category.key) &&
  !isOutsideTheResults(one.category.key);

const CATEGORY_READ = {
  columns: { id: true, key: true, nameBn: true, nameEn: true },
} as const;
const FEED_READ = {
  columns: { id: true, nameBn: true, nameEn: true, unit: true },
} as const;
const NAME_READ = { columns: { name: true } } as const;

/** Every record a line may name, as a Crop reads it. */
const LINE_READ = {
  money: {
    columns: {
      id: true,
      direction: true,
      amountMoney: true,
      occurredAt: true,
      note: true,
    },
    with: { category: CATEGORY_READ, counterparty: NAME_READ },
  },
  bill: {
    columns: { id: true, statedMoney: true, invoicedOn: true, number: true },
    with: { category: CATEGORY_READ, supplier: NAME_READ },
  },
  receivable: {
    columns: { id: true, amountMoney: true, owedOn: true, note: true },
    with: { category: CATEGORY_READ, buyer: NAME_READ },
  },
  feedIn: {
    columns: { id: true, quantity: true, priceMoney: true, receivedOn: true },
    with: { feedItem: FEED_READ },
  },
  sale: {
    columns: { id: true, quantity: true, worthMoney: true, soldOn: true },
    with: { feedItem: FEED_READ, buyer: NAME_READ },
  },
  movement: {
    columns: { id: true, quantity: true, movedOn: true, note: true },
    with: {
      product: {
        columns: { id: true, nameBn: true, nameEn: true, unit: true },
      },
    },
  },
} as const;

const linesOf = (db: Db, farmId: string, cropId?: string) =>
  db.query.cropLine.findMany({
    where: { farmId, ...(cropId ? { cropId } : {}) },
    with: LINE_READ,
  });

type Line = Awaited<ReturnType<typeof linesOf>>[number];

const cutOf = (one: NonNullable<Line["feedIn"]>) => ({
  feedItemId: one.feedItem.id,
  quantity: Number(one.quantity),
  worthMoney: one.priceMoney,
  cutOn: farmDayOf(one.receivedOn),
});

const soldOf = (one: NonNullable<Line["sale"]>) => ({
  feedItemId: one.feedItem?.id ?? "",
  quantity: Number(one.quantity),
  worthMoney: one.worthMoney,
  soldOn: one.soldOn,
});

/** What a Crop came to, from its lines: a bill is its cost whole the day it was written, paid or not. */
const resultOf = (lines: readonly Line[]) =>
  cropResultOf({
    cuts: lines.flatMap((one) => (one.feedIn ? [cutOf(one.feedIn)] : [])),
    sold: lines.flatMap((one) => (one.sale ? [soldOf(one.sale)] : [])),
    takings: lines.flatMap((one) => [
      ...(one.money?.direction === "in" ? [one.money.amountMoney] : []),
      ...(one.receivable ? [one.receivable.amountMoney] : []),
    ]),
    costs: lines.flatMap((one) => [
      ...(one.money?.direction === "out" ? [one.money.amountMoney] : []),
      ...(one.bill ? [one.bill.statedMoney ?? 0] : []),
    ]),
  });

/** One record of a Crop's, as its page and its choices list it. */
export interface CropEntry {
  what: CropRecordKind;
  id: string;
  day: string;
  /** Money spent on it, taken for it, or neither: a cut's worth and manure are not money that moved. */
  flow: "cost" | "gave" | "none";
  nameBn: string;
  nameEn: string | null;
  /** Taka: what it cost, came to or sold for; nothing for manure, and for a cut with no Fodder Price. */
  amountMoney: number | null;
  quantity: number | null;
  unit: string | null;
  who: string | null;
  note: string | null;
}

const NOTHING = { quantity: null, unit: null, who: null, note: null };

const moneyEntry = (one: NonNullable<Line["money"]>): CropEntry => ({
  ...NOTHING,
  what: "money",
  id: one.id,
  day: farmDayOf(one.occurredAt),
  flow: one.direction === "out" ? "cost" : "gave",
  nameBn: one.category.nameBn,
  nameEn: one.category.nameEn,
  amountMoney: one.amountMoney,
  who: one.counterparty?.name ?? null,
  note: one.note,
});

const billEntry = (one: NonNullable<Line["bill"]>): CropEntry => ({
  ...NOTHING,
  what: "bill",
  id: one.id,
  day: one.invoicedOn,
  flow: "cost",
  nameBn: one.category?.nameBn ?? "",
  nameEn: one.category?.nameEn ?? null,
  amountMoney: one.statedMoney,
  who: one.supplier.name,
  note: one.number,
});

const receivableEntry = (one: NonNullable<Line["receivable"]>): CropEntry => ({
  ...NOTHING,
  what: "receivable",
  id: one.id,
  day: one.owedOn,
  flow: "gave",
  nameBn: one.category?.nameBn ?? "",
  nameEn: one.category?.nameEn ?? null,
  amountMoney: one.amountMoney,
  who: one.buyer.name,
  note: one.note,
});

const cutEntry = (one: NonNullable<Line["feedIn"]>): CropEntry => ({
  ...NOTHING,
  what: "cut",
  id: one.id,
  day: farmDayOf(one.receivedOn),
  flow: "gave",
  nameBn: one.feedItem.nameBn,
  nameEn: one.feedItem.nameEn,
  amountMoney: one.priceMoney,
  quantity: Number(one.quantity),
  unit: one.feedItem.unit,
});

const saleEntry = (one: NonNullable<Line["sale"]>): CropEntry => ({
  ...NOTHING,
  what: "sale",
  id: one.id,
  day: one.soldOn,
  flow: "gave",
  nameBn: one.feedItem?.nameBn ?? "",
  nameEn: one.feedItem?.nameEn ?? null,
  amountMoney: one.worthMoney,
  quantity: Number(one.quantity),
  unit: one.feedItem?.unit ?? null,
  who: one.buyer.name,
});

const manureEntry = (one: NonNullable<Line["movement"]>): CropEntry => ({
  ...NOTHING,
  what: "manure",
  id: one.id,
  day: one.movedOn,
  flow: "none",
  nameBn: one.product.nameBn,
  nameEn: one.product.nameEn,
  amountMoney: null,
  quantity: Number(one.quantity),
  unit: one.product.unit,
  note: one.note,
});

const entriesOf = (one: Omit<Line, "id" | "cropId">): CropEntry[] => [
  ...(one.money ? [moneyEntry(one.money)] : []),
  ...(one.bill ? [billEntry(one.bill)] : []),
  ...(one.receivable ? [receivableEntry(one.receivable)] : []),
  ...(one.feedIn ? [cutEntry(one.feedIn)] : []),
  ...(one.sale ? [saleEntry(one.sale)] : []),
  ...(one.movement ? [manureEntry(one.movement)] : []),
];

const latestFirst = (a: CropEntry, b: CropEntry) =>
  b.day.localeCompare(a.day) || b.id.localeCompare(a.id);

/** What a Crop cost, by Category, the dearest first. */
const costsByCategory = (entries: readonly CropEntry[]) => {
  const costs = new Map<
    string,
    { nameBn: string; nameEn: string | null; amountMoney: number }
  >();
  for (const one of entries) {
    if (one.flow === "cost") {
      const so = costs.get(one.nameBn);
      costs.set(one.nameBn, {
        nameBn: one.nameBn,
        nameEn: one.nameEn,
        amountMoney: (so?.amountMoney ?? 0) + (one.amountMoney ?? 0),
      });
    }
  }
  return [...costs.values()].toSorted((a, b) => b.amountMoney - a.amountMoney);
};

/** Each feed a Crop gave with its name, beside what it came to. */
const feedsNamed = (
  lines: readonly Line[],
  feeds: ReturnType<typeof resultOf>["feeds"]
) => {
  const names = new Map(
    lines.flatMap((one) => {
      const feed = one.feedIn?.feedItem ?? one.sale?.feedItem;
      return feed ? [[feed.id, feed] as const] : [];
    })
  );
  return feeds.map((one) => ({
    ...one,
    nameBn: names.get(one.feedItemId)?.nameBn ?? "",
    nameEn: names.get(one.feedItemId)?.nameEn ?? null,
    unit: names.get(one.feedItemId)?.unit ?? "kg",
  }));
};

const toRead = <T extends { landDecimals: string | null }>(row: T) => ({
  ...row,
  landDecimals: row.landDecimals === null ? null : Number(row.landDecimals),
});

/** Every Crop with what it came to so far: those still standing first, the latest begun first. */
export const cropsOf = async (db: Db, farmId: string) => {
  const rows = await db.query.crop.findMany({
    where: { farmId },
    columns: { createdBy: false, createdAt: false, farmId: false },
    orderBy: { startedOn: "desc", id: "desc" },
  });
  const lines = await linesOf(db, farmId);
  const read = rows.map((row) => {
    const its = lines.filter((one) => one.cropId === row.id);
    const result = resultOf(its);
    return {
      ...toRead(row),
      ...result,
      feeds: feedsNamed(its, result.feeds),
    };
  });
  return [
    ...read.filter((one) => one.endedOn === null),
    ...read.filter((one) => one.endedOn !== null),
  ];
};

const noSuchCrop = () =>
  new ORPCError("NOT_FOUND", { message: "No such crop" });

/** One Crop, read whole. */
export const cropRead = async (db: Db, farmId: string, id: string) => {
  const row = await db.query.crop.findFirst({
    where: { id, farmId },
    columns: { createdBy: false, createdAt: false, farmId: false },
  });
  if (!row) {
    throw noSuchCrop();
  }
  const lines = await linesOf(db, farmId, id);
  const entries = lines.flatMap(entriesOf).toSorted(latestFirst);
  const result = resultOf(lines);
  return {
    ...toRead(row),
    ...result,
    feeds: feedsNamed(lines, result.feeds),
    costsByCategory: costsByCategory(entries),
    entries,
  };
};

/** How long before a Crop began, and after it ended, a record of it may still have been written: seed bought ahead, a bill
 *  that came late. */
const DAYS_AROUND = 120;

/** The records that may be this Crop's and are no Crop's yet, the latest first: what its page offers to add. */
export const recordsForACrop = async (db: Db, farmId: string, id: string) => {
  const row = await db.query.crop.findFirst({ where: { id, farmId } });
  if (!row) {
    throw noSuchCrop();
  }
  const from = addDays(row.startedOn, 0 - DAYS_AROUND);
  const until = addDays(row.endedOn ?? "9000-01-01", DAYS_AROUND);
  const within = { gte: from, lte: until };
  const at = {
    gte: new Date(`${from}T00:00:00Z`),
    lte: new Date(`${until}T23:59:59Z`),
  };
  // One read after another: asked inside a transaction, there is one connection to ask on.
  const taken = await db.query.cropLine.findMany({ where: { farmId } });
  const money = await db.query.moneyEvent.findMany({
    where: {
      farmId,
      source: "by_hand",
      purseVentureId: THE_FARMS_PURSE,
      occurredAt: at,
    },
    columns: { ...LINE_READ.money.columns, side: true },
    with: LINE_READ.money.with,
  });
  const bills = await db.query.supplierInvoice.findMany({
    where: { farmId, statedMoney: { isNotNull: true }, invoicedOn: within },
    columns: { ...LINE_READ.bill.columns, side: true },
    with: LINE_READ.bill.with,
  });
  const owed = await db.query.statedReceivable.findMany({
    where: { farmId, kind: "other", owedOn: within },
    columns: LINE_READ.receivable.columns,
    with: LINE_READ.receivable.with,
  });
  const cuts = await db.query.feedIn.findMany({
    where: { farmId, kind: "harvest", receivedOn: at },
    columns: LINE_READ.feedIn.columns,
    with: LINE_READ.feedIn.with,
  });
  const sales = await db.query.storeSale.findMany({
    where: { farmId, feedItemId: { isNotNull: true }, soldOn: within },
    columns: LINE_READ.sale.columns,
    with: LINE_READ.sale.with,
  });
  const manure = await db.query.farmProductMovement.findMany({
    where: { farmId, kind: "used", movedOn: within },
    columns: LINE_READ.movement.columns,
    with: LINE_READ.movement.with,
  });
  const isTaken = new Set(
    taken.flatMap((one) =>
      CROP_RECORDS.flatMap((what) => one[COLUMN[what]] ?? [])
    )
  );
  // Only what this Crop gave is offered as sold of it.
  const itsFeeds = new Set(
    cuts
      .filter((one) =>
        taken.some((line) => line.cropId === id && line.feedInId === one.id)
      )
      .map((one) => one.feedItem.id)
  );
  return [
    ...money.filter(mayBeACrops).map(moneyEntry),
    ...bills.filter(mayBeACrops).map(billEntry),
    ...owed
      .filter((one) => mayBeACrops({ side: null, category: one.category }))
      .map(receivableEntry),
    ...cuts.map(cutEntry),
    ...sales
      .filter((one) => one.feedItem && itsFeeds.has(one.feedItem.id))
      .map(saleEntry),
    ...manure.map(manureEntry),
  ]
    .filter((one) => !isTaken.has(one.id))
    .toSorted(latestFirst);
};

const notACrops = () =>
  refuse(
    "Only the farm's own cost or income, named to no Side, is a crop's",
    "not_a_crops_money"
  );

/** How much of a feed a Crop gave and has not sold: its cuts less its sales, leaving one record out of each. */
const unsoldOf = async (
  tx: Tx,
  farmId: string,
  cropId: string,
  feedItemId: string,
  leavingOut: string
): Promise<number> => {
  let left = 0;
  for (const one of await linesOf(tx, farmId, cropId)) {
    if (
      one.feedIn?.feedItem.id === feedItemId &&
      one.feedIn.id !== leavingOut
    ) {
      left += Number(one.feedIn.quantity);
    }
    if (one.sale?.feedItem?.id === feedItemId && one.sale.id !== leavingOut) {
      left -= Number(one.sale.quantity);
    }
  }
  return Math.round(left * 10) / 10;
};

/** Refuses a record no Crop can have: there is no such record of the farm's, or it is of another kind. */
const MAY_BE_ITS: Record<
  CropRecordKind,
  (tx: Tx, farmId: string, cropId: string, id: string) => Promise<void>
> = {
  money: async (tx, farmId, _cropId, id) => {
    const one = await tx.query.moneyEvent.findFirst({
      where: {
        id,
        farmId,
        source: "by_hand",
        purseVentureId: THE_FARMS_PURSE,
      },
      columns: { side: true },
      with: { category: CATEGORY_READ },
    });
    if (!(one && mayBeACrops(one))) {
      throw notACrops();
    }
  },
  bill: async (tx, farmId, _cropId, id) => {
    const one = await tx.query.supplierInvoice.findFirst({
      where: { id, farmId, statedMoney: { isNotNull: true } },
      columns: { side: true },
      with: { category: CATEGORY_READ },
    });
    if (!(one && mayBeACrops(one))) {
      throw notACrops();
    }
  },
  receivable: async (tx, farmId, _cropId, id) => {
    const one = await tx.query.statedReceivable.findFirst({
      where: { id, farmId, kind: "other" },
      columns: { id: true },
      with: { category: CATEGORY_READ },
    });
    if (!(one && mayBeACrops({ side: null, category: one.category }))) {
      throw notACrops();
    }
  },
  cut: async (tx, farmId, _cropId, id) => {
    const one = await tx.query.feedIn.findFirst({
      where: { id, farmId, kind: "harvest" },
      columns: { id: true },
    });
    if (!one) {
      throw refuse("Only what was cut on the farm is a crop's", "not_a_cut");
    }
  },
  sale: async (tx, farmId, cropId, id) => {
    const one = await tx.query.storeSale.findFirst({
      where: { id, farmId, feedItemId: { isNotNull: true } },
      columns: { feedItemId: true, quantity: true },
    });
    const most = one?.feedItemId
      ? await unsoldOf(tx, farmId, cropId, one.feedItemId, id)
      : 0;
    if (!one || Number(one.quantity) > most) {
      throw refuse(
        "The crop did not give that much of it",
        "more_than_the_crop_gave",
        { most: Math.max(0, most) }
      );
    }
  },
  manure: async (tx, farmId, _cropId, id) => {
    const one = await tx.query.farmProductMovement.findFirst({
      where: { id, farmId, kind: "used" },
      columns: { id: true },
    });
    if (!one) {
      throw refuse("Only what went on the land is a crop's", "not_on_the_land");
    }
  },
};

/** A cut taken off a Crop that sold of it: refused where the rest of its cuts would not cover what it sold. */
const assertItsSalesStand = async (
  tx: Tx,
  farmId: string,
  line: typeof cropLine.$inferSelect
) => {
  if (!line.feedInId) {
    return;
  }
  const cut = await tx.query.feedIn.findFirst({
    where: { id: line.feedInId, farmId },
    columns: { feedItemId: true },
  });
  if (
    cut &&
    (await unsoldOf(tx, farmId, line.cropId, cut.feedItemId, line.feedInId)) < 0
  ) {
    throw refuse(
      "The crop sold some of what was cut: take its sales off first",
      "the_crop_sold_of_it"
    );
  }
};

/**
 * Says a record is a Crop's, moves it from another's, or — for no Crop — says it is none's. The record itself is not
 * touched, but the months its figures stand in read otherwise (ADR 0045), so a **Closed Month** is asked. One written as a
 * Crop's from the first asked as it was written; a cut, like every barn record, asks nothing.
 */
export const sayWhoseCrop = async (
  tx: Tx,
  context: Farming,
  record: CropRecord,
  cropId: string | null,
  now: Date,
  from: "written" | "said" = "written"
): Promise<void> => {
  const farmId = context.farm.id;
  const column = COLUMN[record.what];
  const before =
    (await tx.query.cropLine.findFirst({
      where: { farmId, [column]: record.id },
    })) ?? null;
  if ((before?.cropId ?? null) === cropId) {
    return;
  }
  if (cropId !== null) {
    const crop = await tx.query.crop.findFirst({
      where: { id: cropId, farmId },
      columns: { id: true },
    });
    if (!crop) {
      throw noSuchCrop();
    }
    await MAY_BE_ITS[record.what](tx, farmId, cropId, record.id);
  }
  if (from === "said" && (before === null) !== (cropId === null)) {
    await answerForACrops(tx, changeByOf(context, now), record, !before);
  }
  if (before) {
    await assertItsSalesStand(tx, farmId, before);
    await tx.delete(cropLine).where(eq(cropLine.id, before.id));
  }
  const after =
    cropId === null
      ? null
      : {
          id: uuidv7(now),
          farmId,
          cropId,
          [column]: record.id,
          recordedBy: context.actor.id,
          recordedAt: now,
        };
  if (after) {
    await tx.insert(cropLine).values(after);
  }
  await audited(context).recordEvent(tx, {
    entity: "crop_line",
    entityId: after?.id ?? before?.id ?? record.id,
    action: before ? "update" : "create",
    before,
    after,
  });
};

/** Refuses money put right into what no Crop can have — a Side's, a wage — while a Crop has it. */
export const assertStillACrops = async (
  tx: Tx,
  farmId: string,
  moneyEventId: string
): Promise<void> => {
  const line = await tx.query.cropLine.findFirst({
    where: { farmId, moneyEventId },
    columns: { id: true },
  });
  if (line) {
    await MAY_BE_ITS.money(tx, farmId, "", moneyEventId);
  }
};

/** Says records are a Crop's, or — for no Crop — no Crop's, all of them or none: behind the one lock a sale takes too, so
 *  what a Crop has left to sell is read and then taken by one at a time. */
export const sayWhoseCrops = async (
  context: Farming,
  records: readonly CropRecord[],
  cropId: string | null
): Promise<void> => {
  const now = context.clock.now();
  // A Crop is given its cuts before what was sold of them, and lets go of them after, whichever was ticked first.
  const salesLast = (one: CropRecord) =>
    Number(one.what === "sale") * (cropId === null ? -1 : 1);
  const inOrder = records.toSorted((a, b) => salesLast(a) - salesLast(b));
  await seenWhenDone(
    context.db.transaction(async (tx) => {
      await lockTheFarm(tx, context.farm.id);
      for (const record of inOrder) {
        // oxlint-disable-next-line no-await-in-loop -- each is asked of the Crop as the one before left it
        await sayWhoseCrop(tx, context, record, cropId, now, "said");
      }
    })
  );
};
