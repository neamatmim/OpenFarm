import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import { and, eq, inArray } from "@OpenFarm/db/operators";
import { counterparty, counterpartyPhone } from "@OpenFarm/db/schema/fattening";
import { phoneKey } from "@OpenFarm/domain";

import type { Tx } from "./audit";

// A Counterparty's other mobile numbers, beside the main one on his record (the Owner, 2026-12-02). One number is one
// number however it was typed — Bangla digits, a leading +88, a dash — so a number already his is never kept twice.

/** One number as it is compared: its last ten digits, or — too short to say — the words as typed. */
const sameAs = (phone: string) => phoneKey(phone) ?? phone.trim();

/** Each one's other numbers, the earliest added first. */
export const otherPhonesOf = async (
  db: Pick<Database, "query">,
  farmId: string,
  ids?: readonly string[]
): Promise<Map<string, string[]>> => {
  const rows = await db.query.counterpartyPhone.findMany({
    where: {
      farmId,
      ...(ids ? { counterpartyId: { in: [...ids] } } : {}),
    },
    columns: { counterpartyId: true, phone: true },
    orderBy: { createdAt: "asc", id: "asc" },
  });
  const theirs = new Map<string, string[]>();
  for (const one of rows) {
    theirs.set(one.counterpartyId, [
      ...(theirs.get(one.counterpartyId) ?? []),
      one.phone,
    ]);
  }
  return theirs;
};

/** The numbers worth keeping beside a main one: written, each once, and none the main number again. */
const keptBeside = (main: string | null, phones: readonly string[]) => {
  const seen = new Set(main ? [sameAs(main)] : []);
  const kept: string[] = [];
  for (const typed of phones) {
    const phone = typed.trim();
    if (phone !== "" && !seen.has(sameAs(phone))) {
      seen.add(sameAs(phone));
      kept.push(phone);
    }
  }
  return kept;
};

/** His other numbers as his record now says them: those listed, in that order, and no others. */
export const setOtherPhones = async (
  tx: Tx,
  farmId: string,
  {
    id,
    main,
    phones,
  }: { id: string; main: string | null; phones: readonly string[] },
  now: Date
) => {
  await tx
    .delete(counterpartyPhone)
    .where(
      and(
        eq(counterpartyPhone.farmId, farmId),
        eq(counterpartyPhone.counterpartyId, id)
      )
    );
  const kept = keptBeside(main, phones);
  if (kept.length > 0) {
    await tx.insert(counterpartyPhone).values(
      kept.map((phone, index) => ({
        id: uuidv7(new Date(now.getTime() + index)),
        farmId,
        counterpartyId: id,
        phone,
        createdAt: new Date(now.getTime() + index),
      }))
    );
  }
};

/**
 * A number a form asked about and was told is his: his main number where he has none, another of his where he has,
 * and nothing where it is already one of his. Says which it became.
 */
export const addPhone = async (
  tx: Tx,
  farmId: string,
  { id, main, phone }: { id: string; main: string | null; phone: string },
  now: Date
): Promise<"main" | "other" | "already"> => {
  const typed = phone.trim();
  if (main === null) {
    await tx
      .update(counterparty)
      .set({ phone: typed })
      .where(and(eq(counterparty.id, id), eq(counterparty.farmId, farmId)));
    return "main";
  }
  const his = await otherPhonesOf(tx, farmId, [id]);
  const others = his.get(id) ?? [];
  if ([main, ...others].some((one) => sameAs(one) === sameAs(typed))) {
    return "already";
  }
  await tx.insert(counterpartyPhone).values({
    id: uuidv7(now),
    farmId,
    counterpartyId: id,
    phone: typed,
    createdAt: now,
  });
  return "other";
};

/**
 * Two records of one man made one: every number of the record going — its main one too, where the kept record has
 * a main number of its own — kept as another of his, each once.
 */
export const movePhones = async (
  tx: Tx,
  farmId: string,
  {
    fromId,
    intoId,
    fromMain,
    intoMain,
  }: {
    fromId: string;
    intoId: string;
    fromMain: string | null;
    intoMain: string | null;
  },
  now: Date
) => {
  const theirs = await otherPhonesOf(tx, farmId, [fromId, intoId]);
  // His main number stays his main; theirs takes its place only where he had none, as the merge already does.
  const main = intoMain ?? fromMain;
  const together = [
    ...(theirs.get(intoId) ?? []),
    ...(intoMain && fromMain ? [fromMain] : []),
    ...(theirs.get(fromId) ?? []),
  ];
  await tx
    .delete(counterpartyPhone)
    .where(
      and(
        eq(counterpartyPhone.farmId, farmId),
        inArray(counterpartyPhone.counterpartyId, [fromId, intoId])
      )
    );
  await setOtherPhones(tx, farmId, { id: intoId, main, phones: together }, now);
};
