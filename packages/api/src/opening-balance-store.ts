import { uuidv7 } from "@OpenFarm/db/ids";
import { openingReceivable } from "@OpenFarm/db/schema/money";
import { supplierInvoice } from "@OpenFarm/db/schema/supplier";
import type { ReceivableKind } from "@OpenFarm/domain";
import { farmDayOf, startOfFarmDay } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import { audited } from "./audit";
import type { ChangeBy, Weighed } from "./closed-month-store";
import {
  aboutMoney,
  answerToClosedMonths,
  changeByOf,
} from "./closed-month-store";
import type { Context } from "./context";
import { counterpartyNamed } from "./counterparty-store";
import { lockTheFarm } from "./farm-lock";
import { saveOnce } from "./saved-once";
import { supplierNamed } from "./supplier-store";
import { seenWhenDone } from "./writes-seen";

// The farm's **Opening Balances** (the Owner, 2026-12-04): what buyers already owed it, and what it already owed its
// suppliers, when its books here began. Each stands where one written since would — in the buyer's Receivable, as a bill
// of the supplier's — is aged, paid and put right as they are, and moves no money until it is paid.

type Keeping = Context & {
  farm: NonNullable<Context["farm"]>;
  actor: NonNullable<Context["actor"]>;
  roles: readonly string[];
};

interface Whom {
  name: string;
  address?: string;
  phone?: string;
}

/** One buyer's as the Owner's paper says it. */
export interface BuyerOwed extends Whom {
  kind: ReceivableKind;
  amountMoney: number;
  owedOn: string;
  promisedBy?: string;
  note?: string;
}

/** One supplier's bill still owing, as the Owner's paper says it. */
export interface SupplierOwed extends Whom {
  amountMoney: number;
  owedOn: string;
  dueOn?: string;
  /** Its number, where the paper has one. */
  number?: string;
}

const refuse = (message: string, refusal: string, row?: number) =>
  new ORPCError("BAD_REQUEST", {
    message,
    data: { refusal, ...(row === undefined ? {} : { row }) },
  });

/** An Opening Balance is of a day gone by, and is promised or due no earlier than that day. `row` is where it stands in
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

/** An Opening Balance as a Closed Month weighs it: owed from its day, to or by whom. No money moves by it, but what was
 *  owing at that month's end does. */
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

/** An Opening Balance written, put right or taken off, as a **Closed Month** has its say. */
export const answerForOpening = async (
  tx: Tx,
  by: ChangeBy,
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
      source: "opening_balance",
      before: before ? weighed(before) : undefined,
      after: after ? weighed(after) : undefined,
      about: aboutMoney(by.farmId, {
        source: "opening",
        sourceId: id,
        counterpartyId: either.counterpartyId,
      }),
    },
  ]);
};

/** Writes what buyers already owed, all of it or none, once however often the same form arrives. */
export const writeBuyersOwed = (
  context: Keeping,
  { key, rows }: { key: string | undefined; rows: readonly BuyerOwed[] }
) => {
  const now = context.clock.now();
  const ids = rows.map(() => uuidv7(now));
  return saveOnce(
    context,
    { key, entity: "opening_receivable", id: ids[0] ?? "", said: rows },
    (claim) =>
      seenWhenDone(
        context.db.transaction(async (tx) => {
          await lockTheFarm(tx, context.farm.id);
          await claim(tx);
          for (const [index, one] of rows.entries()) {
            assertItsDays(
              { owedOn: one.owedOn, by: one.promisedBy },
              now,
              index + 1
            );
            // One after another, in one transaction: the same new buyer twice in one form is one man.
            // oxlint-disable-next-line no-await-in-loop
            const counterpartyId = await counterpartyNamed(
              tx,
              context.farm.id,
              one,
              now
            );
            const id = ids[index] ?? uuidv7(now);
            const row = {
              id,
              farmId: context.farm.id,
              counterpartyId,
              kind: one.kind,
              amountMoney: one.amountMoney,
              owedOn: one.owedOn,
              promisedBy: one.promisedBy ?? null,
              note: one.note ?? null,
              recordedBy: context.actor.id,
              recordedAt: now,
            };
            // oxlint-disable-next-line no-await-in-loop -- as above
            await answerForOpening(tx, changeByOf(context, now), id, null, row);
            // oxlint-disable-next-line no-await-in-loop -- as above
            await tx.insert(openingReceivable).values(row);
            // oxlint-disable-next-line no-await-in-loop -- as above
            await audited(context).recordEvent(tx, {
              entity: "opening_receivable",
              entityId: id,
              action: "create",
              after: row,
            });
          }
        })
      )
  );
};

/** Writes what the farm already owed its suppliers, a bill each, all of it or none. One with no number on the paper is
 *  numbered by its day. */
export const writeSuppliersOwed = (
  context: Keeping,
  { key, rows }: { key: string | undefined; rows: readonly SupplierOwed[] }
) => {
  const now = context.clock.now();
  const ids = rows.map(() => uuidv7(now));
  return saveOnce(
    context,
    { key, entity: "supplier_invoice", id: ids[0] ?? "", said: rows },
    (claim) =>
      seenWhenDone(
        context.db.transaction(async (tx) => {
          await lockTheFarm(tx, context.farm.id);
          await claim(tx);
          for (const [index, one] of rows.entries()) {
            assertItsDays(
              { owedOn: one.owedOn, by: one.dueOn },
              now,
              index + 1
            );
            // One after another, in one transaction: the same new supplier twice in one form is one.
            // oxlint-disable-next-line no-await-in-loop
            const counterpartyId = await supplierNamed(
              tx,
              context.farm.id,
              one,
              now
            );
            const id = ids[index] ?? uuidv7(now);
            const number = one.number?.normalize("NFC") ?? `OB-${one.owedOn}`;
            // oxlint-disable-next-line no-await-in-loop -- as above
            const there = await tx.query.supplierInvoice.findMany({
              where: { farmId: context.farm.id, counterpartyId },
              columns: { number: true },
            });
            if (
              there.some(
                (bill) => bill.number.toLowerCase() === number.toLowerCase()
              )
            ) {
              throw refuse(
                "That supplier has a bill by that number already",
                "opening_bill_there_already",
                index + 1
              );
            }
            const row = {
              id,
              farmId: context.farm.id,
              counterpartyId,
              number,
              invoicedOn: one.owedOn,
              dueOn: one.dueOn ?? one.owedOn,
              openingMoney: one.amountMoney,
              recordedBy: context.actor.id,
              recordedAt: now,
            };
            // oxlint-disable-next-line no-await-in-loop -- as above
            await answerForOpening(tx, changeByOf(context, now), id, null, {
              owedOn: one.owedOn,
              amountMoney: one.amountMoney,
              counterpartyId,
            });
            // oxlint-disable-next-line no-await-in-loop -- as above
            await tx.insert(supplierInvoice).values(row);
            // oxlint-disable-next-line no-await-in-loop -- as above
            await audited(context).recordEvent(tx, {
              entity: "supplier_invoice",
              entityId: id,
              action: "create",
              after: row,
            });
          }
        })
      )
  );
};
