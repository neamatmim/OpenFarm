import type { SopContent } from "./sop";
import { standardPlaybook } from "./standard-playbook";

// Direct Entry (the Owner, 2026-12-06): a farm that runs on no procedure of the Playbook still writes what it fed, milked,
// gave and counted. Each record hangs off a Step Completion, so a form writes it through a Direct Procedure the app keeps
// for it — never shown in the Playbook and raising no work of its own — one piece of work raised and written at once.

/** The forms that write without the Playbook, each through a Direct Procedure of its own. */
export const DIRECT_KINDS = ["feeding"] as const;
export type DirectKind = (typeof DIRECT_KINDS)[number];

/** Which standard procedure a Direct Procedure takes its Steps from, and which of them: only those that write. */
const TAKEN_FROM: Record<DirectKind, { from: "feeding"; steps: string[] }> = {
  feeding: { from: "feeding", steps: ["feed"] },
};

/** What a Direct Procedure is called: apart from every standard, so it is never taken for one, nor clashes with one. */
const NAMES: Record<DirectKind, SopContent["name"]> = {
  feeding: { bn: "খাবার দেওয়া — সরাসরি লেখা", en: "Feeding — written directly" },
};

/**
 * What a Direct Procedure says: the standard's own writing Steps, so its record is the record the standard writes, with
 * no trigger — it raises nothing, the form raises each piece as it writes it — and once a day: a Pen's day's feed is one
 * entry, owed its whole day's Ration.
 */
export const directContent = (kind: DirectKind): SopContent => {
  const { from, steps } = TAKEN_FROM[kind];
  const standard = standardPlaybook()[from];
  return {
    ...standard,
    name: NAMES[kind],
    triggers: [],
    steps: standard.steps.filter((step) => steps.includes(step.id)),
  };
};
