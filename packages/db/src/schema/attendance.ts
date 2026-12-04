import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { farm } from "./farm";
import { counterparty } from "./fattening";
import { SIDES } from "./herd";
import { numericMoney } from "./numeric-columns";

/** How a Wage Earner is paid: one wage a month, or so much for each day worked. */
export const PAID_BY = ["month", "day"] as const;
export type PaidBy = (typeof PAID_BY)[number];

/**
 * A **Wage Earner**: somebody the farm pays for their work, with a phone in the app or without, and what was agreed (the
 * Owner, 2026-12-05; ADR 0047). The person is a Counterparty, as every wage and Wage Draw already names them.
 */
export const wageEarner = pgTable(
  "wage_earner",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    counterpartyId: text("counterparty_id")
      .notNull()
      .references(() => counterparty.id),
    /** What they do here, as the farm says it. */
    work: text("work"),
    side: text("side", { enum: SIDES }),
    paidBy: text("paid_by", { enum: PAID_BY }).notNull(),
    /** A month's wage, or a whole day's. */
    rateMoney: numericMoney("rate_money").notNull(),
    /** For a wage by the month put up or down: the month ("YYYY-MM") it is paid from, and what a month before it is paid at.
     *  Both null where one rate has stood since they began. */
    rateFromMonth: text("rate_from_month"),
    earlierRateMoney: numericMoney("earlier_rate_money"),
    /** For a wage by the month, how many days off in it cost nothing; null where none is ever taken off. */
    paidDaysOff: integer("paid_days_off"),
    /** The farm days ("YYYY-MM-DD") they began and last worked; null while they work here. */
    startedOn: text("started_on").notNull(),
    leftOn: text("left_on"),
    recordedBy: text("recorded_by").references(() => user.id),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    check(
      "wage_earner_side_known",
      sql`${table.side} IN ('dairy', 'fattening')`
    ),
    check(
      "wage_earner_paid_by_known",
      sql`${table.paidBy} IN ('month', 'day')`
    ),
    check("wage_earner_rate_money_not_negative", sql`${table.rateMoney} >= 0`),
    check(
      "wage_earner_earlier_rate_money_not_negative",
      sql`${table.earlierRateMoney} >= 0`
    ),
    check(
      "wage_earner_earlier_rate",
      sql`(${table.rateFromMonth} is null) = (${table.earlierRateMoney} is null) and (${table.rateFromMonth} is null or (${table.rateFromMonth} ~ '^[0-9]{4}-[0-9]{2}$' and ${table.paidBy} = 'month'))`
    ),
    check(
      "wage_earner_paid_days_off",
      sql`${table.paidDaysOff} between 0 and 31 and (${table.paidDaysOff} is null or ${table.paidBy} = 'month')`
    ),
    check(
      "wage_earner_days",
      sql`${table.startedOn} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and (${table.leftOn} is null or ${table.leftOn} >= ${table.startedOn})`
    ),
    uniqueIndex("wage_earner_person_uidx").on(
      table.farmId,
      table.counterpartyId
    ),
  ]
);

/** What one day was for a Wage Earner: worked whole or half, off with leave, or not come and no word of it. */
export const ATTENDANCE_MARKS = ["present", "half", "off", "absent"] as const;
export type AttendanceMark = (typeof ATTENDANCE_MARKS)[number];

/** **Attendance**: one Wage Earner's one day. A day nobody marked has no row, and says nothing. */
export const attendance = pgTable(
  "attendance",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    wageEarnerId: text("wage_earner_id")
      .notNull()
      .references(() => wageEarner.id, { onDelete: "cascade" }),
    /** The farm day, "YYYY-MM-DD". */
    day: text("day").notNull(),
    mark: text("mark", { enum: ATTENDANCE_MARKS }).notNull(),
    /** For one paid by the day, what a whole day paid then: a rate changed later changes no day gone. */
    dayMoney: numericMoney("day_money"),
    note: text("note"),
    recordedBy: text("recorded_by").references(() => user.id),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    check(
      "attendance_mark_known",
      sql`${table.mark} IN ('present', 'half', 'off', 'absent')`
    ),
    check("attendance_day_money_not_negative", sql`${table.dayMoney} >= 0`),
    check(
      "attendance_day_shape",
      sql`${table.day} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`
    ),
    uniqueIndex("attendance_day_uidx").on(table.wageEarnerId, table.day),
    index("attendance_farm_day_idx").on(table.farmId, table.day),
  ]
);
