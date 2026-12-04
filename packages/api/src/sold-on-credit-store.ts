import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import type {
  CategoryKey,
  MoneyDirection,
  PaymentMethod,
} from "@OpenFarm/db/schema/money";
import { statedReceivable } from "@OpenFarm/db/schema/money";
import type { ReceivableKind, Side } from "@OpenFarm/domain";
import { roundMoney } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import type { z } from "zod";

import type { Tx } from "./audit";
import { audited } from "./audit";
import { changeByOf } from "./closed-month-store";
import type { Context } from "./context";
import { counterpartyNamed } from "./counterparty-store";
import { sayWhoseCrop } from "./crop-store";
import { lockTheFarm } from "./farm-lock";
import {
  bookEnteredByHand,
  enteredOn,
  keepReceipt,
  readEntered,
} from "./money-by-hand-store";
import type { receiptInput } from "./money-inputs";
import { isOutsideTheResults, mayBeEnteredByHand } from "./money-store";
import { answerForOwed, assertItsDays } from "./owed-on-its-day";
import type { ReceivableFor } from "./receivable-store";
import { tellIfLentAfterWriteOff } from "./receivable-store";
import { saveOnce } from "./saved-once";
import { seenWhenDone } from "./writes-seen";

// Anything but cattle and milk sold on credit (the Owner, 2026-12-04): manure, empty sacks. What the buyer paid there and
// then is money entered by hand; the rest stands in his Receivable under the same Category, and is money as he pays.

/** What a Store Sale books under, and so what a buyer may still owe for out of the farm's stores. */
const SOLD_FROM_THE_STORE: ReadonlySet<CategoryKey> = new Set<CategoryKey>([
  "feed_sale",
  "product_sale",
]);

/** Whether a buyer may owe under this Category: money coming in that no record books and that is the farm's income — not
 *  the Owner's own money, nor a loan — or what was sold out of the store. */
const mayBeSoldOnCredit = (category: {
  key: CategoryKey | null;
  direction: MoneyDirection;
}): boolean =>
  category.direction === "in" &&
  ((category.key !== null && SOLD_FROM_THE_STORE.has(category.key)) ||
    (mayBeEnteredByHand(category.key) && !isOutsideTheResults(category.key)));

/** What else a buyer may owe for, by name. */
export const soldOtherwise = async (
  db: Pick<Database, "query">,
  farmId: string
) => {
  const all = await db.query.moneyCategory.findMany({
    where: { farmId, retiredAt: { isNull: true } },
    columns: {
      id: true,
      key: true,
      nameBn: true,
      nameEn: true,
      direction: true,
    },
    orderBy: { nameBn: "asc", id: "asc" },
  });
  return all
    .filter(mayBeSoldOnCredit)
    .map(({ id, nameBn, nameEn }) => ({ id, nameBn, nameEn }));
};

const notOnCredit = (row?: number) =>
  new ORPCError("BAD_REQUEST", {
    message: "No buyer owes under that Category",
    data: {
      refusal: "category_not_sold_on_credit",
      ...(row === undefined ? {} : { row }),
    },
  });

/** What a buyer owes or pays for as it is kept: a Category only where it is neither cattle nor milk, and then one a buyer
 *  may owe under. A Category since retired still takes what is paid on what was sold under it. */
export const soldAs = async (
  db: Pick<Database, "query"> | Tx,
  farmId: string,
  said: { kind: ReceivableKind; categoryId?: string | undefined },
  row?: number
): Promise<ReceivableFor> => {
  if (said.kind !== "other") {
    return { kind: said.kind, categoryId: null };
  }
  const category = said.categoryId
    ? await db.query.moneyCategory.findFirst({
        where: { id: said.categoryId, farmId },
        columns: { id: true, key: true, direction: true },
      })
    : undefined;
  if (!(category && mayBeSoldOnCredit(category))) {
    throw notOnCredit(row);
  }
  return { kind: "other", categoryId: category.id };
};

/** One sale of something else, as its form says it. */
export interface SoldOnCredit {
  buyer: { name: string; address?: string; phone?: string };
  categoryId: string;
  /** What it came to, and what of it he paid there and then. */
  worthMoney: number;
  paidNowMoney: number;
  soldOn: string;
  promisedBy?: string;
  paymentMethod: PaymentMethod;
  farmAccountId?: string;
  reference?: string;
  heldBy?: string;
  side?: Side;
  /** The Crop it was taken for: a field of grass sold standing. */
  cropId?: string;
  note?: string;
  receipt?: z.infer<typeof receiptInput>;
}

export type Selling = Context & {
  farm: NonNullable<Context["farm"]>;
  actor: NonNullable<Context["actor"]>;
  roles: readonly string[];
  roleUsed: NonNullable<Context["roleUsed"]>;
};

/** What he paid there and then, entered as money by hand is. */
const bookWhatHePaid = async (
  tx: Tx,
  context: Selling,
  input: SoldOnCredit,
  counterpartyId: string,
  now: Date
) => {
  const id = uuidv7(now);
  await bookEnteredByHand(
    tx,
    { ...context, role: context.roleUsed },
    {
      id,
      category: { id: input.categoryId, direction: "in" },
      occurredAt: enteredOn(input.soldOn, now),
      counterpartyId,
      amountMoney: input.paidNowMoney,
      paymentMethod: input.paymentMethod,
      ...(input.farmAccountId ? { farmAccountId: input.farmAccountId } : {}),
      ...(input.reference ? { reference: input.reference } : {}),
      ...(input.heldBy ? { heldBy: input.heldBy } : {}),
      note: input.note ?? null,
      wageMonth: null,
      side: input.side ?? null,
      now,
    }
  );
  if (input.receipt) {
    await keepReceipt(tx, context.farm.id, id, input.receipt, now);
  }
  await audited(context).recordEvent(tx, {
    entity: "money_event",
    entityId: id,
    action: "create",
    after: await readEntered(tx, context.farm.id, id),
  });
  if (input.cropId) {
    await sayWhoseCrop(tx, context, { what: "money", id }, input.cropId, now);
  }
};

/** Writes what a buyer was left owing, with no Sale or Dispatch behind it: its Closed Month asked, the trail kept, and the
 *  Owner told where he was once written off. */
export const writeWhatIsOwed = async (
  tx: Tx,
  context: Selling,
  owed: ReceivableFor & {
    id: string;
    counterpartyId: string;
    amountMoney: number;
    owedOn: string;
    promisedBy?: string | undefined;
    note?: string | undefined;
  },
  now: Date
): Promise<void> => {
  const farmId = context.farm.id;
  const row = {
    id: owed.id,
    farmId,
    counterpartyId: owed.counterpartyId,
    kind: owed.kind,
    categoryId: owed.categoryId,
    amountMoney: owed.amountMoney,
    owedOn: owed.owedOn,
    promisedBy: owed.promisedBy ?? null,
    note: owed.note ?? null,
    recordedBy: context.actor.id,
    recordedAt: now,
  };
  await answerForOwed(
    tx,
    changeByOf(context, now),
    "stated_receivable",
    row.id,
    null,
    row
  );
  await tx.insert(statedReceivable).values(row);
  await audited(context).recordEvent(tx, {
    entity: "stated_receivable",
    entityId: row.id,
    action: "create",
    after: row,
  });
  await tellIfLentAfterWriteOff(
    tx,
    farmId,
    {
      id: row.id,
      counterpartyId: row.counterpartyId,
      receivableMoney: row.amountMoney,
    },
    now
  );
};

/** Sells something else on credit, once however often its form arrives: what he paid is money, and the rest is owed. */
export const sellOnCredit = (
  context: Selling,
  { key, ...input }: { key: string | undefined } & SoldOnCredit
) => {
  const now = context.clock.now();
  const farmId = context.farm.id;
  const id = uuidv7(now);
  return saveOnce(
    context,
    { key, entity: "stated_receivable", id, said: input },
    (claim) =>
      seenWhenDone(
        context.db.transaction(async (tx) => {
          await lockTheFarm(tx, farmId);
          await claim(tx);
          assertItsDays({ owedOn: input.soldOn, by: input.promisedBy }, now);
          const owedMoney = roundMoney(input.worthMoney - input.paidNowMoney);
          if (owedMoney <= 0) {
            throw new ORPCError("BAD_REQUEST", {
              message:
                "Nothing of it is left owing: enter it as money received",
              data: { refusal: "nothing_left_owing" },
            });
          }
          const what = await soldAs(tx, farmId, {
            kind: "other",
            categoryId: input.categoryId,
          });
          const category = await tx.query.moneyCategory.findFirst({
            where: {
              id: input.categoryId,
              farmId,
              retiredAt: { isNull: true },
            },
            columns: { key: true },
          });
          // Retired, or sold out of the store: that is a Store Sale, which takes it out of the store too.
          if (!(category && mayBeEnteredByHand(category.key))) {
            throw notOnCredit();
          }
          const counterpartyId = await counterpartyNamed(
            tx,
            farmId,
            input.buyer,
            now
          );
          await writeWhatIsOwed(
            tx,
            context,
            {
              ...what,
              id,
              counterpartyId,
              amountMoney: owedMoney,
              owedOn: input.soldOn,
              promisedBy: input.promisedBy,
              note: input.note,
            },
            now
          );
          if (input.cropId) {
            const record = { what: "receivable", id } as const;
            await sayWhoseCrop(tx, context, record, input.cropId, now);
          }
          if (input.paidNowMoney > 0) {
            await bookWhatHePaid(tx, context, input, counterpartyId, now);
          }
        })
      )
  );
};
