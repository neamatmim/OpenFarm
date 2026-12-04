import { farmDayOf, startOfFarmDay } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import type { ChangeBy, Weighed } from "./closed-month-store";
import { aboutMoney, answerToClosedMonths } from "./closed-month-store";

// A sum owed by the farm's own word, to it or by it, with no Sale and no load behind it: the days it may have, and what a
// Closed Month says of it. Asked of what a buyer owes and of a supplier's bill alike.

const refuse = (message: string, refusal: string, row?: number) =>
  new ORPCError("BAD_REQUEST", {
    message,
    data: { refusal, ...(row === undefined ? {} : { row }) },
  });

/** A sum owed is of a day gone by, and is promised or due no earlier than that day. `row` is where it stands in
 *  what was sent, counted from one, so a form of twenty says which. */
export const assertItsDays = (
  one: { owedOn: string; by?: string | null },
  now: Date,
  row?: number
): void => {
  if (one.owedOn > farmDayOf(now)) {
    throw refuse(
      "That day has not come yet",
      "opening_balance_in_the_future",
      row
    );
  }
  if (one.by && one.by < one.owedOn) {
    throw refuse(
      "It cannot be due before it was owed",
      "opening_balance_due_before",
      row
    );
  }
};

/** A sum owed as a Closed Month weighs it: from its day, to or by whom. No money moves by it, but what was owing at that
 *  month's end does. */
const weighed = (one: {
  owedOn: string;
  amountMoney: number;
  counterpartyId: string;
}): Weighed => ({
  at: startOfFarmDay(one.owedOn),
  amountMoney: one.amountMoney,
  purseVentureId: null,
  rest: one.counterpartyId,
});

/** An Opening Balance, or a bill that stands by what it says, written, put right or taken off, as a **Closed Month** has
 *  its say. */
export const answerForOwed = async (
  tx: Tx,
  by: ChangeBy,
  source: "stated_receivable" | "supplier_invoice",
  id: string,
  before: Parameters<typeof weighed>[0] | null,
  after: Parameters<typeof weighed>[0] | null
): Promise<void> => {
  const either = after ?? before;
  if (!either) {
    return;
  }
  await answerToClosedMonths(tx, by, [
    {
      recordId: id,
      source,
      before: before ? weighed(before) : undefined,
      after: after ? weighed(after) : undefined,
      about: aboutMoney(by.farmId, {
        source: "stated",
        sourceId: id,
        counterpartyId: either.counterpartyId,
      }),
    },
  ]);
};
