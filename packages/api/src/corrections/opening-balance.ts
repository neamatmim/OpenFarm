import { eq } from "@OpenFarm/db/operators";
import { openingReceivable } from "@OpenFarm/db/schema/money";
import { z } from "zod";

import type { Tx } from "../audit";
import { changeByOf } from "../closed-month-store";
import { farmDay } from "../farm-clock";
import { amountInput, noteInput } from "../money-inputs";
import { answerForOwed, assertItsDays } from "../opening-balance-store";
import {
  assertNothingStandsAgainst,
  assertOwedCoversPaid,
  assertOwedCoversWrittenOff,
  lockTheBuyer,
} from "../receivable-store";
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
      await answerForOwed(tx, by, "opening_balance", row.id, row, null);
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
    await answerForOwed(tx, by, "opening_balance", row.id, row, {
      ...row,
      ...next,
    });
    await tx
      .update(openingReceivable)
      .set(next)
      .where(eq(openingReceivable.id, row.id));
  },
};
