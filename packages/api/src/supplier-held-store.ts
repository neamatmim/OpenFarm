import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import type { PaymentMethod } from "@OpenFarm/db/schema/money";
import {
  supplierHeld,
  supplierHeldUse,
} from "@OpenFarm/db/schema/supplier-held";
import {
  farmDayOf,
  leastOnHandFrom,
  roundKg,
  roundMoney,
  startOfFarmDay,
} from "@OpenFarm/domain";
import { cameInAt, expiryWindow } from "@OpenFarm/domain/lots";
import { heldFits, heldMoneyOf } from "@OpenFarm/domain/supplier-credit";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import { audited } from "./audit";
import type { ChangeBy, ChangeToWeigh } from "./closed-month-store";
import {
  aboutMoney,
  answerToClosedMonths,
  changeByOf,
} from "./closed-month-store";
import type { Context } from "./context";
import { lockTheFarm } from "./farm-lock";
import { medicineStockOf } from "./medicine-stock";
import { accountSaid, bookMoney, bookingOf } from "./money-store";
import { saveOnce } from "./saved-once";
import { feedStoreOf } from "./stock-store";
import { billCategoryOf } from "./supplier-bill-store";
import {
  assertInvoicePayments,
  paidFor,
  supplierNamed,
} from "./supplier-store";
import { seenWhenDone } from "./writes-seen";

// What a supplier holds of the farm's (the Owner, 2026-12-04; ADR 0042): money given ahead of the goods, the price of goods
// sent back to him, a sum he let off. Kept by the supplier and by what it is for, as his bills are; it meets a bill of his
// of the same kind, or comes back as money, and is never more than he holds on any day.

type Db = Pick<Database, "query"> | Tx;

type Keeping = Context & {
  farm: NonNullable<Context["farm"]>;
  actor: NonNullable<Context["actor"]>;
  roles: readonly string[];
  roleUsed: NonNullable<Context["roleUsed"]>;
};

const refuse = (message: string, refusal: string, figures: object = {}) =>
  new ORPCError("BAD_REQUEST", { message, data: { refusal, ...figures } });

/** Whose it is and what for: what a sum held can meet, and what its days are weighed over. */
interface HeldFor {
  counterpartyId: string;
  categoryId: string | null;
}

const thoseOf = async (db: Db, farmId: string, whose?: Partial<HeldFor>) => {
  const where = {
    farmId,
    ...(whose?.counterpartyId ? { counterpartyId: whose.counterpartyId } : {}),
    ...(whose?.categoryId === undefined
      ? {}
      : {
          categoryId:
            whose.categoryId === null
              ? { isNull: true as const }
              : whose.categoryId,
        }),
  };
  // One read after another: inside a transaction there is one connection to ask on.
  const came = await db.query.supplierHeld.findMany({
    where,
    columns: {
      counterpartyId: true,
      categoryId: true,
      heldOn: true,
      amountMoney: true,
    },
  });
  const gone = await db.query.supplierHeldUse.findMany({
    where,
    columns: {
      counterpartyId: true,
      categoryId: true,
      usedOn: true,
      amountMoney: true,
    },
  });
  return { came, gone };
};

/** What every supplier holds of the farm's, all of it or as at a day's end: what the months add to the farm's capital. */
export const heldBySuppliers = async (
  db: Db,
  farmId: string,
  asOf?: string
): Promise<number> => {
  const { came, gone } = await thoseOf(db, farmId);
  return heldMoneyOf(came, gone, asOf);
};

/** Whose and what for, as one word. */
const keyOf = (one: HeldFor) => `${one.counterpartyId}|${one.categoryId ?? ""}`;

/** What each supplier holds, by what it is for: `null` for feed. Only where he holds any. */
export const heldByEach = async (db: Db, farmId: string) => {
  const { came, gone } = await thoseOf(db, farmId);
  return [...new Map(came.map((one) => [keyOf(one), one])).values()].flatMap(
    (one) => {
      const its = (row: HeldFor) => keyOf(row) === keyOf(one);
      const heldMoney = heldMoneyOf(came.filter(its), gone.filter(its));
      return heldMoney > 0
        ? [
            {
              counterpartyId: one.counterpartyId,
              categoryId: one.categoryId,
              heldMoney,
            },
          ]
        : [];
    }
  );
};

/** Every sum one supplier came to hold, and every one gone of it, the latest first: what each was, and of which goods. */
export const heldHistoryOf = async (
  db: Pick<Database, "query">,
  farmId: string,
  counterpartyId: string
) => {
  const [came, gone] = await Promise.all([
    db.query.supplierHeld.findMany({
      where: { farmId, counterpartyId },
      columns: {
        id: true,
        kind: true,
        categoryId: true,
        amountMoney: true,
        heldOn: true,
        note: true,
        feedQuantity: true,
        doses: true,
      },
      with: {
        category: { columns: { nameBn: true, nameEn: true } },
        feedIn: {
          columns: {},
          with: {
            feedItem: { columns: { nameBn: true, nameEn: true, unit: true } },
          },
        },
        medicinePurchase: {
          columns: {},
          with: { product: { columns: { nameBn: true, nameEn: true } } },
        },
      },
      orderBy: { heldOn: "desc", id: "desc" },
    }),
    db.query.supplierHeldUse.findMany({
      where: { farmId, counterpartyId },
      columns: {
        id: true,
        categoryId: true,
        amountMoney: true,
        usedOn: true,
      },
      with: {
        category: { columns: { nameBn: true, nameEn: true } },
        invoice: { columns: { number: true } },
      },
      orderBy: { usedOn: "desc", id: "desc" },
    }),
  ]);
  return {
    heldCame: came.map(
      ({ feedQuantity, doses, feedIn, medicinePurchase, ...one }) => ({
        ...one,
        goods:
          one.kind === "returned"
            ? {
                what: feedIn?.feedItem ?? medicinePurchase?.product ?? null,
                /** In the feed's own unit, or nothing for medicine, whose quantity is doses. */
                unit: feedIn?.feedItem.unit ?? null,
                quantity: Number(feedQuantity ?? doses ?? 0),
              }
            : null,
      })
    ),
    heldGone: gone,
  };
};

/** Refuses a write that would have more gone of what he holds than he held, on any day: asked of it as it now stands. */
export const assertHeldFits = async (
  tx: Tx,
  farmId: string,
  whose: HeldFor
): Promise<void> => {
  const { came, gone } = await thoseOf(tx, farmId, whose);
  if (!heldFits(came, gone)) {
    throw refuse(
      "That is more than the supplier holds of the farm's",
      "more_than_supplier_holds"
    );
  }
};

/** Something of a supplier's, dated, as a Closed Month weighs it: no money moves by it, but where the farm stood does. */
export const answerForHeld = async (
  tx: Tx,
  by: ChangeBy,
  row: { id: string; counterpartyId: string; amountMoney: number; on: string },
  what: "written" | "voided"
): Promise<void> => {
  const weighed = {
    at: startOfFarmDay(row.on),
    amountMoney: row.amountMoney,
    purseVentureId: null,
    rest: row.counterpartyId,
  };
  const change: ChangeToWeigh = {
    recordId: row.id,
    source: "supplier_held",
    before: what === "voided" ? weighed : undefined,
    after: what === "written" ? weighed : undefined,
    about: aboutMoney(by.farmId, {
      source: "stated",
      sourceId: row.id,
      counterpartyId: row.counterpartyId,
    }),
  };
  await answerToClosedMonths(tx, by, [change]);
};

/** How money came or went, as the form says it. */
export interface MoneySaid {
  paymentMethod: PaymentMethod;
  farmAccountId?: string;
  reference?: string;
}

/** What becomes of a sum he came to hold: kept for his next bill, taken off one now, or paid back there and then. */
export type Becomes =
  | { how: "kept" }
  | { how: "bill"; invoiceId: string }
  | ({ how: "money" } & MoneySaid);

const notYet = (day: string, now: Date) => {
  if (day > farmDayOf(now)) {
    throw refuse("That day has not come yet", "moved_in_the_future");
  }
};

/** A use as a Closed Month is asked of it. */
const asWeighed = (row: {
  id: string;
  counterpartyId: string;
  amountMoney: number;
  usedOn: string;
}) => ({
  id: row.id,
  counterpartyId: row.counterpartyId,
  amountMoney: row.amountMoney,
  on: row.usedOn,
});

/** Takes so much of what he holds off a bill of his, or books it paid back: one write, weighed against what he held that
 *  day and, for a bill, against what it still owes. */
const goes = async (
  tx: Tx,
  context: Keeping,
  one: HeldFor & { amountMoney: number; on: string },
  becomes: Exclude<Becomes, { how: "kept" }>,
  now: Date
): Promise<string> => {
  const farmId = context.farm.id;
  const id = uuidv7(now);
  if (becomes.how === "bill") {
    const bill = await tx.query.supplierInvoice.findFirst({
      where: { id: becomes.invoiceId, farmId },
      columns: { counterpartyId: true, categoryId: true },
    });
    if (
      bill?.counterpartyId !== one.counterpartyId ||
      bill.categoryId !== one.categoryId
    ) {
      throw refuse(
        "What he holds meets only a bill of his for the same thing",
        "held_for_another_kind"
      );
    }
  }
  const row = {
    id,
    farmId,
    counterpartyId: one.counterpartyId,
    categoryId: one.categoryId,
    invoiceId: becomes.how === "bill" ? becomes.invoiceId : null,
    amountMoney: one.amountMoney,
    usedOn: one.on,
    recordedBy: context.actor.id,
    recordedByRole: context.roleUsed,
    recordedAt: now,
  };
  await tx.insert(supplierHeldUse).values(row);
  await assertHeldFits(tx, farmId, one);
  if (becomes.how === "bill") {
    await assertInvoicePayments(tx, farmId, becomes.invoiceId);
    await answerForHeld(
      tx,
      changeByOf(context, now),
      asWeighed(row),
      "written"
    );
  } else {
    await bookMoney(
      tx,
      bookingOf(
        context,
        context.roleUsed,
        now,
        accountSaid(["supplier_refund"], becomes)
      ),
      {
        source: "supplier_refund",
        sourceId: id,
        amountMoney: one.amountMoney,
        occurredAt: startOfFarmDay(one.on),
        counterpartyId: one.counterpartyId,
        paymentMethod: becomes.paymentMethod,
      }
    );
  }
  await audited(context).recordEvent(tx, {
    entity: "supplier_held_use",
    entityId: id,
    action: "create",
    after: row,
  });
  return id;
};

/** One save of these, once however often its form arrives, under the farm's one lock. */
const savedOnce = (
  context: Keeping,
  key: string | undefined,
  said: unknown,
  write: (tx: Tx, id: string, now: Date) => Promise<void>
) => {
  const now = context.clock.now();
  const id = uuidv7(now);
  return saveOnce(
    context,
    { key, entity: "supplier_held", id, said },
    (claim) =>
      seenWhenDone(
        context.db.transaction(async (tx) => {
          await lockTheFarm(tx, context.farm.id);
          await claim(tx);
          await write(tx, id, now);
        })
      )
  );
};

/** Writes a sum he came to hold, and says so on the trail. */
const comes = async (
  tx: Tx,
  context: Keeping,
  row: Omit<
    typeof supplierHeld.$inferInsert,
    "farmId" | "recordedBy" | "recordedByRole" | "recordedAt"
  >,
  now: Date
) => {
  const written = {
    ...row,
    farmId: context.farm.id,
    recordedBy: context.actor.id,
    recordedByRole: context.roleUsed,
    recordedAt: now,
  };
  await tx.insert(supplierHeld).values(written);
  await audited(context).recordEvent(tx, {
    entity: "supplier_held",
    entityId: row.id,
    action: "create",
    after: written,
  });
};

/** Money given a supplier ahead of the goods: money out that day, under what it is for, and his to hold until a bill. */
export const giveAdvance = (
  context: Keeping,
  {
    key,
    ...input
  }: {
    key: string | undefined;
    name: string;
    phone?: string;
    categoryId?: string;
    amountMoney: number;
    givenOn: string;
    note?: string;
  } & MoneySaid
) =>
  savedOnce(context, key, input, async (tx, id, now) => {
    notYet(input.givenOn, now);
    const farmId = context.farm.id;
    const category = await billCategoryOf(tx, farmId, input.categoryId, 1);
    if (category.chargedToAnimals) {
      // Split over a Side's animals in the month it is paid, it would charge them for work nobody has done.
      throw refuse(
        "What is charged to the animals is paid for once it is done",
        "advance_not_for_animals"
      );
    }
    const counterpartyId = await supplierNamed(
      tx,
      farmId,
      {
        name: input.name,
        ...(input.phone ? { phone: input.phone } : {}),
      },
      now
    );
    await comes(
      tx,
      context,
      {
        id,
        counterpartyId,
        kind: "advance",
        categoryId: category.id,
        amountMoney: input.amountMoney,
        heldOn: input.givenOn,
        note: input.note ?? null,
      },
      now
    );
    await bookMoney(
      tx,
      bookingOf(
        context,
        context.roleUsed,
        now,
        accountSaid(["supplier_advance"], input)
      ),
      {
        source: "supplier_advance",
        sourceId: id,
        amountMoney: input.amountMoney,
        occurredAt: startOfFarmDay(input.givenOn),
        counterpartyId,
        paymentMethod: input.paymentMethod,
        ...paidFor({ categoryId: category.id, side: null }),
      }
    );
  });

/** What becomes of a sum just written, where it is not kept. */
const thenGoes = async (
  tx: Tx,
  context: Keeping,
  one: HeldFor & { amountMoney: number; on: string },
  becomes: Becomes,
  now: Date
) => {
  if (becomes.how !== "kept") {
    await goes(tx, context, one, becomes, now);
  }
};

/** A sum a supplier let off — short weight he owned to, a price brought down after the bill: no goods and no money. */
export const letOff = (
  context: Keeping,
  {
    key,
    ...input
  }: {
    key: string | undefined;
    supplierId: string;
    categoryId?: string;
    amountMoney: number;
    letOffOn: string;
    note: string;
    becomes: Becomes;
  }
) =>
  savedOnce(context, key, input, async (tx, id, now) => {
    notYet(input.letOffOn, now);
    const farmId = context.farm.id;
    const category = await billCategoryOf(tx, farmId, input.categoryId, 1);
    const his = await tx.query.supplierProfile.findFirst({
      where: { farmId, counterpartyId: input.supplierId },
      columns: { counterpartyId: true },
    });
    if (!his) {
      throw refuse("No such supplier", "supplier_missing");
    }
    const one = {
      counterpartyId: his.counterpartyId,
      categoryId: category.id,
      amountMoney: input.amountMoney,
      on: input.letOffOn,
    };
    await comes(
      tx,
      context,
      {
        id,
        counterpartyId: one.counterpartyId,
        kind: "allowance",
        categoryId: one.categoryId,
        amountMoney: one.amountMoney,
        heldOn: one.on,
        note: input.note,
      },
      now
    );
    await answerForHeld(
      tx,
      changeByOf(context, now),
      { id, ...one },
      "written"
    );
    await thenGoes(tx, context, one, input.becomes, now);
  });

/** Goods as they were bought, with what of them has gone back already. */
const boughtAs = async (
  tx: Tx,
  farmId: string,
  goods: { source: "feed" | "medicine"; id: string }
) => {
  if (goods.source === "feed") {
    const row = await tx.query.feedIn.findFirst({
      where: { id: goods.id, farmId, kind: "purchase" },
    });
    return row?.counterpartyId && row.priceMoney !== null
      ? {
          counterpartyId: row.counterpartyId,
          categoryId: null,
          itemId: row.feedItemId,
          quantity: Number(row.quantity),
          priceMoney: row.priceMoney,
          boughtOn: farmDayOf(row.receivedOn),
        }
      : null;
  }
  const row = await tx.query.medicinePurchase.findFirst({
    where: { id: goods.id, farmId },
  });
  if (!row) {
    return null;
  }
  const category = await tx.query.moneyCategory.findFirst({
    where: { farmId, key: "medicine_purchase" },
    columns: { id: true },
  });
  return {
    counterpartyId: row.counterpartyId,
    categoryId: category?.id ?? null,
    itemId: row.drugProductId,
    quantity: row.doses,
    priceMoney: row.priceMoney,
    boughtOn: farmDayOf(row.purchasedOn),
  };
};

/** What has gone back of one purchase already, and the money it was sent back at. */
export const returnedOf = async (
  tx: Pick<Tx, "query">,
  goods: { source: "feed" | "medicine"; id: string }
) => {
  const rows = await tx.query.supplierHeld.findMany({
    where:
      goods.source === "feed"
        ? { feedInId: goods.id }
        : { medicinePurchaseId: goods.id },
    columns: { feedQuantity: true, doses: true, amountMoney: true },
  });
  return {
    quantity: rows.reduce(
      (sum, one) => sum + Number(one.feedQuantity ?? one.doses ?? 0),
      0
    ),
    amountMoney: rows.reduce((sum, one) => sum + one.amountMoney, 0),
  };
};

/** How much of it the store can let go that day: never more than it held from then on, so nothing given since is undone. */
const inTheStore = async (
  tx: Tx,
  context: Keeping,
  source: "feed" | "medicine",
  itemId: string,
  at: Date
): Promise<number> => {
  if (source === "feed") {
    const { movements } = await feedStoreOf(tx, context.farm.id);
    return leastOnHandFrom(movements.get(itemId) ?? [], at);
  }
  const stock = await medicineStockOf(
    tx,
    context.farm.id,
    expiryWindow(context.clock.now(), context.farm.expiryWarnDays)
  );
  return stock.get(itemId)?.onHand ?? 0;
};

/** Feed or medicine sent back to whoever sold it: out of the store that day, its price his to hold — or off his bill, or
 *  paid back there and then. */
export const sendBack = (
  context: Keeping,
  {
    key,
    ...input
  }: {
    key: string | undefined;
    source: "feed" | "medicine";
    id: string;
    quantity: number;
    amountMoney: number;
    sentOn: string;
    note?: string;
    becomes: Becomes;
  }
) =>
  savedOnce(context, key, input, async (tx, id, now) => {
    notYet(input.sentOn, now);
    const goods = { source: input.source, id: input.id };
    const bought = await boughtAs(tx, context.farm.id, goods);
    if (!bought) {
      throw refuse("No such purchase", "nothing_bought_by_that");
    }
    if (input.sentOn < bought.boughtOn) {
      throw refuse("It had not come by that day", "sent_back_before_it_came");
    }
    const already = await returnedOf(tx, goods);
    const held = await inTheStore(
      tx,
      context,
      input.source,
      bought.itemId,
      cameInAt(startOfFarmDay(input.sentOn), now)
    );
    // To the tenth the store keeps: 50.3 less 20.1 is 30.199… to a computer, and the last 30.2 is there to go back.
    const most = roundKg(Math.min(bought.quantity - already.quantity, held));
    if (input.quantity > most) {
      throw refuse(
        "That is more of it than there is to send back",
        "more_than_there_is_to_send_back",
        { most: Math.max(0, most) }
      );
    }
    if (
      input.amountMoney > roundMoney(bought.priceMoney - already.amountMoney)
    ) {
      throw refuse(
        "That is more than it cost",
        "sent_back_for_more_than_it_cost"
      );
    }
    const one = {
      counterpartyId: bought.counterpartyId,
      categoryId: bought.categoryId,
      amountMoney: input.amountMoney,
      on: input.sentOn,
    };
    // Whoever sold it may have sold to the farm for cash alone till now: he keeps its money, so he is a supplier.
    await supplierNamed(
      tx,
      context.farm.id,
      { name: "" },
      now,
      one.counterpartyId
    );
    await comes(
      tx,
      context,
      {
        id,
        counterpartyId: one.counterpartyId,
        kind: "returned",
        categoryId: one.categoryId,
        amountMoney: one.amountMoney,
        heldOn: one.on,
        ...(input.source === "feed"
          ? { feedInId: input.id, feedQuantity: input.quantity.toFixed(1) }
          : { medicinePurchaseId: input.id, doses: input.quantity }),
        note: input.note ?? null,
      },
      now
    );
    await answerForHeld(
      tx,
      changeByOf(context, now),
      { id, ...one },
      "written"
    );
    await thenGoes(tx, context, one, input.becomes, now);
  });

/** Takes what he holds off a bill of his, or books it paid back to the farm. */
export const takeHeld = (
  context: Keeping,
  {
    key,
    ...input
  }: {
    key: string | undefined;
    supplierId: string;
    categoryId: string | null;
    amountMoney: number;
    usedOn: string;
    becomes: Exclude<Becomes, { how: "kept" }>;
  }
) =>
  savedOnce(context, key, input, async (tx, _id, now) => {
    notYet(input.usedOn, now);
    await goes(
      tx,
      context,
      {
        counterpartyId: input.supplierId,
        categoryId: input.categoryId,
        amountMoney: input.amountMoney,
        on: input.usedOn,
      },
      input.becomes,
      now
    );
  });

/**
 * A purchase put right or voided, some of which has gone back: never to less than went, nor to another seller, nor taken
 * off the books. What went back is put right first.
 */
export const assertReturnsStand = async (
  tx: Tx,
  goods: { source: "feed" | "medicine"; id: string },
  to: {
    quantity?: number | undefined;
    priceMoney?: number | null | undefined;
    seller?: unknown;
    voided?: true | undefined;
  }
): Promise<void> => {
  const back = await returnedOf(tx, goods);
  if (back.quantity === 0) {
    return;
  }
  if (
    to.voided ||
    to.seller !== undefined ||
    (to.quantity !== undefined && to.quantity < back.quantity) ||
    (to.priceMoney !== undefined && (to.priceMoney ?? 0) < back.amountMoney)
  ) {
    throw refuse(
      "Some of it has gone back to the seller: put that right first",
      "some_of_it_sent_back"
    );
  }
};
