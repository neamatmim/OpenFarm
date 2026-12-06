import { sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { ROLES, farm } from "./farm";

/** The Playbook entry: a procedure the farm expects staff to follow. The Definition is the
 *  thing that persists; what it *says* lives in immutable Versions (ADR 0001). */
export const sopDefinition = pgTable(
  "sop_definition",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    /** The Version in force. Null only between creating a Definition and publishing its first. */
    currentVersionId: text("current_version_id").references(
      // A procedure and its Versions point at each other; the reference is only read once both are made.
      // oxlint-disable-next-line no-use-before-define
      (): AnyPgColumn => sopVersion.id
    ),
    /** Set when the Owner retires an SOP; history and past Instances stay. */
    retiredAt: timestamp("retired_at", { withTimezone: true }),
    /** When the Owner last brought it back from being retired: its work is raised afresh from then, and nothing that
     *  happened while it was retired is owed. */
    restoredAt: timestamp("restored_at", { withTimezone: true }),
    /** The standard procedure it was adopted from, where it was: what it is, whatever it has been renamed since — so
     *  the standard is not offered again, nor adopted twice to raise the same work twice. */
    standardKey: text("standard_key"),
    /** Where it is one of the farm's Direct Procedures, which of them: kept by the app, not the Owner, behind a form
     *  that writes a record without the Playbook — never shown in the Playbook, and raising no work of its own. */
    directKind: text("direct_kind"),
    createdBy: text("created_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("sop_definition_farm_idx").on(table.farmId),
    // One procedure in force for each standard: retired, its standard may be adopted again.
    uniqueIndex("sop_definition_standard_uidx")
      .on(table.farmId, table.standardKey)
      .where(
        sql`${table.standardKey} is not null and ${table.retiredAt} is null`
      ),
    // One Direct Procedure of each kind on a farm: two forms at once make it once.
    uniqueIndex("sop_definition_direct_uidx")
      .on(table.farmId, table.directKind)
      .where(sql`${table.directKind} is not null`),
  ]
);

/**
 * One published, immutable statement of an SOP. Rows are never updated: changing an SOP
 * publishes the next Version, and an Instance records the Version it started on, so the
 * farm can always show what procedure was in force on a given day (ADR 0001).
 */
export const sopVersion = pgTable(
  "sop_version",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    definitionId: text("definition_id")
      .notNull()
      .references(() => sopDefinition.id),
    /** 1, 2, 3 … within the Definition. */
    number: integer("number").notNull(),
    content: jsonb("content").notNull(),
    /** Why this Version exists — the Owner's note, or the Manager's proposal note. */
    note: text("note"),
    publishedBy: text("published_by").references(() => user.id),
    publishedByRole: text("published_by_role", { enum: ROLES }),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex("sop_version_number_uidx").on(table.definitionId, table.number),
  ]
);

export const PROPOSAL_STATUSES = ["pending", "approved", "rejected"] as const;

/** A Manager's suggested change, waiting for the Owner. Approving it publishes a Version. */
export const sopProposal = pgTable(
  "sop_proposal",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    definitionId: text("definition_id")
      .notNull()
      .references(() => sopDefinition.id),
    /** The Version this was drafted against, so the Owner can see what has moved since. */
    basedOnVersionId: text("based_on_version_id").references(
      () => sopVersion.id
    ),
    content: jsonb("content").notNull(),
    note: text("note"),
    status: text("status", { enum: PROPOSAL_STATUSES })
      .notNull()
      .default("pending"),
    proposedBy: text("proposed_by").references(() => user.id),
    proposedByRole: text("proposed_by_role", { enum: ROLES }),
    decidedBy: text("decided_by").references(() => user.id),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decisionNote: text("decision_note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("sop_proposal_status_idx").on(table.farmId, table.status)]
);

/**
 * That a person was taught one Version of one SOP, on a day, by somebody.
 *
 * Append-only: the farm records what was taught, not a flag saying somebody is trained. A
 * Version published afterwards does not untrain anybody, and training on the new one does
 * not erase what they were taught before — "who knew which procedure on any date" is a
 * question about the past, and the past does not change.
 */
export const sopTraining = pgTable(
  "sop_training",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    definitionId: text("definition_id")
      .notNull()
      .references(() => sopDefinition.id),
    versionId: text("version_id")
      .notNull()
      .references(() => sopVersion.id),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    trainedBy: text("trained_by").references(() => user.id),
    trainedByRole: text("trained_by_role", { enum: ROLES }),
    trainedAt: timestamp("trained_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("sop_training_person_idx").on(table.farmId, table.userId),
    /** Taught one Version once. Being taught it again changes nothing anybody can point
     *  at — what they were taught, and when they first were, is already written down. */
    uniqueIndex("sop_training_once_uidx").on(table.versionId, table.userId),
  ]
);
