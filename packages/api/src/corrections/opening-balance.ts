import { eq } from "@OpenFarm/db/operators";
import { statedReceivable } from "@OpenFarm/db/schema/money";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import type { Tx } from "../audit";
import { changeByOf } from "../closed-month-store";
import { farmDay } from "../farm-clock";
import { amountInput, noteInput } from "../money-inputs";
import { answerForOwed, assertItsDays } from "../owed-on-its-day";
import {
  assertNothingStandsAgainst,
  assertOwedCoversPaid,
  assertOwedCoversWrittenOff,
  lockTheBuyer,
} from "../receivable-store";
import type { CorrectionKind } from "./correction";
import { changeOf, correctionInput } from "./correction";

const loadReceivable = (tx: Tx, farmId: string, id: string) =>
  tx.query.statedReceivable.findFirst({ where: { id, farmId } });

/** What putting right what a buyer owed before the books may change: how much, since when, the day he promised, what it
 *  was for — or that he never owed it, written twice or against the wrong man. */
export const statedReceivableCorrectionInput = correctionInput({
  amountMoney: changeOf(amountInput, z.number()),
  owedOn: changeOf(farmDay, z.string()),
  promisedBy: changeOf(farmDay.nullable(), z.string().nullable()),
  note: changeOf(noteInput.nullable(), z.string().nullable()),
  voided: changeOf(z.literal(true), z.boolean()),
});

/** What a Store Sale left owing is its worth less what was paid: how much and since when are the sale's to say, and only the
 *  day he promised and the note are put right here. */
const assertNoSaleSaysIt = async (
  tx: Tx,
  id: string,
  to: { amountMoney?: unknown; owedOn?: unknown; voided?: unknown }
) => {
  if (
    to.amountMoney === undefined &&
    to.owedOn === undefined &&
    to.voided === undefined
  ) {
    return;
  }
  const sale = await tx.query.storeSale.findFirst({
    where: { receivableId: id },
    columns: { id: true },
  });
  if (sale) {
    throw new ORPCError("BAD_REQUEST", {
      message:
        "It was left owing by a sale out of the store: put the sale right",
      data: { refusal: "its_store_sale_says" },
    });
  }
};

/** What a buyer owes by the farm's own word, put right by whoever may write it — the Owner's alone for what was owed before
 *  the books — and never to less than he has paid of it or the Owner has written off. */
export const statedReceivableCorrection: CorrectionKind<
  NonNullable<Awaited<ReturnType<typeof loadReceivable>>>,
  z.infer<typeof statedReceivableCorrectionInput>["changes"]
> = {
  entity: "stated_receivable",
  table: statedReceivable,
  money: true,
  roles: ["owner", "manager"],
  missing: "No such receivable",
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
    if (row.kind !== "other" && !context.roles.includes("owner")) {
      throw new ORPCError("FORBIDDEN", { data: { refusal: "owner_only" } });
    }
    await assertNoSaleSaysIt(tx, row.id, to);
    // Under his lock, as a payment is taken: one at the same moment is counted before this is lowered.
    await lockTheBuyer(tx, row.counterpartyId);
    const by = changeByOf(context, now);
    if (to.voided) {
      await assertNothingStandsAgainst(tx, row.farmId, row);
      await answerForOwed(tx, by, "stated_receivable", row.id, row, null);
      await tx.delete(statedReceivable).where(eq(statedReceivable.id, row.id));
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
    await assertOwedCoversWrittenOff(tx, "stated", row.id, next.amountMoney);
    await answerForOwed(tx, by, "stated_receivable", row.id, row, {
      ...row,
      ...next,
    });
    await tx
      .update(statedReceivable)
      .set(next)
      .where(eq(statedReceivable.id, row.id));
  },
};
