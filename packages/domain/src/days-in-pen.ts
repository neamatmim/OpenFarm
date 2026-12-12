import { farmDayOf, farmDaysApart } from "./farm-clock";

// How long an Animal has stood in the Pen she is in, said where she is about to be moved (the Owner, 2026-12-13): a
// bull moved again before he has settled is off his feed and fighting his new pen-mates all over again.

/** The days a bull takes to settle in a Pen — to its Ration and its other animals: a Move sooner is a second upset. */
export const SETTLING_DAYS = 7;

/** The farm days she has stood in her Pen since the Move that put her there: none on the day she came. */
export const daysInPenOf = (since: Date, now: Date): number =>
  Math.max(0, farmDaysApart(farmDayOf(since), farmDayOf(now)));

/** Whether she came into her Pen too lately to have settled in it. */
export const stillSettling = (since: Date, now: Date): boolean =>
  daysInPenOf(since, now) < SETTLING_DAYS;
