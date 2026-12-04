import { farmDayOf, monthBefore, startOfFarmDay } from "@OpenFarm/domain";

/** A stretch of farm days, both ends counted. */
export interface Period {
  from: string;
  to: string;
}

/** The first of this month to today, on the farm's clock: what the money page opens on (the Owner, 2026-12-04), and what the
 *  home reads money by. */
export const thisMonth = (now: Date = new Date()): Period => {
  const today = farmDayOf(now);
  return { from: `${today.slice(0, "YYYY-MM".length)}-01`, to: today };
};

/** The whole of the month before this one. */
export const lastMonth = (now: Date = new Date()): Period => {
  const { from } = thisMonth(now);
  return {
    from: `${monthBefore(from)}-01`,
    to: farmDayOf(new Date(startOfFarmDay(from).getTime() - 1)),
  };
};

/** This Financial Year up to today, and the whole of the last, as the farm's years run (ADR 0017). */
export const financialYears = (
  years: { current: Period; previous: Period },
  now: Date = new Date()
): { current: Period; previous: Period } => ({
  current: { from: years.current.from, to: farmDayOf(now) },
  previous: { from: years.previous.from, to: years.previous.to },
});
