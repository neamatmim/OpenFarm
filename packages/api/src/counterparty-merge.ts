import type { Database } from "@OpenFarm/db";
import { and, eq, sql } from "@OpenFarm/db/operators";
import { wageEarner } from "@OpenFarm/db/schema/attendance";
import { counterparty, intake, sale } from "@OpenFarm/db/schema/fattening";
import { feedIn, feedPurchaseOrder } from "@OpenFarm/db/schema/feed";
import { medicinePurchase } from "@OpenFarm/db/schema/medicine-purchase";
import { buyerStatement, dispatch } from "@OpenFarm/db/schema/milk";
import {
  moneyEvent,
  statedReceivable,
  receivablePayment,
  wageDraw,
} from "@OpenFarm/db/schema/money";
import { reservation } from "@OpenFarm/db/schema/reservation";
import { storeSale } from "@OpenFarm/db/schema/store-sale";
import { supplierInvoice, supplierProfile } from "@OpenFarm/db/schema/supplier";
import {
  supplierHeld,
  supplierHeldUse,
} from "@OpenFarm/db/schema/supplier-held";
import { nameAsCompared, phoneKey } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import type { ChangeBy } from "./closed-month-store";
import { moveWriteOffs } from "./corrections/receivable-write-off";
import {
  movePhones,
  otherPhonesOf,
  setOtherPhones,
} from "./counterparty-phones";
import { lockTheFarm } from "./farm-lock";
import { moveMoneyToAnother } from "./money-store";

/**
 * A Counterparty — a seller, a buyer, a supplier, somebody paid a wage — is found again by the name he was written
 * under (`knownAs`). A name typed wrong once is a second man, his records split from the first's; a phone or a place
 * once kept is never written over by the sheets. This is where the farm puts that right (the Owner, 2026-12-02): a
 * name, place or phone put right, and two records of one man made one.
 */

const refused = (refusal: string, message: string, data = {}) =>
  new ORPCError("BAD_REQUEST", { message, data: { refusal, ...data } });

/** What one Counterparty is to the farm, and how often: what the list says of him beside his name. */
export interface CounterpartyListed {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  /** Animals bought from him. */
  sold: number;
  /** Animals and milk sold to him. */
  bought: number;
  /** A feed or medicine supplier. */
  supplies: number;
  /** Wages and draws paid him. */
  paid: number;
  /** Other money written by hand to or from him: a bill, a lorry hired, a loan paid back. */
  money: number;
  /** Others on the list whose names look like his: the same letters, give or take a space, a dot or a letter. */
  lookAlike: string[];
  /** Others on the list under one of his phone numbers, however it was typed: often the same man under another name. */
  samePhone: string[];
  /** His other numbers, beside the main one, the earliest added first. */
  otherPhones: string[];
}

/** A name as two typings of one man are compared for looking alike: no spaces, dots or dashes. */
const bare = (name: string): string =>
  nameAsCompared(name).replaceAll(/[\s.\-_,()]/gu, "");

/** Whether two bare names are one letter apart at most: a letter left out, put in or typed wrong. */
const oneLetterApart = (one: string, other: string): boolean => {
  if (Math.abs(one.length - other.length) > 1) {
    return false;
  }
  const [shorter, longer] =
    one.length <= other.length ? [one, other] : [other, one];
  let at = 0;
  let skipped = 0;
  for (const letter of longer) {
    if (shorter[at] === letter) {
      at += 1;
      continue;
    }
    skipped += 1;
    if (skipped > 1) {
      return false;
    }
    if (shorter.length === longer.length) {
      at += 1;
    }
  }
  return true;
};

/** Which of the names on the list look like which: the same bare letters, or one letter apart where long enough. */
export const lookAlikesOf = (
  people: readonly { id: string; name: string }[]
): Map<string, string[]> => {
  const bareOf = people.map((one) => ({ id: one.id, bare: bare(one.name) }));
  const alike = new Map<string, string[]>();
  for (const one of bareOf) {
    const others = bareOf.filter(
      (other) =>
        other.id !== one.id &&
        (other.bare === one.bare ||
          (one.bare.length >= 4 && oneLetterApart(one.bare, other.bare)))
    );
    alike.set(
      one.id,
      others.map((other) => other.id)
    );
  }
  return alike;
};

const countedBy = async (
  db: Pick<Database, "select">,
  table:
    | typeof intake
    | typeof sale
    | typeof feedIn
    | typeof medicinePurchase
    | typeof wageDraw,
  farmId: string
) => {
  const rows = await db
    .select({ id: table.counterpartyId, many: sql<number>`count(*)::int` })
    .from(table)
    .where(eq(table.farmId, farmId))
    .groupBy(table.counterpartyId);
  return new Map(rows.flatMap((one) => (one.id ? [[one.id, one.many]] : [])));
};

/** Everybody the farm has a record of, by name, with what each is to it and the names that look like his. */
export const counterpartiesListed = async (
  db: Pick<Database, "select" | "query">,
  farmId: string
): Promise<CounterpartyListed[]> => {
  const [
    people,
    intakes,
    sales,
    dispatches,
    feeds,
    medicines,
    wages,
    byHand,
    otherPhones,
  ] = await Promise.all([
    db.query.counterparty.findMany({
      where: { farmId },
      columns: { id: true, name: true, address: true, phone: true },
    }),
    countedBy(db, intake, farmId),
    countedBy(db, sale, farmId),
    // A Dispatch names its buyer under its own word.
    db
      .select({ id: dispatch.buyerId, many: sql<number>`count(*)::int` })
      .from(dispatch)
      .where(eq(dispatch.farmId, farmId))
      .groupBy(dispatch.buyerId)
      .then((rows) => new Map(rows.map((one) => [one.id, one.many]))),
    countedBy(db, feedIn, farmId),
    countedBy(db, medicinePurchase, farmId),
    countedBy(db, wageDraw, farmId),
    // Money written by hand under his name: a month's wage, or anything else.
    db
      .select({
        id: moneyEvent.counterpartyId,
        wage: sql<boolean>`${moneyEvent.wageMonth} is not null`,
        many: sql<number>`count(*)::int`,
      })
      .from(moneyEvent)
      .where(
        and(eq(moneyEvent.farmId, farmId), eq(moneyEvent.source, "by_hand"))
      )
      .groupBy(
        moneyEvent.counterpartyId,
        sql`${moneyEvent.wageMonth} is not null`
      ),
    otherPhonesOf(db, farmId),
  ]);
  const handOf = (id: string, wage: boolean) =>
    byHand.find((one) => one.id === id && one.wage === wage)?.many ?? 0;
  const alike = lookAlikesOf(people);
  // Every number of every man, his main one and his others, so a number shared under two names is seen either way.
  const numbersOf = (one: { id: string; phone: string | null }) => [
    one.phone,
    ...(otherPhones.get(one.id) ?? []),
  ];
  const byPhone = new Map<string, Set<string>>();
  for (const one of people) {
    for (const number of numbersOf(one)) {
      const key = phoneKey(number);
      if (key) {
        byPhone.set(key, new Set([...(byPhone.get(key) ?? []), one.id]));
      }
    }
  }
  const sharingHisPhone = (one: { id: string; phone: string | null }) =>
    [
      ...new Set(
        numbersOf(one).flatMap((number) => {
          const key = phoneKey(number);
          return key ? [...(byPhone.get(key) ?? [])] : [];
        })
      ),
    ].filter((other) => other !== one.id);
  return people
    .map((one) => ({
      ...one,
      sold: intakes.get(one.id) ?? 0,
      bought: (sales.get(one.id) ?? 0) + (dispatches.get(one.id) ?? 0),
      supplies: (feeds.get(one.id) ?? 0) + (medicines.get(one.id) ?? 0),
      paid: (wages.get(one.id) ?? 0) + handOf(one.id, true),
      money: handOf(one.id, false),
      lookAlike: alike.get(one.id) ?? [],
      samePhone: sharingHisPhone(one),
      otherPhones: otherPhones.get(one.id) ?? [],
    }))
    .toSorted((a, b) => a.name.localeCompare(b.name));
};

/**
 * Whom the farm already has under this phone number, however it was typed — so a sheet can ask whether the man at the
 * lorry is him, before a second record is made of one man under another name. Nothing where nobody has it.
 */
export const knownByPhone = async (
  db: Pick<Database, "query">,
  farmId: string,
  phone: string
): Promise<{
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
} | null> => {
  const key = phoneKey(phone);
  if (!key) {
    return null;
  }
  const people = await db.query.counterparty.findMany({
    where: { farmId },
    columns: { id: true, name: true, address: true, phone: true },
    orderBy: { createdAt: "asc", id: "asc" },
  });
  // His main number first; failing that, one of the others somebody said was his.
  const byMain = people.find((one) => phoneKey(one.phone) === key);
  if (byMain) {
    return byMain;
  }
  const others = await otherPhonesOf(db, farmId);
  return (
    people.find((one) =>
      (others.get(one.id) ?? []).some((number) => phoneKey(number) === key)
    ) ?? null
  );
};

/** The Counterparty, as an edit or a merge reads him: refused where he is not this farm's. */
const theirs = async (tx: Tx, farmId: string, id: string) => {
  const found = await tx.query.counterparty.findFirst({
    where: { id, farmId },
    columns: { id: true, name: true, address: true, phone: true },
  });
  if (!found) {
    throw new ORPCError("NOT_FOUND", { message: "No such person" });
  }
  return found;
};

/** A Counterparty as his trail shows him. */
export const readCounterparty = async (tx: Tx, farmId: string, id: string) => {
  const him = await tx.query.counterparty.findFirst({
    where: { id, farmId },
    columns: { name: true, address: true, phone: true },
  });
  if (!him) {
    return null;
  }
  const others = await otherPhonesOf(tx, farmId, [id]);
  return { ...him, otherPhones: others.get(id) ?? [] };
};

/**
 * His name, place or phone put right. A name another record already goes by — however its capitals or spaces were
 * typed — is refused, naming him: two records of one man are made one by merging, never by giving both one name.
 */
export const putCounterpartyRight = async (
  tx: Tx,
  farmId: string,
  input: {
    id: string;
    name: string;
    address: string | null;
    phone: string | null;
    /** His other numbers as they now stand; left as they were where not said. */
    otherPhones?: readonly string[];
  },
  now: Date
): Promise<void> => {
  await lockTheFarm(tx, farmId);
  const him = await theirs(tx, farmId, input.id);
  const name = input.name.normalize("NFC").trim();
  if (nameAsCompared(name) !== nameAsCompared(him.name)) {
    const others = await tx.query.counterparty.findMany({
      where: { farmId },
      columns: { id: true, name: true },
    });
    const taken = others.find(
      (one) =>
        one.id !== him.id && nameAsCompared(one.name) === nameAsCompared(name)
    );
    if (taken) {
      throw refused(
        "name_taken",
        "Somebody else is already written under that name: merge the two instead",
        { otherId: taken.id }
      );
    }
  }
  await tx
    .update(counterparty)
    .set({ name, address: input.address, phone: input.phone })
    .where(and(eq(counterparty.id, him.id), eq(counterparty.farmId, farmId)));
  if (input.otherPhones) {
    await setOtherPhones(
      tx,
      farmId,
      { id: him.id, main: input.phone, phones: input.otherPhones },
      now
    );
  }
};

/**
 * A person written down before anything is bought from or sold to him — a seller met at the livestock market, a buyer
 * who rang — so the sheets find him by his name, spelled once and right, with his place and phone (the Owner,
 * 2026-12-02). A name another record already goes by is refused, naming him.
 */
export const addCounterparty = async (
  tx: Tx,
  farmId: string,
  input: { name: string; address: string | null; phone: string | null },
  { id, now }: { id: string; now: Date }
): Promise<void> => {
  await lockTheFarm(tx, farmId);
  const name = input.name.normalize("NFC").trim();
  const others = await tx.query.counterparty.findMany({
    where: { farmId },
    columns: { id: true, name: true },
  });
  const taken = others.find(
    (one) => nameAsCompared(one.name) === nameAsCompared(name)
  );
  if (taken) {
    throw refused(
      "name_taken",
      "Somebody else is already written under that name",
      { otherId: taken.id }
    );
  }
  await tx.insert(counterparty).values({
    id,
    farmId,
    name,
    address: input.address,
    phone: input.phone,
    createdAt: now,
  });
};

/** What a merge would leave two of, where only one may be: refused before anything moves, saying which. */
const assertNothingClashes = async (
  tx: Tx,
  farmId: string,
  { fromId, intoId }: { fromId: string; intoId: string }
) => {
  const earners = await tx.query.wageEarner.findMany({
    where: { farmId, counterpartyId: { in: [fromId, intoId] } },
    columns: { id: true },
  });
  if (earners.length > 1) {
    throw refused(
      "both_wage_earners",
      "Both are on the attendance list: whose days are whose is not the app's to choose"
    );
  }
  const [profiles, invoices, statements, wages] = await Promise.all([
    tx.query.supplierProfile.findMany({
      where: { farmId, counterpartyId: { in: [fromId, intoId] } },
      columns: { counterpartyId: true },
    }),
    tx.query.supplierInvoice.findMany({
      where: { farmId, counterpartyId: { in: [fromId, intoId] } },
      columns: { counterpartyId: true, number: true },
    }),
    tx.query.buyerStatement.findMany({
      where: {
        farmId,
        counterpartyId: { in: [fromId, intoId] },
        voidedAt: { isNull: true },
      },
      columns: { counterpartyId: true, number: true },
    }),
    tx.query.moneyEvent.findMany({
      where: {
        farmId,
        counterpartyId: { in: [fromId, intoId] },
        wageMonth: { isNotNull: true },
      },
      columns: { counterpartyId: true, wageMonth: true },
    }),
  ]);
  if (profiles.length > 1) {
    throw refused(
      "both_suppliers",
      "Both are suppliers with terms of their own: which terms stand is not the app's to choose"
    );
  }
  const twice = <T>(
    rows: readonly T[],
    whose: (one: T) => string | null,
    what: (one: T) => string | null
  ): string | null => {
    const from = new Set(
      rows
        .filter((one) => whose(one) === fromId)
        .map((one) => what(one)?.toLowerCase() ?? null)
    );
    const clash = rows.find(
      (one) =>
        whose(one) === intoId &&
        what(one) !== null &&
        from.has(what(one)?.toLowerCase() ?? null)
    );
    return clash ? what(clash) : null;
  };
  const invoice = twice(
    invoices,
    (one) => one.counterpartyId,
    (one) => one.number
  );
  const statement = twice(
    statements,
    (one) => one.counterpartyId,
    (one) => one.number
  );
  const month = twice(
    wages,
    (one) => one.counterpartyId,
    (one) => one.wageMonth
  );
  const clash = invoice ?? statement ?? month;
  if (clash) {
    throw refused(
      "merge_would_clash",
      `Both have a record numbered or dated ${clash}: put one right first`,
      { clash }
    );
  }
};

/** The records that only name a Counterparty, moved wholesale: none of them a figure a Closed Month weighs. */
const MOVED_PLAIN = [
  intake,
  sale,
  feedIn,
  feedPurchaseOrder,
  medicinePurchase,
  wageDraw,
  receivablePayment,
  statedReceivable,
  supplierInvoice,
  supplierHeld,
  supplierHeldUse,
  storeSale,
  reservation,
  wageEarner,
  supplierProfile,
  buyerStatement,
] as const;

/**
 * Two records of one man made one (the Owner, 2026-12-02): everything written under `fromId` — animals bought from
 * him, sold to him, milk, feed and medicine, wages, what he owes and paid, his money — moved to `intoId`, which keeps
 * its name and takes the other's place and phone where it had none, and `fromId` is gone. Money and write-offs are
 * each asked of their Closed Month first (ADR 0028), so a closed month's paper is told. Refused, with nothing moved,
 * where the two would leave two of what may be one: supplier terms, an invoice or statement number, a month's wage.
 */
export const mergeCounterparties = async (
  tx: Tx,
  by: ChangeBy,
  { fromId, intoId }: { fromId: string; intoId: string }
): Promise<{ moved: number }> => {
  if (fromId === intoId) {
    throw refused("merge_into_himself", "That is one record already");
  }
  await lockTheFarm(tx, by.farmId);
  const from = await theirs(tx, by.farmId, fromId);
  const into = await theirs(tx, by.farmId, intoId);
  await assertNothingClashes(tx, by.farmId, { fromId, intoId });
  let moved = await moveMoneyToAnother(tx, by, { fromId, intoId });
  moved += await moveWriteOffs(tx, by, { fromId, intoId });
  for (const table of MOVED_PLAIN) {
    // oxlint-disable-next-line no-await-in-loop -- one table at a time, in one transaction
    const rows = await tx
      .update(table)
      .set({ counterpartyId: intoId })
      .where(and(eq(table.farmId, by.farmId), eq(table.counterpartyId, fromId)))
      .returning({ farmId: table.farmId });
    moved += rows.length;
  }
  // A Dispatch names its buyer under its own word; the name and place it printed that day stand as they were.
  const dispatches = await tx
    .update(dispatch)
    .set({ buyerId: intoId })
    .where(and(eq(dispatch.farmId, by.farmId), eq(dispatch.buyerId, fromId)))
    .returning({ farmId: dispatch.farmId });
  moved += dispatches.length;
  await tx
    .update(counterparty)
    .set({
      address: into.address ?? from.address,
      phone: into.phone ?? from.phone,
    })
    .where(eq(counterparty.id, intoId));
  // Before the record goes, or its numbers go with it.
  await movePhones(
    tx,
    by.farmId,
    { fromId, intoId, fromMain: from.phone, intoMain: into.phone },
    by.now
  );
  await tx.delete(counterparty).where(eq(counterparty.id, fromId));
  return { moved };
};
