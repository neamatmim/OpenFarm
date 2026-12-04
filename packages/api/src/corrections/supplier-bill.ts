import { eq } from "@OpenFarm/db/operators";
import { supplierInvoice } from "@OpenFarm/db/schema/supplier";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import type { Tx } from "../audit";
import { changeByOf } from "../closed-month-store";
import { farmDay } from "../farm-clock";
import { amountInput } from "../money-inputs";
import { answerForOwed, assertItsDays } from "../owed-on-its-day";
import { assertInvoicePayments } from "../supplier-store";
import type { CorrectionKind } from "./correction";
import { changeOf, correctionInput } from "./correction";

/** A bill that stands by what it says, and no other: any other's value is its loads', put right on them. */
const loadBill = async (tx: Tx, farmId: string, id: string) => {
  const row = await tx.query.supplierInvoice.findFirst({
    where: { id, farmId, statedMoney: { isNotNull: true } },
  });
  return row?.statedMoney === undefined || row.statedMoney === null
    ? undefined
    : { ...row, statedMoney: row.statedMoney };
};

export const statedBillCorrectionInput = correctionInput({
  amountMoney: changeOf(amountInput, z.number()),
  owedOn: changeOf(farmDay, z.string()),
  dueOn: changeOf(farmDay, z.string()),
  voided: changeOf(z.literal(true), z.boolean()),
});

/** A bill that stands by what it says, put right — how much, its day, when it is due — by whoever may write one, never to
 *  less than was paid on it; taken off only where nothing stands on it. */
export const statedBillCorrection: CorrectionKind<
  NonNullable<Awaited<ReturnType<typeof loadBill>>>,
  z.infer<typeof statedBillCorrectionInput>["changes"]
> = {
  entity: "supplier_invoice",
  table: supplierInvoice,
  money: true,
  roles: ["owner", "manager"],
  missing: "No such bill",
  load: loadBill,
  entry: (row) => ({ enteredAt: row.recordedAt, enteredBy: row.recordedBy }),
  shown: (_tx, row) =>
    Promise.resolve({
      amountMoney: row.statedMoney,
      owedOn: row.invoicedOn,
      dueOn: row.dueOn,
      voided: false,
    }),
  trail: async (tx, row) => (await loadBill(tx, row.farmId, row.id)) ?? null,
  apply: async (tx, row, to, { context, now }) => {
    const by = changeByOf(context, now);
    const was = {
      owedOn: row.invoicedOn,
      amountMoney: row.statedMoney,
      counterpartyId: row.counterpartyId,
    };
    if (to.voided) {
      const standing = await tx.query.supplierInvoice.findFirst({
        where: { id: row.id },
        columns: { id: true },
        with: {
          deliveries: { columns: { id: true } },
          medicines: { columns: { id: true } },
          payments: { columns: { id: true } },
          // What his advance, or goods sent back to him, took off it.
          heldUses: { columns: { id: true } },
          photo: { columns: { invoiceId: true } },
        },
      });
      if (
        standing &&
        (standing.deliveries.length > 0 ||
          standing.medicines.length > 0 ||
          standing.payments.length > 0 ||
          standing.heldUses.length > 0 ||
          standing.photo)
      ) {
        throw new ORPCError("BAD_REQUEST", {
          message:
            "A load, a payment or a copy stands on that bill: put its amount right instead",
          data: { refusal: "bill_in_use" },
        });
      }
      await answerForOwed(tx, by, "supplier_invoice", row.id, was, null);
      await tx.delete(supplierInvoice).where(eq(supplierInvoice.id, row.id));
      return;
    }
    const next = {
      invoicedOn: to.owedOn ?? row.invoicedOn,
      dueOn: to.dueOn ?? row.dueOn,
      statedMoney: to.amountMoney ?? row.statedMoney,
    };
    assertItsDays({ owedOn: next.invoicedOn, by: next.dueOn }, now);
    await answerForOwed(tx, by, "supplier_invoice", row.id, was, {
      ...was,
      owedOn: next.invoicedOn,
      amountMoney: next.statedMoney,
    });
    await tx
      .update(supplierInvoice)
      .set(next)
      .where(eq(supplierInvoice.id, row.id));
    // Asked of the bill as it now stands: no payment before its day, nor more paid on it than it comes to.
    await assertInvoicePayments(tx, row.farmId, row.id);
  },
};
