import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { applicationLink } from "./application";
import { user } from "./auth";
import { farm } from "./farm";
import { investor } from "./venture";

/** How somebody asked for what the farm holds on them to be erased: a signed letter, or a message from their own number. */
export const ERASURE_ASKED_HOW = ["letter", "message"] as const;
export type ErasureAskedHow = (typeof ERASURE_ASKED_HOW)[number];

/** How much went: everything about them, or everything but what the law has the farm keep — their Agreements and the money
 *  under them, with who they are. */
export const ERASURE_SCOPES = ["whole", "kept_by_law"] as const;
export type ErasureScope = (typeof ERASURE_SCOPES)[number];

/**
 * A **Data Erasure**: what the farm held on somebody erased because they asked (Personal Data Protection Act 2026 s.13;
 * ADR 0050). The farm's own record that it was asked and did it, which s.19 has it keep: whose, when and how they asked,
 * and how much went — and nothing of what was erased.
 */
export const dataErasure = pgTable(
  "data_erasure",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    /** Whose: an Investor, or somebody an Application Link was made for who never became one. */
    investorId: text("investor_id").references(() => investor.id),
    linkId: text("link_id").references(() => applicationLink.id),
    /** The farm day ("YYYY-MM-DD") they asked. */
    askedOn: text("asked_on").notNull(),
    askedHow: text("asked_how", { enum: ERASURE_ASKED_HOW }).notNull(),
    scope: text("scope", { enum: ERASURE_SCOPES }).notNull(),
    /** The farm day the rest has been kept long enough, where some of it is kept by law. */
    keptUntil: text("kept_until"),
    erasedBy: text("erased_by")
      .notNull()
      .references(() => user.id),
    erasedAt: timestamp("erased_at", { withTimezone: true }).notNull(),
    /** Whether the trail has been emptied of them for this one: once, by the database's own act and no other. */
    trailErased: boolean("trail_erased").notNull().default(false),
  },
  (table) => [
    check(
      "data_erasure_asked_how_known",
      sql`${table.askedHow} IN ('letter', 'message')`
    ),
    check(
      "data_erasure_scope_known",
      sql`${table.scope} IN ('whole', 'kept_by_law')`
    ),
    check(
      "data_erasure_of_one_person",
      sql`num_nonnulls(${table.investorId}, ${table.linkId}) = 1`
    ),
    check(
      "data_erasure_days",
      sql`${table.askedOn} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and ${table.keptUntil} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`
    ),
    check(
      "data_erasure_kept_until_a_day",
      sql`(${table.scope} = 'kept_by_law') = (${table.keptUntil} is not null)`
    ),
    index("data_erasure_farm_idx").on(table.farmId, table.erasedAt),
    index("data_erasure_investor_idx").on(table.investorId),
  ]
);
