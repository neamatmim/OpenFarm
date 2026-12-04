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
import { ROLES, farm } from "./farm";
import { moneyEvent } from "./money";
import { numericMoney } from "./numeric-columns";

/**
 * **Semen**: one bull's frozen semen the farm keeps straws of, under the number on the straw (the Owner, 2026-12-04; ADR
 * 0049). A Service already says which straw it was given, so what is used is read from there and written nowhere else.
 */
export const semen = pgTable(
  "semen",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    /** The number on the straw, as the farm writes it. */
    code: text("code").notNull(),
    /** The same as its words and figures alone (`strawKeyOf`): how a Service's straw is matched to it. */
    codeKey: text("code_key").notNull(),
    /** The bull, his breed and where it comes from, as the farm says it. */
    about: text("about"),
    /** Fewer straws than this is running low; null where nobody minds. */
    keepAtLeast: integer("keep_at_least"),
    retiredAt: timestamp("retired_at", { withTimezone: true }),
    createdBy: text("created_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    check("semen_keep_at_least", sql`${table.keepAtLeast} >= 0`),
    uniqueIndex("semen_code_uidx").on(table.farmId, table.codeKey),
  ]
);

/** What became of straws but their use: bought, lost, or counted, which wins over the book. */
export const STRAW_MOVES = ["bought", "lost", "counted"] as const;
export type StrawMove = (typeof STRAW_MOVES)[number];

export const strawMovement = pgTable(
  "straw_movement",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    semenId: text("semen_id")
      .notNull()
      .references(() => semen.id),
    kind: text("kind", { enum: STRAW_MOVES }).notNull(),
    /** How many came or were lost; counted, how many there were — nothing, where there were none. */
    straws: integer("straws").notNull(),
    /** The farm day ("YYYY-MM-DD") it happened. */
    movedOn: text("moved_on").notNull(),
    /** For straws bought, what they came to and the money it was paid by, where it was paid there and then. */
    priceMoney: numericMoney("price_money"),
    moneyEventId: text("money_event_id").references(() => moneyEvent.id, {
      onDelete: "set null",
    }),
    note: text("note"),
    recordedBy: text("recorded_by").references(() => user.id),
    recordedByRole: text("recorded_by_role", { enum: ROLES }).notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    check(
      "straw_movement_kind_known",
      sql`${table.kind} IN ('bought', 'lost', 'counted')`
    ),
    check(
      "straw_movement_recorded_by_role_known",
      sql`${table.recordedByRole} IN ('owner', 'manager', 'staff', 'vet')`
    ),
    check("straw_movement_straws", sql`${table.straws} >= 0`),
    check(
      "straw_movement_price_money_not_negative",
      sql`${table.priceMoney} >= 0`
    ),
    check(
      "straw_movement_day",
      sql`${table.movedOn} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`
    ),
    index("straw_movement_semen_idx").on(table.farmId, table.semenId),
  ]
);
