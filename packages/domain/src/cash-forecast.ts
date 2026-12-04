import { addDays } from "./fattening";
import { roundMoney } from "./money";

// The **Cash Forecast** (ADR 0048): what the Farm's own money comes to over the days ahead, from what is owed and agreed on a
// day, and from the pace of what comes and goes every day.

/** What a line of it is of. The last two are the Owner's own word for what she knows is coming. */
export const FORECAST_KINDS = [
  "milk",
  "buyers",
  "reservations",
  "ventures",
  "other_in",
  "planned_in",
  "feed",
  "medicine",
  "suppliers",
  "wages",
  "monthly_costs",
  "other_out",
  "planned_out",
] as const;
export type ForecastKind = (typeof FORECAST_KINDS)[number];

const COMES_IN: ReadonlySet<ForecastKind> = new Set<ForecastKind>([
  "milk",
  "buyers",
  "reservations",
  "ventures",
  "other_in",
  "planned_in",
]);

/** Whether a kind is money coming in. */
export const comesIn = (kind: ForecastKind): boolean => COMES_IN.has(kind);

/** One sum on one day: a bill due, a wage, a buyer's promise. Always above nothing; its kind says which way it goes. */
export interface DatedMoney {
  day: string;
  kind: ForecastKind;
  amountMoney: number;
  /** Whose, or what for, as the reader is told; nothing where the kind says it. */
  nameBn: string | null;
  nameEn: string | null;
}

/** What comes or goes every day at the pace it has lately: part of it there and then, and the rest so many days later. */
export interface DailyMoney {
  kind: ForecastKind;
  perDayMoney: number;
  /** How much of it changes hands the same day, from nothing to one. */
  atOnce: number;
  /** How many days the rest takes. */
  afterDays: number;
}

export interface ForecastWeek {
  from: string;
  to: string;
  inMoney: number;
  outMoney: number;
  /** What there is at its end. */
  endMoney: number;
  /** What its money is of, by kind, the largest first. */
  byKind: { kind: ForecastKind; amountMoney: number }[];
  dated: DatedMoney[];
}

export interface CashForecast {
  openingMoney: number;
  weeks: ForecastWeek[];
  endMoney: number;
  /** The day there is least, and how much. */
  lowest: { day: string; money: number };
  /** The first day there is less than nothing, where there is one. */
  shortFrom: string | null;
}

const WEEK = 7;

/** What each kind brings or takes on each day ahead. */
const byDayAndKind = (
  days: readonly string[],
  dated: readonly DatedMoney[],
  daily: readonly DailyMoney[]
) => {
  const all = new Map(
    days.map((day) => [day, new Map<ForecastKind, number>()] as const)
  );
  const add = (day: string, kind: ForecastKind, amount: number) => {
    const its = all.get(day);
    if (its && amount > 0) {
      its.set(kind, (its.get(kind) ?? 0) + amount);
    }
  };
  for (const one of dated) {
    add(one.day, one.kind, one.amountMoney);
  }
  // The day itself has had its milk and its feed; the pace begins with the next.
  for (const day of days.slice(1)) {
    for (const one of daily) {
      add(day, one.kind, one.perDayMoney * one.atOnce);
      add(
        addDays(day, one.afterDays),
        one.kind,
        one.perDayMoney * (1 - one.atOnce)
      );
    }
  }
  return all;
};

/**
 * The days ahead, today the first of them, in weeks: what there is now, what each day brings and takes, and what that leaves.
 * Something dated before today is counted today: a bill past its day is to be paid now.
 */
export const cashForecastOf = ({
  today,
  weeks,
  openingMoney,
  dated,
  daily,
}: {
  today: string;
  weeks: number;
  openingMoney: number;
  dated: readonly DatedMoney[];
  daily: readonly DailyMoney[];
}): CashForecast => {
  const days = Array.from({ length: weeks * WEEK }, (_, index) =>
    addDays(today, index)
  );
  const last = days.at(-1) ?? today;
  const ahead = dated
    .map((one) => (one.day < today ? { ...one, day: today } : one))
    .filter((one) => one.day <= last)
    .toSorted(
      (a, b) =>
        a.day.localeCompare(b.day) ||
        b.amountMoney - a.amountMoney ||
        (a.nameBn ?? "").localeCompare(b.nameBn ?? "")
    );
  const each = byDayAndKind(days, ahead, daily);
  let money = openingMoney;
  let lowest = { day: today, money: Number.POSITIVE_INFINITY };
  let shortFrom: string | null = null;
  const said: ForecastWeek[] = [];
  for (let week = 0; week < weeks; week += 1) {
    const its = days.slice(week * WEEK, (week + 1) * WEEK);
    const kinds = new Map<ForecastKind, number>();
    for (const day of its) {
      for (const [kind, amount] of each.get(day) ?? []) {
        kinds.set(kind, (kinds.get(kind) ?? 0) + amount);
        money += comesIn(kind) ? amount : 0 - amount;
      }
      if (money < lowest.money) {
        lowest = { day, money: roundMoney(money) };
      }
      if (shortFrom === null && roundMoney(money) < 0) {
        shortFrom = day;
      }
    }
    const sum = (way: boolean) => {
      let total = 0;
      for (const [kind, amount] of kinds) {
        total += comesIn(kind) === way ? amount : 0;
      }
      return roundMoney(total);
    };
    const from = its[0] ?? today;
    const to = its.at(-1) ?? today;
    said.push({
      from,
      to,
      inMoney: sum(true),
      outMoney: sum(false),
      endMoney: roundMoney(money),
      byKind: [...kinds]
        .map(([kind, amount]) => ({ kind, amountMoney: roundMoney(amount) }))
        .toSorted((a, b) => b.amountMoney - a.amountMoney),
      dated: ahead.filter((one) => one.day >= from && one.day <= to),
    });
  }
  return {
    openingMoney: roundMoney(openingMoney),
    weeks: said,
    endMoney: roundMoney(money),
    lowest,
    shortFrom,
  };
};

/** What a stretch of days came to a day, and how it was paid: what changed hands there and then, and how long the rest took.
 *  Nothing where nothing came or went. */
export const paceOf = (
  rows: readonly {
    worthMoney: number;
    atOnceMoney: number;
    afterDays: number;
  }[],
  overDays: number
): Omit<DailyMoney, "kind"> | null => {
  let worth = 0;
  let atOnce = 0;
  let waited = 0;
  for (const one of rows) {
    worth += one.worthMoney;
    atOnce += one.atOnceMoney;
    waited += (one.worthMoney - one.atOnceMoney) * one.afterDays;
  }
  if (worth <= 0 || overDays <= 0) {
    return null;
  }
  const later = worth - atOnce;
  return {
    perDayMoney: roundMoney(worth / overDays),
    atOnce: Math.min(1, Math.max(0, atOnce / worth)),
    afterDays: later > 0 ? Math.max(0, Math.round(waited / later)) : 0,
  };
};

/** The days ahead of today's on which a day of the month falls, up to the last: the 31st in a short month is its last. */
export const monthlyDaysIn = (
  dayOfMonth: number,
  today: string,
  last: string
): string[] => {
  const found: string[] = [];
  let first = `${today.slice(0, 7)}-01`;
  while (first <= last) {
    const next = `${addDays(first, 32).slice(0, 7)}-01`;
    const length = Number(addDays(next, -1).slice(8));
    const day = `${first.slice(0, 7)}-${String(Math.min(dayOfMonth, length)).padStart(2, "0")}`;
    if (day >= today && day <= last) {
      found.push(day);
    }
    first = next;
  }
  return found;
};
