import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { ROLES, farm } from "./farm";
import { animal } from "./herd";
import { stepCompletion } from "./instance";
import { observation } from "./observation";

/** How a cow is served. Its own copy, as the schema's other enums are: this package depends on
 *  nothing, and the domain keeps the rules that read it. */
export const SERVICE_METHODS = ["ai", "natural"] as const;
export const PREGNANCY_CHECK_RESULTS = ["positive", "negative"] as const;
export const CALVING_EASES = ["unassisted", "assisted", "vet"] as const;
export const REPEAT_BREEDER_DECISIONS = [
  "serve_again",
  "treat",
  "cull",
] as const;

/**
 * A cow served: how, by which sire, by whom, and in answer to which Heat.
 *
 * The event the rest of the breeding chain counts from — the Pregnancy Check falls due from it,
 * Expected Calving is worked out from it, and a run of failed ones makes a Repeat Breeder — so it
 * is exact about the instant, and it is recorded by the Step that did the work rather than typed
 * somewhere afterwards. Keyed on that Step Completion, so a phone replaying the entry or a Manager
 * correcting it replaces this Service rather than adding a second.
 */
export const service = pgTable(
  "service",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    animalId: text("animal_id")
      .notNull()
      .references(() => animal.id),
    completionId: text("completion_id")
      .notNull()
      .references(() => stepCompletion.id),
    method: text("method", { enum: SERVICE_METHODS }).notNull(),
    /** The straw's number, for AI. Null for a natural service. */
    sireStraw: text("sire_straw"),
    /** The farm's own bull, for a natural service. Null for AI. */
    sireAnimalId: text("sire_animal_id").references(() => animal.id),
    /** Who actually served her — a technician or a vet, rarely somebody with an account. */
    servedBy: text("served_by"),
    /** The Heat this service answered, when it was raised by one. How her page reads as a chain. */
    heatId: text("heat_id").references(() => observation.id),
    servedAt: timestamp("served_at", { withTimezone: true }).notNull(),
    recordedBy: text("recorded_by").references(() => user.id),
    /** The Role the Service belongs to — always the Manager's — kept on the record because the
     *  Step it came through may have run under another Role the same person holds. */
    recordedByRole: text("recorded_by_role", { enum: ROLES }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "service_recorded_by_role_known",
      sql`${table.recordedByRole} IN ('owner', 'manager', 'staff', 'vet')`
    ),
    uniqueIndex("service_completion_uidx").on(table.completionId),
    index("service_animal_idx").on(table.animalId, table.servedAt),
  ]
);

/**
 * What the Vet found when she was checked: whether the attempt a Service began has taken.
 *
 * Of the attempt, not of one service: a cow served twice in one heat is checked once, and the check
 * points at the first service, which is where Expected Calving counts from. Keyed on the Step
 * Completion, as the Service is, so a correction replaces the finding rather than adding a second.
 * A negative is kept, not cleared: a run of attempts that did not take is what makes a Repeat
 * Breeder.
 */
export const pregnancyCheck = pgTable(
  "pregnancy_check",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    animalId: text("animal_id")
      .notNull()
      .references(() => animal.id),
    completionId: text("completion_id")
      .notNull()
      .references(() => stepCompletion.id),
    /** The first service of the attempt checked. */
    serviceId: text("service_id")
      .notNull()
      .references(() => service.id),
    result: text("result", { enum: PREGNANCY_CHECK_RESULTS }).notNull(),
    checkedAt: timestamp("checked_at", { withTimezone: true }).notNull(),
    recordedBy: text("recorded_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("pregnancy_check_completion_uidx").on(table.completionId),
    index("pregnancy_check_animal_idx").on(table.animalId, table.checkedAt),
  ]
);

/**
 * She calved: when, how it went, and the service it came from.
 *
 * The calves are animals of their own, each pointing back at this row, so twins are one Calving with
 * two calves and a stillborn calf is on the record like any other. The Lactation it began is kept on
 * it, because her Lactation number moves on with the next calving and this one's must still read back.
 * Keyed on the Step Completion that recorded it, so a replay or a Correction replaces rather than adds.
 */
export const calving = pgTable(
  "calving",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    damId: text("dam_id")
      .notNull()
      .references(() => animal.id),
    completionId: text("completion_id")
      .notNull()
      .references(() => stepCompletion.id),
    calvedAt: timestamp("calved_at", { withTimezone: true }).notNull(),
    ease: text("ease", { enum: CALVING_EASES }).notNull(),
    /** The first service of the attempt she calved from, when this farm served her. */
    serviceId: text("service_id").references(() => service.id),
    lactationNumber: integer("lactation_number").notNull(),
    recordedBy: text("recorded_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("calving_completion_uidx").on(table.completionId),
    index("calving_dam_idx").on(table.damId, table.calvedAt),
  ]
);

/**
 * The day a cow was dried off: her Lactation ended there. Dry is her State, and the next calving overwrites it, so the
 * day is kept here — one to each Lactation — for how long she milked and how long she stood dry. Written when she goes
 * Dry from milk, by whatever said so; never typed. Carries when that Lactation began, as she had it on the day: one
 * begun by a change of State rather than a recorded Calving has no calving to read it from.
 */
export const dryOff = pgTable(
  "dry_off",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    animalId: text("animal_id")
      .notNull()
      .references(() => animal.id),
    lactationNumber: integer("lactation_number").notNull(),
    lactationStartedAt: timestamp("lactation_started_at", {
      withTimezone: true,
    }),
    driedAt: timestamp("dried_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("dry_off_lactation_uidx").on(
      table.animalId,
      table.lactationNumber
    ),
  ]
);

/**
 * A pregnancy lost before she calved, as the Vet recorded it: when, how far along, and what the Vet
 * made of it.
 *
 * It clears her Expected Calving, and it keeps what was expected and the service it came from, so
 * the record still says which pregnancy was lost after her page has moved on. The Vet's act, from the
 * Vet's own account.
 */
export const abortion = pgTable(
  "abortion",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    animalId: text("animal_id")
      .notNull()
      .references(() => animal.id),
    abortedAt: timestamp("aborted_at", { withTimezone: true }).notNull(),
    /** How far along she was, in months, as the Vet judged it. */
    stageMonths: integer("stage_months").notNull(),
    note: text("note").notNull(),
    /** The first service of the attempt lost, when this farm served her. */
    serviceId: text("service_id").references(() => service.id),
    /** When she had been expected to calve. */
    expectedCalvingAt: timestamp("expected_calving_at", {
      withTimezone: true,
    }).notNull(),
    recordedBy: text("recorded_by").references(() => user.id),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("abortion_animal_idx").on(table.animalId, table.abortedAt)]
);

/**
 * Somebody's answer to a Repeat Breeder: serve her again, treat her, or cull her — and why.
 *
 * Kept, every one, rather than overwritten: the farm raises her again when she fails again after an
 * answer, and whoever answers next should see what was decided last time. How many failures she had
 * when this was decided is what "failed again since" is measured against.
 */
export const repeatBreederAnswer = pgTable(
  "repeat_breeder_answer",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    animalId: text("animal_id")
      .notNull()
      .references(() => animal.id),
    decision: text("decision", { enum: REPEAT_BREEDER_DECISIONS }).notNull(),
    note: text("note").notNull(),
    failedAttempts: integer("failed_attempts").notNull(),
    answeredBy: text("answered_by").references(() => user.id),
    answeredByRole: text("answered_by_role", { enum: ROLES }).notNull(),
    answeredAt: timestamp("answered_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("repeat_breeder_answer_animal_idx").on(
      table.animalId,
      table.answeredAt
    ),
  ]
);

/** Where a weaned calf went: a Heifer on the Dairy side, or across to Fattening. */
export const WEANED_TO = ["dairy", "fattening"] as const;

/**
 * A calf weaned (**Weaning**): when, what she weighed, and where she went — a Heifer on the Dairy side, or a bull calf
 * walked across to Fattening, whose Days on Feed count from here. One per animal, because a calf is weaned once, and
 * keyed on the Step that did it, so a replay replaces rather than adds.
 */
export const weaning = pgTable(
  "weaning",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farm.id, { onDelete: "cascade" }),
    animalId: text("animal_id")
      .notNull()
      .references(() => animal.id),
    weanedAt: timestamp("weaned_at", { withTimezone: true }).notNull(),
    /** Her latest Weigh-in when she was weaned, or nothing where nobody had weighed her. */
    weightKg: numeric("weight_kg", { precision: 7, scale: 2 }),
    to: text("to", { enum: WEANED_TO }).notNull(),
    completionId: text("completion_id").references(() => stepCompletion.id, {
      onDelete: "set null",
    }),
    recordedBy: text("recorded_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex("weaning_animal_uidx").on(table.animalId),
    uniqueIndex("weaning_completion_uidx").on(table.completionId),
  ]
);
