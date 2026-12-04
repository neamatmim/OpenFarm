import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import { eq } from "@OpenFarm/db/operators";
import type { AttendanceMark, PaidBy } from "@OpenFarm/db/schema/attendance";
import { attendance, wageEarner } from "@OpenFarm/db/schema/attendance";
import type { SIDES } from "@OpenFarm/db/schema/herd";
import {
  addDays,
  farmDayOf,
  monthBefore,
  monthsAttendanceOf,
  rateInMonth,
  workedHereOn,
} from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import { audited } from "./audit";
import type { Context } from "./context";
import { counterpartyNamed } from "./counterparty-store";
import { lockTheFarm } from "./farm-lock";
import { openDrawsOf, wholeWagesOf } from "./wage-draw-store";
import { seenWhenDone } from "./writes-seen";

// **Wage Earners** and their **Attendance** (the Owner, 2026-12-04; ADR 0047): who the farm pays for their work, which days
// each worked, and what a month of them comes to.

type Db = Pick<Database, "query"> | Tx;

type Keeping = Context & {
  farm: NonNullable<Context["farm"]>;
  actor: NonNullable<Context["actor"]>;
};

const refuse = (message: string, refusal: string, figures: object = {}) =>
  new ORPCError("BAD_REQUEST", { message, data: { refusal, ...figures } });

/** How far ahead leave may be written: a wedding next month, not a year of them. */
const LEAVE_AHEAD_DAYS = 60;

/** What was agreed, as the form says it. */
export interface TermsSaid {
  work: string | null;
  side: (typeof SIDES)[number] | null;
  paidBy: PaidBy;
  rateMoney: number;
  paidDaysOff: number | null;
  startedOn: string;
}

const EARNER_READ = {
  columns: { farmId: false, recordedBy: false, recordedAt: false },
  with: { person: { columns: { name: true, phone: true } } },
} as const;

/** Everybody the farm pays for their work, those who left among them, by name. */
export const earnersOf = async (db: Db, farmId: string) => {
  const rows = await db.query.wageEarner.findMany({
    where: { farmId },
    ...EARNER_READ,
  });
  return rows
    .map(({ person, ...one }) => ({
      ...one,
      name: person.name,
      phone: person.phone,
    }))
    .toSorted(
      (a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)
    );
};

/** Whose wage for a month is paid already, by the Counterparty. */
const paidFor = async (
  db: Db,
  farmId: string,
  month: string
): Promise<ReadonlySet<string>> => {
  const wages = await db.query.moneyEvent.findMany({
    where: { farmId, wageMonth: month, counterpartyId: { isNotNull: true } },
    columns: { counterpartyId: true },
  });
  return new Set(wages.flatMap((one) => one.counterpartyId ?? []));
};

/** The Wage Earners at work on a day, each as it was marked, or not yet. */
export const attendanceOn = async (db: Db, farmId: string, day: string) => {
  const everybody = await earnersOf(db, farmId);
  const here = everybody.filter((one) => workedHereOn(one, day));
  const marks = await db.query.attendance.findMany({
    where: { farmId, day },
    columns: { wageEarnerId: true, mark: true, dayMoney: true, note: true },
  });
  const paid = await paidFor(db, farmId, day.slice(0, 7));
  const byEarner = new Map(marks.map((one) => [one.wageEarnerId, one]));
  return here.map((one) => {
    const its = byEarner.get(one.id);
    return {
      ...one,
      mark: its?.mark ?? null,
      dayMoney: its?.dayMoney ?? null,
      note: its?.note ?? null,
      /** The month's wage is paid: its days stand as they were paid for. */
      wagePaid: paid.has(one.counterpartyId),
    };
  });
};

/** Each Wage Earner's month, and the wage its days come to, with what they have drawn ahead of it. */
export const attendanceInMonth = async (
  db: Db,
  farmId: string,
  month: string,
  now: Date
) => {
  const today = farmDayOf(now);
  const earners = await earnersOf(db, farmId);
  const marks = await db.query.attendance.findMany({
    where: { farmId, day: { gte: `${month}-01`, lte: `${month}-31` } },
    columns: {
      wageEarnerId: true,
      day: true,
      mark: true,
      dayMoney: true,
      note: true,
    },
    orderBy: { day: "asc" },
  });
  const paid = await paidFor(db, farmId, month);
  const draws = await openDrawsOf(db, farmId);
  return earners
    .filter(
      (one) =>
        one.startedOn <= `${month}-31` &&
        (one.leftOn === null || one.leftOn >= `${month}-01`)
    )
    .map((one) => {
      const its = marks.filter((mark) => mark.wageEarnerId === one.id);
      let drawnMoney = 0;
      for (const draw of draws) {
        if (draw.counterpartyId === one.counterpartyId) {
          drawnMoney += draw.openMoney;
        }
      }
      return {
        ...one,
        days: its.map(({ wageEarnerId: _whose, ...mark }) => mark),
        rateMoney: rateInMonth(one, month),
        ...monthsAttendanceOf(
          { ...one, rateMoney: rateInMonth(one, month) },
          its,
          month,
          today
        ),
        /** Drawn ahead and not yet taken off a wage. */
        drawnMoney,
        wagePaid: paid.has(one.counterpartyId),
      };
    });
};

/** How far back a wage paid makes somebody worth offering as a Wage Earner: this month and the two before it. */
const MONTHS_BACK = 2;

/** Everybody paid a wage lately who is not on the list, at their last wage whole: what a farm starts its list from. */
export const notYetListed = async (db: Db, farmId: string, now: Date) => {
  let since = farmDayOf(now).slice(0, 7);
  for (let back = 0; back < MONTHS_BACK; back += 1) {
    since = monthBefore(since);
  }
  const wages = await db.query.moneyEvent.findMany({
    where: {
      farmId,
      wageMonth: { gte: since },
      counterpartyId: { isNotNull: true },
    },
    columns: {
      id: true,
      amountMoney: true,
      counterpartyId: true,
      side: true,
    },
    with: { counterparty: { columns: { name: true } } },
    orderBy: { wageMonth: "asc", occurredAt: "asc", id: "asc" },
  });
  const everybody = await earnersOf(db, farmId);
  const listed = new Set(everybody.map((one) => one.counterpartyId));
  const whole = await wholeWagesOf(db, wages);
  // The latest last, so it is the one that stands.
  const last = new Map(
    wages.flatMap((one) =>
      one.counterpartyId && one.counterparty && !listed.has(one.counterpartyId)
        ? [
            [
              one.counterpartyId,
              {
                name: one.counterparty.name,
                wageMoney: whole.get(one.id) ?? one.amountMoney,
                side: one.side,
              },
            ] as const,
          ]
        : []
    )
  );
  return [...last.values()].toSorted((a, b) => a.name.localeCompare(b.name));
};

const readEarner = async (tx: Tx, farmId: string, id: string) =>
  (await tx.query.wageEarner.findFirst({
    where: { id, farmId },
    with: { person: { columns: { name: true } } },
  })) ?? null;

/** Puts people on the list, each by name and what was agreed, all of them or none. One who left and is back is put on again
 *  from his own line. */
export const addEarners = (
  context: Keeping,
  people: readonly (TermsSaid & { name: string; phone?: string | undefined })[]
): Promise<{ ids: string[] }> => {
  const now = context.clock.now();
  const farmId = context.farm.id;
  return seenWhenDone(
    context.db.transaction(async (tx) => {
      await lockTheFarm(tx, farmId);
      const ids: string[] = [];
      for (const { name, phone, ...terms } of people) {
        // oxlint-disable no-await-in-loop -- one connection inside a transaction, a handful of people
        const counterpartyId = await counterpartyNamed(
          tx,
          farmId,
          { name, ...(phone ? { phone } : {}) },
          now
        );
        const already = await tx.query.wageEarner.findFirst({
          where: { farmId, counterpartyId },
          columns: { id: true },
        });
        if (already) {
          throw refuse("On the list already", "wage_earner_listed", { name });
        }
        const id = uuidv7(now);
        await tx.insert(wageEarner).values({
          id,
          farmId,
          counterpartyId,
          ...terms,
          recordedBy: context.actor.id,
          recordedAt: now,
        });
        await audited(context).recordEvent(tx, {
          entity: "wage_earner",
          entityId: id,
          action: "create",
          after: await readEarner(tx, farmId, id),
        });
        // oxlint-enable no-await-in-loop
        ids.push(id);
      }
      return { ids };
    })
  );
};

/** From which month a changed wage by the month is paid, and what stood before it: nothing kept where the one before was
 *  written wrong, or where they are no longer paid by the month. */
const rateFrom = (
  before: NonNullable<Awaited<ReturnType<typeof readEarner>>>,
  terms: TermsSaid,
  fromMonth: string | null
) => {
  if (before.paidBy === terms.paidBy && before.rateMoney === terms.rateMoney) {
    return {};
  }
  return before.paidBy === "month" &&
    terms.paidBy === "month" &&
    fromMonth !== null &&
    fromMonth > terms.startedOn.slice(0, 7)
    ? {
        rateFromMonth: fromMonth,
        earlierRateMoney: rateInMonth(before, monthBefore(fromMonth)),
      }
    : { rateFromMonth: null, earlierRateMoney: null };
};

/** Puts right what was agreed with somebody, or says the day they last worked here. Refused where a day already marked
 *  would be before they began or after they left. */
export const changeEarner = (
  context: Keeping,
  {
    id,
    leftOn,
    rateFromMonth,
    ...terms
  }: TermsSaid & {
    id: string;
    leftOn: string | null;
    /** The month a changed wage by the month is paid from; null where it was wrong from the start. */
    rateFromMonth: string | null;
  }
): Promise<void> => {
  const farmId = context.farm.id;
  return seenWhenDone(
    context.db.transaction(async (tx) => {
      await lockTheFarm(tx, farmId);
      const before = await readEarner(tx, farmId, id);
      if (!before) {
        throw new ORPCError("NOT_FOUND", { message: "No such person" });
      }
      if (leftOn !== null && leftOn < terms.startedOn) {
        throw refuse("They left before they began", "left_before_they_began");
      }
      const marks = await tx.query.attendance.findMany({
        where: { farmId, wageEarnerId: id },
        columns: { day: true },
        orderBy: { day: "asc" },
      });
      const outside = marks.find(
        (one) => !workedHereOn({ startedOn: terms.startedOn, leftOn }, one.day)
      );
      if (outside) {
        throw refuse(
          "A day outside those is marked already",
          "marked_outside_their_days",
          { day: outside.day }
        );
      }
      await tx
        .update(wageEarner)
        .set({ ...terms, ...rateFrom(before, terms, rateFromMonth), leftOn })
        .where(eq(wageEarner.id, id));
      await audited(context).recordEvent(tx, {
        entity: "wage_earner",
        entityId: id,
        action: "update",
        before,
        after: await readEarner(tx, farmId, id),
      });
    })
  );
};

/** One Wage Earner's day as the sheet says it: a mark, or none to take one back. */
export interface DaySaid {
  wageEarnerId: string;
  mark: AttendanceMark | null;
  /** For one paid by the day, what a whole day paid, where it was not their usual rate. */
  dayMoney?: number | undefined;
  note?: string | null | undefined;
}

/** Refused for a day that has not come, unless it is leave given ahead. */
const assertMayBeMarked = (
  day: string,
  said: readonly DaySaid[],
  today: string
): void => {
  if (
    day > today &&
    (day > addDays(today, LEAVE_AHEAD_DAYS) ||
      said.some((one) => one.mark !== "off" && one.mark !== null))
  ) {
    throw refuse("That day has not come yet", "attendance_not_yet");
  }
};

/** Writes one mark over the last, or takes it back, with its trail. */
const writeMark = async (
  tx: Tx,
  context: Keeping,
  {
    day,
    earnerId,
    after,
    now,
  }: {
    day: string;
    earnerId: string;
    after: Pick<
      typeof attendance.$inferInsert,
      "mark" | "dayMoney" | "note"
    > | null;
    now: Date;
  }
): Promise<void> => {
  const farmId = context.farm.id;
  const before =
    (await tx.query.attendance.findFirst({
      where: { farmId, wageEarnerId: earnerId, day },
    })) ?? null;
  const row = after
    ? {
        id: before?.id ?? uuidv7(now),
        farmId,
        wageEarnerId: earnerId,
        day,
        ...after,
        recordedBy: context.actor.id,
        recordedAt: now,
      }
    : null;
  if (before && row) {
    await tx.update(attendance).set(row).where(eq(attendance.id, before.id));
  } else if (row) {
    await tx.insert(attendance).values(row);
  } else if (before) {
    await tx.delete(attendance).where(eq(attendance.id, before.id));
  }
  await audited(context).recordEvent(tx, {
    entity: "attendance",
    entityId: row?.id ?? before?.id ?? earnerId,
    action: before ? "update" : "create",
    before,
    after: row,
  });
};

/**
 * Marks a day for as many as the sheet says, all of them or none. A mark that already stands is left alone. A day of a month
 * whose wage is paid stands as it was paid for: the wage is taken off the books first.
 */
export const markTheDay = (
  context: Keeping,
  { day, said }: { day: string; said: readonly DaySaid[] }
): Promise<void> => {
  const now = context.clock.now();
  const farmId = context.farm.id;
  assertMayBeMarked(day, said, farmDayOf(now));
  return seenWhenDone(
    context.db.transaction(async (tx) => {
      await lockTheFarm(tx, farmId);
      const people = await attendanceOn(tx, farmId, day);
      const standing = new Map(people.map((one) => [one.id, one]));
      for (const one of said) {
        const theirs = standing.get(one.wageEarnerId);
        if (!theirs) {
          throw refuse("They did not work here that day", "not_here_that_day");
        }
        const after =
          one.mark === null
            ? null
            : {
                mark: one.mark,
                dayMoney:
                  theirs.paidBy === "day"
                    ? (one.dayMoney ?? theirs.dayMoney ?? theirs.rateMoney)
                    : null,
                note: one.note === undefined ? theirs.note : one.note,
              };
        const same =
          (after?.mark ?? null) === theirs.mark &&
          (after?.dayMoney ?? null) === theirs.dayMoney &&
          (after?.note ?? null) === theirs.note;
        if (same) {
          continue;
        }
        if (theirs.wagePaid) {
          throw refuse("That month's wage is paid", "attendance_wage_paid", {
            name: theirs.name,
          });
        }
        // oxlint-disable-next-line no-await-in-loop -- one connection inside a transaction, a handful of people
        await writeMark(tx, context, { day, earnerId: theirs.id, after, now });
      }
    })
  );
};
