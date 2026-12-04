import { uuidv7 } from "@OpenFarm/db/ids";
import { openingReceivable } from "@OpenFarm/db/schema/money";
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
import { seenWhenDone } from "./writes-seen";

// The farm's **Opening Balances** (the Owner, 2026-12-04): what buyers already owed it when its books here began. Each
// stands in his Receivable as one written since would, is aged, paid and put right as they are, and moves no money until
// it is paid. What the farm itself owed is written as a bill (`supplier-bill-store.ts`).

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
  source: "opening_balance" | "supplier_invoice",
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
            await answerForOwed(
              tx,
              changeByOf(context, now),
              "opening_balance",
              id,
              null,
              row
            );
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
