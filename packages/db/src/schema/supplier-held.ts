import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { ROLES, farm } from "./farm";
import { counterparty } from "./fattening";
import { feedIn } from "./feed";
import { medicinePurchase } from "./medicine-purchase";
import { moneyCategory } from "./money";
import { numericMoney } from "./numeric-columns";
import { supplierInvoice } from "./supplier";

// What a supplier holds of the farm's (the Owner, 2026-12-04; ADR 0042): money given ahead of the goods, the price of goods
// sent back, or a sum he let off. It meets his later bills, or comes back as money.

/** Why a supplier holds it: paid ahead, goods sent back to him, or a sum he let off. */
export const SUPPLIER_HELD_KINDS = [
  "advance",
  "returned",
  "allowance",
] as const;
export type SupplierHeldKind = (typeof SUPPLIER_HELD_KINDS)[number];

/** One sum a supplier came to hold of the farm's. An advance is money the day it is given; the other two move none. */
export const supplierHeld = pgTable(
  "supplier_held",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    counterpartyId: text("counterparty_id")
      .notNull()
      .references(() => counterparty.id),
    kind: text("kind", { enum: SUPPLIER_HELD_KINDS }).notNull(),
    /** What it is for, as a bill's Category is: null for feed. It meets bills of the same Category. */
    categoryId: text("category_id").references(() => moneyCategory.id),
    amountMoney: numericMoney("amount_money").notNull(),
    /** The farm day ("YYYY-MM-DD") it was given, sent back or let off. */
    heldOn: text("held_on").notNull(),
    /** Goods sent back: the Feed Purchase or the Medicine Purchase they came on, and how much went back — the feed's own
     *  unit, or doses. */
    feedInId: text("feed_in_id").references(() => feedIn.id),
    medicinePurchaseId: text("medicine_purchase_id").references(
      () => medicinePurchase.id
    ),
    feedQuantity: numeric("feed_quantity", { precision: 12, scale: 1 }),
    doses: integer("doses"),
    note: text("note"),
    recordedBy: text("recorded_by").references(() => user.id),
    recordedByRole: text("recorded_by_role", { enum: ROLES }).notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    check(
      "supplier_held_kind_known",
      sql`${table.kind} IN ('advance', 'returned', 'allowance')`
    ),
    check(
      "supplier_held_recorded_by_role_known",
      sql`${table.recordedByRole} IN ('owner', 'manager', 'staff', 'vet')`
    ),
    check(
      "supplier_held_amount_money_not_negative",
      sql`${table.amountMoney} >= 0`
    ),
    check(
      "supplier_held_feed_quantity_not_negative",
      sql`${table.feedQuantity} >= 0`
    ),
    check("supplier_held_doses_not_negative", sql`${table.doses} >= 0`),
    check(
      "supplier_held_day",
      sql`${table.heldOn} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`
    ),
    // Goods sent back name the one purchase they came on and how much of it went; nothing else names any.
    check(
      "supplier_held_goods",
      sql`(${table.kind} = 'returned' AND ((${table.feedInId} IS NOT NULL AND ${table.feedQuantity} > 0 AND ${table.medicinePurchaseId} IS NULL AND ${table.doses} IS NULL) OR (${table.medicinePurchaseId} IS NOT NULL AND ${table.doses} > 0 AND ${table.feedInId} IS NULL AND ${table.feedQuantity} IS NULL))) OR (${table.kind} <> 'returned' AND ${table.feedInId} IS NULL AND ${table.medicinePurchaseId} IS NULL AND ${table.feedQuantity} IS NULL AND ${table.doses} IS NULL)`
    ),
    index("supplier_held_supplier_idx").on(table.farmId, table.counterpartyId),
    index("supplier_held_feed_in_idx").on(table.feedInId),
    index("supplier_held_medicine_idx").on(table.medicinePurchaseId),
  ]
);

/** So much of what a supplier held gone: taken off a bill of his, or paid back to the farm as money. */
export const supplierHeldUse = pgTable(
  "supplier_held_use",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    counterpartyId: text("counterparty_id")
      .notNull()
      .references(() => counterparty.id),
    categoryId: text("category_id").references(() => moneyCategory.id),
    /** The bill it met; null where he paid it back. */
    invoiceId: text("invoice_id").references(() => supplierInvoice.id),
    amountMoney: numericMoney("amount_money").notNull(),
    usedOn: text("used_on").notNull(),
    recordedBy: text("recorded_by").references(() => user.id),
    recordedByRole: text("recorded_by_role", { enum: ROLES }).notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    check(
      "supplier_held_use_recorded_by_role_known",
      sql`${table.recordedByRole} IN ('owner', 'manager', 'staff', 'vet')`
    ),
    check(
      "supplier_held_use_amount_money_not_negative",
      sql`${table.amountMoney} >= 0`
    ),
    check(
      "supplier_held_use_day",
      sql`${table.usedOn} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`
    ),
    index("supplier_held_use_supplier_idx").on(
      table.farmId,
      table.counterpartyId
    ),
    index("supplier_held_use_invoice_idx").on(table.invoiceId),
  ]
);
