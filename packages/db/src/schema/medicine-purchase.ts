import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { ROLES, farm } from "./farm";
import { counterparty } from "./fattening";
import { drugProduct } from "./health";
import { numericMoney } from "./numeric-columns";
import { supplierInvoice } from "./supplier";

/**
 * Medicine bought for the Drug List: which product, how much of it in the words on the box, what it
 * cost, who sold it, and roughly how many doses it holds — which is what a dose given is costed from
 * (the Owner's decision, 2026-09-13).
 */
export const medicinePurchase = pgTable(
  "medicine_purchase",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    drugProductId: text("drug_product_id")
      .notNull()
      .references(() => drugProduct.id),
    /** How much, as the box or the shop says it: "10 vials", "500 ml". */
    quantity: text("quantity").notNull(),
    doses: integer("doses").notNull(),
    priceMoney: numericMoney("price_money").notNull(),
    counterpartyId: text("counterparty_id")
      .notNull()
      .references(() => counterparty.id),
    /** The farm's day it was bought. */
    purchasedOn: timestamp("purchased_on", { withTimezone: true }).notNull(),
    /** The Lot Number printed on the box, which traces a dose back to what was in it. Null for medicine
     *  written down before the farm asked. */
    lotNumber: text("lot_number"),
    /** The last day the box says it may be used, as the farm's own day ("2039-08-31"). What the store is
     *  warned about, and what a dose given after it is said of. */
    expiresOn: text("expires_on"),
    /** The bill it was bought on, where some of it was left owing; null for one paid in full as it was bought. */
    supplierInvoiceId: text("supplier_invoice_id").references(
      () => supplierInvoice.id
    ),
    /** What was paid there and then of one on a bill, nothing included; null for one paid in full. */
    paidAtDeliveryMoney: numericMoney("paid_at_delivery_money"),
    recordedBy: text("recorded_by").references(() => user.id),
    recordedByRole: text("recorded_by_role", { enum: ROLES }).notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    check(
      "medicine_purchase_paid_at_delivery_money_not_negative",
      sql`${table.paidAtDeliveryMoney} >= 0`
    ),
    check(
      "medicine_purchase_payment_check",
      sql`(${table.supplierInvoiceId} IS NULL AND ${table.paidAtDeliveryMoney} IS NULL) OR (${table.supplierInvoiceId} IS NOT NULL AND ${table.paidAtDeliveryMoney} IS NOT NULL AND ${table.paidAtDeliveryMoney} <= ${table.priceMoney})`
    ),
    index("medicine_purchase_invoice_idx").on(
      table.farmId,
      table.supplierInvoiceId
    ),
    index("medicine_purchase_product_idx").on(
      table.farmId,
      table.drugProductId,
      table.purchasedOn
    ),
  ]
);
