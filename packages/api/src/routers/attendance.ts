import { ATTENDANCE_MARKS, PAID_BY } from "@OpenFarm/db/schema/attendance";
import { z } from "zod";

import {
  addEarners,
  attendanceInMonth,
  attendanceOn,
  changeEarner,
  earnersOf,
  markTheDay,
  notYetListed,
} from "../attendance-store";
import { farmDay } from "../farm-clock";
import { protectedProcedure } from "../index";
import { amountInput, monthInput, noteInput, sideInput } from "../money-inputs";
import { requirePersonalSession, requireRole } from "../roles";

const reading = protectedProcedure
  .use(requireRole("owner", "manager"))
  .use(requirePersonalSession());

const termsInput = {
  work: z.string().trim().min(1).max(120).nullable(),
  side: sideInput.nullable(),
  paidBy: z.enum(PAID_BY),
  rateMoney: amountInput.multipleOf(0.01),
  paidDaysOff: z.number().int().min(0).max(31).nullable(),
  startedOn: farmDay,
};

/** Days off that cost nothing are a monthly wage's alone: a day's is paid for days worked. */
const ofAMonthlyWage = (one: {
  paidBy: "month" | "day";
  paidDaysOff: number | null;
}): boolean => one.paidBy === "month" || one.paidDaysOff === null;

/** How many are written at once: more than a farm of this size pays. */
const MOST = 100;

/** Who the farm pays for their work, and which days each worked. Their wages are there, so nobody's to read but the Owner's
 *  and the Manager's. */
export const attendanceRouter = {
  /** Everybody at work on a day, as each was marked or not yet. */
  day: reading
    .input(z.object({ day: farmDay }))
    .handler(({ context, input }) =>
      attendanceOn(context.db, context.farm.id, input.day)
    ),

  /** A month of everybody's days, and the wage each comes to. */
  month: reading
    .input(z.object({ month: monthInput }))
    .handler(({ context, input }) =>
      attendanceInMonth(
        context.db,
        context.farm.id,
        input.month,
        context.clock.now()
      )
    ),

  /** Everybody on the list, those who left among them. */
  people: reading.handler(({ context }) =>
    earnersOf(context.db, context.farm.id)
  ),

  /** Everybody paid a wage lately who is not on the list yet. */
  notListed: reading.handler(({ context }) =>
    notYetListed(context.db, context.farm.id, context.clock.now())
  ),

  /** Puts people on the list. */
  add: reading
    .input(
      z.object({
        people: z
          .array(
            z
              .object({
                name: z.string().trim().min(1).max(120),
                phone: z.string().trim().max(20).optional(),
                ...termsInput,
              })
              .refine(ofAMonthlyWage)
          )
          .min(1)
          .max(MOST),
      })
    )
    .handler(({ context, input }) => addEarners(context, input.people)),

  /** Puts right what was agreed with somebody, or says the day they last worked here. */
  change: reading
    .input(
      z
        .object({
          id: z.string(),
          ...termsInput,
          leftOn: farmDay.nullable(),
          /** The month a changed wage by the month is paid from; left out where the one before was wrong from the start. */
          rateFromMonth: monthInput.nullable().default(null),
        })
        .refine(ofAMonthlyWage)
    )
    .handler(async ({ context, input }) => {
      await changeEarner(context, input);
      return { id: input.id };
    }),

  /** Marks a day, for as many as the sheet says. */
  mark: reading
    .input(
      z.object({
        day: farmDay,
        marks: z
          .array(
            z.object({
              wageEarnerId: z.string(),
              mark: z.enum(ATTENDANCE_MARKS).nullable(),
              dayMoney: amountInput.multipleOf(0.01).optional(),
              note: noteInput.nullable().optional(),
            })
          )
          .min(1)
          .max(MOST),
      })
    )
    .handler(async ({ context, input }) => {
      await markTheDay(context, { day: input.day, said: input.marks });
      return { day: input.day };
    }),
};
