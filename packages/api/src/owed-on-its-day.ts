import { farmDayOf, roundMoney, startOfFarmDay } from "@OpenFarm/domain";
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

/** What feed or medicine left owing on its supplier's bill, as it stands now: nothing for one paid in full or gone. */
export const loadOwedOf = async (
  tx: Tx,
  source: "feed_in" | "medicine_purchase",
  id: string
): Promise<Parameters<typeof weighed>[0] | null> => {
  const load =
    source === "feed_in"
      ? await tx.query.feedIn.findFirst({
          where: { id },
          columns: {
            receivedOn: true,
            priceMoney: true,
            paidAtDeliveryMoney: true,
            counterpartyId: true,
          },
        })
      : await tx.query.medicinePurchase
          .findFirst({
            where: { id },
            columns: {
              purchasedOn: true,
              priceMoney: true,
              paidAtDeliveryMoney: true,
              counterpartyId: true,
            },
          })
          .then((one) => one && { ...one, receivedOn: one.purchasedOn });
  // Paid in full where nothing says otherwise: what was paid is said only of one that stands on a bill.
  if (!load?.counterpartyId || load.paidAtDeliveryMoney === null) {
    return null;
  }
  const amountMoney = roundMoney(
    (load.priceMoney ?? 0) - load.paidAtDeliveryMoney
  );
  return amountMoney > 0
    ? {
        owedOn: farmDayOf(load.receivedOn),
        amountMoney,
        counterpartyId: load.counterpartyId,
      }
    : null;
};

/**
 * Feed or medicine left owing, written, put right or taken off, as a **Closed Month** has its say: what was paid there and
 * then answers as money does, and the rest here, since what the Farm owed at that month's end is one of its figures though
 * no money moved. `before` is what it left owing before the write.
 */
export const answerForLoadOwed = async (
  tx: Tx,
  by: ChangeBy,
  source: "feed_in" | "medicine_purchase",
  id: string,
  before: Parameters<typeof weighed>[0] | null
): Promise<void> => {
  const after = await loadOwedOf(tx, source, id);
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
        source,
        sourceId: id,
        counterpartyId: either.counterpartyId,
      }),
    },
  ]);
};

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
