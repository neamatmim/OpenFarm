import type { PaymentMethod } from "@OpenFarm/db/schema/money";

import type { Tx } from "./audit";
import type { Context } from "./context";
import { counterpartyNamed } from "./counterparty-store";
import type { Booking } from "./money-store";
import {
  bookMoney,
  categoryFor,
  changeByOfBooking,
  forgetTheMoneyOf,
} from "./money-store";
import { dueWhereUnsaid, numberOf } from "./supplier-bill-store";
import {
  assertInvoicePayments,
  deliveryInvoice,
  supplierNamed,
  supplierRefused,
} from "./supplier-store";

// Medicine bought on credit (the Owner, 2026-12-04; ADR 0041): its price is what its doses cost, whole, and only what was
// paid there and then is money that day. The rest stands on the shop's bill, as a feed lorry's does.

/** Whom medicine was bought from, and — where some of it was left owing — the bill it stands on and what was paid. */
export const medicineBill = async (
  tx: Tx,
  context: Context & { farm: { id: string } },
  input: {
    seller: { id?: string; name: string; address?: string; phone?: string };
    priceMoney: number;
    purchasedOn: string;
    credit?: { paidNowMoney: number; number?: string; dueOn?: string };
  },
  now: Date
): Promise<{
  sellerId: string;
  supplierInvoiceId: string | null;
  paidAtDeliveryMoney: number | null;
}> => {
  const farmId = context.farm.id;
  if (!input.credit) {
    return {
      sellerId: await counterpartyNamed(tx, farmId, input.seller, now),
      supplierInvoiceId: null,
      paidAtDeliveryMoney: null,
    };
  }
  const { paidNowMoney, number, dueOn } = input.credit;
  if (paidNowMoney > input.priceMoney) {
    supplierRefused("supplier_payment_limit");
  }
  const sellerId = await supplierNamed(
    tx,
    farmId,
    input.seller,
    now,
    input.seller.id
  );
  const said = number?.normalize("NFC");
  // Another box on a bill the shop has numbered joins it on its own dates; one with no number is a bill of its own.
  const his = said
    ? await tx.query.supplierInvoice.findMany({
        where: { farmId, counterpartyId: sellerId },
        columns: { number: true, invoicedOn: true, dueOn: true },
      })
    : [];
  const joined = his.find(
    (one) => one.number.toLowerCase() === said?.toLowerCase()
  );
  const invoice = joined ?? {
    number:
      said ??
      (await numberOf(tx, farmId, sellerId, { day: input.purchasedOn })) ??
      "",
    invoicedOn: input.purchasedOn,
    dueOn:
      dueOn ?? (await dueWhereUnsaid(tx, farmId, sellerId, input.purchasedOn)),
  };
  const owed = await deliveryInvoice(
    tx,
    context,
    {
      invoice,
      priceMoney: input.priceMoney,
      paidAtDeliveryMoney: paidNowMoney,
      receivedOn: input.purchasedOn,
    },
    sellerId,
    now,
    await categoryFor(tx, farmId, "medicine_purchase", now)
  );
  return { sellerId, ...owed };
};

/** Books the money of a Medicine Purchase as the purchase now says it: what was paid there and then, or the whole of one
 *  paid in full, and none at all for one taken wholly on credit. */
export const bookMedicineMoney = async (
  tx: Tx,
  booking: Booking,
  id: string,
  paymentMethod: PaymentMethod | undefined
): Promise<void> => {
  const row = await tx.query.medicinePurchase.findFirst({ where: { id } });
  if (!row) {
    return;
  }
  if (row.supplierInvoiceId) {
    await assertInvoicePayments(tx, row.farmId, row.supplierInvoiceId);
  }
  const paidMoney = row.paidAtDeliveryMoney ?? row.priceMoney;
  if (paidMoney === 0) {
    await forgetTheMoneyOf(
      tx,
      changeByOfBooking(booking),
      "medicine_purchase",
      id
    );
    return;
  }
  await bookMoney(tx, booking, {
    source: "medicine_purchase",
    sourceId: id,
    amountMoney: paidMoney,
    occurredAt: row.purchasedOn,
    counterpartyId: row.counterpartyId,
    paymentMethod,
  });
};
