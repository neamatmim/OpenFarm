import type { SopContent, Step } from "./sop";
import { STAYS_A_HEIFER, raisesItsOwnWork } from "./sop";
import { standardPlaybook } from "./standard-playbook";

// Direct Entry (the Owner, 2026-12-06): a farm that runs on no procedure of the Playbook still writes what it fed, milked,
// gave and counted. Each record hangs off a Step Completion, so a form writes it through a Direct Procedure the app keeps
// for it — never shown in the Playbook and raising no work of its own — one piece of work raised and written at once.

/** The forms that write without the Playbook, each through a Direct Procedure of its own. */
export const DIRECT_KINDS = [
  "feeding",
  "milking",
  "dose",
  "stockCount",
  "medicineCount",
  "headCount",
  "cashCount",
  "service",
  "pregnancyCheck",
  "dryOff",
  "calving",
  "weaning",
  "dlsReport",
] as const;
export type DirectKind = (typeof DIRECT_KINDS)[number];

/** Which standard procedure a Direct Procedure takes its Steps from, and which of them: only those that write. */
const TAKEN_FROM: Record<
  DirectKind,
  {
    from:
      | "feeding"
      | "morningMilking"
      | "treatmentDose"
      | "stockCount"
      | "medicineCount"
      | "headCount"
      | "cashCount"
      | "insemination"
      | "pregnancyCheck"
      | "dryOff"
      | "calvingRecord"
      | "weaning"
      | "dlsReport";
    steps: string[];
  }
> = {
  feeding: { from: "feeding", steps: ["feed"] },
  // Each cow's liters and the tank's: the udder and the dip are done, but no record is kept of them.
  milking: { from: "morningMilking", steps: ["milk", "tank"] },
  // A prescribed dose, on a farm whose Playbook has no procedure a Prescription raises: the Vet's course is raised of it.
  dose: { from: "treatmentDose", steps: ["dose"] },
  // The farm's counts, each as its own standard counts: blind, and set beside what the farm thinks it holds.
  stockCount: { from: "stockCount", steps: ["count"] },
  medicineCount: { from: "medicineCount", steps: ["count"] },
  headCount: { from: "headCount", steps: ["count"] },
  cashCount: { from: "cashCount", steps: ["count"] },
  // Her breeding, opened about her from her page and recorded on the work's own page, as the Playbook's is.
  service: { from: "insemination", steps: ["serve"] },
  pregnancyCheck: { from: "pregnancyCheck", steps: ["check"] },
  dryOff: { from: "dryOff", steps: ["dry"] },
  calving: { from: "calvingRecord", steps: ["calved"] },
  // What she weighed, then where she goes: the starter's three days are not a record the farm keeps.
  weaning: { from: "weaning", steps: ["weigh", "wean"] },
  // The letter a notifiable Diagnosis owes the office, on a farm whose Playbook has no procedure for it: raised by the
  // Diagnosis, as a dose is by its Prescription.
  dlsReport: { from: "dlsReport", steps: ["deliver"] },
};

/** What a Direct Procedure is called: apart from every standard, so it is never taken for one, nor clashes with one. */
const NAMES: Record<DirectKind, SopContent["name"]> = {
  feeding: { bn: "খাবার দেওয়া — সরাসরি লেখা", en: "Feeding — written directly" },
  milking: { bn: "দোহন — সরাসরি লেখা", en: "Milking — written directly" },
  dose: { bn: "প্রেসক্রিপশনের ডোজ", en: "A prescribed dose" },
  stockCount: {
    bn: "গুদাম গণনা — সরাসরি লেখা",
    en: "Stock count — written directly",
  },
  medicineCount: {
    bn: "ওষুধ গণনা — সরাসরি লেখা",
    en: "Medicine count — written directly",
  },
  headCount: { bn: "মাথা গণনা — সরাসরি লেখা", en: "Head count — written directly" },
  cashCount: { bn: "নগদ গণনা — সরাসরি লেখা", en: "Cash count — written directly" },
  service: { bn: "পাল দেওয়া — সরাসরি লেখা", en: "Service — written directly" },
  pregnancyCheck: {
    bn: "গর্ভ পরীক্ষা — সরাসরি লেখা",
    en: "Pregnancy check — written directly",
  },
  dryOff: { bn: "দুধ বন্ধ — সরাসরি লেখা", en: "Dry-off — written directly" },
  calving: { bn: "প্রসব — সরাসরি লেখা", en: "Calving — written directly" },
  weaning: { bn: "দুধ ছাড়ানো — সরাসরি লেখা", en: "Weaning — written directly" },
  dlsReport: {
    bn: "রোগের খবর প্রাণিসম্পদ অফিসে",
    en: "A notifiable disease, to the Livestock Office",
  },
};

/** Her breeding, opened about one animal from her page: each a Direct Procedure of its own. */
export const DIRECT_BREEDING = [
  "service",
  "pregnancyCheck",
  "dryOff",
  "calving",
  "weaning",
] as const satisfies readonly DirectKind[];
export type DirectBreeding = (typeof DIRECT_BREEDING)[number];

/** The farm's Pens as a weaned calf may be walked into one: the standard names one; the farm's own form offers each. */
export interface WeaningPen {
  id: string;
  name: string;
}

/** The weaning Step with every Pen of the farm offered beside staying a heifer, where the standard offers its one. */
const weanedInto = (step: Step, pens: readonly WeaningPen[]): Step =>
  step.effect?.kind === "wean"
    ? {
        ...step,
        evidence: step.evidence.map((one) =>
          one.type === "choice"
            ? {
                ...one,
                choices: [
                  ...(one.choices ?? []).filter(
                    (choice) => choice.value === STAYS_A_HEIFER
                  ),
                  ...pens.map((pen) => ({
                    value: pen.id,
                    label: { bn: pen.name, en: pen.name },
                  })),
                ],
              }
            : one
        ),
      }
    : step;

/** The counts written directly: each at the moment it was counted, said by its day and its time. */
export const DIRECT_COUNTS = [
  "stockCount",
  "medicineCount",
  "headCount",
  "cashCount",
] as const satisfies readonly DirectKind[];
export type DirectCount = (typeof DIRECT_COUNTS)[number];

/** A Milking Session written directly: the morning's or the evening's, at the standard's own times. */
export const DIRECT_MILKINGS = { morning: "05:30", evening: "16:30" } as const;
export type DirectMilking = keyof typeof DIRECT_MILKINGS;

/**
 * What a Direct Procedure says: the standard's own writing Steps, so its record is the record the standard writes, with
 * no trigger of its own — it raises nothing; the form raises each piece as it writes it, and a Prescription its doses.
 * Fed once a day: a Pen's day's feed is one entry, owed its whole day's Ration; milked as the morning's or the
 * evening's Session; counted at the moment the count was made; her breeding opened about her alone, a weaned calf
 * walked into any Pen the farm keeps.
 */
export const directContent = (
  kind: DirectKind,
  farm: { pens?: readonly WeaningPen[] } = {}
): SopContent => {
  const { from, steps } = TAKEN_FROM[kind];
  const standard = standardPlaybook()[from];
  return {
    ...standard,
    name: NAMES[kind],
    // Only what a record raises — a Prescription its doses — which raises nothing of itself. A pregnancy check keeps its
    // service: the farm publishes no check that a service does not raise, and the one opened from her page is of her
    // latest. Nothing raises a Direct Procedure's work by its triggers — the farm's procedures in force leave it out.
    triggers:
      kind === "pregnancyCheck"
        ? standard.triggers
        : standard.triggers.filter(raisesItsOwnWork),
    steps: standard.steps
      .filter((step) => steps.includes(step.id))
      .map((step) => weanedInto(step, farm.pens ?? [])),
  };
};
