import { farmDayOf } from "@OpenFarm/domain";

/** The first of the month a farm day is in. */
const firstOfItsMonth = (day: string) => `${day.slice(0, "YYYY-MM".length)}-01`;

/**
 * The day the money page reads from: the one chosen on it or named by the address, or else the first of this Financial
 * Year (the Owner, 2026-12-04). None while the farm's years are still being read, so a month is never drawn first and
 * taken for the year; this month where they cannot be, so the money is still there to read.
 */
export const readsMoneyFrom = (
  chosen: string | undefined,
  years: { current: { from: string } | undefined; failed: boolean },
  now: Date
): string | null => {
  const opening = chosen ?? years.current?.from;
  if (opening !== undefined) {
    return opening;
  }
  return years.failed ? firstOfItsMonth(farmDayOf(now)) : null;
};
