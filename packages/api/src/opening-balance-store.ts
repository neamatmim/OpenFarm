import { uuidv7 } from "@OpenFarm/db/ids";
import { statedReceivable } from "@OpenFarm/db/schema/money";
import type { ReceivableKind } from "@OpenFarm/domain";

import { audited } from "./audit";
import { changeByOf } from "./closed-month-store";
import type { Context } from "./context";
import { counterpartyNamed } from "./counterparty-store";
import { lockTheFarm } from "./farm-lock";
import { answerForOwed, assertItsDays } from "./owed-on-its-day";
import { saveOnce } from "./saved-once";
import { soldAs } from "./sold-on-credit-store";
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
  /** What else it was, where it was neither cattle nor milk. */
  categoryId?: string;
  amountMoney: number;
  owedOn: string;
  promisedBy?: string;
  note?: string;
}

/** Writes what buyers already owed, all of it or none, once however often the same form arrives. */
export const writeBuyersOwed = (
  context: Keeping,
  { key, rows }: { key: string | undefined; rows: readonly BuyerOwed[] }
) => {
  const now = context.clock.now();
  const ids = rows.map(() => uuidv7(now));
  return saveOnce(
    context,
    { key, entity: "stated_receivable", id: ids[0] ?? "", said: rows },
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
            // oxlint-disable-next-line no-await-in-loop -- as above
            const what = await soldAs(tx, context.farm.id, one, index + 1);
            const id = ids[index] ?? uuidv7(now);
            const row = {
              id,
              farmId: context.farm.id,
              counterpartyId,
              ...what,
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
              "stated_receivable",
              id,
              null,
              row
            );
            // oxlint-disable-next-line no-await-in-loop -- as above
            await tx.insert(statedReceivable).values(row);
            // oxlint-disable-next-line no-await-in-loop -- as above
            await audited(context).recordEvent(tx, {
              entity: "stated_receivable",
              entityId: id,
              action: "create",
              after: row,
            });
          }
        })
      )
  );
};
