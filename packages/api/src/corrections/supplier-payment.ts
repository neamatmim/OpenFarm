import { eq } from "@OpenFarm/db/operators";
import { supplierPayment } from "@OpenFarm/db/schema/supplier";
import { isAFarmDay, startOfFarmDay } from "@OpenFarm/domain";
import { z } from "zod";

import type { Tx } from "../audit";
import { changeByOf } from "../closed-month-store";
import { herdCostOf } from "../cost-store";
import { farmDay } from "../farm-clock";
import { enteredOn } from "../money-by-hand-store";
import { farmAccountChange, paymentMethodChange } from "../money-inputs";
import {
  accountSaid,
  bookingOf,
  bookMoney,
  farmAccountShownOf,
  forgetTheMoneyOf,
} from "../money-store";
import {
  assertInvoicePayments,
  paidFor,
  supplierRefused,
} from "../supplier-store";
import type { CorrectionKind } from "./correction";
import { changeOf, correctionInput } from "./correction";
import { venturesSplitOver } from "./money-by-hand";

const load = (tx: Tx, farmId: string, id: string) =>
  tx.query.supplierPayment.findFirst({ where: { id, farmId } });
export const supplierPaymentCorrectionInput = correctionInput({
  amountMoney: changeOf(
    z.number().positive().max(100_000_000).multipleOf(0.01),
    z.number()
  ),
  paidOn: changeOf(farmDay, z.string()),
  paymentMethod: paymentMethodChange,
  farmAccount: farmAccountChange,
  note: changeOf(z.string().trim().max(500).nullable(), z.string().nullable()),
  voided: changeOf(z.literal(true), z.boolean()),
});

export const supplierPaymentCorrection: CorrectionKind<
  NonNullable<Awaited<ReturnType<typeof load>>>,
  z.infer<typeof supplierPaymentCorrectionInput>["changes"]
> = {
  entity: "supplier_payment",
  table: supplierPayment,
  money: true,
  roles: ["owner"],
  missing: "No such supplier payment",
  /** A payment on a bill charged to the animals — a visiting vet's — is split over a Side's in its month: the Ventures it
   *  reaches where it sits, and where its day would move it. */
  venturesOf: async (tx, row, changes) => {
    const bill = await tx.query.supplierInvoice.findFirst({
      where: { id: row.invoiceId, farmId: row.farmId },
      columns: { side: true, categoryId: true },
      with: { category: { columns: { chargedToAnimals: true } } },
    });
    const days = [row.paidOn, changes.paidOn?.to ?? row.paidOn];
    const costs = days.flatMap((day) => {
      const cost = herdCostOf({
        at: startOfFarmDay(day),
        side: bill?.side ?? null,
        categoryId: bill?.categoryId ?? "",
        chargedToAnimals: bill?.category?.chargedToAnimals ?? false,
        // Which animals, not how much: a share of nothing still names the mouth it was charged to.
        amount: 0,
      });
      return cost ? [cost] : [];
    });
    return await venturesSplitOver(tx, row.farmId, costs);
  },
  load,
  entry: (row) => ({ enteredAt: row.recordedAt, enteredBy: row.recordedBy }),
  shown: async (tx, row) => ({
    amountMoney: row.amountMoney,
    paidOn: row.paidOn,
    paymentMethod: row.paymentMethod,
    farmAccount: await farmAccountShownOf(
      tx,
      row.farmId,
      "supplier_payment",
      row.id
    ),
    note: row.note,
    voided: false,
  }),
  trail: async (tx, row) => (await load(tx, row.farmId, row.id)) ?? null,
  apply: async (tx, row, to, { context, now }) => {
    if (to.voided) {
      await forgetTheMoneyOf(
        tx,
        changeByOf(context, now),
        "supplier_payment",
        row.id
      );
      await tx.delete(supplierPayment).where(eq(supplierPayment.id, row.id));
      return;
    }
    const amountMoney = to.amountMoney ?? row.amountMoney;
    const paidOn = to.paidOn ?? row.paidOn;
    enteredOn(paidOn, now);
    if (!isAFarmDay(paidOn)) {
      supplierRefused("supplier_invoice_days");
    }
    const invoice = await assertInvoicePayments(tx, row.farmId, row.invoiceId, {
      payment: { id: row.id, paidOn, amountMoney },
    });
    const paymentMethod = to.paymentMethod ?? row.paymentMethod;
    const note = to.note === undefined ? row.note : to.note;
    await tx
      .update(supplierPayment)
      .set({ amountMoney, paidOn, paymentMethod, note })
      .where(eq(supplierPayment.id, row.id));
    await bookMoney(
      tx,
      bookingOf(
        context,
        context.roleUsed,
        now,
        to.farmAccount
          ? accountSaid(["supplier_payment"], to.farmAccount)
          : undefined
      ),
      {
        source: "supplier_payment",
        sourceId: row.id,
        amountMoney,
        occurredAt: startOfFarmDay(paidOn),
        counterpartyId: invoice.counterpartyId,
        paymentMethod,
        ...paidFor(invoice),
      }
    );
  },
};
