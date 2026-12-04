import { eq } from "@OpenFarm/db/operators";
import { openingReceivable } from "@OpenFarm/db/schema/money";
import { supplierInvoice } from "@OpenFarm/db/schema/supplier";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import type { Tx } from "../audit";
import { changeByOf } from "../closed-month-store";
import { farmDay } from "../farm-clock";
import { amountInput, noteInput } from "../money-inputs";
import { answerForOpening, assertItsDays } from "../opening-balance-store";
import {
  assertNothingStandsAgainst,
  assertOwedCoversPaid,
  assertOwedCoversWrittenOff,
  lockTheBuyer,
} from "../receivable-store";
import { assertInvoicePayments } from "../supplier-store";
import type { CorrectionKind } from "./correction";
import { changeOf, correctionInput } from "./correction";

const loadReceivable = (tx: Tx, farmId: string, id: string) =>
  tx.query.openingReceivable.findFirst({ where: { id, farmId } });

/** What putting right what a buyer owed before the books may change: how much, since when, the day he promised, what it
 *  was for — or that he never owed it, written twice or against the wrong man. */
export const openingReceivableCorrectionInput = correctionInput({
  amountMoney: changeOf(amountInput, z.number()),
  owedOn: changeOf(farmDay, z.string()),
  promisedBy: changeOf(farmDay.nullable(), z.string().nullable()),
  note: changeOf(noteInput.nullable(), z.string().nullable()),
  voided: changeOf(z.literal(true), z.boolean()),
});

/** What a buyer owed before the books, put right: the Owner's alone, as writing it is, and never to less than he has paid
 *  of it or the Owner has written off. */
export const openingReceivableCorrection: CorrectionKind<
  NonNullable<Awaited<ReturnType<typeof loadReceivable>>>,
  z.infer<typeof openingReceivableCorrectionInput>["changes"]
> = {
  entity: "opening_receivable",
  table: openingReceivable,
  money: true,
  roles: ["owner"],
  missing: "No such opening balance",
  load: loadReceivable,
  entry: (row) => ({ enteredAt: row.recordedAt, enteredBy: row.recordedBy }),
  shown: (_tx, row) =>
    Promise.resolve({
      amountMoney: row.amountMoney,
      owedOn: row.owedOn,
      promisedBy: row.promisedBy,
      note: row.note,
      voided: false,
    }),
  trail: async (tx, row) =>
    (await loadReceivable(tx, row.farmId, row.id)) ?? null,
  apply: async (tx, row, to, { context, now }) => {
    // Under his lock, as a payment is taken: one at the same moment is counted before this is lowered.
    await lockTheBuyer(tx, row.counterpartyId);
    const by = changeByOf(context, now);
    if (to.voided) {
      await assertNothingStandsAgainst(tx, row.farmId, row);
      await answerForOpening(tx, by, row.id, row, null);
      await tx
        .delete(openingReceivable)
        .where(eq(openingReceivable.id, row.id));
      return;
    }
    const next = {
      amountMoney: to.amountMoney ?? row.amountMoney,
      owedOn: to.owedOn ?? row.owedOn,
      promisedBy: to.promisedBy === undefined ? row.promisedBy : to.promisedBy,
      note: to.note === undefined ? row.note : to.note,
    };
    assertItsDays({ owedOn: next.owedOn, by: next.promisedBy }, now);
    await assertOwedCoversPaid(tx, row.farmId, row, next.amountMoney);
    await assertOwedCoversWrittenOff(tx, "opening", row.id, next.amountMoney);
    await answerForOpening(tx, by, row.id, row, { ...row, ...next });
    await tx
      .update(openingReceivable)
      .set(next)
      .where(eq(openingReceivable.id, row.id));
  },
};

/** A bill that stood owing when the books began, and no other: any other's value is its loads', put right on them. */
const loadBill = async (tx: Tx, farmId: string, id: string) => {
  const row = await tx.query.supplierInvoice.findFirst({
    where: { id, farmId, openingMoney: { isNotNull: true } },
  });
  return row?.openingMoney === undefined || row.openingMoney === null
    ? undefined
    : { ...row, openingMoney: row.openingMoney };
};

export const openingBillCorrectionInput = correctionInput({
  amountMoney: changeOf(amountInput, z.number()),
  owedOn: changeOf(farmDay, z.string()),
  dueOn: changeOf(farmDay, z.string()),
  voided: changeOf(z.literal(true), z.boolean()),
});

/** What the farm owed a supplier before the books, put right: the Owner's alone, never to less than was paid on it. */
export const openingBillCorrection: CorrectionKind<
  NonNullable<Awaited<ReturnType<typeof loadBill>>>,
  z.infer<typeof openingBillCorrectionInput>["changes"]
> = {
  entity: "supplier_invoice",
  table: supplierInvoice,
  money: true,
  roles: ["owner"],
  missing: "No such opening balance",
  load: loadBill,
  entry: (row) => ({ enteredAt: row.recordedAt, enteredBy: row.recordedBy }),
  shown: (_tx, row) =>
    Promise.resolve({
      amountMoney: row.openingMoney,
      owedOn: row.invoicedOn,
      dueOn: row.dueOn,
      voided: false,
    }),
  trail: async (tx, row) => (await loadBill(tx, row.farmId, row.id)) ?? null,
  apply: async (tx, row, to, { context, now }) => {
    const by = changeByOf(context, now);
    const was = {
      owedOn: row.invoicedOn,
      amountMoney: row.openingMoney,
      counterpartyId: row.counterpartyId,
    };
    if (to.voided) {
      const standing = await tx.query.supplierInvoice.findFirst({
        where: { id: row.id },
        columns: { id: true },
        with: {
          deliveries: { columns: { id: true } },
          payments: { columns: { id: true } },
          photo: { columns: { invoiceId: true } },
        },
      });
      if (
        standing &&
        (standing.deliveries.length > 0 ||
          standing.payments.length > 0 ||
          standing.photo)
      ) {
        throw new ORPCError("BAD_REQUEST", {
          message:
            "A load, a payment or a copy stands on that bill: put its amount right instead",
          data: { refusal: "opening_bill_in_use" },
        });
      }
      await answerForOpening(tx, by, row.id, was, null);
      await tx.delete(supplierInvoice).where(eq(supplierInvoice.id, row.id));
      return;
    }
    const next = {
      invoicedOn: to.owedOn ?? row.invoicedOn,
      dueOn: to.dueOn ?? row.dueOn,
      openingMoney: to.amountMoney ?? row.openingMoney,
    };
    assertItsDays({ owedOn: next.invoicedOn, by: next.dueOn }, now);
    await answerForOpening(tx, by, row.id, was, {
      ...was,
      owedOn: next.invoicedOn,
      amountMoney: next.openingMoney,
    });
    await tx
      .update(supplierInvoice)
      .set(next)
      .where(eq(supplierInvoice.id, row.id));
    // Asked of the bill as it now stands: no payment before its day, nor more paid on it than it comes to.
    await assertInvoicePayments(tx, row.farmId, row.id);
  },
};
