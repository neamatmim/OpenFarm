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
import { farm } from "./farm";
import { feedIn } from "./feed";
import { moneyEvent, statedReceivable } from "./money";
import { farmProductMovement, storeSale } from "./store-sale";
import { supplierInvoice } from "./supplier";

/**
 * A **Crop**: one sowing on one piece of the farm's land, from the ground made ready to the last cut — this winter's maize
 * on the north field, a stand of napier for the year (the Owner, 2026-12-04; ADR 0044).
 */
export const crop = pgTable(
  "crop",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    /** What the farm calls it: "ভুট্টা, রবি ২০২৬". */
    name: text("name").notNull(),
    /** Which land, as the farm says it. */
    field: text("field"),
    /** How much land, in decimals (শতক): a hundredth of an acre. */
    landDecimals: numeric("land_decimals", { precision: 10, scale: 1 }),
    /** The farm day ("YYYY-MM-DD") work on it began, and the day its last cut was in; null while it stands. */
    startedOn: text("started_on").notNull(),
    endedOn: text("ended_on"),
    note: text("note"),
    createdBy: text("created_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex("crop_name_uidx").on(table.farmId, table.name),
    check("crop_land_decimals_not_negative", sql`${table.landDecimals} >= 0`),
    check(
      "crop_days",
      sql`${table.startedOn} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and (${table.endedOn} is null or ${table.endedOn} >= ${table.startedOn})`
    ),
  ]
);

/**
 * One record of the farm's said to be a Crop's: money spent on it or taken for it, a bill for it, a cut of it, feed of it
 * sold out of the store, or manure put on its land. The record stands as it was; only whose it is is kept here, so a
 * record is one Crop's or none, and one taken off the books takes its line with it.
 */
export const cropLine = pgTable(
  "crop_line",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    cropId: text("crop_id")
      .notNull()
      .references(() => crop.id),
    moneyEventId: text("money_event_id").references(() => moneyEvent.id, {
      onDelete: "cascade",
    }),
    supplierInvoiceId: text("supplier_invoice_id").references(
      () => supplierInvoice.id,
      { onDelete: "cascade" }
    ),
    receivableId: text("receivable_id").references(() => statedReceivable.id, {
      onDelete: "cascade",
    }),
    feedInId: text("feed_in_id").references(() => feedIn.id, {
      onDelete: "cascade",
    }),
    storeSaleId: text("store_sale_id").references(() => storeSale.id, {
      onDelete: "cascade",
    }),
    productMovementId: text("product_movement_id").references(
      () => farmProductMovement.id,
      { onDelete: "cascade" }
    ),
    recordedBy: text("recorded_by").references(() => user.id),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    check(
      "crop_line_of_one_record",
      sql`num_nonnulls(${table.moneyEventId}, ${table.supplierInvoiceId}, ${table.receivableId}, ${table.feedInId}, ${table.storeSaleId}, ${table.productMovementId}) = 1`
    ),
    index("crop_line_crop_idx").on(table.farmId, table.cropId),
    uniqueIndex("crop_line_money_uidx").on(table.moneyEventId),
    uniqueIndex("crop_line_bill_uidx").on(table.supplierInvoiceId),
    uniqueIndex("crop_line_receivable_uidx").on(table.receivableId),
    uniqueIndex("crop_line_feed_in_uidx").on(table.feedInId),
    uniqueIndex("crop_line_store_sale_uidx").on(table.storeSaleId),
    uniqueIndex("crop_line_movement_uidx").on(table.productMovementId),
  ]
);
