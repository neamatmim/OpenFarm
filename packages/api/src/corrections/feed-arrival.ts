import { eq } from "@OpenFarm/db/operators";
import { feedIn } from "@OpenFarm/db/schema/feed";
import {
  farmDayOf,
  isMadeFeed,
  roundMoney,
  startOfFarmDay,
  wentShortFrom,
} from "@OpenFarm/domain";
import type { StockMovement } from "@OpenFarm/domain";
import { cameInAt } from "@OpenFarm/domain/lots";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { clearNoticesAbout } from "../alerts-store";
import type { Tx } from "../audit";
import { changeByOf } from "../closed-month-store";
import { counterpartyNamed } from "../counterparty-store";
import { farmDay } from "../farm-clock";
import { carriagesFollowTheLot } from "../feed-carriage-store";
import { venturesFedThrough } from "../feed-making-store";
import {
  lockFeedOrder,
  validateCorrectedDelivery,
} from "../feed-purchasing-store";
import { farmAccountChange, paymentMethodChange } from "../money-inputs";
import {
  accountSaid,
  bookingOf,
  farmAccountShownOf,
  forgetTheMoneyOf,
  paymentMethodOf,
} from "../money-store";
import { answerForLoadOwed, loadOwedOf } from "../owed-on-its-day";
import {
  assertShapeOf,
  bookPurchaseMoney,
  feedPriceInput,
  feedStoreOf,
  quantityInput,
  readFeedArrival,
  receivedDay,
  sellerInput,
  tellIfTheFeedCameDearer,
} from "../stock-store";
import { assertReturnsStand } from "../supplier-held-store";
import {
  assertInvoicePayments,
  verifyCorrectedInvoice,
} from "../supplier-store";
import type { CorrectionKind } from "./correction";
import { changeOf, correctionInput, somethingChanged } from "./correction";

/** A cut lot re-valued for a new quantity, at the price a kilo of it was worth the day it came in. */
const revalued = (
  row: { quantity: string; priceMoney: number | null },
  quantity: number
): number | null => {
  const was = Number(row.quantity);
  if (row.priceMoney === null || was === 0) {
    return row.priceMoney;
  }
  return roundMoney((row.priceMoney / was) * quantity);
};

/**
 * The store of this feed before it is put right, where some of that feed was sold since it came in: nothing where none was,
 * or where less of it or a later day is not what is being said.
 */
const storeWhereSoldSince = async (
  tx: Tx,
  row: { farmId: string; feedItemId: string; receivedOn: Date },
  to: { quantity?: number; receivedOn?: string; voided?: true }
): Promise<StockMovement[] | null> => {
  if (!(to.voided || to.quantity !== undefined || to.receivedOn)) {
    return null;
  }
  const sold = await tx.query.storeSale.findFirst({
    where: {
      farmId: row.farmId,
      feedItemId: row.feedItemId,
      soldOn: { gte: farmDayOf(row.receivedOn) },
    },
    columns: { id: true },
  });
  if (!sold) {
    return null;
  }
  const { movements } = await feedStoreOf(tx, row.farmId);
  return movements.get(row.feedItemId) ?? [];
};

/**
 * Refused where what was sold since would then never have been there: a buyer carried it away, so it came. What was fed is
 * not asked about — the store's count settles that — but a sale of feed the farm never had is money for nothing.
 */
const assertStillThereToSell = async (
  tx: Tx,
  row: {
    farmId: string;
    feedItemId: string;
    receivedOn: Date;
    recordedAt: Date;
  },
  before: StockMovement[] | null
): Promise<void> => {
  if (!before) {
    return;
  }
  const { movements } = await feedStoreOf(tx, row.farmId);
  const after = movements.get(row.feedItemId) ?? [];
  if (wentShortFrom(before, after, cameInAt(row.receivedOn, row.recordedAt))) {
    throw new ORPCError("BAD_REQUEST", {
      message: "Some of it was sold or used since: take that back first",
      data: { refusal: "gone_since_it_was_made" },
    });
  }
};

const loadArrival = (tx: Tx, farmId: string, id: string) =>
  tx.query.feedIn.findFirst({
    where: { id, farmId },
    with: { seller: { columns: { name: true } } },
  });

/** What putting right feed that came in may change: how much, what it cost, who sold it, the day, and how it was paid. */
export const feedArrivalCorrectionInput = correctionInput({
  quantity: changeOf(quantityInput, z.number()),
  priceMoney: changeOf(feedPriceInput, z.number().nullable()),
  paidAtDeliveryMoney: changeOf(
    z.number().min(0).max(100_000_000).multipleOf(0.01),
    z.number().nullable()
  ),
  seller: changeOf(sellerInput, z.string().nullable()),
  receivedOn: changeOf(farmDay, z.string()),
  paymentMethod: paymentMethodChange,
  /** Which Farm Account mobile money or bank money names, and its transaction ID. */
  farmAccount: farmAccountChange,
  /** Entered twice, or it never came: taken off the books with its money, by whoever may correct it in their window,
   *  the Owner at any time (the Owner, 2026-10-07). */
  voided: changeOf(z.literal(true), z.boolean()),
});

/**
 * Feed that came in, put right — and with it the Money Event of a Purchase — because 5000 kg typed for 500 would
 * otherwise sit in the store, and in its price, for good.
 */
export const feedArrivalCorrection: CorrectionKind<
  NonNullable<Awaited<ReturnType<typeof loadArrival>>>,
  z.infer<typeof feedArrivalCorrectionInput>["changes"]
> = {
  entity: "feed_in",
  table: feedIn,
  money: true,
  roles: ["owner", "manager"],
  /**
   * An arrival is what the costing prices this Feed Item's feedings from: its price and its quantity both
   * move the item's weighted average, and the average carries forward — so putting either right re-prices
   * every feeding of that item *since*, of any number of Ventures at once.
   *
   * Since when, counting from the earlier of the day it came in on and the day the Correction would move it
   * to: moving an arrival back carries its reach back with it. Feedings before that read a price this
   * arrival had no part in.
   */
  venturesOf: (tx, row, changes) => {
    // Made feed is put right on its Making, which `apply` says first: no Venture stands in the way of that answer.
    if (isMadeFeed(row)) {
      return Promise.resolve([]);
    }
    const moved = changes.receivedOn && startOfFarmDay(changes.receivedOn.to);
    const from = moved && moved < row.receivedOn ? moved : row.receivedOn;
    // And of every feed made from it since, down the chain: concentrate mixed from this bran is priced through it.
    return venturesFedThrough(tx, row.farmId, [row.feedItemId], from);
  },
  missing: "No such arrival",
  load: loadArrival,
  entry: (row) => ({ enteredAt: row.recordedAt, enteredBy: row.recordedBy }),
  shown: async (tx, row) => ({
    farmAccount: await farmAccountShownOf(tx, row.farmId, "feed_in", row.id),
    quantity: Number(row.quantity),
    priceMoney: row.priceMoney === null ? null : row.priceMoney,
    paidAtDeliveryMoney: row.paidAtDeliveryMoney,
    seller: row.seller?.name ?? null,
    receivedOn: farmDayOf(row.receivedOn),
    paymentMethod: await paymentMethodOf(tx, row.farmId, "feed_in", row.id),
    voided: false,
  }),
  shownAs: { seller: (to) => to.name },
  trail: (tx, row) => readFeedArrival(tx, row.id),
  apply: async (tx, row, to, { context, now }) => {
    // Made feed is what its Feed Making says came out: put right there, where its inputs and its worth are.
    if (isMadeFeed(row)) {
      throw new ORPCError("BAD_REQUEST", {
        message: "Made feed is put right on the making that made it",
        data: { refusal: "made_feed_is_its_making" },
      });
    }
    const order = row.purchaseOrderId
      ? await lockFeedOrder(tx, row.farmId, row.purchaseOrderId)
      : null;
    // The store is read again from what came in, so a lorry taken away leaves it as if it never came.
    await assertReturnsStand(
      tx,
      { source: "feed", id: row.id },
      { ...to, quantity: to.quantity }
    );
    const by = changeByOf(context, now);
    const owedBefore = await loadOwedOf(tx, "feed_in", row.id);
    const soldSince = await storeWhereSoldSince(tx, row, to);
    if (to.voided) {
      if (row.supplierInvoiceId) {
        await assertInvoicePayments(tx, row.farmId, row.supplierInvoiceId, {
          delivery: { id: row.id, voided: true },
        });
      }
      await forgetTheMoneyOf(tx, by, "feed_in", row.id);
      await carriagesFollowTheLot(tx, by, row.id, { gone: true });
      await tx.delete(feedIn).where(eq(feedIn.id, row.id));
      await assertStillThereToSell(tx, row, soldSince);
      await answerForLoadOwed(tx, by, "feed_in", row.id, owedBefore);
      await clearNoticesAbout(tx, row.farmId, [row.id], now);
      return;
    }
    assertShapeOf({
      kind: row.kind,
      // A Harvest carries what the farm's own fodder is worth, which nobody typed: only a price actually
      // typed into this Correction makes it "priced", and that is what a Harvest may not have.
      priced:
        row.kind === "harvest"
          ? to.priceMoney !== undefined
          : (to.priceMoney ?? row.priceMoney) !== null,
      seller: to.seller !== undefined || row.counterpartyId !== null,
    });
    const putRight = {
      ...(to.paidAtDeliveryMoney === undefined
        ? {}
        : { paidAtDeliveryMoney: to.paidAtDeliveryMoney }),
      ...(to.quantity === undefined
        ? {}
        : {
            quantity: to.quantity.toFixed(1),
            // The bags or maunds it was typed as no longer say what came: the corrected kilos do — unless it was weighed,
            // when the quantity is the scale's and the bags still say what the slip did.
            ...(row.slipQuantity === null
              ? { packKind: null, packCount: null }
              : {}),
            // A cut lot is worth its kilos at the price it came in at: fewer kilos, less fodder, and
            // the price a kilo of it was worth that day is untouched.
            ...(row.kind === "harvest"
              ? { priceMoney: revalued(row, to.quantity) }
              : {}),
          }),
      ...(to.priceMoney === undefined ? {} : { priceMoney: to.priceMoney }),
      ...(to.receivedOn === undefined
        ? {}
        : { receivedOn: receivedDay(to.receivedOn, now) }),
      ...(to.seller === undefined
        ? {}
        : {
            counterpartyId: await counterpartyNamed(
              tx,
              row.farmId,
              to.seller,
              now
            ),
          }),
    };
    await verifyCorrectedInvoice(
      tx,
      { ...row, ...putRight },
      to.paidAtDeliveryMoney !== undefined,
      context.roles.includes("owner")
    );
    if (order) {
      await validateCorrectedDelivery(
        tx,
        order,
        { ...row, ...putRight },
        context.roles.includes("owner")
      );
    }
    // Nothing of the record itself may have changed: a Correction may name only how it was paid
    // for, and an update with no values to set is a database error rather than a no-op.
    if (somethingChanged(putRight)) {
      await tx.update(feedIn).set(putRight).where(eq(feedIn.id, row.id));
    }
    // What bringing it cost is shared by what came: put right, it is shared again.
    if (to.quantity !== undefined) {
      await carriagesFollowTheLot(tx, by, row.id, { gone: false });
    }
    await bookPurchaseMoney(
      tx,
      bookingOf(
        context,
        context.roleUsed,
        now,
        to.farmAccount ? accountSaid(["feed_in"], to.farmAccount) : undefined
      ),
      row.id,
      to.paymentMethod
    );
    await assertStillThereToSell(tx, row, soldSince);
    await answerForLoadOwed(tx, by, "feed_in", row.id, owedBefore);
    // A price put right — or a quantity — may now make it dearer than the last lot; told once for the arrival.
    await tellIfTheFeedCameDearer(tx, context.farm, row.id, now);
  },
};
