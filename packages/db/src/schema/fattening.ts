import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { ROLES, farm } from "./farm";
import { ANIMAL_STATES, animal, animalMove } from "./herd";
import { stepCompletion } from "./instance";
import { numericMoney } from "./numeric-columns";
import { buyingTrip, sellingTrip } from "./trip";
import { VENTURE_STATES, venture } from "./venture";

/**
 * A person or business the Farm buys from, sells to, or pays.
 *
 * One table rather than a seller column here and a buyer column there, because it is the same
 * trader either way: the man who sells the farm a bull in Savar is often the man who buys one
 * back at Eid, and a farm that writes his name twice cannot see that.
 */
export const counterparty = pgTable(
  "counterparty",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** Where he is, as the farm would say it aloud — a hat, a village, a district. */
    address: text("address"),
    phone: text("phone"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    // The same trader, named the same way, is one trader. Recorded once per Farm.
    uniqueIndex("counterparty_name_uidx").on(table.farmId, table.name),
  ]
);

/**
 * A Counterparty's other mobile numbers, beside the main one on his record (the Owner, 2026-12-02): a trader with one
 * number for the hat and another at home is one man under both. The main number stays on his record, where receipts
 * and papers print it; these are found by, matched on and kept through a merge. Added where somebody chose to —
 * on his record, or when a form asked whether a number typed for him is his.
 */
export const counterpartyPhone = pgTable(
  "counterparty_phone",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    counterpartyId: text("counterparty_id")
      .notNull()
      .references(() => counterparty.id, { onDelete: "cascade" }),
    phone: text("phone").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("counterparty_phone_owner_idx").on(table.counterpartyId)]
);

/**
 * The recorded arrival of a bought-in Animal on the Fattening side.
 *
 * One per Animal: an animal arrives once. What it cost and what it weighed on the day are facts
 * about that arrival and never change, which is why they live here rather than on the Animal —
 * the Animal's weight today is a Weigh-in's business.
 */
export const intake = pgTable(
  "intake",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    animalId: text("animal_id")
      .notNull()
      .references(() => animal.id),
    /** Who the farm bought it from. Null for an animal whose seller nobody wrote down. */
    counterpartyId: text("counterparty_id").references(() => counterparty.id),
    /** The outing she came home on, when she came home on one. Null for an animal bought at the farm
     *  gate, or one nobody wrote a Trip for. */
    buyingTripId: text("buying_trip_id").references(() => buyingTrip.id),
    /** What the farm paid, in taka. One of the two money events in a fattening animal's life. */
    purchasePriceMoney: numericMoney("purchase_price_money").notNull(),
    /** The toll the livestock market took on this beast, as its slip gives it. Part of what she cost the farm and
     *  charged to her alone, because a livestock market takes it per animal and often on her price. Zero for one
     *  bought at the farm gate, and for one born here. */
    marketTollMoney: numericMoney("market_toll_money").notNull().default(0),
    /** Bought before the farm's books here began, as the opening register says: her price is counted in what she cost, and
     *  no Money Event books it. */
    paidBeforeTheBooks: boolean("paid_before_the_books")
      .notNull()
      .default(false),
    /** What it weighed when it came off the lorry: the first point every gain is measured from. */
    weightKg: numeric("weight_kg", { precision: 7, scale: 2 }).notNull(),
    /** Months, as the seller says and the Manager judges. Nobody has a bought-in bull's papers. */
    estimatedAgeMonths: integer("estimated_age_months").notNull(),
    /** The period the farm intends to sell it in — days, as a calendar names them, because Eid
     *  is a date in a calendar and not an instant on a clock. */
    targetWindowStart: text("target_window_start").notNull(),
    targetWindowEnd: text("target_window_end").notNull(),
    /** What it is being fed towards. Defaulted from the Farm Parameter; per animal, because a
     *  small bull bought cheap is not being fed to the same weight as a big one. */
    targetWeightKg: numeric("target_weight_kg", {
      precision: 7,
      scale: 2,
    }).notNull(),
    arrivedAt: timestamp("arrived_at", { withTimezone: true }).notNull(),
    recordedBy: text("recorded_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "intake_window_days",
      sql`${table.targetWindowStart} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and ${table.targetWindowEnd} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`
    ),
    check(
      "intake_window_in_order",
      sql`${table.targetWindowStart} <= ${table.targetWindowEnd}`
    ),
    uniqueIndex("intake_animal_uidx").on(table.animalId),
    index("intake_window_idx").on(table.farmId, table.targetWindowStart),
  ]
);

/**
 * The day Bangladesh's moon sighting committee announced for an Eid-ul-Adha, as the Farm wrote it in. It stands in for
 * the day the farm expected, so every animal bought afterwards is fed towards it.
 *
 * Never updated: a second announcement for the same Eid — a day typed wrong — is another row, and the latest for an
 * Eid is the one in force. The earlier ones are kept because the animals aimed at them are still to be brought along.
 * Taking an announcement back is a row too — the expected day again, marked withdrawn — so the trail of what the farm
 * believed, and when, stays whole.
 */
export const eidAnnouncement = pgTable(
  "eid_announcement",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    /** The first day of Qurbani, as announced. */
    day: text("day").notNull(),
    /** The day the farm expected this Eid on before anybody announced it: which Eid this is. */
    expectedDay: text("expected_day").notNull(),
    announcedBy: text("announced_by").references(() => user.id),
    /** Whether this row takes the announcement back: the Eid is on its expected day again, as nobody has announced
     *  it. Its `day` is the expected day. */
    withdrawn: boolean("withdrawn").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("eid_announcement_idx").on(table.farmId, table.expectedDay)]
);

/**
 * One Animal taken on one Selling Trip. A recorded fact and never derived from who sold: the lorry carried
 * her whether or not anybody bought her, and that is what her share is for.
 */
export const sellingTripAnimal = pgTable(
  "selling_trip_animal",
  {
    sellingTripId: text("selling_trip_id")
      .notNull()
      .references(() => sellingTrip.id),
    /** No cascade, as the Vet Fee's animals have none: an Animal removed would silently re-split a cost
     *  the farm has already paid and already booked. */
    animalId: text("animal_id")
      .notNull()
      .references(() => animal.id),
  },
  (table) => [primaryKey({ columns: [table.sellingTripId, table.animalId] })]
);

/** How a weight was arrived at. A crush scale today; a girth tape, if the farm ever falls back
 *  to one, is recorded as an estimate so nobody reads it as a measurement. */
export const WEIGH_METHODS = ["scale"] as const;

/**
 * A recorded scale reading for one Animal on a date.
 *
 * Kept for ever and never overwritten: the whole of fattening is the difference between two of
 * these, and a farm that keeps only the latest has thrown away everything it was measuring.
 * Keyed on the Step Completion, so a phone replaying its outbox or a Manager correcting an entry
 * replaces the reading rather than adding a second one (ADR 0002). One typed on her page, dated —
 * a reading the farm took on paper before she was in the app — has no Completion to be keyed on.
 */
export const weighIn = pgTable(
  "weigh_in",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    animalId: text("animal_id")
      .notNull()
      .references(() => animal.id),
    /** Null for a reading typed on her page with its day, which no Step produced. */
    completionId: text("completion_id").references(() => stepCompletion.id),
    weightKg: numeric("weight_kg", { precision: 7, scale: 2 }).notNull(),
    method: text("method", { enum: WEIGH_METHODS }).notNull().default("scale"),
    /** What the farm found doubtful about this reading, in its own words, and null for one it
     *  did not doubt. The reading is kept either way: the barn wrote it down (ADR 0002). */
    flaggedNote: text("flagged_note"),
    weighedAt: timestamp("weighed_at", { withTimezone: true }).notNull(),
    recordedBy: text("recorded_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("weigh_in_completion_uidx").on(table.completionId),
    index("weigh_in_animal_idx").on(table.animalId, table.weighedAt),
  ]
);

/** Why the farm suggested an Animal. Its own copy, as `SIDES` and `ANIMAL_STATES` are: this
 *  package depends on nothing, and the domain keeps the rule that reads it. */
export const READY_REASONS = ["weight", "window"] as const;

/**
 * The Manager has looked at an Animal the farm suggested and decided she is staying.
 *
 * Kept so the farm stops shouting about her: a suggestion that returns every morning after it has
 * been answered is a suggestion nobody reads. One row per Animal — a second look replaces the
 * first, because what matters is the last thing the Manager decided about her.
 */
export const readySetAside = pgTable(
  "ready_set_aside",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    animalId: text("animal_id")
      .notNull()
      .references(() => animal.id),
    /** The grounds the Manager was looking at when they decided she is staying. A ground that
     *  was not among them is something new, and worth raising again. */
    grounds: text("grounds", { enum: READY_REASONS }).array().notNull(),
    /** Why she is staying, in the Manager's own words. A queue cleared without a word is a
     *  queue nobody can audit. */
    reason: text("reason").notNull(),
    setAsideBy: text("set_aside_by").references(() => user.id),
    setAsideAt: timestamp("set_aside_at", { withTimezone: true }).notNull(),
  },
  (table) => [uniqueIndex("ready_set_aside_animal_uidx").on(table.animalId)]
);

/**
 * An Animal leaving the farm to a buyer: who took her, for how much, what she weighed on the
 * day, and what carried her.
 *
 * One per Animal, because an animal leaves once. A cull that ends at a butcher is one of these
 * and not a Mortality (the Owner's decision, 2026-09-12): the Manager decides at the time, and
 * the reason she was culled goes in this record's own note. One exit, one record.
 *
 * The transport details are not decoration: the Meat Rules 2021 r.18 transport card is made from
 * them and from the farm's own Registration, and a lorry stopped without one is the farm's
 * problem rather than the driver's.
 */
export const sale = pgTable(
  "sale",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    animalId: text("animal_id")
      .notNull()
      .references(() => animal.id),
    /** Who took her. The same Counterparty the farm buys from, on the other side of the deal. */
    counterpartyId: text("counterparty_id")
      .notNull()
      .references(() => counterparty.id),
    priceMoney: numericMoney("price_money").notNull(),
    /** What the buyer still owed when she left — her **Receivable** at the gate. Nothing, for a buyer who paid in full, as
     *  every Sale before Receivable was written down did. Her Money Event is the price less this: only what was paid. */
    receivableMoney: numericMoney("receivable_money").notNull().default(0),
    /** What the broker at the livestock market took for this one sale, paid by the Farm: her own selling cost, beside the Selling
     *  Trip's share she carries. Nought where no broker was used. */
    brokerMoney: numericMoney("broker_money").notNull().default(0),
    /** The hands hired to catch and load her for this one sale, paid by the Farm (the Owner, 2026-12-11): her own
     *  selling cost, as the broker's is. Nought where none were hired. */
    laborMoney: numericMoney("labor_money").notNull().default(0),
    /** The farm day ("YYYY-MM-DD") the buyer promised to pay what he still owed by. Always set when he owed
     *  something, never when he did not. */
    promisedBy: text("promised_by"),
    /** What she weighed on the day. Not her last Weigh-in: a beast loses weight on a lorry and
     *  the price was struck on this figure. */
    weightKg: numeric("weight_kg", { precision: 7, scale: 2 }).notNull(),
    /** Where she was going, and what took her there. */
    destination: text("destination").notNull(),
    vehicle: text("vehicle").notNull(),
    driver: text("driver").notNull(),
    /** Anything the farm wants said about why she went — a culled cow's reason lives here. */
    note: text("note"),
    soldAt: timestamp("sold_at", { withTimezone: true }).notNull(),
    /** The State she left from, and since when: what she comes back as if the Owner voids this, written against the
     *  wrong animal. Null for one written before a void was possible (2026-10-06), which cannot be voided. */
    stateBefore: text("state_before", { enum: ANIMAL_STATES }),
    stateChangedBefore: timestamp("state_changed_before", {
      withTimezone: true,
    }),
    /** Where her Venture stood before this Sale — its first — moved it to Selling: where it goes back to if the Owner
     *  voids this Sale and no other of its animals is sold. Null for every other Sale. */
    ventureStateBefore: text("venture_state_before", { enum: VENTURE_STATES }),
    recordedBy: text("recorded_by").references(() => user.id),
    recordedByRole: text("recorded_by_role", { enum: ROLES }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "sale_recorded_by_role_known",
      sql`${table.recordedByRole} IN ('owner', 'manager', 'staff', 'vet')`
    ),
    check("sale_labor_money_not_negative", sql`${table.laborMoney} >= 0`),
    uniqueIndex("sale_animal_uidx").on(table.animalId),
    index("sale_day_idx").on(table.farmId, table.soldAt),
  ]
);
/**
 * The Owner's recorded sale of an Animal between the Farm's herd and a Venture, or between two Ventures.
 *
 * Priced at her latest **Weigh-in** times a live-weight rate the Owner enters on the day, with a note of
 * where that rate came from: an Investor asking years later why his bull was worth that is owed a figure
 * and a reason, not a number somebody chose. The money moves through the **Venture Account**, because it
 * is a sale and not a book entry, and her owner changes with it.
 *
 * Not a **Sale**, which is a buyer taking her away, and not a **Move**, which changes her Pen.
 */
export const internalSale = pgTable(
  "internal_sale",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    animalId: text("animal_id")
      .notNull()
      .references(() => animal.id),
    /** Who is letting her go, and who is taking her on: a Venture's id, or nothing for the Farm. */
    fromVentureId: text("from_venture_id").references(() => venture.id),
    toVentureId: text("to_venture_id").references(() => venture.id),
    /** What she weighed when the price was struck, and the Weigh-in it was read from. */
    weightKg: numeric("weight_kg", { precision: 7, scale: 2 }).notNull(),
    weighInId: text("weigh_in_id").references(() => weighIn.id),
    /** Taka per kilogramme of live weight, as the Owner entered it that day. */
    rateMoneyPerKg: numeric("rate_money_per_kg", {
      precision: 10,
      scale: 2,
    }).notNull(),
    priceMoney: numericMoney("price_money").notNull(),
    /** Where the rate came from: the livestock market that morning, a buyer's offer, the last sale. */
    note: text("note").notNull(),
    soldOn: text("sold_on").notNull(),
    recordedBy: text("recorded_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("internal_sale_idx").on(table.farmId, table.animalId)]
);

/** How an Animal came to the Farm's Fattening side other than by Intake. */
export const JOINING_HOWS = ["crossed", "bought_from_venture"] as const;
export type JoiningHow = (typeof JOINING_HOWS)[number];

/**
 * An Animal coming to the Farm's own Fattening side other than by **Intake**: a calf bred here or a cow walked across
 * from Dairy, or a beast the Farm bought from a Venture by **Internal Sale** — the buy-back at wind-up among them. It
 * puts her in the **Season** of its Target Window from the day she joined, at its price.
 *
 * A crossing's price is the Owner's to set — her weight that day times a rate a kilo, with where the rate came from —
 * and null until then, which leaves her Season not yet a result. One bought from a Venture joins at the Internal
 * Sale's price. Priced again, the price is replaced; the trail keeps each.
 */
export const fatteningJoining = pgTable(
  "fattening_joining",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    animalId: text("animal_id")
      .notNull()
      .references(() => animal.id),
    /** The farm day she joined. */
    joinedOn: text("joined_on").notNull(),
    /** When, on the farm's clock: what her Season counts her money out from. */
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull(),
    how: text("how", { enum: JOINING_HOWS }).notNull(),
    /** The Move that walked her across; a Move taken back takes its joining with it. */
    moveId: text("move_id").references(() => animalMove.id, {
      onDelete: "cascade",
    }),
    internalSaleId: text("internal_sale_id").references(() => internalSale.id),
    targetWindowStart: text("target_window_start").notNull(),
    targetWindowEnd: text("target_window_end").notNull(),
    /** What she is being fed towards: the Farm Parameter's default, as an Intake's is. */
    targetWeightKg: numeric("target_weight_kg", {
      precision: 7,
      scale: 2,
    }).notNull(),
    /** Taka she joined at: null for a crossing the Owner has not priced yet. */
    priceMoney: numericMoney("price_money"),
    /** The reading the price was struck from, and what it said: where her gain here is measured from. */
    weighInId: text("weigh_in_id").references(() => weighIn.id),
    weightKg: numeric("weight_kg", { precision: 7, scale: 2 }),
    rateMoneyPerKg: numeric("rate_money_per_kg", { precision: 10, scale: 2 }),
    /** Where the rate came from. */
    note: text("note"),
    pricedBy: text("priced_by").references(() => user.id),
    pricedAt: timestamp("priced_at", { withTimezone: true }),
    recordedBy: text("recorded_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("fattening_joining_animal_idx").on(table.animalId, table.joinedAt),
    uniqueIndex("fattening_joining_move_uidx").on(table.moveId),
    uniqueIndex("fattening_joining_sale_uidx").on(table.internalSaleId),
  ]
);

/**
 * One weight from which the farm's **Market Price** is another: a low and a high a kilo for an Animal weighing this much
 * or more, up to the next one. Under the lightest, and where there are none, the price on the Farm itself stands. Set
 * with it, all of them together.
 */
export const marketPriceBand = pgTable(
  "market_price_band",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    fromKg: numeric("from_kg", { precision: 7, scale: 2 }).notNull(),
    lowMoneyPerKg: numericMoney("low_money_per_kg").notNull(),
    highMoneyPerKg: numericMoney("high_money_per_kg").notNull(),
  },
  (table) => [
    uniqueIndex("market_price_band_from_uidx").on(table.farmId, table.fromKg),
    check("market_price_band_from_kg_not_negative", sql`${table.fromKg} >= 0`),
    check(
      "market_price_band_low_money_per_kg_not_negative",
      sql`${table.lowMoneyPerKg} >= 0`
    ),
    check(
      "market_price_band_high_money_per_kg_not_negative",
      sql`${table.highMoneyPerKg} >= 0`
    ),
    check(
      "market_price_band_low_not_above_high",
      sql`${table.lowMoneyPerKg} <= ${table.highMoneyPerKg}`
    ),
  ]
);
