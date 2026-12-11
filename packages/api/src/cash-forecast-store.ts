import type { Database } from "@OpenFarm/db";
import { and, eq } from "@OpenFarm/db/operators";
import type { MoneySource } from "@OpenFarm/db/schema/money";
import { plannedMoney } from "@OpenFarm/db/schema/planned-money";
import type { DailyMoney, DatedMoney, ForecastKind } from "@OpenFarm/domain";
import {
  RUNNING_STATES,
  addDays,
  billsOwingAt,
  cashForecastOf,
  farmDayOf,
  isReceivableOverdue,
  monthAt,
  monthBefore,
  monthIndexOf,
  monthlyDaysIn,
  overdueFrom,
  paceOf,
  roundMoney,
  startOfFarmDay,
} from "@OpenFarm/domain";

import { earnersOf } from "./attendance-store";
import type { Tx } from "./audit";
import { dispatchesBetween } from "./dispatch-store";
import { isOutsideTheResults, THE_FARMS_PURSE } from "./money-store";
import { farmsOwnMoneyAt } from "./month-store";
import { prepaidByEach } from "./prepayment-store";
import { receivableOfBuyers } from "./receivable-store";
import { owingTheFarmByEach } from "./reimbursement-store";
import { reservationsOf } from "./reservation-store";
import { supplierBillsOf } from "./supplier-store";
import { wageRunFor } from "./wage-run-store";

// The **Cash Forecast** (the Owner, 2026-12-04; ADR 0048): the Farm's own money over the weeks ahead. Nothing of it is kept but
// what the Owner plans: each reading is worked out from what is owed and agreed now, and from the pace of the weeks gone by.

interface ForecastFarm {
  id: string;
  receivableDays: number;
}

/** How far back the pace of milk and feed is read, and of everything else: long enough for a bill or two, short enough to be
 *  the herd the farm has now. */
const PACE_DAYS = 56;
const REST_DAYS = 90;

/** Fewer days than this kept say nothing of a pace. */
const FEWEST_DAYS = 14;

const DAY_MS = 86_400_000;

const daysBetween = (from: string, to: string): number =>
  Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS
  );

const said = (
  day: string,
  kind: ForecastKind,
  amountMoney: number,
  nameBn: string | null = null,
  nameEn: string | null = null
): DatedMoney => ({ day, kind, amountMoney, nameBn, nameEn });

/** What buyers owe, on the last day each is in time: by the day he promised, or the farm's days for it. What is past its day is
 *  nobody's to count on, and is told apart. */
const fromBuyers = async (
  db: Database,
  farm: ForecastFarm,
  today: string
): Promise<{ dated: DatedMoney[]; overdueMoney: number }> => {
  const dated: DatedMoney[] = [];
  let overdueMoney = 0;
  for (const buyer of await receivableOfBuyers(db, farm.id)) {
    for (const kind of buyer.kinds) {
      for (const item of kind.items) {
        if (item.owingMoney <= 0) {
          continue;
        }
        if (isReceivableOverdue(item, today, farm.receivableDays)) {
          overdueMoney += item.owingMoney;
          continue;
        }
        dated.push(
          said(
            addDays(overdueFrom(item, farm.receivableDays), -1),
            "buyers",
            item.owingMoney,
            buyer.name
          )
        );
      }
    }
  }
  return { dated, overdueMoney: roundMoney(overdueMoney) };
};

/** The milk: what is sold each day and when it is paid for, and what went with its price still to follow, at what milk
 *  fetched lately. */
const fromMilk = async (
  db: Database,
  farm: ForecastFarm,
  today: string,
  overDays: number
): Promise<{ dated: DatedMoney[]; daily: DailyMoney | null }> => {
  const sent = await dispatchesBetween(db, farm.id, {
    from: startOfFarmDay(addDays(today, 0 - overDays)),
    until: startOfFarmDay(today),
  });
  let liters = 0;
  let worth = 0;
  for (const one of sent) {
    if (one.worthMoney !== null) {
      liters += one.liters;
      worth += one.worthMoney;
    }
  }
  const aLiter = liters > 0 ? worth / liters : 0;
  const pace = paceOf(
    sent.map((one) => {
      const leftOn = farmDayOf(one.dispatchedAt);
      const worthMoney = one.worthMoney ?? one.liters * aLiter;
      return {
        worthMoney,
        atOnceMoney:
          one.worthMoney === null ? 0 : one.worthMoney - one.receivableMoney,
        afterDays: one.promisedBy
          ? Math.max(0, daysBetween(leftOn, one.promisedBy))
          : farm.receivableDays,
      };
    }),
    overDays
  );
  return {
    dated: sent.flatMap((one) => {
      const day = addDays(farmDayOf(one.dispatchedAt), farm.receivableDays);
      return one.worthMoney === null && aLiter > 0 && day >= today
        ? [said(day, "milk", roundMoney(one.liters * aLiter), one.buyerName)]
        : [];
    }),
    daily: pace && { kind: "milk", ...pace },
  };
};

/** The suppliers' bills with something owing on them. */
type OwingBill = ReturnType<
  typeof billsOwingAt<Awaited<ReturnType<typeof supplierBillsOf>>[number]>
>[number];

/** What is owed on each supplier's bill, the day it is due. */
const toSuppliers = (bills: readonly OwingBill[]): DatedMoney[] =>
  bills.map((one) =>
    said(one.dueOn, "suppliers", one.owingMoney, one.supplierName)
  );

/** Feed and medicine bought: what a day of it comes to, how much is paid there and then, and how long a bill gives. */
const boughtLately = async (
  db: Database,
  farmId: string,
  today: string,
  overDays: number
): Promise<DailyMoney[]> => {
  const since = startOfFarmDay(addDays(today, 0 - overDays));
  const feed = await db.query.feedIn.findMany({
    where: { farmId, kind: "purchase", receivedOn: { gte: since } },
    columns: {
      receivedOn: true,
      priceMoney: true,
      paidAtDeliveryMoney: true,
      supplierInvoiceId: true,
    },
  });
  const medicine = await db.query.medicinePurchase.findMany({
    where: { farmId, purchasedOn: { gte: since } },
    columns: {
      purchasedOn: true,
      priceMoney: true,
      paidAtDeliveryMoney: true,
      supplierInvoiceId: true,
    },
  });
  const ids = [...feed, ...medicine].flatMap(
    (one) => one.supplierInvoiceId ?? []
  );
  const invoices =
    ids.length === 0
      ? []
      : await db.query.supplierInvoice.findMany({
          where: { farmId, id: { in: [...new Set(ids)] } },
          columns: { id: true, dueOn: true },
        });
  const dueOn = new Map(invoices.map((one) => [one.id, one.dueOn]));
  const row = (one: {
    on: Date;
    priceMoney: number | null;
    paidAtDeliveryMoney: number | null;
    supplierInvoiceId: string | null;
  }) => {
    const due = dueOn.get(one.supplierInvoiceId ?? "");
    const worthMoney = one.priceMoney ?? 0;
    return {
      worthMoney,
      atOnceMoney: one.paidAtDeliveryMoney ?? worthMoney,
      afterDays: due ? Math.max(0, daysBetween(farmDayOf(one.on), due)) : 0,
    };
  };
  const feedPace = paceOf(
    feed.map((one) => row({ ...one, on: one.receivedOn })),
    overDays
  );
  const medicinePace = paceOf(
    medicine.map((one) => row({ ...one, on: one.purchasedOn })),
    overDays
  );
  return [
    ...(feedPace ? [{ kind: "feed" as const, ...feedPace }] : []),
    ...(medicinePace ? [{ kind: "medicine" as const, ...medicinePace }] : []),
  ];
};

/** The records whose money comes and goes all the time and has no line of its own. Cattle are not among them: when the farm
 *  buys and sells is hers to plan. */
const THE_REST: MoneySource[] = [
  "by_hand",
  "vet_fee",
  "feed_sale",
  "product_sale",
  // A lorry's fare for the feed it brought, at the pace the farm pays it.
  "feed_carriage",
];

/** Everything else that comes and goes by hand — a repair, transport, manure sold — at its pace: not a wage, not what is paid
 *  every month, and nothing outside the results. */
const theRest = async (
  db: Database,
  farmId: string,
  today: string,
  overDays: number
): Promise<DailyMoney[]> => {
  const rows = await db.query.moneyEvent.findMany({
    where: {
      farmId,
      purseVentureId: THE_FARMS_PURSE,
      source: { in: THE_REST },
      wageMonth: { isNull: true },
      occurredAt: { gte: startOfFarmDay(addDays(today, 0 - overDays)) },
    },
    columns: { direction: true, amountMoney: true },
    with: { category: { columns: { key: true, paidMonthlySince: true } } },
  });
  const counted = rows.filter(
    (one) =>
      !isOutsideTheResults(one.category.key) &&
      one.category.key !== "wages" &&
      one.category.paidMonthlySince === null
  );
  return (
    [
      ["in", "other_in"],
      ["out", "other_out"],
    ] as const
  ).flatMap(([direction, kind]) => {
    const pace = paceOf(
      counted
        .filter((one) => one.direction === direction)
        .map((one) => ({
          worthMoney: one.amountMoney,
          atOnceMoney: one.amountMoney,
          afterDays: 0,
        })),
      overDays
    );
    return pace ? [{ kind, ...pace }] : [];
  });
};

/**
 * What is still looked for of a cost paid every month, on each of its days, once its bills in hand are told of by themselves:
 * a bill is the cost of the first of those days from the month it was written to the month it is due, so this month's
 * electricity is not counted by its bill and again by its habit. What the bill leaves of the day's sum is still looked for —
 * the water, where only the light has been billed.
 */
const pastItsBills = (
  days: readonly string[],
  amountMoney: number,
  bills: readonly OwingBill[]
): { day: string; amountMoney: number }[] => {
  const looked = days.map((day) => ({ day, amountMoney }));
  for (const bill of bills.toSorted((a, b) =>
    a.invoicedOn.localeCompare(b.invoicedOn)
  )) {
    const its = looked.find(
      ({ day }) =>
        day.slice(0, 7) >= bill.invoicedOn.slice(0, 7) &&
        day.slice(0, 7) <= bill.dueOn.slice(0, 7)
    );
    if (its) {
      its.amountMoney = Math.max(
        0,
        roundMoney(its.amountMoney - bill.owingMoney)
      );
    }
  }
  return looked.filter((one) => one.amountMoney > 0);
};

/** What the farm pays every month, at what it last came to, on the day of the month it was last paid. */
const everyMonth = async (
  db: Database,
  farmId: string,
  today: string,
  last: string,
  bills: readonly OwingBill[]
): Promise<DatedMoney[]> => {
  const categories = await db.query.moneyCategory.findMany({
    where: {
      farmId,
      paidMonthlySince: { isNotNull: true },
      retiredAt: { isNull: true },
      direction: "out",
    },
    columns: { id: true, nameBn: true, nameEn: true },
  });
  if (categories.length === 0) {
    return [];
  }
  const thisMonth = today.slice(0, 7);
  const entered = await db.query.moneyEvent.findMany({
    where: {
      farmId,
      purseVentureId: THE_FARMS_PURSE,
      categoryId: { in: categories.map((one) => one.id) },
      occurredAt: { gte: startOfFarmDay(addDays(today, -366)) },
    },
    columns: { categoryId: true, amountMoney: true, occurredAt: true },
    orderBy: { occurredAt: "desc", id: "desc" },
  });
  return categories.flatMap((category) => {
    const its = entered
      .filter((one) => one.categoryId === category.id)
      .map((one) => ({ ...one, day: farmDayOf(one.occurredAt) }));
    const [latest] = its;
    if (!latest) {
      return [];
    }
    const month = latest.day.slice(0, 7);
    // Two bills in the one month are one month's cost.
    let amount = 0;
    for (const one of its) {
      amount += one.day.startsWith(month) ? one.amountMoney : 0;
    }
    const days = monthlyDaysIn(Number(latest.day.slice(8)), today, last);
    const paidThisMonth = month === thisMonth;
    const ahead = days.filter(
      (day) => !(paidThisMonth && day.startsWith(thisMonth))
    );
    // Its day this month went by and nothing was entered: still to be paid.
    const late =
      !paidThisMonth && !days.some((day) => day.startsWith(thisMonth));
    return pastItsBills(
      [...(late ? [today] : []), ...ahead],
      roundMoney(amount),
      bills.filter((one) => one.categoryId === category.id)
    ).map((one) =>
      said(
        one.day,
        "monthly_costs",
        one.amountMoney,
        category.nameBn,
        category.nameEn
      )
    );
  });
};

/** A farm that has paid no wage yet is taken to pay them on the 5th of the next month. */
const PAYDAY = { day: 5, monthsAfter: 1 };

/** The day of the month wages are paid on, as they last were, and whether that is in the month itself or the one after. */
const paydayOf = async (db: Database, farmId: string) => {
  const latest = await db.query.moneyEvent.findFirst({
    where: { farmId, wageMonth: { isNotNull: true } },
    orderBy: { wageMonth: "desc", occurredAt: "desc", id: "desc" },
    columns: { wageMonth: true, occurredAt: true },
  });
  if (!latest?.wageMonth) {
    return PAYDAY;
  }
  const day = farmDayOf(latest.occurredAt);
  return {
    day: Number(day.slice(8)),
    monthsAfter: Math.min(
      1,
      Math.max(0, monthIndexOf(day) - monthIndexOf(latest.wageMonth))
    ),
  };
};

/** What each Wage Earner paid by the day earned over the last thirty: what a month of them comes to. */
const THIRTY = 30;
const earnedByTheDay = async (
  db: Database,
  farmId: string,
  today: string
): Promise<ReadonlyMap<string, number>> => {
  const earners = await earnersOf(db, farmId);
  const marks = await db.query.attendance.findMany({
    where: {
      farmId,
      day: { gt: addDays(today, 0 - THIRTY), lte: today },
      mark: { in: ["present", "half"] },
    },
    columns: { wageEarnerId: true, mark: true, dayMoney: true },
  });
  return new Map(
    earners
      .filter((one) => one.paidBy === "day" && one.leftOn === null)
      .map((one) => {
        let earned = 0;
        for (const mark of marks) {
          if (mark.wageEarnerId === one.id) {
            const each = mark.dayMoney ?? one.rateMoney;
            earned += mark.mark === "half" ? each / 2 : each;
          }
        }
        return [one.counterpartyId, Math.round(earned)] as const;
      })
  );
};

const addedUp = (amounts: readonly number[]): number => {
  let total = 0;
  for (const one of amounts) {
    total += one;
  }
  return roundMoney(total);
};

/** The wages ahead: the month gone by where it is not paid, this month's, and the ones after it that fall due in time. */
const wagesAhead = async (
  db: Database,
  farmId: string,
  now: Date,
  last: string
): Promise<DatedMoney[]> => {
  const today = farmDayOf(now);
  const thisMonth = today.slice(0, 7);
  const payday = await paydayOf(db, farmId);
  const byTheDay = await earnedByTheDay(db, farmId, today);
  const before = await wageRunFor(db, farmId, monthBefore(today), now);
  const current = await wageRunFor(db, farmId, thisMonth, now);
  /** A whole month's wage of each, as it is agreed or was last paid. */
  const whole = (row: (typeof current.rows)[number]) =>
    row.attendance?.paidBy === "day"
      ? Math.max(row.wageMoney, byTheDay.get(row.personId) ?? 0)
      : row.wageMoney + (row.attendance?.cutMoney ?? 0);
  const dueOn = (month: string) => {
    const paidIn = monthAt(monthIndexOf(month) + payday.monthsAfter);
    return (
      monthlyDaysIn(payday.day, `${paidIn}-01`, `${paidIn}-31`)[0] ??
      `${paidIn}-28`
    );
  };
  const wages = [
    {
      month: monthBefore(today),
      money: addedUp(
        before.rows.filter((one) => !one.paid).map((one) => one.paidNowMoney)
      ),
    },
    {
      month: thisMonth,
      money: addedUp(
        current.rows
          .filter((one) => !one.paid)
          .map((one) => {
            const cut = one.attendance?.cutMoney ?? 0;
            const drawn = one.drawsTakenMoney + one.drawsLeftMoney;
            return Math.max(0, whole(one) - cut - drawn);
          })
      ),
    },
  ];
  // Nobody's draws are off the months after it yet.
  let month = monthAt(monthIndexOf(thisMonth) + 1);
  while (dueOn(month) <= last) {
    wages.push({ month, money: addedUp(current.rows.map(whole)) });
    month = monthAt(monthIndexOf(month) + 1);
  }
  return wages.flatMap((one) =>
    one.money > 0 ? [said(dueOn(one.month), "wages", one.money)] : []
  );
};

/** What running Ventures pay the Farm back for their animals' keep: the month just over where it has not been sent, and each
 *  month after it at what that one came to, on the 5th; less what the Farm holds of theirs already, which moves no cash. */
const REPAID_ON = 5;
const fromVentures = async (
  db: Database,
  farmId: string,
  today: string,
  last: string
): Promise<DatedMoney[]> => {
  const ventures = await db.query.venture.findMany({
    where: { farmId, state: { in: [...RUNNING_STATES] } },
    columns: { id: true, name: true, state: true, openedOn: true },
  });
  if (ventures.length === 0) {
    return [];
  }
  const owing = await owingTheFarmByEach(db, farmId, ventures, today);
  const prepaid = await prepaidByEach(
    db,
    farmId,
    ventures.map((one) => one.id)
  );
  const repaid = await db.query.ventureMovement.findMany({
    where: {
      farmId,
      ventureId: { in: ventures.map((one) => one.id) },
      kind: "reimbursement",
      forMonth: monthBefore(today),
    },
    columns: { ventureId: true, amountMoney: true },
  });
  return ventures.flatMap((one) => {
    const due = owing.get(one.id)?.monthDue?.owedMoney ?? 0;
    const aMonth =
      due || repaid.find((each) => each.ventureId === one.id)?.amountMoney || 0;
    let held = prepaid.get(one.id) ?? 0;
    const sums = [
      ...(due > 0 ? [{ day: today, money: due }] : []),
      ...monthlyDaysIn(REPAID_ON, addDays(today, 1), last)
        // This month's own 5th is the month just over's, told above.
        .filter((day) => !day.startsWith(today.slice(0, 7)))
        .map((day) => ({ day, money: aMonth })),
    ];
    return sums.flatMap(({ day, money }) => {
      const fromHeld = Math.min(held, money);
      held -= fromHeld;
      const sent = roundMoney(money - fromHeld);
      return sent > 0 ? [said(day, "ventures", sent, one.name)] : [];
    });
  });
};

/** What buyers are still to pay for the animals promised to them, the day they are handed over: the Farm's own, less what it
 *  holds of theirs. Those with no day named are told apart. */
const fromReservations = async (
  db: Database,
  farmId: string,
  now: Date
): Promise<{ dated: DatedMoney[]; noDayMoney: number }> => {
  const dated: DatedMoney[] = [];
  let noDayMoney = 0;
  for (const one of await reservationsOf(db, farmId, now)) {
    let agreed = 0;
    for (const her of one.animals) {
      agreed += her.promised && !her.isAVentures ? (her.agreedMoney ?? 0) : 0;
    }
    const left = roundMoney(agreed - one.heldMoney);
    if (left <= 0) {
      continue;
    }
    if (one.handOverOn) {
      dated.push(said(one.handOverOn, "reservations", left, one.buyer.name));
    } else {
      noDayMoney += left;
    }
  }
  return { dated, noDayMoney: roundMoney(noDayMoney) };
};

/** How many days of money the farm has kept, up to the most a pace is read over. */
const daysKept = async (
  db: Database,
  farmId: string,
  today: string
): Promise<number> => {
  const first = await db.query.moneyEvent.findFirst({
    where: { farmId, purseVentureId: THE_FARMS_PURSE },
    orderBy: { occurredAt: "asc" },
    columns: { occurredAt: true },
  });
  return first
    ? Math.max(0, daysBetween(farmDayOf(first.occurredAt), today))
    : 0;
};

/** What the Owner plans, those whose day has gone by among them. */
export const plannedMoneyOf = (db: Pick<Database, "query">, farmId: string) =>
  db.query.plannedMoney.findMany({
    where: { farmId },
    columns: {
      id: true,
      name: true,
      direction: true,
      amountMoney: true,
      plannedOn: true,
    },
    orderBy: { plannedOn: "asc", id: "asc" },
  });

/** Takes a plan off, and whether there was one. No record of the farm's is lost by it: what happens is written as what it is,
 *  and the trail keeps what had been planned. */
export const dropPlanned = async (
  tx: Tx,
  farmId: string,
  id: string
): Promise<boolean> => {
  const gone = await tx
    .delete(plannedMoney)
    .where(and(eq(plannedMoney.id, id), eq(plannedMoney.farmId, farmId)))
    .returning({ id: plannedMoney.id });
  return gone.length > 0;
};

/** The Farm's own money over the weeks ahead, what each of them is made of, and what could not be counted. */
export const cashForecast = async (
  db: Database,
  farm: ForecastFarm,
  now: Date,
  weeks: number
) => {
  const today = farmDayOf(now);
  const last = addDays(today, weeks * 7 - 1);
  const kept = await daysKept(db, farm.id, today);
  const hasAPace = kept >= FEWEST_DAYS;
  const paceDays = Math.min(PACE_DAYS, kept);
  const bills = billsOwingAt(await supplierBillsOf(db, farm.id), today);
  const [
    { position, notReadNames },
    buyers,
    milk,
    bought,
    rest,
    monthly,
    wages,
    ventures,
    reservations,
    planned,
  ] = await Promise.all([
    farmsOwnMoneyAt(db, farm.id, now),
    fromBuyers(db, farm, today),
    hasAPace ? fromMilk(db, farm, today, paceDays) : { dated: [], daily: null },
    hasAPace ? boughtLately(db, farm.id, today, paceDays) : [],
    hasAPace ? theRest(db, farm.id, today, Math.min(REST_DAYS, kept)) : [],
    everyMonth(db, farm.id, today, last, bills),
    wagesAhead(db, farm.id, now, last),
    fromVentures(db, farm.id, today, last),
    fromReservations(db, farm.id, now),
    plannedMoneyOf(db, farm.id),
  ]);
  const daily = [...(milk.daily ? [milk.daily] : []), ...bought, ...rest];
  return {
    ...cashForecastOf({
      today,
      weeks,
      openingMoney: position.farmsOwnMoney,
      dated: [
        ...buyers.dated,
        ...milk.dated,
        ...toSuppliers(bills),
        ...monthly,
        ...wages,
        ...ventures,
        ...reservations.dated,
        ...planned
          .filter((one) => one.plannedOn >= today)
          .map((one) =>
            said(
              one.plannedOn,
              one.direction === "in" ? "planned_in" : "planned_out",
              one.amountMoney,
              one.name
            )
          ),
      ],
      daily,
    }),
    today,
    /** What each kind comes to a day at its pace, for the reader to judge. */
    pace: daily,
    /** Days of money the pace was read over; nothing where too few have been kept to say one. */
    paceOverDays: hasAPace ? paceDays : null,
    planned: planned.map((one) => ({ ...one, past: one.plannedOn < today })),
    leftOut: {
      /** What buyers owe past their day: not counted until it comes. */
      overdueMoney: buyers.overdueMoney,
      /** What is still to be paid on Reservations with no day named. */
      reservedNoDayMoney: reservations.noDayMoney,
      accountsNotReadNames: notReadNames,
    },
  };
};
