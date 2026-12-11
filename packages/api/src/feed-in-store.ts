import { uuidv7 as newId } from "@OpenFarm/db/ids";
import { feedIn } from "@OpenFarm/db/schema/feed";
import type { PaymentMethod } from "@OpenFarm/db/schema/money";
import type { FeedPack } from "@OpenFarm/domain";
import { farmDayOf } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import { audited } from "./audit";
import { changeByOf } from "./closed-month-store";
import type { Context } from "./context";
import { sayWhoseCrop } from "./crop-store";
import { lockTheFarm } from "./farm-lock";
import type { CarriageSaid } from "./feed-carriage-store";
import { writeCarriage } from "./feed-carriage-store";
import {
  lockFeedOrder,
  validateOrderedDelivery,
} from "./feed-purchasing-store";
import { accountSaid, bookingOf } from "./money-store";
import { answerForLoadOwed } from "./owed-on-its-day";
import {
  bookPurchaseMoney,
  fodderValueOf,
  readFeedArrival,
  tellIfTheFeedCameDearer,
} from "./stock-store";
import {
  deliveryInvoice,
  supplierNamed,
  verifyDeliveryInvoice,
} from "./supplier-store";
import { seenWhenDone } from "./writes-seen";

/** Who records feed coming in, on which farm, under which Role. */
type Recording = Context & {
  farm: NonNullable<Context["farm"]>;
  actor: NonNullable<Context["actor"]>;
};

/** Feed coming in as the form said it, the checks that need no lock already passed. */
export interface FeedInSaid {
  /** The Feed In's id: the phone's, so a second tap of the same lot is the same lot. */
  id: string;
  input: {
    kind: "purchase" | "harvest";
    feedItemId: string;
    purchaseOrderId?: string;
    seller?: { name: string; address?: string; phone?: string };
    supplierId?: string;
    invoice?: { number: string; invoicedOn: string; dueOn: string };
    priceMoney?: number;
    paidAtDeliveryMoney?: number;
    pack?: { kind: FeedPack; count: number };
    receivedOn: string;
    paymentMethod: PaymentMethod;
    farmAccountId?: string;
    reference?: string;
    lotNumber?: string;
    expiresOn?: string;
    /** The Crop it was cut from, for a Harvest. */
    cropId?: string;
    /** What bringing it here cost, paid to somebody other than its seller (a Feed Carriage). */
    carriage?: CarriageSaid;
  };
  item: {
    id: string;
    fodderPriceMoney: number | null;
  };
  /** What the store now holds of it: the scale's kilos where it was weighed, the slip's otherwise. */
  quantity: number;
  /** The slip's figure, in the feed's own unit. */
  slip: number;
  /** What the farm's scale showed, or null where nobody weighed it. */
  weighed: number | null;
  receivedOn: Date;
  recordedByRole: NonNullable<Context["roleUsed"]>;
  now: Date;
}

/** One Feed In written on a transaction holding the farm's lock: counted once however often the same lot arrives. */
const writeFeedIn = async (
  tx: Tx,
  context: Recording,
  {
    id,
    input,
    item,
    quantity,
    slip,
    weighed,
    receivedOn,
    recordedByRole,
    now,
  }: FeedInSaid
) => {
  const order = input.purchaseOrderId
    ? await lockFeedOrder(tx, context.farm.id, input.purchaseOrderId)
    : null;
  // Another tap may have waited behind this order's delivery lock.
  const existing = await tx.query.feedIn.findFirst({
    where: { id, farmId: context.farm.id },
  });
  if (existing) {
    if ((existing.purchaseOrderId ?? undefined) !== input.purchaseOrderId) {
      throw new ORPCError("CONFLICT", {
        data: { refusal: "feed_order_changed" },
      });
    }
    return;
  }
  const sellerId = input.seller
    ? await supplierNamed(
        tx,
        context.farm.id,
        input.seller,
        now,
        input.supplierId
      )
    : null;
  if (order) {
    await validateOrderedDelivery(
      tx,
      order,
      { ...input, quantity: Number(quantity.toFixed(1)) },
      sellerId
    );
  }
  const funding = await deliveryInvoice(tx, context, input, sellerId, now);
  await tx.insert(feedIn).values({
    id,
    farmId: context.farm.id,
    feedItemId: item.id,
    kind: input.kind,
    purchaseOrderId: order?.id ?? null,
    ...funding,
    quantity: quantity.toFixed(1),
    slipQuantity: weighed === null ? null : slip.toFixed(1),
    packKind: input.pack?.kind ?? null,
    packCount: input.pack ? String(input.pack.count) : null,
    // A purchase is worth what the farm paid; a Harvest is worth what the farm says its own
    // fodder is worth, taken from the Feed Item rather than typed by whoever cut it.
    priceMoney:
      input.kind === "harvest"
        ? fodderValueOf(item, quantity)
        : (input.priceMoney ?? null),
    counterpartyId: sellerId,
    receivedOn,
    lotNumber: input.lotNumber ?? null,
    expiresOn: input.expiresOn ?? null,
    recordedBy: context.actor.id,
    recordedByRole,
    recordedAt: now,
  });
  await verifyDeliveryInvoice(tx, context.farm.id, funding.supplierInvoiceId);
  await bookPurchaseMoney(
    tx,
    bookingOf(context, recordedByRole, now, accountSaid(["feed_in"], input)),
    id,
    input.paymentMethod
  );
  await answerForLoadOwed(tx, changeByOf(context, now), "feed_in", id, null);
  if (input.carriage) {
    // Paid the day it came, to whoever brought it: the lot's own form names it with the lot.
    await writeCarriage(tx, context, {
      id: newId(now),
      lotIds: [id],
      paidOn: farmDayOf(receivedOn),
      said: input.carriage,
      role: recordedByRole,
      now,
    });
  }
  await tellIfTheFeedCameDearer(tx, context.farm, id, now);
  await audited(context).recordEvent(tx, {
    entity: "feed_in",
    entityId: id,
    action: "create",
    after: await readFeedArrival(tx, id),
  });
  if (input.cropId) {
    await sayWhoseCrop(tx, context, { what: "cut", id }, input.cropId, now);
  }
};

/**
 * Feed In written behind the supplier's and the order's locks: refused where it would overrun its order, counted once
 * however often the same lot arrives, its invoice and money booked with it, and the Owner told if it came dearer.
 */
export const recordFeedIn = async (context: Recording, said: FeedInSaid) => {
  await seenWhenDone(
    context.db.transaction(async (tx) => {
      await lockTheFarm(tx, context.farm.id);
      await writeFeedIn(tx, context, said);
    })
  );
};

/**
 * Feed bought on one bill (the Owner, 2026-12-11): every lot written as its own Feed In, all at once or none, joined
 * to the bill they share where they share one, and what bringing them cost shared over them all.
 */
export const recordFeedBill = async (
  context: Recording,
  {
    lots,
    carriage,
  }: {
    lots: readonly FeedInSaid[];
    /** What bringing the lorry here cost, paid to whoever brought it, the day the feed came. */
    carriage?: { id: string; paidOn: string; said: CarriageSaid };
  }
) => {
  await seenWhenDone(
    context.db.transaction(async (tx) => {
      await lockTheFarm(tx, context.farm.id);
      for (const lot of lots) {
        // oxlint-disable-next-line no-await-in-loop -- one lot after another, in one transaction, onto one bill
        await writeFeedIn(tx, context, lot);
      }
      const [first] = lots;
      if (carriage && first) {
        await writeCarriage(tx, context, {
          id: carriage.id,
          lotIds: lots.map((one) => one.id),
          paidOn: carriage.paidOn,
          said: carriage.said,
          role: first.recordedByRole,
          now: first.now,
        });
      }
    })
  );
};
