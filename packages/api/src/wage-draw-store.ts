import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import { and, eq } from "@OpenFarm/db/operators";
import type { SIDES } from "@OpenFarm/db/schema/herd";
import type { PaymentMethod } from "@OpenFarm/db/schema/money";
import { wageDraw, wageDrawTaken } from "@OpenFarm/db/schema/money";
import { roundMoney } from "@OpenFarm/domain";

import type { SnapshotValue, Tx } from "./audit";
import { lockTheFarm } from "./farm-lock";
import type { Booking } from "./money-store";
import { bookMoney } from "./money-store";

// The Wage Draw: a person's money ahead of payday, its own Money Event under Wages the day it was drawn, and taken off
// the month's wage at payday — the oldest first — so nobody is paid twice.

type Db = Pick<Database, "query"> | Tx;

/** One draw, and what is still owed on it. */
export interface OpenDraw {
  id: string;
  counterpartyId: string;
  drawnAt: Date;
  amountMoney: number;
  openMoney: number;
  note: string | null;
}

/** Every draw still owed, the oldest first — of one person, or of everybody. */
export const openDrawsOf = async (
  db: Db,
  farmId: string,
  counterpartyId?: string
): Promise<OpenDraw[]> => {
  const draws = await db.query.wageDraw.findMany({
    where: { farmId, ...(counterpartyId ? { counterpartyId } : {}) },
    columns: {
      id: true,
      counterpartyId: true,
      drawnAt: true,
      amountMoney: true,
      note: true,
    },
    with: { taken: { columns: { amount: true } } },
    orderBy: { drawnAt: "asc", id: "asc" },
  });
  return draws.flatMap(({ taken, ...one }) => {
    let takenMoney = 0;
    for (const part of taken) {
      takenMoney += part.amount;
    }
    const openMoney = roundMoney(one.amountMoney - takenMoney);
    return openMoney > 0 ? [{ ...one, openMoney }] : [];
  });
};

/** Each person with draws still owed, and what they come to, the most owed first. */
export const drawsByPerson = async (db: Db, farmId: string) => {
  const open = await openDrawsOf(db, farmId);
  const people = await db.query.counterparty.findMany({
    where: {
      farmId,
      id: { in: [...new Set(open.map((one) => one.counterpartyId))] },
    },
    columns: { id: true, name: true },
  });
  const nameOf = new Map(people.map((one) => [one.id, one.name]));
  // How each was paid, from its Money Event — what a Correction of the draw is shown.
  const paid = await db.query.moneyEvent.findMany({
    where: {
      farmId,
      source: "wage_draw",
      sourceId: { in: open.map((one) => one.id) },
    },
    columns: { sourceId: true, paymentMethod: true },
  });
  const methodOf = new Map(
    paid.map((one) => [one.sourceId, one.paymentMethod])
  );
  const byPerson = new Map<
    string,
    (OpenDraw & { paymentMethod: PaymentMethod })[]
  >();
  for (const one of open) {
    byPerson.set(one.counterpartyId, [
      ...(byPerson.get(one.counterpartyId) ?? []),
      { ...one, paymentMethod: methodOf.get(one.id) ?? "cash" },
    ]);
  }
  return [...byPerson]
    .map(([counterpartyId, draws]) => {
      let openMoney = 0;
      for (const one of draws) {
        openMoney += one.openMoney;
      }
      return {
        counterpartyId,
        name: nameOf.get(counterpartyId) ?? "",
        openMoney: roundMoney(openMoney),
        draws,
      };
    })
    .toSorted(
      (a, b) => b.openMoney - a.openMoney || a.name.localeCompare(b.name)
    );
};

/**
 * A Wage Draw: the draw itself, and its money out of the hand that paid it, under Wages — the month's wage cost is the
 * draws and what payday pays, never either alone.
 */
export const recordWageDraw = async (
  tx: Tx,
  booking: Booking,
  input: {
    counterpartyId: string;
    amountMoney: number;
    drawnAt: Date;
    note: string | null;
    paymentMethod: PaymentMethod | undefined;
    /** Whose hand the cash came out of, where the writer named another's. */
    heldBy?: string;
    /** The Side the person works on, as their wage says it: a draw is part of it. */
    side?: (typeof SIDES)[number] | null;
  }
): Promise<{ id: string }> => {
  const id = uuidv7(booking.now);
  await tx.insert(wageDraw).values({
    id,
    farmId: booking.farm.id,
    counterpartyId: input.counterpartyId,
    amountMoney: input.amountMoney,
    drawnAt: input.drawnAt,
    note: input.note,
    recordedBy: booking.actorId,
    recordedAt: booking.now,
  });
  await bookMoney(tx, booking, {
    source: "wage_draw",
    sourceId: id,
    categoryKey: "wages",
    amountMoney: input.amountMoney,
    occurredAt: input.drawnAt,
    counterpartyId: input.counterpartyId,
    paymentMethod: input.paymentMethod,
    ...(input.heldBy === undefined ? {} : { heldBy: input.heldBy }),
    side: input.side ?? null,
  });
  return { id };
};

/**
 * What a month's wage takes off a person's open draws, the oldest first, up to the wage — and so what is still to pay.
 * Worked out before the wage is booked, and written against it after.
 */
export const drawsToTake = async (
  tx: Tx,
  farmId: string,
  counterpartyId: string,
  wageMoney: number
): Promise<{
  parts: { drawId: string; amount: number }[];
  takenMoney: number;
}> => {
  // Behind the Farm lock a draw put right takes too, so a payday never takes what a Correction is taking back.
  await lockTheFarm(tx, farmId);
  const open = await openDrawsOf(tx, farmId, counterpartyId);
  const parts: { drawId: string; amount: number }[] = [];
  let left = wageMoney;
  for (const one of open) {
    if (left <= 0) {
      break;
    }
    const amount = roundMoney(Math.min(left, one.openMoney));
    parts.push({ drawId: one.id, amount });
    left = roundMoney(left - amount);
  }
  return { parts, takenMoney: roundMoney(wageMoney - left) };
};

/** Writes what a wage took off each draw. */
export const takeDraws = async (
  tx: Tx,
  farmId: string,
  wageEventId: string,
  parts: readonly { drawId: string; amount: number }[],
  now: Date
): Promise<void> => {
  for (const part of parts) {
    // One draw after another, a handful a month.
    // oxlint-disable-next-line no-await-in-loop
    await tx.insert(wageDrawTaken).values({
      id: uuidv7(now),
      farmId,
      drawId: part.drawId,
      wageEventId,
      amount: part.amount,
    });
  }
};

/** What a wage took off draws, where it took any: a wage that took draws is not put right by its amount alone. */
export const drawsTakenBy = async (
  db: Db,
  wageEventId: string
): Promise<number> => {
  const taken = await db.query.wageDrawTaken.findMany({
    where: { wageEventId },
    columns: { amount: true },
  });
  let total = 0;
  for (const one of taken) {
    total += one.amount;
  }
  return roundMoney(total);
};

/**
 * Gives back what a wage took off its person's draws, as the wage itself comes off the books: they are owed again, the same
 * draws at the same sums, and the next wage takes them. Without it a wage paid short or twice over could never be undone, and
 * the days of its month stood as they were marked for good (ADR 0047). What was taken is in the trail the wage leaves behind.
 */
export const giveDrawsBack = async (
  tx: Tx,
  farmId: string,
  wageEventId: string
): Promise<void> => {
  await tx
    .delete(wageDrawTaken)
    .where(
      and(
        eq(wageDrawTaken.farmId, farmId),
        eq(wageDrawTaken.wageEventId, wageEventId)
      )
    );
};

/**
 * Each wage whole, by its Money Event: what it paid now and what it took off the person's draws — the wage as it was
 * agreed, before payday took its draws. What the next month's wage is offered at.
 */
export const wholeWagesOf = async (
  db: Db,
  wages: readonly { id: string; amountMoney: number }[]
): Promise<Map<string, number>> => {
  if (wages.length === 0) {
    return new Map();
  }
  const taken = await db.query.wageDrawTaken.findMany({
    where: { wageEventId: { in: wages.map((one) => one.id) } },
    columns: { wageEventId: true, amount: true },
  });
  const takenBy = new Map<string, number>();
  for (const one of taken) {
    takenBy.set(
      one.wageEventId,
      (takenBy.get(one.wageEventId) ?? 0) + one.amount
    );
  }
  return new Map(
    wages.map((one) => [
      one.id,
      roundMoney(one.amountMoney + (takenBy.get(one.id) ?? 0)),
    ])
  );
};

/** What paydays have taken off one draw so far. */
export const takenOffDraw = async (db: Db, drawId: string): Promise<number> => {
  const taken = await db.query.wageDrawTaken.findMany({
    where: { drawId },
    columns: { amount: true },
  });
  let total = 0;
  for (const one of taken) {
    total += one.amount;
  }
  return roundMoney(total);
};

/** A draw as the trail keeps it: the draw, and what paydays have taken off it. */
export const readWageDraw = async (
  db: Db,
  id: string
): Promise<SnapshotValue> => {
  const row = await db.query.wageDraw.findFirst({ where: { id } });
  if (!row) {
    return null;
  }
  // The money it booked, with whose hand paid it and from which of the Farm's numbers: what a Correction puts right.
  const money = await db.query.moneyEvent.findFirst({
    where: { source: "wage_draw", sourceId: id },
    columns: {
      amountMoney: true,
      paymentMethod: true,
      heldBy: true,
      farmAccountId: true,
      reference: true,
    },
  });
  return {
    ...row,
    takenMoney: await takenOffDraw(db, id),
    money: money ?? null,
  };
};
