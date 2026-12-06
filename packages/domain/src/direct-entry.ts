import type { SopContent } from "./sop";
import { raisesItsOwnWork } from "./sop";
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
      | "cashCount";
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
};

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
 * evening's Session; counted at the moment the count was made.
 */
export const directContent = (kind: DirectKind): SopContent => {
  const { from, steps } = TAKEN_FROM[kind];
  const standard = standardPlaybook()[from];
  return {
    ...standard,
    name: NAMES[kind],
    // Only what a record raises — a Prescription its doses — which raises nothing of itself.
    triggers: standard.triggers.filter(raisesItsOwnWork),
    steps: standard.steps.filter((step) => steps.includes(step.id)),
  };
};
