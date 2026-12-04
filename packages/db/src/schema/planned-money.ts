import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp } from "drizzle-orm/pg-core";

import { user } from "./auth";
import { farm } from "./farm";
import { MONEY_DIRECTIONS } from "./money";
import { numericMoney } from "./numeric-columns";

/**
 * **Planned Money**: a sum the Owner knows is coming or going and no record of the farm's says yet — five bulls to be sold
 * before Eid, a chopper to be bought (the Owner, 2026-12-04; ADR 0048). It is in the Cash Forecast alone and never in the
 * books: when it happens it is written as what it is, and this is taken off.
 */
export const plannedMoney = pgTable(
  "planned_money",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    direction: text("direction", { enum: MONEY_DIRECTIONS }).notNull(),
    amountMoney: numericMoney("amount_money").notNull(),
    /** The farm day ("YYYY-MM-DD") it is looked for. */
    plannedOn: text("planned_on").notNull(),
    recordedBy: text("recorded_by").references(() => user.id),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    check(
      "planned_money_direction_known",
      sql`${table.direction} IN ('in', 'out')`
    ),
    check(
      "planned_money_amount_money_not_negative",
      sql`${table.amountMoney} >= 0`
    ),
    check(
      "planned_money_day",
      sql`${table.plannedOn} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`
    ),
    index("planned_money_farm_idx").on(table.farmId, table.plannedOn),
  ]
);
