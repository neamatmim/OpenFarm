import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import type { PaymentMethod } from "@OpenFarm/db/schema/money";
import { storeSale } from "@OpenFarm/db/schema/store-sale";
import type { StockMovement } from "@OpenFarm/domain";
import { roundMoney, startOfFarmDay } from "@OpenFarm/domain";
import { cameInAt } from "@OpenFarm/domain/lots";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import { audited } from "./audit";
import { assertTheHand } from "./cash-store";
import { counterpartyNamed } from "./counterparty-store";
import { sayWhoseCrop } from "./crop-store";
import { lockTheFarm } from "./farm-lock";
import {
  assertHasCome,
  assertInTheStore,
  productMovements,
} from "./farm-product-store";
import { accountSaid, bookMoney, bookingOf, categoryFor } from "./money-store";
import { assertItsDays } from "./owed-on-its-day";
import { saveOnce } from "./saved-once";
import type { Selling } from "./sold-on-credit-store";
import { writeWhatIsOwed } from "./sold-on-credit-store";
import { feedStoreOf } from "./stock-store";
import { seenWhenDone } from "./writes-seen";

// **Store Sales** (the Owner, 2026-12-04; ADR 0043): grass, maize, silage or organic manure sold out of the farm's stores.
// One record takes it out of the store, books what was paid there and then, and leaves the rest in the buyer's Receivable.

/** What is sold: a Feed Item, or a Farm Product. */
export interface Sold {
  source: "feed" | "product";
  id: string;
}

export interface StoreSaleSaid extends Sold {
  /** In its own unit. */
  quantity: number;
  worthMoney: number;
  buyer: { name: string; address?: string; phone?: string };
  soldOn: string;
  /** Some of it left owing: what was paid there and then, nothing included, and the day promised for the rest. */
  credit?: { paidNowMoney: number; promisedBy?: string };
  paymentMethod: PaymentMethod;
  farmAccountId?: string;
  reference?: string;
  heldBy?: string;
  /** The Crop it was cut from, for feed of the farm's own. */
  cropId?: string;
  note?: string;
}

const refuse = (message: string, refusal: string) =>
  new ORPCError("BAD_REQUEST", { message, data: { refusal } });

/** What the store holds of what is being sold, refused where there is no such thing to sell, or a bundle is halved. */
const itsMovements = async (
  tx: Tx,
  farmId: string,
  sold: Sold & { quantity: number }
): Promise<readonly StockMovement[]> => {
  if (sold.source === "product") {
    const product = await tx.query.farmProduct.findFirst({
      where: { id: sold.id, farmId },
      columns: { id: true },
    });
    if (!product) {
      throw new ORPCError("NOT_FOUND", { message: "No such product" });
    }
    const all = await productMovements(tx, farmId, sold.id);
    return all.get(sold.id) ?? [];
  }
  const item = await tx.query.feedItem.findFirst({
    where: { id: sold.id, farmId },
    columns: { unit: true },
  });
  if (!item) {
    throw new ORPCError("NOT_FOUND", { message: "No such feed" });
  }
  if (item.unit === "bundle" && !Number.isInteger(sold.quantity)) {
    throw refuse("A bundle is sold whole", "bundles_are_whole");
  }
  const { movements } = await feedStoreOf(tx, farmId);
  return movements.get(sold.id) ?? [];
};

/** Books what was paid there and then, under the farm's own Category for what it sells out of its stores. */
const bookWhatWasPaid = async (
  tx: Tx,
  context: Selling,
  input: StoreSaleSaid & { saleId: string; counterpartyId: string },
  paidMoney: number,
  now: Date
) => {
  const source = input.source === "feed" ? "feed_sale" : "product_sale";
  const heldBy =
    input.paymentMethod === "cash"
      ? await assertTheHand(
          tx,
          context.farm.id,
          { id: context.actor.id, roles: context.roles },
          input.heldBy
        )
      : undefined;
  await bookMoney(
    tx,
    bookingOf(context, context.roleUsed, now, accountSaid([source], input)),
    {
      source,
      sourceId: input.saleId,
      amountMoney: paidMoney,
      occurredAt: startOfFarmDay(input.soldOn),
      counterpartyId: input.counterpartyId,
      paymentMethod: input.paymentMethod,
      ...(heldBy === undefined ? {} : { heldBy }),
    }
  );
};

/** Sells out of the store, once however often its form arrives. */
export const sellFromTheStore = (
  context: Selling,
  { key, ...input }: { key: string | undefined } & StoreSaleSaid
) => {
  const now = context.clock.now();
  const farmId = context.farm.id;
  const id = uuidv7(now);
  return saveOnce(
    context,
    { key, entity: "store_sale", id, said: input },
    (claim) =>
      seenWhenDone(
        context.db.transaction(async (tx) => {
          await lockTheFarm(tx, farmId);
          await claim(tx);
          assertHasCome(input.soldOn, now);
          assertItsDays(
            { owedOn: input.soldOn, by: input.credit?.promisedBy },
            now
          );
          const paidMoney = input.credit?.paidNowMoney ?? input.worthMoney;
          const owedMoney = roundMoney(input.worthMoney - paidMoney);
          if (owedMoney < 0) {
            throw refuse(
              "More was paid than it came to",
              "paid_more_than_price"
            );
          }
          assertInTheStore(
            await itsMovements(tx, farmId, input),
            input.quantity,
            cameInAt(startOfFarmDay(input.soldOn), now)
          );
          const counterpartyId = await counterpartyNamed(
            tx,
            farmId,
            input.buyer,
            now
          );
          const receivableId = owedMoney > 0 ? uuidv7(now) : null;
          if (receivableId) {
            await writeWhatIsOwed(
              tx,
              context,
              {
                id: receivableId,
                kind: "other",
                categoryId: await categoryFor(
                  tx,
                  farmId,
                  input.source === "feed" ? "feed_sale" : "product_sale",
                  now
                ),
                counterpartyId,
                amountMoney: owedMoney,
                owedOn: input.soldOn,
                promisedBy: input.credit?.promisedBy,
                note: input.note,
              },
              now
            );
          }
          const row = {
            id,
            farmId,
            feedItemId: input.source === "feed" ? input.id : null,
            productId: input.source === "product" ? input.id : null,
            quantity: input.quantity.toFixed(1),
            worthMoney: input.worthMoney,
            counterpartyId,
            soldOn: input.soldOn,
            receivableId,
            note: input.note ?? null,
            recordedBy: context.actor.id,
            recordedByRole: context.roleUsed,
            recordedAt: now,
          };
          await tx.insert(storeSale).values(row);
          await audited(context).recordEvent(tx, {
            entity: "store_sale",
            entityId: id,
            action: "create",
            after: row,
          });
          if (input.cropId) {
            const record = { what: "sale", id } as const;
            await sayWhoseCrop(tx, context, record, input.cropId, now);
          }
          if (paidMoney > 0) {
            await bookWhatWasPaid(
              tx,
              context,
              { ...input, saleId: id, counterpartyId },
              paidMoney,
              now
            );
          }
        })
      )
  );
};

/** How many sales the list reads at once, newest first. */
const SALES_SHOWN = 200;

/** What was sold out of the stores, the latest first: what, how much, to whom, for how much, and what was left owing. */
export const storeSales = async (
  db: Pick<Database, "query">,
  farmId: string
) => {
  const rows = await db.query.storeSale.findMany({
    where: { farmId },
    with: {
      buyer: { columns: { name: true } },
      feedItem: { columns: { nameBn: true, nameEn: true, unit: true } },
      product: { columns: { nameBn: true, nameEn: true, unit: true } },
      receivable: { columns: { amountMoney: true } },
    },
    orderBy: { soldOn: "desc", id: "desc" },
    limit: SALES_SHOWN,
  });
  return rows.map((row) => ({
    id: row.id,
    soldOn: row.soldOn,
    source: row.feedItemId ? ("feed" as const) : ("product" as const),
    nameBn: (row.feedItem ?? row.product)?.nameBn ?? "",
    nameEn: (row.feedItem ?? row.product)?.nameEn ?? null,
    unit: (row.feedItem ?? row.product)?.unit ?? "kg",
    quantity: Number(row.quantity),
    worthMoney: row.worthMoney,
    /** What was left owing as it left, whatever he has paid since. */
    leftOwingMoney: row.receivable?.amountMoney ?? 0,
    buyerName: row.buyer.name,
    note: row.note,
  }));
};
