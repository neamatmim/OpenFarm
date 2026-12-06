import { farmDayOf, startOfFarmDay } from "@OpenFarm/domain";
import { z } from "zod";

/** A day as a certificate prints it, a calendar names it, and a date field holds it. The farm's
 *  clock itself lives in the domain, where the browser can reach it too. */
export const farmDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u, "YYYY-MM-DD");

/** A time of day on the farm's clock, "HH:MM", as a time field holds it. */
export const timeOfDay = z
  .string()
  .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/u, "HH:MM");

/** A month as the farm keeps one, "YYYY-MM": a year and a month of it, January to December. */
export const farmMonth = z
  .string()
  .regex(/^\d{4}-(?:0[1-9]|1[0-2])$/u, "YYYY-MM");

/** A Target Window as a form says it: its first day and its last, in order. */
export const targetWindowInput = z
  .object({ start: farmDay, end: farmDay })
  .refine((one) => one.start <= one.end, {
    message: "A Target Window needs its days in order",
  });

/** A moment a day past can be written at: a second after the last thing known of it, where that was the same day. */
const A_SECOND = 1000;

/**
 * The moment something written up later is put at, when only its day is said: that day's first, or just after what came
 * before it on the same day — an animal off the lorry and walked on the day she came — and now for today.
 */
export const momentOnDay = (day: string, now: Date, after: Date | null) => {
  if (day === farmDayOf(now)) {
    return now;
  }
  const first = startOfFarmDay(day);
  return after && after >= first && farmDayOf(after) === day
    ? new Date(after.getTime() + A_SECOND)
    : first;
};
