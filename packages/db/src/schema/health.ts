import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { ROLES, farm } from "./farm";
import { animal } from "./herd";
import { sopInstance, stepCompletion } from "./instance";
import { observation } from "./observation";
import { sopDefinition } from "./sop";

/**
 * One product on the farm's Drug List, with the days its milk and its meat must be withheld.
 *
 * There is no national withdrawal table for cattle in Bangladesh: the days come off the
 * product's own label and the prescribing Vet's judgment, so this list is the only place
 * they exist — and it is the farm's evidence at slaughter, where the vet may ask for the
 * prescription and the withdrawal period of anything given in the last thirty days.
 *
 * The days may be blank, because a Manager buys a product on a day the Vet is not there and
 * the farm should write down what it owns. Blank means it cannot be prescribed: a treatment
 * that starts without a known Withdrawal is milk nobody can say is safe.
 */
export const drugProduct = pgTable(
  "drug_product",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    nameBn: text("name_bn").notNull(),
    nameEn: text("name_en"),
    /** Days after the last Treatment before her milk may go to Bulk again. */
    milkWithdrawalDays: integer("milk_withdrawal_days"),
    /** Days after the last Treatment before she may be sold for meat. */
    meatWithdrawalDays: integer("meat_withdrawal_days"),
    /** Who last said what the days are, and when. The days are evidence, so their author is. */
    daysSetBy: text("days_set_by").references(() => user.id),
    daysSetAt: timestamp("days_set_at", { withTimezone: true }),
    /** The Vet's word that this is a vaccine: its doses go on the vaccination register, and each carries the Lot
     *  Number it came from. */
    vaccine: boolean("vaccine").notNull().default(false),
    /** Retired, never removed: a Treatment given last March still names its product. */
    retiredAt: timestamp("retired_at", { withTimezone: true }),
    /** The doses on hand below which the store says it is running low, as a Feed Item's level does. Null for
     *  a product nobody has set one for. */
    lowStockAt: integer("low_stock_at"),
    addedBy: text("added_by").references(() => user.id),
    addedByRole: text("added_by_role", { enum: ROLES }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    // Its farm's rows are read by this unique index's own leading column; no second index on it.
    uniqueIndex("drug_product_name_uidx").on(table.farmId, table.nameBn),
  ]
);

/** How what the Vet concluded ended, in the Vet's word: she got better, or she did not. A death is read from her
 *  Mortality, not typed here. */
export const DIAGNOSIS_OUTCOMES = ["recovered", "not_recovered"] as const;

/**
 * The Vet's recorded conclusion about what an Animal has — **Vet only**, and never recorded
 * on their behalf: antibiotics require a registered practitioner's own prescription (BVC Act
 * 2019), so the act has to be theirs in the record as well as in law.
 *
 * It may answer an Observation, which is how the farm's health chain holds together: what the
 * round saw, what the Vet made of it, and what was done about it. It may also stand alone —
 * the Vet comes for something else and finds this.
 *
 * The disease is named in the Vet's own words. A Diagnosis of a Notifiable Disease must be
 * reported to DLS without delay; matching these words against the farm's notifiable list is
 * the report's own work, not this table's.
 */
export const diagnosis = pgTable(
  "diagnosis",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    animalId: text("animal_id")
      .notNull()
      .references(() => animal.id),
    /** The Observation it answers, when the Vet is answering the round. */
    observationId: text("observation_id").references(() => observation.id),
    /** What the Vet concluded she has, in their own words. The glossary's word for the
     *  thing itself is Disease; the record of concluding it is the Diagnosis. */
    disease: text("disease").notNull(),
    diseaseEn: text("disease_en"),
    /** What they found: the clinical detail behind the conclusion. */
    note: text("note"),
    /** The Vet. Not nullable: a Diagnosis with nobody's name on it is not a Diagnosis. */
    diagnosedBy: text("diagnosed_by")
      .notNull()
      .references(() => user.id),
    /** The farm's clock, not the phone's — the clinical record's own order. */
    diagnosedAt: timestamp("diagnosed_at", { withTimezone: true }).notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
    /** How it ended, when the Vet has said: nothing while she is still being seen to. */
    outcome: text("outcome", { enum: DIAGNOSIS_OUTCOMES }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    closedBy: text("closed_by").references(() => user.id),
  },
  (table) => [
    index("diagnosis_animal_idx").on(table.animalId, table.diagnosedAt),
    /** The herd health summary: everything diagnosed lately, whatever animal. */
    index("diagnosis_farm_idx").on(table.farmId, table.diagnosedAt),
    /** Which Observations the Vet has answered, and which are still waiting. */
    index("diagnosis_observation_idx").on(table.observationId),
  ]
);

/** How a dose goes in — the routes a Vet writes on a prescription. Said here as well as in
 *  the domain because this package does not depend on that one; keep the two in step. */
export const ROUTES = [
  "intramuscular",
  "intravenous",
  "subcutaneous",
  "oral",
  "intramammary",
  "topical",
] as const;

/**
 * The Vet's order for one Animal: drug, dose, route, frequency, duration — **Vet only**, and
 * only from a product whose withdrawal days are known, because a course that starts without
 * them is milk nobody can say is safe.
 *
 * It answers a Diagnosis: a course of antibiotics is given *for* something the Vet concluded,
 * and the animal's page reads the whole chain — what the round saw, what the Vet made of it,
 * what was ordered, and which doses were actually given.
 *
 * The farm turns it into work: one Treatment per dose, each on its own Instance of the
 * Treatment SOP, so a dose nobody gave is Overdue beside a milking nobody did.
 */
export const prescription = pgTable(
  "prescription",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    animalId: text("animal_id")
      .notNull()
      .references(() => animal.id),
    /** What it treats. A Prescription for nothing in particular is not one. */
    diagnosisId: text("diagnosis_id")
      .notNull()
      .references(() => diagnosis.id),
    productId: text("product_id")
      .notNull()
      .references(() => drugProduct.id),
    /** How much, in the Vet's own words — "১০ মিলি". Not a number: the unit is the
     *  product's, and a bare figure would be the farm guessing which. */
    dose: text("dose").notNull(),
    route: text("route", { enum: ROUTES }).notNull(),
    /** The times of day each dose falls due, on the farm's clock, and for how many days. */
    times: text("times").array().notNull(),
    days: integer("days").notNull(),
    prescribedBy: text("prescribed_by")
      .notNull()
      .references(() => user.id),
    prescribedAt: timestamp("prescribed_at", { withTimezone: true }).notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
    /** When a Vet gave the course up, who, and why. The doses still to give are called off; those given stand, and
     *  hold her as they did. Null for a course running or run its length. */
    stoppedAt: timestamp("stopped_at", { withTimezone: true }),
    stoppedBy: text("stopped_by").references(() => user.id),
    stoppedReason: text("stopped_reason"),
  },
  (table) => [
    index("prescription_animal_idx").on(table.animalId, table.prescribedAt),
    index("prescription_farm_idx").on(table.farmId, table.prescribedAt),
    index("prescription_diagnosis_idx").on(table.diagnosisId),
  ]
);

/**
 * One dose: what was owed, and — once somebody records giving it — who gave it and when.
 * **The last one given starts the Withdrawal**, so this is the row the farm's milk and meat
 * gates are answerable to.
 *
 * Three ways a dose reaches an animal, and one table, because a slaughter vet asking what she
 * has been given does not care which:
 *
 * - **a dose of a Prescription**: the row exists from the moment the Vet writes the course,
 *   because a dose the farm has not given yet is still a dose it owes — that is what makes a
 *   missed one visible as work nobody did;
 * - **a dose of a campaign**: a vaccination or a deworming over a Pen, where the row is
 *   written by the Step that gave it, animal by animal, and nothing was owed beforehand;
 * - **a dose not prescribed**: one the pharmacy or anybody else advised, written by the Owner
 *   or the Manager once it was given, with no work behind it — so her Withdrawal still stands.
 *
 * `givenAt` separates owed from given. A Correction that turns "gave it" back into "skipped"
 * clears it again — nothing is deleted, and the Instance is still there to say what was asked
 * for.
 */
export const treatment = pgTable(
  "treatment",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    /** The course this dose belongs to. Null for a campaign, which nobody prescribed. */
    prescriptionId: text("prescription_id").references(() => prescription.id),
    /** What was given. Kept here rather than read back through the Prescription: what went
     *  into the animal is the Treatment's own fact, and it is what the Withdrawal is worked
     *  out from. */
    productId: text("product_id")
      .notNull()
      .references(() => drugProduct.id),
    animalId: text("animal_id")
      .notNull()
      .references(() => animal.id),
    /** The work this dose was given under. Null for a dose not prescribed, which no work asked for. */
    instanceId: text("instance_id").references(() => sopInstance.id),
    /** Which dose of the course this is — 1 of 6 — so the farm can say where it got to. One
     *  for a campaign, which gives each animal a single dose. */
    number: integer("number").notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    /** The Step that recorded giving it. Null until somebody does. */
    completionId: text("completion_id").references(() => stepCompletion.id, {
      onDelete: "set null",
    }),
    givenBy: text("given_by").references(() => user.id),
    givenAt: timestamp("given_at", { withTimezone: true }),
    /** This dose's own Lot Number, when it came from a different vial than the rest of its Campaign. Null for a
     *  dose from the Campaign's Lot Number, which is read from the Campaign so a Correction to it reaches every
     *  dose. */
    lotNumber: text("lot_number"),
    /** For a dose not prescribed: who advised it and why, in the words of whoever recorded it. Null for the others,
     *  whose Prescription or Campaign says why. */
    advice: text("advice"),
    /** Given before she was written down here, as the paper says: it holds her as any dose does, and is news to nobody, out
     *  of no store and at no cost the farm's books carry. */
    beforeHerRecord: boolean("before_her_record").notNull().default(false),
    /** The days this dose holds her for: the product's own on the Drug List the day it was given, or the Vet's Default
     *  Withdrawal Days where the product had none. Kept on the dose, so days written afterwards lower nothing she was
     *  already given — the Vet frees an animal early by shortening her hold. Days raised on the Drug List reach back
     *  to the doses already given, which is the safe side (the Owner, 2026-10-06). Null for a dose not yet given. */
    milkWithdrawalDays: integer("milk_withdrawal_days"),
    meatWithdrawalDays: integer("meat_withdrawal_days"),
    /** When the farm learned this dose was given — when the entry saying so was applied, however long before it went
     *  in. A shortening covers the doses the Vet could have known of; one learned afterwards is new, and holds her on
     *  its own days. Null for a dose not yet given. */
    learnedAt: timestamp("learned_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    /** One dose per animal per piece of work: a Prescription's Instance is about one animal,
     *  and a campaign's covers the Pen one animal at a time. This is what keeps a dose from
     *  being recorded twice however often a phone sends it. */
    uniqueIndex("treatment_dose_uidx").on(table.instanceId, table.animalId),
    /** The withdrawal question: what has this animal been given, and when was the last one. */
    index("treatment_animal_idx").on(table.animalId, table.givenAt),
    index("treatment_prescription_idx").on(table.prescriptionId, table.number),
  ]
);

/**
 * The Lot Number a Campaign's Instance was vaccinated from, asked of the vaccinator once for the Pen rather than
 * at every animal (the Owner's decision, 2026-09-13). Every dose of the Campaign without a Lot Number of its own
 * came from it.
 *
 * Written by the Step that asks for it and rewritten by a Correction to that Step, so putting the Campaign's Lot
 * Number right puts every one of its doses right with it.
 */
export const campaignLotNumber = pgTable(
  "campaign_lot_number",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    instanceId: text("instance_id")
      .notNull()
      .references(() => sopInstance.id),
    lotNumber: text("lot_number").notNull(),
    completionId: text("completion_id")
      .notNull()
      .references(() => stepCompletion.id),
    recordedBy: text("recorded_by").references(() => user.id),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    /** One Lot Number to a Campaign: asked once. */
    uniqueIndex("campaign_lot_number_instance_uidx").on(table.instanceId),
  ]
);

/**
 * One disease the farm must report to DLS in writing without delay (Animal Disease Act 2005,
 * s.3).
 *
 * The farm's own list, not a table shipped with the software: the schedule of the Animal Disease
 * Rules could not be sourced, so what is reportable is what the Upazila Livestock Officer
 * confirms — and the note says who confirmed it and when, because that is the farm's answer to
 * "why did you report this one and not that one".
 *
 * Matched against a Diagnosis by the Vet's own words for the disease, which is why the list is
 * written in the same words the Vet writes.
 */
export const notifiableDisease = pgTable(
  "notifiable_disease",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    nameBn: text("name_bn").notNull(),
    nameEn: text("name_en"),
    /** The other names a Vet writes it by — "FMD", "খুরা রোগ" — each of which names it as well as its own. */
    otherNames: text("other_names").array().notNull().default([]),
    /** What the office said, and when. Evidence for the list itself. */
    note: text("note"),
    addedBy: text("added_by").references(() => user.id),
    addedByRole: text("added_by_role", { enum: ROLES }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    /** Taken off the list, never deleted: a report made last year was made against the list as
     *  it stood then. */
    retiredAt: timestamp("retired_at", { withTimezone: true }),
  },
  (table) => [
    // Its farm's rows are read by this unique index's own leading column; no second index on it.
    uniqueIndex("notifiable_disease_name_uidx").on(table.farmId, table.nameBn),
  ]
);

/**
 * The report of one notifiable Diagnosis to the Upazila Livestock Officer: the letter the farm
 * sent, when it was delivered, and the reference the office gave it back under.
 *
 * One row per Diagnosis, created with the work that reports it, so a letter owed and a letter
 * delivered are the same row in two states. A report that was sent and cannot be evidenced is a
 * report that was not sent — which is why the reference is required to finish the Step, and why
 * every export of the letter is an Audit Event of its own.
 */
export const dlsReport = pgTable(
  "dls_report",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    diagnosisId: text("diagnosis_id")
      .notNull()
      .references(() => diagnosis.id),
    /** The work raised to report it — null when the farm has published no report procedure.
     *  The report is owed to the office either way; an Instance is only how the farm remembers
     *  to do it, and a farm missing the procedure still has the letter to write. */
    instanceId: text("instance_id").references(() => sopInstance.id),
    /** The list entry that matched, so the farm can say which of its diseases this was
     *  reported as — the answer to "why did you report that one". */
    diseaseId: text("disease_id").references(() => notifiableDisease.id),
    /** When the letter reached the office, as the person who took it says. Null until it has. */
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    /** What the office filed it under. The farm's evidence that it went. */
    reference: text("reference"),
    completionId: text("completion_id").references(() => stepCompletion.id, {
      onDelete: "set null",
    }),
    deliveredBy: text("delivered_by").references(() => user.id),
    /** When a Correction to the Diagnosis left nothing to report — the disease it now names is
     *  not on the farm's list. Withdrawn, never deleted: a letter that went, went. */
    withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex("dls_report_diagnosis_uidx").on(table.diagnosisId),
    /** One report per piece of work, for the work that exists. */
    uniqueIndex("dls_report_instance_uidx")
      .on(table.instanceId)
      .where(sql`${table.instanceId} is not null`),
    index("dls_report_farm_idx").on(table.farmId, table.createdAt),
  ]
);

/**
 * A **Case**: one animal a visiting Vet has been called in for. Opened by the Owner or the Manager, it is what lets a
 * visiting Vet see her, diagnose her, prescribe for her and give her doses — and nothing else on the farm. Closed, it
 * stays: the trail of who looked after her, and when, is the farm's.
 */
export const vetCase = pgTable(
  "vet_case",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    animalId: text("animal_id")
      .notNull()
      .references(() => animal.id),
    vetId: text("vet_id")
      .notNull()
      .references(() => user.id),
    /** Why the vet was called, in the words of whoever called them. */
    reason: text("reason").notNull(),
    openedBy: text("opened_by")
      .notNull()
      .references(() => user.id),
    openedAt: timestamp("opened_at", { withTimezone: true }).notNull(),
    closedBy: text("closed_by").references(() => user.id),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (table) => [
    index("vet_case_vet_idx").on(table.farmId, table.vetId),
    index("vet_case_animal_idx").on(table.animalId),
    /** One open case per animal per vet: calling the same vet about the same cow twice is one case. */
    uniqueIndex("vet_case_open_uidx")
      .on(table.animalId, table.vetId)
      .where(sql`${table.closedAt} is null`),
  ]
);

/**
 * One product of the Drug List as the monthly medicine count found it, in doses: what the store was thought to hold at
 * that moment, what was really there, and — when they differ — why. The count wins: Stock on Hand reads the difference
 * as doses gone or found. Written by the Step that counted, keyed on its Completion and the product, so a corrected
 * count re-books its difference rather than adding another.
 */
export const medicineCount = pgTable(
  "medicine_count",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    drugProductId: text("drug_product_id")
      .notNull()
      .references(() => drugProduct.id),
    completionId: text("completion_id")
      .notNull()
      .references(() => stepCompletion.id),
    countedAt: timestamp("counted_at", { withTimezone: true }).notNull(),
    /** What the store was thought to hold just before this count, in doses. */
    expected: integer("expected").notNull(),
    counted: integer("counted").notNull(),
    /** Why what was counted is not what was expected. Null when they match. */
    reason: text("reason"),
    countedBy: text("counted_by").references(() => user.id),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex("medicine_count_line_uidx").on(
      table.completionId,
      table.drugProductId
    ),
    index("medicine_count_product_idx").on(
      table.farmId,
      table.drugProductId,
      table.countedAt
    ),
  ]
);

/**
 * An **Excused Dose**: the Vet's written reason, for one bull and one arrival dose, that it is not needed — the card from
 * the farm he came from, say. It is no longer owed, what was raised again for it is called off, and his Release may go
 * ahead. The Vet's alone; kept, never removed. One per animal per procedure.
 */
export const excusedDose = pgTable(
  "excused_dose",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    animalId: text("animal_id")
      .notNull()
      .references(() => animal.id),
    definitionId: text("definition_id")
      .notNull()
      .references(() => sopDefinition.id),
    reason: text("reason").notNull(),
    excusedBy: text("excused_by").references(() => user.id),
    excusedAt: timestamp("excused_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex("excused_dose_uidx").on(table.animalId, table.definitionId),
  ]
);
