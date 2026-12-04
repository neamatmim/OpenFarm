import type { Database } from "@OpenFarm/db";
import { sql } from "@OpenFarm/db/operators";
import type {
  CategoryKey,
  RECEIVABLE_SOURCES,
} from "@OpenFarm/db/schema/money";
import type {
  ReceivableAtTheGate,
  ReceivableKind,
  ReceivableOutcome,
  ReceivableStanding,
} from "@OpenFarm/domain";
import {
  RECEIVABLE_KINDS,
  receivableStanding,
  farmDayOf,
  isReceivableOverdue,
  isReceivableRefusal,
  overdueFrom,
  roundLiters,
  roundMoney,
  soldOnCreditWhileOverdue,
  startOfFarmDay,
} from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import type { Tx } from "./audit";
import type { ChangeBy } from "./closed-month-store";
import { aboutMoney, answerToClosedMonths } from "./closed-month-store";
import type { DispatchPriced } from "./dispatch-store";
import { worthAsItStands } from "./dispatch-store";
import type { Raised } from "./notice";
import { rememberingPeople, tell, whoHears } from "./notice";
import { ownedThenByOf } from "./venture-store";

/** The farm day a buyer promised to pay what he still owed by. */
export { farmDay as promisedByInput } from "./farm-clock";

/** What a buyer paid there and then, in taka to the poisha. Nothing is a buyer who took it all on credit. */
export const paidNowInput = z.number().min(0).max(100_000_000);

/** What a buyer owed as it left, or the refusal the reader is told in their own words. */
export const receivableOrRefuse = (
  outcome: ReceivableOutcome
): ReceivableAtTheGate => {
  if (isReceivableRefusal(outcome)) {
    throw new ORPCError("BAD_REQUEST", {
      message: `The farm will not write that Receivable down: ${outcome.refusal}`,
      data: { refusal: outcome.refusal },
    });
  }
  return outcome;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** What a buyer's Receivable is for: its kind, and for what is neither cattle nor milk the Category that names it. */
export interface ReceivableFor {
  kind: ReceivableKind;
  categoryId: string | null;
}

/** One thing he owes for as one word, so what he took of it and what he paid for it are found together. */
const forAsOne = (one: ReceivableFor) => `${one.kind}|${one.categoryId ?? ""}`;

/** The Category a Receivable Payment books under: what it paid for. Milk sales for milk, cattle sales for cattle, and for
 *  anything else its own. */
export const bookedUnder = (
  one: ReceivableFor
):
  | { categoryKey: CategoryKey }
  | { category: { id: string; direction: "in" } } => {
  if (one.kind === "other") {
    if (one.categoryId === null) {
      throw new Error("What is neither cattle nor milk names its Category");
    }
    return { category: { id: one.categoryId, direction: "in" } };
  }
  return { categoryKey: one.kind === "milk" ? "dispatch" : "sale" };
};

/** One Sale or Dispatch a buyer left owing on, as the Receivable list names it. */
export interface OwedItem {
  id: string;
  leftOn: string;
  /** The day it became owed where later than it left: milk its Buyer Statement priced, from the day the statement was
   *  recorded. */
  owedFrom?: string;
  /** The moment it became owed: when it left, or when its Buyer Statement was recorded. */
  owedAt?: Date;
  /** A Sale's animal by her tag; a Dispatch by its liters. */
  tagNumber: string | null;
  liters: number | null;
  receivableMoney: number;
  paidMoney: number;
  owingMoney: number;
  /** What stays written off of it once his payments are counted. */
  writtenOffMoney: number;
  promisedBy: string | null;
  /** Each time the Owner wrote some of it off, as written — what the Owner puts right, one by one. */
  writeOffs: WriteOffWritten[];
  /** For what he owes by the farm's own word, with no Sale or Dispatch behind it: what it was for. */
  stated?: { note: string | null };
}

/** One Write-off as the Owner wrote it: how much, why and the day. */
export interface WriteOffWritten {
  id: string;
  amountMoney: number;
  reason: string;
  writtenOn: string;
}

/** One of his payments, and what it cleared. */
export interface PaidItem {
  id: string;
  paidOn: string;
  amountMoney: number;
  note: string | null;
  /** What of each Sale or Dispatch it cleared, oldest first. */
  cleared: readonly { itemId: string; amountMoney: number }[];
}

/** A buyer's Receivable of one kind. */
export interface KindStanding extends Omit<
  ReceivableStanding,
  "items" | "parts"
> {
  kind: ReceivableKind;
  /** What else it was, where it was neither cattle nor milk; nothing for those. */
  category: { id: string; nameBn: string; nameEn: string | null } | null;
  items: OwedItem[];
  payments: PaidItem[];
}

/** One buyer who owes the farm, or has paid it ahead. */
export interface BuyerReceivable {
  counterpartyId: string;
  name: string;
  phone: string | null;
  owingMoney: number;
  /** What stays written off of all he took, and the last day the Owner wrote any off: the sheets carry his mark. */
  writtenOffMoney: number;
  lastWrittenOffOn: string | null;
  /** The day the oldest thing he still owes for left, whichever kind. */
  oldestOn: string | null;
  kinds: KindStanding[];
}

/** A Sale or a Dispatch as the Receivable list names it, before any payment is set against it. */
const owedItem = (
  one: { id: string; receivableMoney: number; promisedBy: string | null },
  leftAt: Date,
  label: Pick<OwedItem, "tagNumber" | "liters">,
  /** What the Owner wrote off of it, before any payment puts some back. */
  writtenOffMoney: number,
  writeOffs: WriteOffWritten[]
): OwedItem => ({
  id: one.id,
  leftOn: farmDayOf(leftAt),
  owedAt: leftAt,
  ...label,
  receivableMoney: one.receivableMoney,
  paidMoney: 0,
  owingMoney: one.receivableMoney,
  writtenOffMoney,
  promisedBy: one.promisedBy,
  writeOffs,
});

type Db = Pick<Database, "query"> | Tx;

/** Which part of the book is asked for: one buyer's, the settled too, as at a day's end. */
interface BookAsked {
  counterpartyId?: string;
  settledToo?: boolean;
  /** The farm day to read it as at the end of, for the accountant; left out, today. */
  asOf?: string;
}

/** What a Receivable book is read from: what was left owing on, here and before the books, what was paid, and what was
 *  written off. */
const readBook = async (
  db: Db,
  farmId: string,
  only: BookAsked | undefined
) => {
  const until = only?.asOf
    ? new Date(startOfFarmDay(only.asOf).getTime() + DAY_MS)
    : undefined;
  const leftBy = until ? { lt: until } : undefined;
  const whose = only?.counterpartyId
    ? { counterpartyId: only.counterpartyId }
    : {};
  const byThe = (column: "paidOn" | "writtenOn" | "owedOn") =>
    only?.asOf ? { [column]: { lte: only.asOf } } : {};
  const [sales, dispatches, payments, writeOffs, stated] = await Promise.all([
    db.query.sale.findMany({
      where: {
        farmId,
        receivableMoney: { gt: 0 },
        ...whose,
        ...(leftBy ? { soldAt: leftBy } : {}),
      },
      columns: {
        id: true,
        soldAt: true,
        receivableMoney: true,
        promisedBy: true,
        counterpartyId: true,
      },
      with: {
        animal: { columns: { tagNumber: true } },
        buyer: { columns: { name: true, phone: true } },
      },
    }),
    db.query.dispatch.findMany({
      where: {
        farmId,
        receivableMoney: { gt: 0 },
        ...(only?.counterpartyId ? { buyerId: only.counterpartyId } : {}),
        ...(leftBy ? { dispatchedAt: leftBy } : {}),
      },
      columns: {
        id: true,
        dispatchedAt: true,
        receivableMoney: true,
        promisedBy: true,
        liters: true,
        buyerId: true,
      },
      with: {
        buyer: { columns: { name: true, phone: true } },
        buyerStatement: { columns: { recordedAt: true } },
      },
    }),
    db.query.receivablePayment.findMany({
      where: { farmId, ...whose, ...byThe("paidOn") },
      columns: {
        id: true,
        counterpartyId: true,
        kind: true,
        amountMoney: true,
        paidOn: true,
        note: true,
      },
      with: {
        buyer: { columns: { name: true, phone: true } },
        category: { columns: { id: true, nameBn: true, nameEn: true } },
      },
    }),
    db.query.receivableWriteOff.findMany({
      where: { farmId, ...whose, ...byThe("writtenOn") },
      columns: {
        id: true,
        sourceId: true,
        counterpartyId: true,
        amountMoney: true,
        reason: true,
        writtenOn: true,
      },
      orderBy: { writtenOn: "asc", id: "asc" },
    }),
    db.query.statedReceivable.findMany({
      where: { farmId, ...whose, ...byThe("owedOn") },
      columns: {
        id: true,
        counterpartyId: true,
        kind: true,
        amountMoney: true,
        owedOn: true,
        promisedBy: true,
        note: true,
      },
      with: {
        buyer: { columns: { name: true, phone: true } },
        category: { columns: { id: true, nameBn: true, nameEn: true } },
      },
    }),
  ]);
  return {
    sales,
    stated,
    // Milk its Buyer Statement priced was owed only from when the statement was recorded: not yet owed as at a day before.
    dispatches: dispatches.filter(
      (one) =>
        !(
          only?.asOf &&
          one.buyerStatement &&
          farmDayOf(one.buyerStatement.recordedAt) > only.asOf
        )
    ),
    payments,
    writeOffs,
  };
};

type Book = Awaited<ReturnType<typeof readBook>>;

/** What was written off of each Sale or Dispatch, and the last day each buyer had any written off. */
const writeOffsOf = (writeOffs: Book["writeOffs"]) => {
  const writtenOff = new Map<string, number>();
  const lastWrittenOff = new Map<string, string>();
  const written = new Map<string, WriteOffWritten[]>();
  for (const one of writeOffs) {
    written.set(one.sourceId, [
      ...(written.get(one.sourceId) ?? []),
      {
        id: one.id,
        amountMoney: one.amountMoney,
        reason: one.reason,
        writtenOn: one.writtenOn,
      },
    ]);
    writtenOff.set(
      one.sourceId,
      roundMoney((writtenOff.get(one.sourceId) ?? 0) + one.amountMoney)
    );
    const last = lastWrittenOff.get(one.counterpartyId);
    if (one.amountMoney > 0 && (!last || one.writtenOn > last)) {
      lastWrittenOff.set(one.counterpartyId, one.writtenOn);
    }
  }
  return { writtenOff, lastWrittenOff, written };
};

/** The Category of what is neither cattle nor milk, as it is named; nothing for those. */
type OwedCategory = KindStanding["category"];

interface BuyerItems {
  name: string;
  phone: string | null;
  /** By what each is for, as one word (`forAsOne`). */
  items: Map<string, OwedItem[]>;
  /** Everything he took or paid for, by the same word. */
  things: Map<string, { kind: ReceivableKind; category: OwedCategory }>;
}

/** What a thing he owes for is found by. */
const wordOf = (thing: { kind: ReceivableKind; category: OwedCategory }) =>
  forAsOne({ kind: thing.kind, categoryId: thing.category?.id ?? null });

/** The order what he owes for is read in: his cattle, his milk, and then the rest by name. */
const inOrder = (
  a: { kind: ReceivableKind; category: OwedCategory },
  b: { kind: ReceivableKind; category: OwedCategory }
): number =>
  RECEIVABLE_KINDS.indexOf(a.kind) - RECEIVABLE_KINDS.indexOf(b.kind) ||
  (a.category?.nameBn ?? "").localeCompare(b.category?.nameBn ?? "") ||
  wordOf(a).localeCompare(wordOf(b));

/** Everything each buyer was left owing on, by kind, with what was written off of each. */
const itemsByBuyer = (
  { sales, dispatches, payments, stated }: Book,
  writtenOff: ReadonlyMap<string, number>,
  written: ReadonlyMap<string, WriteOffWritten[]>
) => {
  const buyers = new Map<string, BuyerItems>();
  const add = (
    id: string,
    who: { name: string; phone: string | null },
    thing: { kind: ReceivableKind; category: OwedCategory },
    item?: OwedItem
  ) => {
    const known = buyers.get(id) ?? {
      ...who,
      items: new Map(),
      things: new Map(),
    };
    const key = wordOf(thing);
    known.things.set(key, thing);
    if (item) {
      known.items.set(key, [...(known.items.get(key) ?? []), item]);
    }
    buyers.set(id, known);
  };
  for (const one of sales) {
    add(
      one.counterpartyId,
      one.buyer,
      { kind: "cattle", category: null },
      owedItem(
        one,
        one.soldAt,
        { tagNumber: one.animal.tagNumber, liters: null },
        writtenOff.get(one.id) ?? 0,
        written.get(one.id) ?? []
      )
    );
  }
  for (const one of dispatches) {
    add(
      one.buyerId,
      one.buyer,
      { kind: "milk", category: null },
      {
        ...owedItem(
          one,
          one.dispatchedAt,
          { tagNumber: null, liters: roundLiters(Number(one.liters)) },
          writtenOff.get(one.id) ?? 0,
          written.get(one.id) ?? []
        ),
        // Priced by its Buyer Statement, it is owed from when the statement was recorded: nothing recorded later moves
        // what an earlier payment cleared.
        ...(one.buyerStatement
          ? {
              owedFrom: farmDayOf(one.buyerStatement.recordedAt),
              owedAt: one.buyerStatement.recordedAt,
            }
          : {}),
      }
    );
  }
  for (const one of stated) {
    add(one.counterpartyId, one.buyer, one, {
      ...owedItem(
        { ...one, receivableMoney: one.amountMoney },
        startOfFarmDay(one.owedOn),
        { tagNumber: null, liters: null },
        writtenOff.get(one.id) ?? 0,
        written.get(one.id) ?? []
      ),
      stated: { note: one.note },
    });
  }
  for (const one of payments) {
    add(one.counterpartyId, one.buyer, one);
  }
  return buyers;
};

/** One buyer's Receivable of one kind as his payments leave it, or nothing when there is nothing to say of it. */
const kindStandingOf = (
  { kind, category }: { kind: ReceivableKind; category: OwedCategory },
  items: readonly OwedItem[],
  paid: Book["payments"],
  settledToo: boolean
): KindStanding | null => {
  const standing = receivableStanding(items, paid);
  const settled =
    standing.owingMoney === 0 &&
    standing.paidAheadMoney === 0 &&
    standing.writtenOffMoney === 0;
  if (settled && !(settledToo && paid.length > 0)) {
    return null;
  }
  const byId = new Map(items.map((one) => [one.id, one]));
  const { parts, items: stood, ...totals } = standing;
  return {
    ...totals,
    kind,
    category,
    items: stood.flatMap((one) => {
      const shown = byId.get(one.id);
      return shown
        ? [
            {
              ...shown,
              paidMoney: one.paidMoney,
              owingMoney: one.owingMoney,
              writtenOffMoney: one.writtenOffMoney,
            },
          ]
        : [];
    }),
    payments: paid
      .toSorted(
        (a, b) => a.paidOn.localeCompare(b.paidOn) || a.id.localeCompare(b.id)
      )
      .map((one) => ({
        id: one.id,
        paidOn: one.paidOn,
        amountMoney: one.amountMoney,
        note: one.note,
        cleared: parts
          .filter((part) => part.paymentId === one.id)
          .map(({ itemId, amountMoney }) => ({ itemId, amountMoney })),
      })),
  };
};

/**
 * Every buyer's Receivable on the farm — or one buyer's, when asked — as his payments leave it, oldest first. Only the
 * Farm's own: a Venture's animal never leaves owing. A buyer who owes nothing, has paid nothing ahead and has nothing written
 * off is left off, unless the whole book is asked for — the accountant's export reads what an old payment cleared of
 * a debt long since paid.
 */
export const receivableOfBuyers = async (
  db: Db,
  farmId: string,
  only?: BookAsked
): Promise<BuyerReceivable[]> => {
  const book = await readBook(db, farmId, only);
  const { payments, writeOffs } = book;
  const { writtenOff, lastWrittenOff, written } = writeOffsOf(writeOffs);
  const buyers = itemsByBuyer(book, writtenOff, written);
  const listed = [...buyers.entries()].flatMap(([counterpartyId, who]) => {
    const kinds = [...who.things.values()]
      .toSorted(inOrder)
      .flatMap((thing) => {
        const word = wordOf(thing);
        const paid = payments.filter(
          (one) => one.counterpartyId === counterpartyId && wordOf(one) === word
        );
        const standing = kindStandingOf(
          thing,
          who.items.get(word) ?? [],
          paid,
          only?.settledToo ?? false
        );
        return standing ? [standing] : [];
      });
    if (kinds.length === 0) {
      return [];
    }
    const [oldest] = kinds
      .map((one) => one.oldestOn)
      .filter((one) => one !== null)
      .toSorted();
    return [
      {
        counterpartyId,
        name: who.name,
        phone: who.phone,
        owingMoney: roundMoney(
          kinds.reduce((sum, one) => sum + one.owingMoney, 0)
        ),
        writtenOffMoney: roundMoney(
          kinds.reduce((sum, one) => sum + one.writtenOffMoney, 0)
        ),
        lastWrittenOffOn: lastWrittenOff.get(counterpartyId) ?? null,
        oldestOn: oldest ?? null,
        kinds,
      },
    ];
  });
  // Oldest owing first — the buyer to ring today — and a buyer who has only paid ahead or been written off last; the same day
  // by name.
  return listed.toSorted(
    (a, b) =>
      (a.oldestOn ?? "9999").localeCompare(b.oldestOn ?? "9999") ||
      a.name.localeCompare(b.name)
  );
};

/** A Receivable Payment as the trail records it: the payment, and the money it booked. */
export const readReceivablePayment = async (tx: Tx, id: string) => {
  const row = await tx.query.receivablePayment.findFirst({ where: { id } });
  if (!row) {
    return null;
  }
  const money = await tx.query.moneyEvent.findFirst({
    where: { farmId: row.farmId, source: "receivable_payment", sourceId: id },
    columns: {
      amountMoney: true,
      paymentMethod: true,
      approval: true,
      heldBy: true,
      farmAccountId: true,
      reference: true,
    },
  });
  return { ...row, money: money ?? null };
};

/** What one buyer owes of one kind right now, as his payments leave it. */
export const owingOf = async (
  db: Db,
  farmId: string,
  counterpartyId: string,
  what: ReceivableFor
): Promise<number> => {
  const [his] = await receivableOfBuyers(db, farmId, { counterpartyId });
  return (
    his?.kinds.find((one) => wordOf(one) === forAsOne(what))?.owingMoney ?? 0
  );
};

/**
 * More paid than he owes is taken only with a note saying why — a buyer paying ahead for next week's milk — since
 * without one it is far more likely a figure typed wrong.
 */
export const assertPaidNoMoreThanOwed = ({
  amountMoney,
  owingMoney,
  note,
}: {
  amountMoney: number;
  owingMoney: number;
  note: string | null;
}) => {
  if (amountMoney > owingMoney && !note?.trim()) {
    throw new ORPCError("BAD_REQUEST", {
      message: "That is more than he owes; say in a note why he paid more",
      data: { refusal: "paid_more_than_owed", owingMoney },
    });
  }
};

/**
 * What is still owed today on each of these Sales or Dispatches, as the buyers' payments have left them — so a list
 * that says "still owed" beside a Sale says what is owed now, not what was owed when she left. One read of the whole
 * book, which is a few dozen rows on a farm this size.
 */
export const owingNowOf = async (
  db: Db,
  farmId: string,
  ids: readonly string[]
): Promise<Map<string, number>> => {
  const owing = new Map(ids.map((id) => [id, 0]));
  if (ids.length === 0) {
    return owing;
  }
  for (const buyer of await receivableOfBuyers(db, farmId)) {
    for (const kind of buyer.kinds) {
      for (const item of kind.items) {
        if (owing.has(item.id)) {
          owing.set(item.id, item.owingMoney);
        }
      }
    }
  }
  return owing;
};

/** What her buyer still owes on her today — nothing for a Sale paid in full, and nothing asked of the farm then. */
export const owingOnHerSale = async (
  db: Db,
  farmId: string,
  sale: { id: string; receivableMoney: number } | null | undefined
): Promise<number> => {
  if (!sale || sale.receivableMoney <= 0) {
    return 0;
  }
  const owing = await owingNowOf(db, farmId, [sale.id]);
  return owing.get(sale.id) ?? 0;
};

/** One Receivable gone past its day, as the homes and the Digest name it. */
export interface OverdueItem {
  id: string;
  kind: ReceivableKind;
  leftOn: string;
  promisedBy: string | null;
  owingMoney: number;
  /** The first day it was overdue. */
  overdueFrom: string;
}

/** A buyer with Receivable gone past its day. */
export interface OverdueBuyer {
  counterpartyId: string;
  name: string;
  phone: string | null;
  /** What of it is overdue, and what he owes in all. */
  overdueMoney: number;
  owingMoney: number;
  /** The first day any of it was overdue. */
  overdueSince: string;
  /** Sold to on credit again after something he owed was already overdue: the Owner hears of it. */
  soldAgainWhileOverdue: boolean;
  items: OverdueItem[];
}

/** What of one buyer's Receivable is overdue today, or nothing when none is. */
export const overdueOfBuyer = (
  buyer: BuyerReceivable,
  today: string,
  receivableDays: number
): OverdueBuyer | null => {
  const items = buyer.kinds.flatMap((standing) =>
    standing.items
      .filter((item) => isReceivableOverdue(item, today, receivableDays))
      .map((item) => ({
        id: item.id,
        kind: standing.kind,
        leftOn: item.leftOn,
        promisedBy: item.promisedBy,
        owingMoney: item.owingMoney,
        overdueFrom: overdueFrom(item, receivableDays),
      }))
  );
  const [first] = items.map((one) => one.overdueFrom).toSorted();
  if (first === undefined) {
    return null;
  }
  return {
    counterpartyId: buyer.counterpartyId,
    name: buyer.name,
    phone: buyer.phone,
    overdueMoney: roundMoney(
      items.reduce((sum, one) => sum + one.owingMoney, 0)
    ),
    owingMoney: buyer.owingMoney,
    overdueSince: first,
    // Whichever kind was late and whichever was lent again: his milk overdue and a bull sold him on credit is the farm
    // lending more to somebody who has not paid what is late, as two bulls are.
    soldAgainWhileOverdue: soldOnCreditWhileOverdue(
      buyer.kinds.flatMap((standing) => standing.items),
      receivableDays
    ),
    items,
  };
};

/**
 * Every buyer with Receivable gone past its day, the longest overdue first — the Manager's calls to make and the Owner's to
 * know of. Past the day he promised, or, with no promise, past the farm's days for it.
 */
export const overdueReceivable = async (
  db: Db,
  farm: { id: string; receivableDays: number },
  today: string
): Promise<OverdueBuyer[]> => {
  const book = await receivableOfBuyers(db, farm.id);
  return book
    .flatMap((buyer) => {
      const overdue = overdueOfBuyer(buyer, today, farm.receivableDays);
      return overdue ? [overdue] : [];
    })
    .toSorted(
      (a, b) =>
        a.overdueSince.localeCompare(b.overdueSince) ||
        a.name.localeCompare(b.name)
    );
};

/** One overdue Receivable not yet told to everybody who hears of it. */
export interface OverdueToTell {
  item: OverdueItem;
  buyer: Pick<OverdueBuyer, "counterpartyId" | "name">;
}

/** What an overdue Receivable is told under: the Sale or Dispatch and the day it went past — a promise moved later is a
 *  new day to keep, and told again when that one goes by too. */
export const overdueKey = (item: Pick<OverdueItem, "id" | "overdueFrom">) =>
  `${item.id}@${item.overdueFrom}`;

/**
 * The overdue Receivable somebody who hears of it has not been told about yet — each Sale or Dispatch told once for each
 * day it goes past, however many mornings it stays late. Nothing at all asked of the transaction when there is nothing
 * to tell, which is most mornings.
 */
export const overdueToTell = async (
  db: Db,
  farm: { id: string; receivableDays: number },
  today: string
): Promise<OverdueToTell[]> => {
  const overdue = await overdueReceivable(db, farm, today);
  const all = overdue.flatMap((buyer) =>
    buyer.items.map((item) => ({ item, buyer }))
  );
  if (all.length === 0) {
    return [];
  }
  // As `tell` will tell it: the Owner when no Manager is left, and nobody who has left counted as never told.
  const people = await whoHears(db, farm.id, "receivable_overdue", { id: "" });
  const told = await db.query.alert.findMany({
    where: {
      farmId: farm.id,
      kind: "receivable_overdue",
      entityId: { in: all.map((one) => overdueKey(one.item)) },
    },
    columns: { entityId: true, userId: true },
  });
  const said = new Set(told.map((row) => `${row.userId}|${row.entityId}`));
  return all.filter(({ item }) =>
    people.some((userId) => !said.has(`${userId}|${overdueKey(item)}`))
  );
};

/**
 * Tells the Owner of credit lent to a buyer the farm once wrote off — the sheet warned whoever sold to him, and the
 * lending is done, so it is told rather than refused (the Owner, 2026-10-07). Nothing for one who paid in full, nor for
 * one never written off.
 */
export const tellIfLentAfterWriteOff = async (
  tx: Tx,
  farmId: string,
  item: { id: string; counterpartyId: string; receivableMoney: number },
  now: Date
) => {
  if (item.receivableMoney <= 0) {
    return;
  }
  const writtenOff = await tx.query.receivableWriteOff.findFirst({
    where: { farmId, counterpartyId: item.counterpartyId },
    columns: { id: true },
  });
  if (!writtenOff) {
    return;
  }
  const [his] = await receivableOfBuyers(tx, farmId, {
    counterpartyId: item.counterpartyId,
    settledToo: true,
  });
  if (!(his?.lastWrittenOffOn && his.writtenOffMoney > 0)) {
    return;
  }
  await tell(
    tx,
    farmId,
    {
      kind: "credit_after_write_off",
      about: { id: item.id },
      facts: {
        counterpartyId: item.counterpartyId,
        buyer: his.name,
        lentMoney: item.receivableMoney,
        writtenOffMoney: his.writtenOffMoney,
        writtenOffOn: his.lastWrittenOffOn,
      },
    },
    now
  );
};

/** Raises the notices for these overdue Receivable. Who hears them is the Notice's to say. */
export const raiseOverdueReceivable = async (
  tx: Tx,
  farmId: string,
  untold: readonly OverdueToTell[],
  now: Date
): Promise<Raised[]> => {
  const raised: Raised[] = [];
  const remembering = rememberingPeople();
  for (const { item, buyer } of untold) {
    // Sequential against one unique index, as the other notices are.
    // oxlint-disable-next-line no-await-in-loop
    const rows = await tell(
      tx,
      farmId,
      {
        kind: "receivable_overdue",
        about: { id: overdueKey(item) },
        facts: {
          counterpartyId: buyer.counterpartyId,
          buyer: buyer.name,
          owingMoney: item.owingMoney,
          overdueFrom: item.overdueFrom,
        },
      },
      now,
      remembering
    );
    raised.push(...rows);
  }
  return raised;
};

/**
 * What stays written off of each Sale and Dispatch, as the buyers' payments have left it: what the animal or the milk
 * did not fetch after all. Read by every sum of what she fetched, from one place, so Margin and Return on Cost — and
 * what a liter fetched — cannot disagree about a written-off buyer.
 */
export const writtenOffByItem = async (
  db: Db,
  farmId: string
): Promise<Map<string, number>> => {
  const any = await db.query.receivableWriteOff.findFirst({
    where: { farmId },
    columns: { id: true },
  });
  // Most farms have written nothing off, and every costing asks.
  if (!any) {
    return new Map();
  }
  const book = await receivableOfBuyers(db, farmId, { settledToo: true });
  return new Map(
    book.flatMap((buyer) =>
      buyer.kinds.flatMap((kind) =>
        kind.items
          .filter((item) => item.writtenOffMoney > 0)
          .map((item) => [item.id, item.writtenOffMoney] as const)
      )
    )
  );
};

/**
 * What a liter of a Dispatch fetched after all: what the milk came to, less whatever of its Receivable stays written off,
 * over its liters. The price itself where nothing was written off — nearly always — and what its Buyer Statement
 * priced it at, over its liters, for milk whose price was to follow. Nothing while its price is still to follow: milk
 * nobody has priced fetched nothing anybody knows yet, and every sum of what milk fetched leaves it out.
 */
export const fetchedPerLiter = (
  row: DispatchPriced & { id: string },
  writtenOff: ReadonlyMap<string, number>
): number | null => {
  const worth = worthAsItStands(row);
  if (worth === null) {
    return null;
  }
  const liters = Number(row.liters);
  const lost = writtenOff.get(row.id) ?? 0;
  if (row.pricePerLiterMoney !== null && lost === 0) {
    return Number(row.pricePerLiterMoney);
  }
  return liters > 0 ? (worth - lost) / liters : 0;
};

/**
 * The Dispatches as what each liter fetched is summed: each priced one with its liters and what a liter of it fetched,
 * and the milk still to follow apart, as liters — the reports say "so many liters, price to follow" rather than count
 * them at nothing.
 */
export const milkFetched = <Row extends DispatchPriced & { id: string }>(
  rows: readonly Row[],
  writtenOff: ReadonlyMap<string, number>
): {
  /** Each priced one, with the row it was read from for whatever else its reader wants of it. */
  priced: { row: Row; liters: number; pricePerLiterMoney: number }[];
  toFollowLiters: number;
} => {
  const priced: { row: Row; liters: number; pricePerLiterMoney: number }[] = [];
  let toFollowLiters = 0;
  for (const row of rows) {
    const fetched = fetchedPerLiter(row, writtenOff);
    if (fetched === null) {
      toFollowLiters += Number(row.liters);
    } else {
      priced.push({
        row,
        liters: Number(row.liters),
        pricePerLiterMoney: fetched,
      });
    }
  }
  return { priced, toFollowLiters: roundLiters(toFollowLiters) };
};

/** A Write-off as the trail records it. */
export const readWriteOff = async (tx: Tx, id: string) =>
  (await tx.query.receivableWriteOff.findFirst({ where: { id } })) ?? null;

/**
 * When the Sale or Dispatch a Write-off writes off left the farm, and whose it was: the day it was sold or sent, by its
 * own record — a Sale left wholly on credit books no money, so its money cannot date it — and, for a Sale, whoever
 * owned her that day. Milk is the Farm's.
 */
const itemDated = async (
  tx: Tx,
  farmId: string,
  row: { source: (typeof RECEIVABLE_SOURCES)[number]; sourceId: string }
): Promise<{ occurredAt: Date; purseVentureId: string | null } | null> => {
  if (row.source === "stated") {
    const owed = await tx.query.statedReceivable.findFirst({
      where: { id: row.sourceId, farmId },
      columns: { owedOn: true },
    });
    return owed
      ? { occurredAt: startOfFarmDay(owed.owedOn), purseVentureId: null }
      : null;
  }
  if (row.source === "dispatch") {
    const sent = await tx.query.dispatch.findFirst({
      where: { id: row.sourceId, farmId },
      columns: { dispatchedAt: true },
    });
    return sent
      ? { occurredAt: sent.dispatchedAt, purseVentureId: null }
      : null;
  }
  const sold = await tx.query.sale.findFirst({
    where: { id: row.sourceId, farmId },
    columns: { soldAt: true, animalId: true },
  });
  if (!sold) {
    return null;
  }
  const ownerOn = await ownedThenByOf(tx, farmId);
  return {
    occurredAt: sold.soldAt,
    purseVentureId: ownerOn(sold.animalId, sold.soldAt),
  };
};

/** A Sale's or a Dispatch's credit as a Closed Month weighs it: when it left, what was owed, to whom, by when. */
export interface CreditStands {
  at: Date;
  receivableMoney: number;
  counterpartyId: string;
  promisedBy: string | null;
  purseVentureId: string | null;
}

/**
 * What a Sale or Dispatch left owing as it stands now — nothing where it left nothing owing, or is gone, or its Buyer
 * Statement priced it, which answers for its own milk (`answerForStatement`).
 */
export const creditOf = async (
  tx: Tx,
  farmId: string,
  source: "sale" | "dispatch",
  id: string
): Promise<CreditStands | null> => {
  if (source === "dispatch") {
    const row = await tx.query.dispatch.findFirst({
      where: { id, farmId },
      columns: {
        dispatchedAt: true,
        receivableMoney: true,
        buyerId: true,
        promisedBy: true,
        buyerStatementId: true,
      },
    });
    return row && row.receivableMoney > 0 && row.buyerStatementId === null
      ? {
          at: row.dispatchedAt,
          receivableMoney: row.receivableMoney,
          counterpartyId: row.buyerId,
          promisedBy: row.promisedBy,
          purseVentureId: null,
        }
      : null;
  }
  const row = await tx.query.sale.findFirst({
    where: { id, farmId },
    columns: {
      soldAt: true,
      receivableMoney: true,
      counterpartyId: true,
      promisedBy: true,
      animalId: true,
    },
  });
  if (!row || row.receivableMoney <= 0) {
    return null;
  }
  const ownerOn = await ownedThenByOf(tx, farmId);
  return {
    at: row.soldAt,
    receivableMoney: row.receivableMoney,
    counterpartyId: row.counterpartyId,
    promisedBy: row.promisedBy,
    purseVentureId: ownerOn(row.animalId, row.soldAt),
  };
};

/** What it left owing as a Closed Month weighs it: the amount, when, whose purse and to whom — not the day he promised,
 *  which moves nothing he owed. */
const creditWeighed = (one: CreditStands | null) =>
  one
    ? {
        at: one.at,
        amountMoney: one.receivableMoney,
        purseVentureId: one.purseVentureId,
        rest: one.counterpartyId,
      }
    : undefined;

/**
 * A Sale or Dispatch left owing, written, put right or voided, as a **Closed Month** has its say: what a buyer owed at
 * a month's end, and what its animal or milk fetched, are that month's figures, though no money moved — so writing it
 * into, out of or within a month the Owner has closed is hers alone, and kept for the next paper by the buyer and, for
 * a Sale, her tag (ADR 0028 addendum). `before` is what it left owing before the write (`creditOf`); what it leaves now
 * is read here.
 */
export const answerForCredit = async (
  tx: Tx,
  by: ChangeBy,
  source: "sale" | "dispatch",
  id: string,
  before: CreditStands | null
): Promise<void> => {
  const after = await creditOf(tx, by.farmId, source, id);
  const either = after ?? before;
  if (!either) {
    return;
  }
  await answerToClosedMonths(tx, by, [
    {
      recordId: id,
      source,
      before: creditWeighed(before),
      after: creditWeighed(after),
      about: aboutMoney(by.farmId, {
        source,
        sourceId: id,
        counterpartyId: either.counterpartyId,
      }),
    },
  ]);
};

/**
 * A Write-off written or put right, as a **Closed Month** has its say: it lowers what the Sale or Dispatch it writes off
 * fetched, so it falls in that one's month — the Owner's alone once she has closed it, as writing off always is, and
 * kept for the next paper with the buyer and, for a Sale, her tag (ADR 0028).
 */
export const answerForWriteOff = async (
  tx: Tx,
  by: ChangeBy,
  row: {
    id: string;
    source: (typeof RECEIVABLE_SOURCES)[number];
    sourceId: string;
    counterpartyId: string;
    amountMoney: number;
  },
  /** What it came to before a Correction: nothing for one written now. */
  wasMoney?: number
): Promise<void> => {
  const item = await itemDated(tx, by.farmId, row);
  if (!item) {
    return;
  }
  const weighed = (amountMoney: number) => ({
    at: item.occurredAt,
    amountMoney,
    purseVentureId: item.purseVentureId,
    rest: row.counterpartyId,
  });
  await answerToClosedMonths(tx, by, [
    {
      recordId: row.id,
      source: "receivable_write_off",
      before: wasMoney === undefined ? undefined : weighed(wasMoney),
      after: weighed(row.amountMoney),
      about: aboutMoney(by.farmId, row),
    },
  ]);
};

/**
 * A write-off moved from one Counterparty to another, when two records of one man are made one: asked of its Closed
 * Month as any change to whom it was about is (ADR 0028) — the Owner's alone where the month is closed, and kept for
 * the next paper.
 */
export const answerForWriteOffMoved = async (
  tx: Tx,
  by: ChangeBy,
  row: {
    id: string;
    source: (typeof RECEIVABLE_SOURCES)[number];
    sourceId: string;
    counterpartyId: string;
    amountMoney: number;
  },
  intoId: string
): Promise<void> => {
  const item = await itemDated(tx, by.farmId, row);
  if (!item) {
    return;
  }
  const weighed = (counterpartyId: string) => ({
    at: item.occurredAt,
    amountMoney: row.amountMoney,
    purseVentureId: item.purseVentureId,
    rest: counterpartyId,
  });
  await answerToClosedMonths(tx, by, [
    {
      recordId: row.id,
      source: "receivable_write_off",
      before: weighed(row.counterpartyId),
      after: weighed(intoId),
      about: aboutMoney(by.farmId, row),
    },
  ]);
};

/** Whose a Sale's, a Dispatch's or a stated Receivable is, or nobody's where none was left owing on it. */
const whoOwed = async (
  db: Db,
  farmId: string,
  source: (typeof RECEIVABLE_SOURCES)[number],
  id: string
): Promise<string | null> => {
  if (source === "stated") {
    const row = await db.query.statedReceivable.findFirst({
      where: { farmId, id },
      columns: { counterpartyId: true },
    });
    return row?.counterpartyId ?? null;
  }
  if (source === "sale") {
    const row = await db.query.sale.findFirst({
      where: { farmId, id, receivableMoney: { gt: 0 } },
      columns: { counterpartyId: true },
    });
    return row?.counterpartyId ?? null;
  }
  const row = await db.query.dispatch.findFirst({
    where: { farmId, id, receivableMoney: { gt: 0 } },
    columns: { buyerId: true },
  });
  return row?.buyerId ?? null;
};

/** What is still owing on one Sale, Dispatch or stated Receivable now, and whose it is, or nothing where it was never left
 *  owing. */
export const owingOnItem = async (
  db: Db,
  farmId: string,
  source: (typeof RECEIVABLE_SOURCES)[number],
  id: string
): Promise<{ counterpartyId: string; owingMoney: number } | null> => {
  const counterpartyId = await whoOwed(db, farmId, source, id);
  if (counterpartyId === null) {
    return null;
  }
  const owing = await owingNowOf(db, farmId, [id]);
  return { counterpartyId, owingMoney: owing.get(id) ?? 0 };
};

/** Held while a buyer's Receivable is read and then added to — a payment, a write-off, or either put right — so two phones
 *  at once each see the other's. */
export const lockTheBuyer = async (tx: Tx, counterpartyId: string) => {
  await tx.execute(
    sql`select 1 from counterparty where id = ${counterpartyId} for update`
  );
};

/** Which of a buyer's payments cleared anything of these Sales or Dispatches of his, read from his book once. */
export const paymentsClearing = async (
  db: Db,
  farmId: string,
  counterpartyId: string,
  itemIds: readonly string[]
): Promise<string[]> => {
  const [his] = await receivableOfBuyers(db, farmId, {
    counterpartyId,
    settledToo: true,
  });
  const items = new Set(itemIds);
  return (his?.kinds ?? []).flatMap((kind) =>
    kind.payments
      .filter((payment) =>
        payment.cleared.some(
          (part) => items.has(part.itemId) && part.amountMoney > 0
        )
      )
      .map((payment) => payment.id)
  );
};

/** What a buyer's payments have cleared of one Sale or Dispatch of his, oldest first: nothing where none has. */
export const paidOnItem = async (
  db: Db,
  farmId: string,
  counterpartyId: string,
  id: string
): Promise<number> => {
  const [his] = await receivableOfBuyers(db, farmId, {
    counterpartyId,
    settledToo: true,
  });
  for (const kind of his?.kinds ?? []) {
    const item = kind.items.find((one) => one.id === id);
    if (item) {
      return item.paidMoney;
    }
  }
  return 0;
};

/**
 * A Sale or Dispatch put right to leave its buyer owing less than his payments have already cleared of it is refused:
 * the same taka would be counted twice — once at the gate, once as his payment — and the rest shown as paid ahead. It is
 * the payment that is wrong, and it is the payment that is put right (the Owner, 2026-10-07).
 */
export const assertOwedCoversPaid = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  item: { id: string; counterpartyId: string },
  receivableMoney: number
) => {
  const paidMoney = await paidOnItem(tx, farmId, item.counterpartyId, item.id);
  if (receivableMoney < paidMoney) {
    throw new ORPCError("BAD_REQUEST", {
      message:
        "His payments have already cleared more of it than would be owed: put the payment right instead",
      data: { refusal: "owed_below_paid", paidMoney },
    });
  }
};

/**
 * A Sale or Dispatch moved to another buyer once anything was paid or written off on it is refused: his payments and
 * the write-off are his, and moving the debt alone would leave the new buyer chased for money already paid and the old
 * one shown paid ahead (the Owner, 2026-10-07). The payment or the write-off is put right first.
 */
export const assertNothingStandsAgainst = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  item: { id: string; counterpartyId: string }
) => {
  const writtenOff = await tx.query.receivableWriteOff.findFirst({
    where: { farmId, sourceId: item.id },
    columns: { id: true },
  });
  const paidMoney = writtenOff
    ? 0
    : await paidOnItem(tx, farmId, item.counterpartyId, item.id);
  if (writtenOff || paidMoney > 0) {
    throw new ORPCError("BAD_REQUEST", {
      message:
        "His payments or a write-off stand against it: put those right before naming another buyer",
      data: { refusal: "paid_on_by_this_buyer" },
    });
  }
};

/**
 * A Sale or Dispatch put right to leave its buyer owing less than the farm wrote off on it is refused: the write-off
 * would be money he never owed, and the milk or the animal would have fetched less than nothing. The Owner lowers the
 * write-off first — a Correction of its own — and then puts the price right.
 */
export const assertOwedCoversWrittenOff = async (
  tx: Pick<Tx, "query">,
  source: (typeof RECEIVABLE_SOURCES)[number],
  id: string,
  receivableMoney: number
) => {
  const writeOffs = await tx.query.receivableWriteOff.findMany({
    where: { source, sourceId: id },
    columns: { amountMoney: true },
  });
  const writtenOffMoney = writeOffs.reduce(
    (sum, one) => sum + Number(one.amountMoney),
    0
  );
  if (receivableMoney < writtenOffMoney) {
    throw new ORPCError("BAD_REQUEST", {
      message:
        "More is written off on it than would be owed: lower the write-off first",
      data: { refusal: "owed_below_written_off", writtenOffMoney },
    });
  }
};

/** More written off than is still owing is not a write-off: it is money the farm would be saying it lost twice. */
export const assertWrittenOffNoMoreThanOwed = (
  amountMoney: number,
  owingMoney: number
) => {
  if (amountMoney > owingMoney) {
    throw new ORPCError("BAD_REQUEST", {
      message: "That is more than is still owed on it",
      data: { refusal: "written_off_more_than_owed", owingMoney },
    });
  }
};
