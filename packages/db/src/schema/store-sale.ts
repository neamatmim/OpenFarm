import { sql } from "drizzle-orm";
import {
  check,
  index,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { ROLES, farm } from "./farm";
import { counterparty } from "./fattening";
import { feedItem } from "./feed";
import { statedReceivable } from "./money";
import { numericMoney } from "./numeric-columns";

// What the farm makes and does not feed — organic manure, worm compost — and what it sells out of its stores (the Owner,
// 2026-12-04; ADR 0043).

/** What a Farm Product is counted in. */
export const PRODUCT_UNITS = ["kg", "sack", "trolley"] as const;
export type ProductUnit = (typeof PRODUCT_UNITS)[number];

/** Something the farm makes and no animal eats: organic manure, worm compost, dried dung. Retired, never removed. */
export const farmProduct = pgTable(
  "farm_product",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    nameBn: text("name_bn").notNull(),
    nameEn: text("name_en"),
    unit: text("unit", { enum: PRODUCT_UNITS }).notNull(),
    retiredAt: timestamp("retired_at", { withTimezone: true }),
    createdBy: text("created_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    check(
      "farm_product_unit_known",
      sql`${table.unit} IN ('kg', 'sack', 'trolley')`
    ),
    uniqueIndex("farm_product_name_uidx").on(table.farmId, table.nameBn),
  ]
);

/** What became of a Farm Product but its sale: made, put on the farm's own land, or counted, which wins over the book. */
export const PRODUCT_MOVES = ["made", "used", "counted"] as const;
export type ProductMove = (typeof PRODUCT_MOVES)[number];

export const farmProductMovement = pgTable(
  "farm_product_movement",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => farmProduct.id),
    kind: text("kind", { enum: PRODUCT_MOVES }).notNull(),
    /** Made or used, how much; counted, what was there — nothing, where none was. */
    quantity: numeric("quantity", { precision: 12, scale: 1 }).notNull(),
    /** The farm day ("YYYY-MM-DD") it happened. */
    movedOn: text("moved_on").notNull(),
    /** Which heap it came from, or which field it went on. */
    note: text("note"),
    recordedBy: text("recorded_by").references(() => user.id),
    recordedByRole: text("recorded_by_role", { enum: ROLES }).notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    check(
      "farm_product_movement_kind_known",
      sql`${table.kind} IN ('made', 'used', 'counted')`
    ),
    check(
      "farm_product_movement_recorded_by_role_known",
      sql`${table.recordedByRole} IN ('owner', 'manager', 'staff', 'vet')`
    ),
    check(
      "farm_product_movement_quantity_not_negative",
      sql`${table.quantity} >= 0`
    ),
    check(
      "farm_product_movement_day",
      sql`${table.movedOn} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`
    ),
    index("farm_product_movement_product_idx").on(
      table.farmId,
      table.productId,
      table.movedOn
    ),
  ]
);

/**
 * A **Store Sale**: a Feed Item or a Farm Product sold out of the store — grass, silage, maize, manure — how much, for how
 * much, to whom. The store is less by it that day. What was paid there and then is its Money Event, and the rest its
 * buyer's Receivable.
 */
export const storeSale = pgTable(
  "store_sale",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    feedItemId: text("feed_item_id").references(() => feedItem.id),
    productId: text("product_id").references(() => farmProduct.id),
    /** In its own unit. */
    quantity: numeric("quantity", { precision: 12, scale: 1 }).notNull(),
    worthMoney: numericMoney("worth_money").notNull(),
    counterpartyId: text("counterparty_id")
      .notNull()
      .references(() => counterparty.id),
    /** The farm day ("YYYY-MM-DD") it left. */
    soldOn: text("sold_on").notNull(),
    /** What was left owing of it; null for one paid in full. */
    receivableId: text("receivable_id").references(() => statedReceivable.id),
    note: text("note"),
    recordedBy: text("recorded_by").references(() => user.id),
    recordedByRole: text("recorded_by_role", { enum: ROLES }).notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    check(
      "store_sale_recorded_by_role_known",
      sql`${table.recordedByRole} IN ('owner', 'manager', 'staff', 'vet')`
    ),
    check(
      "store_sale_of_one_thing",
      sql`num_nonnulls(${table.feedItemId}, ${table.productId}) = 1`
    ),
    check("store_sale_quantity_not_negative", sql`${table.quantity} >= 0`),
    check("store_sale_worth_money_not_negative", sql`${table.worthMoney} >= 0`),
    check(
      "store_sale_day",
      sql`${table.soldOn} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`
    ),
    index("store_sale_sold_idx").on(table.farmId, table.soldOn),
    index("store_sale_feed_idx").on(table.feedItemId),
    index("store_sale_product_idx").on(table.productId),
    uniqueIndex("store_sale_receivable_uidx").on(table.receivableId),
  ]
);
