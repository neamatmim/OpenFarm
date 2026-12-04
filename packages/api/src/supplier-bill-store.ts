import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import { supplierInvoice } from "@OpenFarm/db/schema/supplier";
import type { Side } from "@OpenFarm/domain";
import { addDays } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import { audited } from "./audit";
import { changeByOf } from "./closed-month-store";
import type { Context } from "./context";
import { lockTheFarm } from "./farm-lock";
import { mayBeOnCredit } from "./money-store";
import { answerForOwed, assertItsDays } from "./opening-balance-store";
import { saveOnce } from "./saved-once";
import { supplierNamed } from "./supplier-store";
import { seenWhenDone } from "./writes-seen";

// Bills that stand by what they say (the Owner, 2026-12-04; ADR 0041): a repair done on credit, the medicine shop's khata,
// what the farm owed before it used the app. A Supplier Invoice like any other — aged, planned for and paid as one — whose
// value is its own sum, for a Category what is paid on it books under. No money moves until it is paid.

type Keeping = Context & {
  farm: NonNullable<Context["farm"]>;
  actor: NonNullable<Context["actor"]>;
  roles: readonly string[];
};

/** One bill as its paper says it. */
export interface BillSaid {
  name: string;
  address?: string;
  phone?: string;
  amountMoney: number;
  owedOn: string;
  dueOn?: string;
  /** Its number, where the paper has one. */
  number?: string;
  /** What it is for; left out, feed. */
  categoryId?: string;
  /** The Side it falls to, for a Category charged to the animals; left out, the whole farm. */
  side?: Side;
}

const refuse = (message: string, refusal: string, row: number) =>
  new ORPCError("BAD_REQUEST", { message, data: { refusal, row } });

/** Where a Category comes in what is offered: feed, medicine, and then the rest. */
const placeOf = (key: string | null): number => {
  if (key === "feed_in") {
    return 0;
  }
  return key === "medicine_purchase" ? 1 : 2;
};

/** What a bill may be for, feed and medicine first, then by name; whether each is charged to the animals with it, since
 *  such a bill is asked its Side. */
export const billCategories = async (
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
      chargedToAnimals: true,
    },
    orderBy: { nameBn: "asc", id: "asc" },
  });
  return all
    .filter(mayBeOnCredit)
    .toSorted((a, b) => placeOf(a.key) - placeOf(b.key))
    .map(({ id, key, nameBn, nameEn, chargedToAnimals }) => ({
      id,
      key,
      nameBn,
      nameEn,
      chargedToAnimals,
    }));
};

/** The Category a bill is for as it is kept: nothing for feed, as every bill once was; refused where no supplier may be
 *  owed under it. */
export const billCategoryOf = async (
  tx: Tx,
  farmId: string,
  categoryId: string | undefined,
  row: number
): Promise<{ id: string | null; chargedToAnimals: boolean }> => {
  if (categoryId === undefined) {
    return { id: null, chargedToAnimals: false };
  }
  const category = await tx.query.moneyCategory.findFirst({
    where: { id: categoryId, farmId },
    columns: {
      id: true,
      key: true,
      direction: true,
      retiredAt: true,
      chargedToAnimals: true,
    },
  });
  if (!category || category.retiredAt || !mayBeOnCredit(category)) {
    throw refuse(
      "No supplier is owed under that Category",
      "category_not_on_credit",
      row
    );
  }
  return {
    id: category.key === "feed_in" ? null : category.id,
    chargedToAnimals: category.chargedToAnimals,
  };
};

/** The number a bill is kept under: its own, refused where that supplier has one by it; or, the paper saying none, its
 *  day's, and the next where he has that too. */
export const numberOf = async (
  tx: Tx,
  farmId: string,
  counterpartyId: string,
  { number, day }: { number?: string; day: string }
): Promise<string | null> => {
  const his = await tx.query.supplierInvoice.findMany({
    where: { farmId, counterpartyId },
    columns: { number: true },
  });
  const taken = new Set(his.map((one) => one.number.toLowerCase()));
  if (number) {
    const said = number.normalize("NFC");
    return taken.has(said.toLowerCase()) ? null : said;
  }
  const byItsDay = `B-${day}`;
  let next = byItsDay;
  for (let nth = 2; taken.has(next.toLowerCase()); nth += 1) {
    next = `${byItsDay}-${nth}`;
  }
  return next;
};

/** The days a bill is given where neither its paper nor its supplier's terms say any: a shop that named no day is not owed
 *  by tomorrow. */
const DAYS_WHERE_NONE_SAID = 30;

/** When a bill with no day on it falls due: by its supplier's own credit days, or else in thirty. */
export const dueWhereUnsaid = async (
  tx: Tx,
  farmId: string,
  counterpartyId: string,
  day: string
): Promise<string> => {
  const terms = await tx.query.supplierProfile.findFirst({
    where: { farmId, counterpartyId },
    columns: { creditDays: true },
  });
  return addDays(day, terms?.creditDays || DAYS_WHERE_NONE_SAID);
};

/** Writes bills that stand by what they say, all of them or none, once however often the same form arrives. */
export const writeBills = (
  context: Keeping,
  { key, rows }: { key: string | undefined; rows: readonly BillSaid[] }
) => {
  const now = context.clock.now();
  const farmId = context.farm.id;
  const ids = rows.map(() => uuidv7(now));
  /** One after another, in one transaction: the same new supplier twice in one form is one. */
  const writeOne = async (tx: Tx, one: BillSaid, id: string, row: number) => {
    assertItsDays({ owedOn: one.owedOn, by: one.dueOn }, now, row);
    const category = await billCategoryOf(tx, farmId, one.categoryId, row);
    const counterpartyId = await supplierNamed(tx, farmId, one, now);
    const number = await numberOf(tx, farmId, counterpartyId, {
      ...(one.number ? { number: one.number } : {}),
      day: one.owedOn,
    });
    if (number === null) {
      throw refuse(
        "That supplier has a bill by that number already",
        "bill_there_already",
        row
      );
    }
    const bill = {
      id,
      farmId,
      counterpartyId,
      number,
      invoicedOn: one.owedOn,
      dueOn:
        one.dueOn ??
        (await dueWhereUnsaid(tx, farmId, counterpartyId, one.owedOn)),
      statedMoney: one.amountMoney,
      categoryId: category.id,
      // Only a Category charged to the animals is split over a Side's.
      side: category.chargedToAnimals ? (one.side ?? null) : null,
      recordedBy: context.actor.id,
      recordedAt: now,
    };
    await answerForOwed(
      tx,
      changeByOf(context, now),
      "supplier_invoice",
      id,
      null,
      { owedOn: one.owedOn, amountMoney: one.amountMoney, counterpartyId }
    );
    await tx.insert(supplierInvoice).values(bill);
    await audited(context).recordEvent(tx, {
      entity: "supplier_invoice",
      entityId: id,
      action: "create",
      after: bill,
    });
  };
  return saveOnce(
    context,
    { key, entity: "supplier_invoice", id: ids[0] ?? "", said: rows },
    (claim) =>
      seenWhenDone(
        context.db.transaction(async (tx) => {
          await lockTheFarm(tx, farmId);
          await claim(tx);
          for (const [index, one] of rows.entries()) {
            // oxlint-disable-next-line no-await-in-loop -- as `writeOne` says
            await writeOne(tx, one, ids[index] ?? uuidv7(now), index + 1);
          }
        })
      )
  );
};
