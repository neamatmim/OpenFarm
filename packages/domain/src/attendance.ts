import { addDays } from "./fattening";
import { roundMoney } from "./money";

// **Attendance** (ADR 0047): which days each Wage Earner worked, and what a month of them comes to.

export type AttendanceMark = "present" | "half" | "off" | "absent";

/** One day as it was marked; for one paid by the day, with what a whole day paid then. */
export interface AttendanceDay {
  day: string;
  mark: AttendanceMark;
  dayMoney: number | null;
}

/** What was agreed with a Wage Earner. */
export interface WageTerms {
  paidBy: "month" | "day";
  rateMoney: number;
  /** For a wage by the month, the days off in it that cost nothing; nothing where none is ever taken off. */
  paidDaysOff: number | null;
  startedOn: string;
  leftOn: string | null;
}

/**
 * What somebody is paid a month at, in one month: a wage put up from June leaves May's, still to be paid, at what May was
 * worked for.
 */
export const rateInMonth = (
  terms: {
    rateMoney: number;
    rateFromMonth: string | null;
    earlierRateMoney: number | null;
  },
  month: string
): number =>
  terms.rateFromMonth !== null && month < terms.rateFromMonth
    ? (terms.earlierRateMoney ?? terms.rateMoney)
    : terms.rateMoney;

/** A month's every farm day, "YYYY-MM-DD", in order. */
export const daysOfMonth = (month: string): string[] => {
  const days: string[] = [];
  let day = `${month}-01`;
  while (day.startsWith(month)) {
    days.push(day);
    day = addDays(day, 1);
  }
  return days;
};

/** Whether somebody worked here on a day: from the day they began to their last. */
export const workedHereOn = (
  { startedOn, leftOn }: Pick<WageTerms, "startedOn" | "leftOn">,
  day: string
): boolean => day >= startedOn && (leftOn === null || day <= leftOn);

export interface MonthsAttendance {
  present: number;
  half: number;
  off: number;
  absent: number;
  /** Days worked, two halves making one. */
  daysWorked: number;
  /** Days not worked: off, absent, and half of each half day. */
  daysNotWorked: number;
  /** Days gone by, since they began, that nobody marked. */
  unmarked: number;
  /** The month's wage as these days say it, in whole taka, before anything drawn comes off. */
  wageMoney: number;
  /** For a wage by the month, what was taken off it for days not worked. */
  cutMoney: number;
}

/**
 * A month as its days were marked, and the wage it comes to. Paid by the day, it is each day worked at what that day paid.
 * Paid by the month, it is the month's wage — for the days they worked here, where they began or left in it — less a day's
 * share for each day not worked beyond the ones that cost nothing. A day nobody marked takes nothing off a monthly wage and
 * adds nothing to a daily one.
 */
export const monthsAttendanceOf = (
  terms: WageTerms,
  marks: readonly AttendanceDay[],
  month: string,
  today: string
): MonthsAttendance => {
  const days = daysOfMonth(month);
  const here = days.filter((day) => workedHereOn(terms, day));
  const byDay = new Map(
    marks
      .filter((one) => here.includes(one.day))
      .map((one) => [one.day, one] as const)
  );
  const count = (mark: AttendanceMark) =>
    [...byDay.values()].filter((one) => one.mark === mark).length;
  const present = count("present");
  const half = count("half");
  const off = count("off");
  const absent = count("absent");
  const daysNotWorked = off + absent + half / 2;
  let earned = 0;
  for (const one of byDay.values()) {
    const each = one.dayMoney ?? terms.rateMoney;
    if (one.mark === "present") {
      earned += each;
    } else if (one.mark === "half") {
      earned += each / 2;
    }
  }
  const aDay = terms.rateMoney / days.length;
  const full =
    here.length === days.length ? terms.rateMoney : aDay * here.length;
  const cut =
    terms.paidDaysOff === null
      ? 0
      : Math.min(full, Math.max(0, daysNotWorked - terms.paidDaysOff) * aDay);
  const byTheMonth = terms.paidBy === "month";
  return {
    present,
    half,
    off,
    absent,
    daysWorked: present + half / 2,
    daysNotWorked,
    unmarked: here.filter((day) => day <= today && !byDay.has(day)).length,
    wageMoney: Math.round(roundMoney(byTheMonth ? full - cut : earned)),
    cutMoney: byTheMonth ? Math.round(roundMoney(cut)) : 0,
  };
};
