import { sql } from "drizzle-orm";
import {
  check,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { ROLES, farm } from "./farm";
import { counterparty, sale } from "./fattening";
import { animal } from "./herd";
import { numericMoney } from "./numeric-columns";

/**
 * A **Reservation**: Animals promised to one buyer before they leave, at a price agreed now and for a day to come — the way
 * Qurbani cattle are sold from Ramadan on (the Owner, 2026-12-04; ADR 0046). No Animal leaves by it: each does by her Sale.
 */
export const reservation = pgTable(
  "reservation",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    counterpartyId: text("counterparty_id")
      .notNull()
      .references(() => counterparty.id),
    /** The farm day ("YYYY-MM-DD") it was agreed, and the day they are to be handed over; null where none was named. */
    reservedOn: text("reserved_on").notNull(),
    handOverOn: text("hand_over_on"),
    note: text("note"),
    recordedBy: text("recorded_by").references(() => user.id),
    recordedByRole: text("recorded_by_role", { enum: ROLES }).notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    check(
      "reservation_recorded_by_role_known",
      sql`${table.recordedByRole} IN ('owner', 'manager', 'staff', 'vet')`
    ),
    check(
      "reservation_days",
      sql`${table.reservedOn} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and (${table.handOverOn} is null or ${table.handOverOn} >= ${table.reservedOn})`
    ),
    index("reservation_buyer_idx").on(table.farmId, table.counterpartyId),
  ]
);

/**
 * One Animal of a Reservation, and what was agreed for her: a price for her as she stands, or a rate a kilo for what she
 * weighs the day she goes. She is promised until she is sold by it or let go, and to one buyer at a time.
 */
export const reservedAnimal = pgTable(
  "reserved_animal",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    reservationId: text("reservation_id")
      .notNull()
      .references(() => reservation.id, { onDelete: "cascade" }),
    animalId: text("animal_id")
      .notNull()
      .references(() => animal.id),
    priceMoney: numericMoney("price_money"),
    perKgMoney: numericMoney("per_kg_money"),
    /** The Sale she went by. */
    saleId: text("sale_id").references(() => sale.id),
    /** The farm day she was promised no more, and why: the buyer changed his mind, or she died. */
    letGoOn: text("let_go_on"),
    letGoWhy: text("let_go_why"),
  },
  (table) => [
    check(
      "reserved_animal_one_way_priced",
      sql`num_nonnulls(${table.priceMoney}, ${table.perKgMoney}) = 1`
    ),
    check(
      "reserved_animal_price_money_not_negative",
      sql`${table.priceMoney} >= 0`
    ),
    check(
      "reserved_animal_per_kg_money_not_negative",
      sql`${table.perKgMoney} >= 0`
    ),
    check(
      "reserved_animal_one_end",
      sql`num_nonnulls(${table.saleId}, ${table.letGoOn}) <= 1 and (${table.letGoOn} is null) = (${table.letGoWhy} is null)`
    ),
    uniqueIndex("reserved_animal_promised_once_uidx")
      .on(table.animalId)
      .where(sql`${table.saleId} is null and ${table.letGoOn} is null`),
    uniqueIndex("reserved_animal_sale_uidx").on(table.saleId),
    index("reserved_animal_reservation_idx").on(
      table.farmId,
      table.reservationId
    ),
  ]
);

/** What a sum of Earnest Money did: came from the buyer, met the price of an Animal as she went, or went back to him. */
export const EARNEST_KINDS = ["taken", "used", "returned"] as const;
export type EarnestKind = (typeof EARNEST_KINDS)[number];

/**
 * **Earnest Money** «বায়না»: what a buyer paid ahead on a Reservation. His until an Animal goes, so it is held and not
 * earned; each sum is its own money in the farm's books.
 */
export const earnestMoney = pgTable(
  "earnest_money",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    reservationId: text("reservation_id")
      .notNull()
      .references(() => reservation.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: EARNEST_KINDS }).notNull(),
    amountMoney: numericMoney("amount_money").notNull(),
    /** The farm day it moved. One used moves with its Sale. */
    movedOn: text("moved_on").notNull(),
    /** The Sale whose price it met: one that was used, and only that. */
    saleId: text("sale_id").references(() => sale.id),
    note: text("note"),
    recordedBy: text("recorded_by").references(() => user.id),
    recordedByRole: text("recorded_by_role", { enum: ROLES }).notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    check(
      "earnest_money_kind_known",
      sql`${table.kind} IN ('taken', 'used', 'returned')`
    ),
    check(
      "earnest_money_recorded_by_role_known",
      sql`${table.recordedByRole} IN ('owner', 'manager', 'staff', 'vet')`
    ),
    check(
      "earnest_money_amount_money_not_negative",
      sql`${table.amountMoney} >= 0`
    ),
    check(
      "earnest_money_day",
      sql`${table.movedOn} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`
    ),
    check(
      "earnest_money_used_names_its_sale",
      sql`(${table.kind} = 'used') = (${table.saleId} is not null)`
    ),
    uniqueIndex("earnest_money_sale_uidx").on(table.saleId),
    index("earnest_money_reservation_idx").on(
      table.farmId,
      table.reservationId
    ),
  ]
);
