import { offersTheFiveScores } from "./body-condition";
import type { CalfSex, CalvingLead } from "./breeding";
import { CALVING_RECORDERS, HEAT, SERVICE, isCalvingLead } from "./breeding";
import {
  campaignIntervalTriggerOf,
  campaignProductOf,
  mayHoldForSale,
  mayPassAsNotDue,
} from "./campaign-interval";
import { farmDayOf } from "./farm-clock";
import type { AnimalState, Side } from "./lifecycle";
import { LIVE_STATES } from "./lifecycle";
import type { ROLES, RoleName } from "./roles";
import type { StepShape } from "./step-shape";
import {
  CALVING_STEP,
  DLS_REPORT_STEP,
  LOT_NUMBER_STEP,
  PREGNANCY_CHECK_STEP,
  SERVICE_STEP,
  problemsAgainst,
} from "./step-shape";
import { MAX_GRACE_MINUTES } from "./work";

/** SOP content is authored in Bangla; English is optional and used for reports and a
 *  visiting Vet (i18n decision, ticket 02). */
export interface Bilingual {
  bn: string;
  en?: string;
}

/** 1.5 MB of image becomes 2,000,000 base64 characters. The one bound, shared by every
 *  place a photo can arrive: the single procedure, the batch, and the Animal's own photo. */
export const PHOTO_MAX_BYTES = 2_000_000;
/** What a photo's thumbnail may weigh, as base64: a 192px JPEG is a few kilobytes, so this is generous. */
export const THUMB_MAX_BYTES = 100_000;

/** What a photograph's file may weigh before a phone sends it: the most whose base64 still fits `PHOTO_MAX_BYTES`, as
 *  base64 writes three bytes as four characters. */
export const PHOTO_FILE_MAX_BYTES = (PHOTO_MAX_BYTES * 3) / 4;

export const EVIDENCE_TYPES = [
  "tick",
  "number",
  "choice",
  "photo",
  "note",
  "datetime",
] as const;
export type EvidenceType = (typeof EVIDENCE_TYPES)[number];

/** What an answer means to the farm beyond its words, for the few it reads back wherever a Step asks them: stable where
 *  the words are not, as a skip reason's meaning is. */
export const EVIDENCE_MEANINGS = ["body_condition"] as const;
export type EvidenceMeaning = (typeof EVIDENCE_MEANINGS)[number];

export interface Choice {
  value: string;
  label: Bilingual;
}

export interface Evidence {
  type: EvidenceType;
  required: boolean;
  /** What this answer is, said above it: a Step asking several things — a calving's ease and each calf, a service's
   *  straw and who gave it — would otherwise be a page of buttons and boxes nobody can tell apart. */
  label?: Bilingual;
  /** number: what the figure is measured in, and the range outside which to warn. */
  unit?: Bilingual;
  min?: number;
  max?: number;
  /** choice: what may be picked. */
  choices?: Choice[];
  /** What the farm reads this answer as, wherever the Step asks it: Body Condition, the Playbook's own slot. */
  means?: EvidenceMeaning;
}

/**
 * What a Step's answer in one slot is called, where it is one of the slot's choices: "গর্ভবতী", not `positive`. Nothing
 * for a figure, a tick, a word typed, or a Step this content no longer has.
 */
export const choiceSaid = (
  content: Pick<SopContent, "steps"> | undefined,
  stepId: string | undefined,
  slot: number,
  value: unknown
): Bilingual | null => {
  if (typeof value !== "string") {
    return null;
  }
  const step = content?.steps.find((one) => one.id === stepId);
  return (
    step?.evidence[slot]?.choices?.find((one) => one.value === value)?.label ??
    null
  );
};

/** Where a figure falls outside the range its Evidence warns at — "below 0", "above 40" — or nothing. */
export const outOfRangeOf = (
  evidence: Evidence | undefined,
  value: number
): string | null => {
  if (!evidence) {
    return null;
  }
  if (evidence.min !== undefined && value < evidence.min) {
    return `below ${evidence.min}`;
  }
  if (evidence.max !== undefined && value > evidence.max) {
    return `above ${evidence.max}`;
  }
  return null;
};

/**
 * The first figure in a Step's answer that its Evidence calls odd, if any — decided by the farm from the Step's own
 * range when the answer is written, and shown by the phone as a warning before it is: a warning to acknowledge at the
 * animal, never a refusal, since the cow is standing there and they can see her.
 */
export const outsideItsRange = (
  evidence: readonly Evidence[],
  /** The answer by slot: as the farm keeps it, or as a phone holds what is being typed. */
  values: Readonly<Record<number, unknown>>
): string | null => {
  for (const [index, item] of evidence.entries()) {
    const typed = values[index];
    const figure = typeof typed === "number" ? typed : Number(typed);
    const counted =
      item.type === "number" &&
      typed !== "" &&
      typed !== null &&
      typed !== undefined &&
      !Number.isNaN(figure);
    const outside = counted ? outOfRangeOf(item, figure) : null;
    if (outside) {
      return outside;
    }
  }
  return null;
};

/** What completing a Step writes into the farm's records, beyond the Evidence itself. The
 *  effect runs in the same transaction as the Completion and is idempotent on its id, so a
 *  replayed entry cannot double-count. */
export type StepEffect =
  /** The liters one cow gave this Milking Session. */
  | { kind: "milk_record" }
  /** The Session's bulk total, reconciled against the sum of the per-cow Bulk records. */
  | { kind: "bulk_total" }
  /** The Pen she was walked to, recorded as a Move by the work that walked her. */
  | { kind: "move" }
  /** What somebody saw of her on the round — off her feed, limping, bulling. */
  | { kind: "observation" }
  /** What this Pen was actually given, against what its Ration owed it. */
  | { kind: "feeding" }
  /**
   * One dose given, and the Withdrawal it earns. Two shapes, because a dose reaches an animal
   * two ways:
   *
   * - a dose of a Prescription: the work is about the one animal it names, and the
   *   Prescription says what she is given, so the Step names no product;
   * - a campaign over a Pen — a vaccination, a deworming — where the work is done animal by
   *   animal and it is this Version that says what every one of them gets.
   */
  | { kind: "treatment"; productId?: string }
  /** The letter to the Upazila Livestock Officer went, and under what reference. */
  | { kind: "dls_report" }
  /** What one animal weighed on the scale this round. */
  | { kind: "weigh_in" }
  /** She was served: how, by what sire, and by whom. The event the breeding chain counts from. */
  | { kind: "service" }
  /** What the Vet found: positive or negative, of the attempt the Service began. */
  | { kind: "pregnancy_check" }
  /** She was dried off: a milking cow is Dry from this Step. */
  | { kind: "dry_off" }
  /** He is out of Quarantine: Fattening from this Step, and walked to the Pen whose Ration's Weight Band suits him. */
  | { kind: "release" }
  /** A calf weaned: a Heifer from this Step, or walked across to the Fattening Pen the Step names (**Weaning**). */
  | { kind: "wean" }
  /** She calved: when, how it went, and each calf — her next Lactation, and a new animal per calf. */
  | { kind: "calving" }
  /** The store counted: what is really there of each Feed Item, and why it differs. */
  | { kind: "stock_count" }
  /** The medicine counted: how many doses of each product are really there, and why it differs. */
  | { kind: "medicine_count" }
  /** A Pen counted by the number standing in it, blind, and set against the animals the register puts there. */
  | { kind: "head_count" }
  /** The cash in the counter's own hand counted, blind, and set against what the farm says they hold. */
  | { kind: "cash_count" }
  /** The farm's DLS Registration renewed: the new expiry, and the renewed certificate's photo. */
  | { kind: "registration_renewal" }
  /** One of the farm's Licenses renewed — the one its work was raised for: the new expiry, and the renewed
   *  certificate's photo (ADR 0032). */
  | { kind: "license_renewal" }
  /** The Lot Number a vaccination Campaign was given from, asked once for the Pen. */
  | { kind: "lot_number" };

export const STEP_EFFECT_KINDS = [
  "milk_record",
  "bulk_total",
  "move",
  "observation",
  "feeding",
  "treatment",
  "dls_report",
  "weigh_in",
  "service",
  "pregnancy_check",
  "dry_off",
  "release",
  "wean",
  "calving",
  "stock_count",
  "medicine_count",
  "head_count",
  "cash_count",
  "registration_renewal",
  "license_renewal",
  "lot_number",
] as const;

/** What a skip reason means to the farm beyond its words, for the few the records have to act on. Stable where the
 *  words are not: the Owner may reword "Animal not found" next season, and the round must still open a Missing; a cow
 *  skipped at milking as unwell must still be seen to; and an animal passed on the round as well, with nothing to
 *  note, is offered in one tap — most of a round's animals are. */
export const SKIP_MEANINGS = [
  "not_found",
  "unwell",
  "nothing_to_note",
  "not_due",
  "held_for_sale",
] as const;
export type SkipMeaning = (typeof SKIP_MEANINGS)[number];

/** What a Version's own reason to skip may mean. Not due and held for her sale are the farm's own words' alone: the farm
 *  checks the animal before taking either, and a Version's reason carrying one — «ওষুধ শেষ» on a Prescription's dose,
 *  say — would be refused for every animal that did not fit it. */
const OWN_SKIP_MEANINGS = [
  "not_found",
  "unwell",
  "nothing_to_note",
] as const satisfies readonly SkipMeaning[];

const isOwnSkipMeaning = (
  means: SkipMeaning
): means is (typeof OWN_SKIP_MEANINGS)[number] =>
  (OWN_SKIP_MEANINGS as readonly SkipMeaning[]).includes(means);

/** Why an animal may be skipped, in the Owner's words, and what it means where the farm acts on it. */
export interface SkipReason extends Bilingual {
  means?: SkipMeaning;
}

/**
 * The farm's own word for a Step answered against the wrong animal or by a slip of the thumb, offered only when putting
 * an answer right and whatever the Version's own reasons are. Taking back a campaign dose tapped on the wrong cow had
 * only the Version's reasons to say it with — "Unwell — to be given later" — which said something false about her. It
 * means nothing the farm acts on: she was not given it, so what was owed is still owed, and nobody is sent to her.
 */
export const WRITTEN_BY_MISTAKE: SkipReason = {
  bn: "ভুল করে লেখা",
  en: "Written by mistake",
};

/**
 * The farm's own word for an animal whose part of work written up late the paper does not say (the Owner, 2026-12-06): a
 * cow's liters nobody wrote down, a dose the book does not tick. Offered only on work written up late, on a per-animal
 * Step or a dose, whatever the Version's own reasons. It means nothing the farm acts on beyond the Step's own skip: what
 * the paper does not say was done is not counted as done.
 */
export const NOT_IN_THE_PAPER: SkipReason = {
  bn: "খাতায় লেখা নেই",
  en: "Not in the paper",
};

/**
 * The farm's own word for an animal on a Campaign's walk whose last dose still covers her: passed, not dosed again, and
 * owed nothing later — unlike a dose put off, which is raised again for her alone. Offered on any Campaign's dose,
 * whatever the Version's own reasons, and refused by the farm for an animal whose dose has come.
 */
export const NOT_DUE_YET: SkipReason = {
  bn: "পাওনা নয় — আগেই দেওয়া",
  en: "Not due — dosed already",
  means: "not_due",
};

/**
 * The farm's own word for an animal Ready for Sale on a dose given one animal at a time — a Campaign's walk, or one of
 * his arrival doses: passed, not dosed, because the dose's withdrawal would hold up the sale she is ready for. Owed
 * still: held while she is ready, and raised again, due that day, if she goes back to Fattening. Offered whatever the
 * Version's own reasons, and refused by the farm for an animal not Ready for Sale.
 */
export const HELD_FOR_SALE: SkipReason = {
  bn: "বিক্রির জন্য প্রস্তুত — স্থগিত",
  en: "Ready for sale — held",
  means: "held_for_sale",
};

/** What the reason somebody skipped with means, read from the Step they skipped: nothing for a reason the farm does
 *  not act on, or a Step that was not skipped. Matched on the Bangla, because that is what a phone sends. */
export const meaningOfSkip = (
  step: Pick<Step, "skipReasons" | "repeatPerAnimal" | "effect">,
  skipReason: string | null | undefined,
  /** The Version the Step is in: what raises it says whether a dose may be held. */
  content: Pick<SopContent, "triggers">
): SkipMeaning | null => {
  if (!skipReason) {
    return null;
  }
  if (skipReason === NOT_DUE_YET.bn && mayPassAsNotDue(step)) {
    return "not_due";
  }
  if (skipReason === HELD_FOR_SALE.bn && mayHoldForSale(content, step)) {
    return "held_for_sale";
  }
  const means = step.skipReasons.find(
    (reason) => reason.bn === skipReason
  )?.means;
  // A Version published before the farm refused it may give its own reason a meaning only the farm's words carry.
  return means && isOwnSkipMeaning(means) ? means : null;
};

/** The reason a Step's animal is passed as well, with nothing to note, where the Step has one. */
export const nothingToNoteOf = (
  step: Pick<Step, "skipReasons">
): SkipReason | null =>
  step.skipReasons.find((reason) => reason.means === "nothing_to_note") ?? null;

export interface Step {
  id: string;
  text: Bilingual;
  /** Runs once per animal in the Instance's Pen — the milking SOP's per-cow block. */
  repeatPerAnimal: boolean;
  evidence: Evidence[];
  /** Why an animal may be skipped in a per-animal Step. */
  skipReasons: SkipReason[];
  effect?: StepEffect;
}

export const TRIGGER_KINDS = [
  "schedule",
  "event",
  "state",
  "prescription",
  "notifiable_disease",
  "before_calving",
  "registration_renewal",
  "license_renewal",
  "every_months",
] as const;
export type TriggerKind = (typeof TRIGGER_KINDS)[number];

/** A cow calved: her Calving was recorded. The cow herself, not her calf — a live calf is an arrival. */
export const CALVED = "calved";

/** Something the round saw of an animal that is not a Heat: work for the Manager, late in a day. */
export const UNWELL = "unwell";
/** Something the round saw that kills within hours — bloat, labored breathing: work for the Manager, late in an hour. */
export const UNWELL_URGENT = "unwell_urgent";

/**
 * Things that happen to an animal that the Playbook may hang work on. Only what the farm
 * actually records belongs here: a Trigger naming an event nobody writes is work that never
 * arrives, and the Owner would have no way of knowing. Service, Calving and Diagnosis join
 * the list in the tickets that record them.
 *
 * A Heat is the first of Breeding's: an Observation of estrus, and the work it raises falls due
 * in the farm's AI window rather than a whole number of days later. A Service is the second: the
 * work it raises — the Pregnancy Check — falls due the farm's number of days after the attempt's
 * first service, and once per attempt however many times she was served.
 *
 * A death is the one that raises work about an animal who is no longer on the farm — burying
 * her to the depth the rule names, and reporting her if what killed her is notifiable. That is
 * work precisely because she has gone.
 */
export const FARM_EVENTS = [
  "move",
  "arrival",
  "death",
  HEAT,
  SERVICE,
  UNWELL,
  UNWELL_URGENT,
  CALVED,
] as const;
export type FarmEvent = (typeof FARM_EVENTS)[number];

/**
 * The events whose work the farm times rather than the Trigger, and why: a Heat's in the AI window's
 * hours; a Service's the farm's days to a Pregnancy Check, set once for every check, so that a second
 * number on a Trigger would be a second answer to the same question.
 */
const FARM_TIMED_EVENTS: Partial<Record<FarmEvent, string>> = {
  [HEAT]: "a heat's work falls due in the farm's AI window, not days later",
  [SERVICE]:
    "a service's work falls due the farm's days to a pregnancy check after it, not a number set here",
};

/** How far ahead of the event or the State change work may be hung. */
export const MAX_TRIGGER_OFFSET_DAYS = 365;

/** The longest a Campaign may take to come round: two years, past which no vaccine or drench the farm gives is still
 *  counted on. */
export const MAX_CAMPAIGN_INTERVAL_MONTHS = 24;

export type Trigger =
  /** Fixed times of day, as "HH:MM" on the farm's clock — every day, or only on some days of the week (0 is
   *  Sunday), and on those only every other week for work done fortnightly, or only the first of them in the month
   *  for work done monthly — the first Friday. */
  | {
      kind: "schedule";
      times: string[];
      weekdays?: number[];
      everyOtherWeek?: boolean;
      firstOfTheMonth?: boolean;
      /** Only in these months of the year, one to twelve: the pre-monsoon vaccinations, the year's tests (the Owner,
       *  2026-12-06). Absent, every month. */
      months?: number[];
    }
  /** Something happened to an animal, optionally some days before the work is due. */
  | { kind: "event"; event: FarmEvent; offsetDays?: number }
  /** An animal reached a State — quarantine, dry, ready for sale — optionally some days
   *  before the work is due. Counted from when she reached it, so a cow who comes back to
   *  Milking next lactation is a new occasion and raises the work again. */
  | { kind: "state"; state: AnimalState; offsetDays?: number }
  /** A Vet wrote a Prescription: one Instance per dose, at the times the Vet set. Nothing
   *  else raises this work — not the clock, and nothing that happens to an animal — so the
   *  farm can have exactly one procedure for giving a dose and raise it only when a dose is
   *  actually owed. */
  | { kind: "prescription" }
  /** A Vet named a disease on the farm's notifiable list. Raised the moment the Diagnosis is
   *  recorded and due immediately, because the Act says the report goes without delay. */
  | { kind: "notifiable_disease" }
  /** Some days before an animal's Expected Calving — the farm's days for the lead named, so every
   *  cow is dried off and prepared the same number of days out. Counted backwards from a date the
   *  farm worked out, and moved with it when that date moves. */
  | { kind: "before_calving"; lead: CalvingLead }
  /** The farm's DLS Registration comes within the renewal lead of running out: the farm's Registration
   *  renewal lead, not a number here, so the queue and the work say "renew" on the same day. Raised once
   *  for each expiry. */
  | { kind: "registration_renewal" }
  /** One of the farm's Licenses comes within the same renewal lead of running out: raised once for each License and
   *  each expiry, on the Registration's machinery (ADR 0032). */
  | { kind: "license_renewal" }
  /** A Campaign's **Campaign Interval**: raised in each Pen holding an animal whose last dose of the Campaign's
   *  product is so many months behind her — or who has had none since she was first counted — once for that turn. */
  | { kind: "every_months"; months: number };

/** Which animals an SOP concerns. A schedule-triggered SOP raises one Instance per Pen
 *  holding at least one matching animal, and its per-animal Steps cover those animals.
 *  Absent means the whole herd. */
export interface AppliesTo {
  side?: Side;
  states?: AnimalState[];
  /** Only the cows and heifers, or only the bulls: a heifer calf's brucellosis vaccine (the Owner, 2026-12-06). */
  sex?: CalfSex;
}

export interface SopContent {
  name: Bilingual;
  purpose: Bilingual;
  triggers: Trigger[];
  appliesTo?: AppliesTo;
  /**
   * Work about the whole farm rather than about each Pen: raised once, in no Pen, while the farm has an animal it
   * concerns — the footbath and the visitor book, which are one each however many Pens stand full. Absent, the work
   * is raised for each Pen holding such an animal.
   */
  wholeFarm?: boolean;
  /** Who the Instance is assigned to, and who signs it off. */
  assignedRole: (typeof ROLES)[number];
  checkerRole: (typeof ROLES)[number] | null;
  /** Minutes after the due time before the Instance is Overdue. */
  graceMinutes: number;
  steps: Step[];
}

const TIME_PATTERN = /^(?<hour>[01]\d|2[0-3]):[0-5]\d$/u;

const missingBangla = (value: Bilingual | undefined, path: string): string[] =>
  value?.bn?.trim() ? [] : [`${path}.bn`];

/**
 * Every Bangla string an SOP needs before it can be published — Staff read Bangla, so a
 * Version with a gap in it would reach them untranslated. English is optional throughout.
 * Returns the paths that are missing, so the Owner is told exactly what to fill in.
 */
export const findMissingBangla = (content: SopContent): string[] => {
  const missing = [
    ...missingBangla(content.name, "name"),
    ...missingBangla(content.purpose, "purpose"),
  ];
  for (const [stepIndex, step] of content.steps.entries()) {
    const stepPath = `steps[${stepIndex}]`;
    missing.push(...missingBangla(step.text, `${stepPath}.text`));
    for (const [evidenceIndex, evidence] of step.evidence.entries()) {
      const evidencePath = `${stepPath}.evidence[${evidenceIndex}]`;
      if (evidence.type === "number") {
        missing.push(...missingBangla(evidence.unit, `${evidencePath}.unit`));
      }
      for (const [choiceIndex, choice] of (evidence.choices ?? []).entries()) {
        missing.push(
          ...missingBangla(
            choice.label,
            `${evidencePath}.choices[${choiceIndex}].label`
          )
        );
      }
    }
    for (const [reasonIndex, reason] of step.skipReasons.entries()) {
      missing.push(
        ...missingBangla(reason, `${stepPath}.skipReasons[${reasonIndex}]`)
      );
    }
  }
  return missing;
};

/** A Step that writes down one thing, once for the whole of what it is about: the shape says what it asks,
 *  and this says that asking it animal by animal is asking it over and over for one answer. */
const onceWithRequiredNoteProblems = (
  shape: StepShape,
  step: Step,
  path: string,
  once: string
): string[] => [
  ...problemsAgainst(shape, step, path),
  ...(step.repeatPerAnimal ? [`${path}.effect: ${once}`] : []),
];

/** What a Step that records delivering the letter has to ask for. The reference the office
 *  files it under is what the farm keeps, and it is written rather than counted — required,
 *  because a report that cannot be evidenced is a report that was not made. */
const reportStepProblems = (step: Step, path: string): string[] =>
  onceWithRequiredNoteProblems(
    DLS_REPORT_STEP,
    step,
    path,
    "one letter reports one animal, so this step runs once"
  );

/** The two shapes of a dose Step. A campaign goes round the Pen animal by animal and this
 *  Version says what each of them gets; a Prescription's dose is about the one animal it names,
 *  and the Prescription says what she gets. Anything between the two records a dose nobody can
 *  account for. */
const doseStepProblems = (
  step: Step,
  effect: { productId?: string },
  path: string
): string[] => {
  const problems: string[] = [];
  if (step.repeatPerAnimal && !effect.productId) {
    problems.push(
      `${path}.effect: a step that doses every animal in the pen has to say which product`
    );
  }
  if (effect.productId && !step.repeatPerAnimal) {
    problems.push(
      `${path}.effect: a dose of a prescription is the prescription's to name, not this step's`
    );
  }
  return problems;
};

/** A Service Step asks what SERVICE_STEP says it asks, and publishing is where that is settled. */
const serviceStepProblems = (step: Step, path: string): string[] =>
  problemsAgainst(SERVICE_STEP, step, path);

/**
 * A Pregnancy Check asks what PREGNANCY_CHECK_STEP says, and is not per animal: a check is of the attempt that
 * raised it, and that work is about one cow. A Vet walking a Pen could not say which of a cow's heats a
 * pregnancy dates from; the farm can.
 */
const pregnancyCheckStepProblems = (step: Step, path: string): string[] => [
  ...(step.repeatPerAnimal
    ? [
        `${path}: a pregnancy check is of one cow's service, not walked animal by animal`,
      ]
    : []),
  ...problemsAgainst(PREGNANCY_CHECK_STEP, step, path),
];

/**
 * A procedure recording a Pregnancy Check is the Vet's (roles matrix: Breeding — PD is `C R U` to the
 * Vet and read to everybody else), because whether she is carrying is a clinical finding. And it is
 * raised by a Service and by nothing else: the check is of the attempt that raised it, and work the
 * clock raised over a Pen would be a check of no service at all.
 */
const pregnancyCheckProcedureProblems = (content: SopContent): string[] => {
  if (!content.steps.some((step) => step.effect?.kind === "pregnancy_check")) {
    return [];
  }
  const problems: string[] = [];
  if (content.assignedRole !== "vet") {
    problems.push(
      "assignedRole: a procedure that records a pregnancy check is the Vet's"
    );
  }
  const raisedByAServiceAlone =
    content.triggers.length > 0 &&
    content.triggers.every(
      (trigger) => trigger.kind === "event" && trigger.event === SERVICE
    );
  if (!raisedByAServiceAlone) {
    problems.push(
      "triggers: a procedure that records a pregnancy check is raised by a service, and by nothing else"
    );
  }
  return problems;
};

/** A Calving Step asks what CALVING_STEP says it asks. */
const calvingStepProblems = (step: Step, path: string): string[] =>
  problemsAgainst(CALVING_STEP, step, path);

/**
 * A dry-off Step is walked cow by cow: which cow went Dry is the whole of what it records, so the
 * Step has to be about one.
 */
const dryOffStepProblems = (step: Step, path: string): string[] =>
  step.repeatPerAnimal
    ? []
    : [
        `${path}: drying off is done cow by cow, so the step is walked animal by animal`,
      ];

/** Released one at a time, as each finished his own Quarantine: the Step names the animal it lets out. */
const releaseStepProblems = (step: Step, path: string): string[] =>
  step.repeatPerAnimal
    ? []
    : [
        `${path}: an animal is released from quarantine one at a time, so the step is walked animal by animal`,
      ];

/** The choice on a wean Step that keeps a heifer calf on the Dairy side, a Heifer; every other choice is a Pen. */
export const STAYS_A_HEIFER = "stays_a_heifer";

/** A calf is weaned one at a time, and where she goes is a choice: a Heifer here, or a Fattening Pen. */
const weanStepProblems = (step: Step, path: string): string[] => [
  ...(step.repeatPerAnimal
    ? []
    : [
        `${path}: a calf is weaned one at a time, so the step is walked animal by animal`,
      ]),
  ...(step.evidence.some(
    (item) =>
      item.type === "choice" &&
      (item.choices ?? []).some((one) => one.value !== STAYS_A_HEIFER)
  )
    ? []
    : [
        `${path}.evidence: a weaning step names the fattening pen a weaned bull calf goes to`,
      ]),
];

/**
 * The store is counted once, whole: what is counted is every Feed Item the farm keeps, which come from
 * the farm and not from the Version, so this Step asks nothing of its own.
 */
const stockCountStepProblems = (step: Step, path: string): string[] =>
  step.repeatPerAnimal
    ? [`${path}.effect: the store is counted once, not once per animal`]
    : [];

/** The medicine store is counted once for the farm, as the feed store is: no animal is counted. */
const medicineCountStepProblems = (step: Step, path: string): string[] =>
  step.repeatPerAnimal
    ? [`${path}.effect: the medicine is counted once, not once per animal`]
    : [];

/** The Registration or a License is renewed once, for the farm: no animal is renewed. */
const renewalStepProblems = (step: Step, path: string): string[] =>
  step.repeatPerAnimal
    ? [`${path}.effect: a paper is renewed once, not once per animal`]
    : [];

/** What a Step that records a Campaign's Lot Number has to ask for: the number off the vial, written and
 *  required, once for the Pen — a Lot Number asked at every animal is the round the Owner decided not to make. */
const lotNumberStepProblems = (step: Step, path: string): string[] =>
  onceWithRequiredNoteProblems(
    LOT_NUMBER_STEP,
    step,
    path,
    "a Campaign's Lot Number is asked once, not once per animal"
  );

const SHAPED_STEPS: Partial<
  Record<StepEffect["kind"], (step: Step, path: string) => string[]>
> = {
  dls_report: reportStepProblems,
  service: serviceStepProblems,
  pregnancy_check: pregnancyCheckStepProblems,
  dry_off: dryOffStepProblems,
  release: releaseStepProblems,
  wean: weanStepProblems,
  calving: calvingStepProblems,
  stock_count: stockCountStepProblems,
  medicine_count: medicineCountStepProblems,
  registration_renewal: renewalStepProblems,
  license_renewal: renewalStepProblems,
  lot_number: lotNumberStepProblems,
};

/** The figures written animal by animal, and what a Step that asks for one once is told. */
const PER_ANIMAL_FIGURES: Partial<Record<StepEffect["kind"], string>> = {
  milk_record: "milk is recorded per animal",
  weigh_in: "an animal is weighed one at a time",
};

/** The figures written once for the Pen, and what a Step that asks for one per animal is told. */
const ONCE_FOR_THE_PEN_FIGURES: Partial<Record<StepEffect["kind"], string>> = {
  bulk_total: "the bulk total is recorded once for the session",
  head_count: "a Pen is counted once, not once per animal",
  cash_count: "the cash is counted once, not once per animal",
};

/** A Step that writes a farm record must be able to: it needs the figure it writes, and it
 *  must run at the level the record is kept at — liters are per cow, a tank reading is per
 *  Session. A Version that breaks this would raise work nobody can finish. */
const effectProblems = (step: Step, stepIndex: number): string[] => {
  const { effect } = step;
  if (!effect) {
    return [];
  }
  const path = `steps[${stepIndex}]`;
  const problems: string[] = [];
  if (effect.kind === "feeding") {
    // What was given is a figure per Feed Item, and the Items come from the Pen's Ration
    // rather than from the Version — so this Step declares no Evidence of its own beyond
    // whatever the Owner wants recorded alongside.
    if (step.repeatPerAnimal) {
      problems.push(`${path}.effect: a Pen is fed once, not once per animal`);
    }
    return problems;
  }
  // A letter, a service and a pregnancy check each record something other than a figure: their
  // shapes are their own.
  const shaped = SHAPED_STEPS[effect.kind];
  if (shaped) {
    return shaped(step, path);
  }
  if (effect.kind === "treatment") {
    return doseStepProblems(step, effect, path);
  }
  if (effect.kind === "move" || effect.kind === "observation") {
    // Both are a choice the person makes about one animal: which Pen she was walked to, or
    // what was seen of her. A Step that offers nothing to choose would silently do nothing.
    if (!step.evidence.some((item) => item.type === "choice")) {
      problems.push(
        effect.kind === "move"
          ? `${path}.evidence: this step moves an animal and offers no pen to move her to`
          : `${path}.evidence: this step records what was seen and offers nothing to choose`
      );
    }
    if (!step.repeatPerAnimal) {
      problems.push(
        effect.kind === "move"
          ? `${path}.effect: an animal is moved one at a time`
          : `${path}.effect: animals are looked at one at a time`
      );
    }
    return problems;
  }
  if (!step.evidence.some((item) => item.type === "number")) {
    problems.push(
      `${path}.evidence: this step records a figure and asks for none`
    );
  }
  const perAnimal = PER_ANIMAL_FIGURES[effect.kind];
  if (perAnimal && !step.repeatPerAnimal) {
    problems.push(`${path}.effect: ${perAnimal}`);
  }
  const once = ONCE_FOR_THE_PEN_FIGURES[effect.kind];
  if (once && step.repeatPerAnimal) {
    problems.push(`${path}.effect: ${once}`);
  }
  return problems;
};

/** Triggers that carry nothing an author can get wrong: a Prescription says when its own doses fall due, a
 *  notifiable Diagnosis is due the moment it is made, and a Registration's renewal opens by the farm's
 *  own renewal lead. */
const TIMED_BY_THEMSELVES = [
  "prescription",
  "notifiable_disease",
  "registration_renewal",
  "license_renewal",
] as const;

const isTimedByItself = (
  trigger: Trigger
): trigger is Extract<
  Trigger,
  { kind: (typeof TIMED_BY_THEMSELVES)[number] }
> => (TIMED_BY_THEMSELVES as readonly string[]).includes(trigger.kind);

/** What is wrong with the days a schedule names. */
const scheduleDayProblems = (
  trigger: {
    weekdays?: number[];
    everyOtherWeek?: boolean;
    firstOfTheMonth?: boolean;
    months?: number[];
  },
  at: string
): string[] => {
  const problems: string[] = [];
  for (const month of trigger.months ?? []) {
    if (!(Number.isInteger(month) && month >= 1 && month <= 12)) {
      problems.push(`${at}.months: "${month}" is not a month of the year`);
    }
  }
  for (const day of trigger.weekdays ?? []) {
    if (!(Number.isInteger(day) && day >= 0 && day <= 6)) {
      problems.push(`${at}.weekdays: "${day}" is not a day of the week`);
    }
  }
  if (trigger.everyOtherWeek && !trigger.weekdays?.length) {
    // Every other week of every day is not a rhythm anybody works to; it needs the day it falls on.
    problems.push(
      `${at}.everyOtherWeek: say which day of the week it falls on`
    );
  }
  if (trigger.firstOfTheMonth && !trigger.weekdays?.length) {
    // The first of what in the month: it needs the day of the week it falls on.
    problems.push(
      `${at}.firstOfTheMonth: say which day of the week it falls on`
    );
  }
  if (trigger.firstOfTheMonth && trigger.everyOtherWeek) {
    problems.push(
      `${at}.firstOfTheMonth: a monthly schedule is not also fortnightly`
    );
  }
  return problems;
};

/** What is wrong with a Campaign Interval's months: whole ones, from one to two years. */
const intervalMonthsProblems = (months: number, at: string): string[] =>
  Number.isInteger(months) &&
  months >= 1 &&
  months <= MAX_CAMPAIGN_INTERVAL_MONTHS
    ? []
    : [
        `${at}.months: a Campaign comes round in whole months, from one to twenty-four`,
      ];

/** What is wrong with one Trigger, in the Owner's terms rather than the parser's. */
const triggerProblems = (trigger: Trigger, index: number): string[] => {
  const problems: string[] = [];
  const at = `triggers[${index}]`;
  if (trigger.kind === "schedule") {
    if (trigger.times.length === 0) {
      problems.push(`${at}.times: a schedule needs at least one time`);
    }
    for (const time of trigger.times) {
      if (!TIME_PATTERN.test(time)) {
        problems.push(`${at}.times: "${time}" is not a time of day`);
      }
    }
    problems.push(...scheduleDayProblems(trigger, at));
    return problems;
  }
  if (isTimedByItself(trigger)) {
    return problems;
  }
  if (trigger.kind === "every_months") {
    return intervalMonthsProblems(trigger.months, at);
  }
  if (trigger.kind === "before_calving") {
    if (!isCalvingLead(trigger.lead)) {
      problems.push(
        `${at}.lead: "${trigger.lead}" is not a lead the farm keeps before a calving`
      );
    }
    return problems;
  }
  // An event or a State the farm does not record is work that would never arrive, and the
  // Owner would have no way of finding that out.
  if (trigger.kind === "event" && !FARM_EVENTS.includes(trigger.event)) {
    problems.push(
      `${at}.event: the farm does not record "${trigger.event}" happening`
    );
  }
  if (
    trigger.kind === "state" &&
    !(LIVE_STATES as readonly string[]).includes(trigger.state)
  ) {
    // Sold, Died and Culled are States too, but an animal that has left the farm is not one
    // anybody can do work about: the Trigger would publish and raise nothing, for ever.
    problems.push(
      `${at}.state: "${trigger.state}" is not a State an animal on the farm is in`
    );
  }
  const offset = trigger.offsetDays;
  // A Heat's and a Service's work are timed by the farm, not by the Trigger. A number of days here
  // would be quietly ignored — and a setting the Playbook accepts and then does not honor is how an
  // author comes to believe the farm does something it does not.
  const timedByTheFarm =
    trigger.kind === "event" ? FARM_TIMED_EVENTS[trigger.event] : undefined;
  if (timedByTheFarm && offset !== undefined) {
    problems.push(`${at}.offsetDays: ${timedByTheFarm}`);
  }
  if (offset !== undefined) {
    if (!Number.isInteger(offset) || offset < 0) {
      problems.push(`${at}.offsetDays: count whole days, from none upwards`);
    } else if (offset > MAX_TRIGGER_OFFSET_DAYS) {
      problems.push(
        `${at}.offsetDays: ${MAX_TRIGGER_OFFSET_DAYS} days is as far ahead as work may be hung`
      );
    }
  }
  return problems;
};

/**
 * Which Trigger raises its own work the moment an act happens, rather than waiting for the clock
 * or for something to happen to an animal. Both are raised inside the transaction that records
 * the act, which is why nothing in the scheduler goes looking for them.
 */
export const raisesItsOwnWork = (
  trigger: Trigger
): trigger is Extract<
  Trigger,
  { kind: "prescription" | "notifiable_disease" }
> => trigger.kind === "prescription" || trigger.kind === "notifiable_disease";

/** The triggers whose work stands on a record of its own, and is raised by it alone. */
const RAISED_BY_ITS_RECORD: ReadonlySet<string> = new Set([
  "prescription",
  "notifiable_disease",
  "registration_renewal",
  "license_renewal",
]);

/**
 * May somebody raise this procedure's work by hand, now? Not one a record raises: a dose belongs to one course, a report
 * to one Diagnosis, a renewal to the farm's Registration — raised by hand, each stood on nothing, and its only Step was
 * refused. The farm refuses by it, and the Playbook and Today offer "raise it now" by it, so neither offers what the
 * other refuses.
 */
export const mayRaiseByHand = (
  content: Pick<SopContent, "triggers">
): boolean =>
  !content.triggers.some((trigger) => RAISED_BY_ITS_RECORD.has(trigger.kind));

/**
 * The Triggers and the Step Effects that only make sense together, and what to say when one is
 * there without the other.
 *
 * Three of these now, which is why they are a table rather than three near-identical functions:
 * a procedure raised by an act that records nothing of that act is work whose point is lost, and
 * a Step that records an act nothing raises is a Step that can never find what it is recording.
 */
const PAIRS: {
  trigger: Trigger["kind"];
  effect: NonNullable<Step["effect"]>["kind"];
  /** True when this Step is the paired one — a dose Step naming a product is a campaign's, and
   *  campaigns are raised by the clock or by hand, not by a Prescription. */
  isPaired?: (step: Step) => boolean;
  missingStep: string;
  missingTrigger: string;
}[] = [
  {
    trigger: "prescription",
    effect: "treatment",
    isPaired: (step) =>
      step.effect?.kind === "treatment" && !step.effect.productId,
    missingStep:
      "steps: a prescription raises one dose at a time, and no step here records giving one",
    missingTrigger:
      "triggers: a step here gives a dose somebody prescribed, and nothing but a prescription raises one",
  },
  {
    trigger: "notifiable_disease",
    effect: "dls_report",
    missingStep:
      "steps: this report is raised by a notifiable diagnosis, and no step here records delivering it",
    missingTrigger:
      "triggers: a step here records a report delivered, and nothing but a notifiable diagnosis raises one",
  },
  // A License's renewal knows which License from the work it closes, and only a License coming due raises that work.
  {
    trigger: "license_renewal",
    effect: "license_renewal",
    missingStep:
      "steps: this work is raised by a License coming up for renewal, and no step here renews it",
    missingTrigger:
      "triggers: a step here renews a License, and nothing but a License coming up for renewal raises one",
  },
];

/** Work raised for a License renews that License, and the Registration's renews the Registration: one procedure renewing
 *  the other's paper, or raised by both, would move the wrong one. */
const renewsTheWrongPaper = (content: SopContent): string[] => {
  const raisedBy = (kind: Trigger["kind"]) =>
    content.triggers.some((trigger) => trigger.kind === kind);
  const forLicenses = raisedBy("license_renewal");
  return [
    ...(forLicenses && raisedBy("registration_renewal")
      ? ["triggers: a procedure renews the Registration or a License, not both"]
      : []),
    ...(forLicenses &&
    content.steps.some((step) => step.effect?.kind === "registration_renewal")
      ? [
          "steps: a License's renewal work renews that License, and a step here renews the Registration",
        ]
      : []),
  ];
};

const pairProblems = (content: SopContent): string[] => {
  const problems: string[] = [];
  for (const pair of PAIRS) {
    const raised = content.triggers.some(
      (trigger) => trigger.kind === pair.trigger
    );
    const recorded = content.steps.some((step) =>
      pair.isPaired ? pair.isPaired(step) : step.effect?.kind === pair.effect
    );
    if (raised && !recorded) {
      problems.push(pair.missingStep);
    }
    if (recorded && !raised) {
      problems.push(pair.missingTrigger);
    }
  }
  return problems;
};

/**
 * A procedure gives one dose, reports one disease, and asks a Campaign's Lot Number once. Two of any in one
 * Version would write over each other's record of what was done.
 */
const ONE_OF_EACH = {
  treatment:
    "steps: a procedure gives one dose, and this one gives more than one",
  dls_report:
    "steps: a procedure reports one disease, and this one reports more than one",
  lot_number:
    "steps: a Campaign asks for its Lot Number once, and this one asks more than once",
} as const;

const oneOfEachProblems = (content: SopContent): string[] =>
  Object.entries(ONE_OF_EACH).flatMap(([effect, problem]) =>
    content.steps.filter((step) => step.effect?.kind === effect).length > 1
      ? [problem]
      : []
  );

/**
 * A Lot Number is the Campaign's, asked before its first dose: after the doses, every vaccine dose would be refused
 * for want of it and the work could never be finished. A Step asking for one in a Version that doses nobody has
 * nothing to number.
 */
const lotNumberPlaceProblems = (content: SopContent): string[] => {
  const lotAt = content.steps.findIndex(
    (step) => step.effect?.kind === "lot_number"
  );
  if (lotAt === -1) {
    return [];
  }
  const doseAt = content.steps.findIndex(
    (step) => step.effect?.kind === "treatment" && step.effect.productId
  );
  if (doseAt === -1) {
    return [
      `steps[${lotAt}].effect: a Lot Number belongs to a Campaign, and this procedure doses no Pen`,
    ];
  }
  return lotAt < doseAt
    ? []
    : [
        `steps[${lotAt}].effect: the Campaign's Lot Number is asked before the doses it numbers`,
      ];
};

/**
 * The letter is the Manager's to take, with the Owner checking it (the farm's Playbook). A report
 * assigned to Barn Staff is a legal notice resting on whoever is nearest the shed.
 */
const reportRoleProblems = (content: SopContent): string[] => {
  const reports = content.steps.some(
    (step) => step.effect?.kind === "dls_report"
  );
  const carried =
    content.assignedRole === "manager" || content.assignedRole === "owner";
  return reports && !carried
    ? [
        "assignedRole: the report to DLS is the Manager's to take, or the Owner's",
      ]
    : [];
};

/**
 * The Steps only certain Roles may be assigned, because the work is completed by whoever it is assigned to
 * and the record it writes belongs to them:
 *
 * - a Service is the Manager's to record (roles matrix: Breeding — Service `C R U` to the Manager and to
 *   nobody else who records), or parentage goes to the wrong person the day the Version is published;
 * - a Stock Count is the Manager's (Feed stock, Purchases, Stock Count — Manager `C R U`, Barn Staff
 *   nothing), because the count moves what the farm's feed is worth; the medicine count likewise, as the Manager
 *   buys the medicine;
 * - a Cash Count is the hand's own that is counted — a Manager's, or the Owner's — and Barn Staff hold no cash;
 * - the Registration's renewal is the Owner's (the registration decision: SOP 26, assigned to the Owner);
 * - a Calving is recorded by Barn Staff as a Step, or by the Manager (Breeding — Calving `C R U` to the
 *   Manager and `C` to Staff as a Step); the Owner reads it, and the Vet records the check, not the birth.
 */
const WHOSE_STEPS: readonly {
  effect: StepEffect["kind"];
  roles: readonly string[];
  problem: string;
}[] = [
  {
    effect: "service",
    roles: ["manager"],
    problem: "a procedure that records a service is the Manager's",
  },
  {
    effect: "stock_count",
    roles: ["manager"],
    problem: "a procedure that counts the store is the Manager's",
  },
  {
    effect: "medicine_count",
    roles: ["manager"],
    problem: "a procedure that counts the medicine is the Manager's",
  },
  {
    effect: "cash_count",
    roles: ["manager", "owner"],
    problem: "a procedure that counts the cash is a Manager's or the Owner's",
  },
  {
    effect: "registration_renewal",
    roles: ["owner"],
    problem: "a procedure that renews the Registration is the Owner's",
  },
  {
    effect: "license_renewal",
    roles: ["owner"],
    problem: "a procedure that renews a License is the Owner's",
  },
  {
    effect: "calving",
    roles: CALVING_RECORDERS,
    problem:
      "a procedure that records a calving is Barn Staff's or the Manager's",
  },
];

/** The Step effects work about the whole farm may carry: nothing that needs a Pen or an animal — the Registration and
 *  the Licenses, and the store, which is one however many Pens stand full. */
const FARM_WORK_EFFECTS: ReadonlySet<StepEffect["kind"]> = new Set<
  StepEffect["kind"]
>([
  "registration_renewal",
  "license_renewal",
  "stock_count",
  "medicine_count",
  "cash_count",
]);

/** The Triggers that raise a paper's renewal: the Registration's, or one of the Licenses'. */
export const isRenewalTrigger = (trigger: Pick<Trigger, "kind">): boolean =>
  trigger.kind === "registration_renewal" || trigger.kind === "license_renewal";

/** Whether an SOP's work is about the whole farm rather than about a Pen: a paper's renewal, or work marked so — the
 *  footbath, the visitor book. */
export const isWholeFarmWork = (content: SopContent): boolean =>
  content.wholeFarm === true || content.triggers.some(isRenewalTrigger);

/**
 * Work about the whole farm is in no Pen and about no animal, so its Steps are walked once, and nothing in them may
 * write a Pen's record or an animal's. Marked so, it is raised by the clock or by the Registration, never by
 * something that happened to an animal in a Pen.
 */
const farmWorkProblems = (content: SopContent): string[] => {
  if (!isWholeFarmWork(content)) {
    return [];
  }
  const raisedInAPen = content.wholeFarm
    ? content.triggers.flatMap((trigger, index) =>
        trigger.kind === "schedule" || isRenewalTrigger(trigger)
          ? []
          : [
              `triggers[${index}]: work about the whole farm is raised by the clock, not by something that happened in a Pen`,
            ]
      )
    : [];
  return [
    ...raisedInAPen,
    ...content.steps.flatMap((step, index) => [
      ...(step.repeatPerAnimal
        ? [
            `steps[${index}]: work about the whole farm is about no animal, so the step is walked once`,
          ]
        : []),
      ...(step.effect && !FARM_WORK_EFFECTS.has(step.effect.kind)
        ? [
            `steps[${index}].effect: work about the whole farm is in no Pen, and cannot write a Pen's or an animal's record`,
          ]
        : []),
    ]),
  ];
};

/**
 * A Step is found by its id, and a choice by its value: two Steps with one id, and answering the first finished the work
 * without the second ever being asked; two choices with one value cannot be told apart.
 */
const sameIdProblems = (content: SopContent): string[] =>
  content.steps.flatMap((step, stepIndex) => [
    ...(content.steps.findIndex((one) => one.id === step.id) === stepIndex
      ? []
      : [
          `steps[${stepIndex}].id: "${step.id}" is already the id of an earlier step`,
        ]),
    ...step.evidence.flatMap((evidence, evidenceIndex) => {
      const values = (evidence.choices ?? []).map((choice) => choice.value);
      return new Set(values).size === values.length
        ? []
        : [
            `steps[${stepIndex}].evidence[${evidenceIndex}].choices: two choices share one value`,
          ];
    }),
  ]);

/**
 * A Campaign Interval is counted from each animal's last dose of the Campaign's product, so a procedure that comes round
 * by one must give that product to every animal it walks: with no dose to count from, it would come due for ever.
 */
const intervalProblems = (content: SopContent): string[] =>
  campaignIntervalTriggerOf(content) !== null &&
  campaignProductOf(content) === null
    ? [
        "triggers: a Campaign comes round by its last dose, and this procedure gives no dose of a product to every animal",
      ]
    : [];

/** The farm's own words for a skip, offered beside a Step's own and read before them. */
const FARM_SKIP_WORDS: ReadonlySet<string> = new Set([
  NOT_DUE_YET.bn,
  HELD_FOR_SALE.bn,
  WRITTEN_BY_MISTAKE.bn,
]);

/**
 * A Step's own reasons to skip are its own: worded as one of the farm's, a reason would be read as the farm's and offered
 * twice; meaning what only the farm's words mean, it would be refused for every animal the farm's check did not fit.
 */
const ownReasonProblems = (content: SopContent): string[] =>
  content.steps.flatMap((step, stepIndex) =>
    step.skipReasons.flatMap((reason, reasonIndex) => {
      const path = `steps[${stepIndex}].skipReasons[${reasonIndex}]`;
      return [
        ...(FARM_SKIP_WORDS.has(reason.bn.trim())
          ? [
              `${path}: these words are the farm's own reason, and a step's own is worded otherwise`,
            ]
          : []),
        ...(reason.means && !isOwnSkipMeaning(reason.means)
          ? [
              `${path}: a step's own reason may mean unwell, not found or nothing to note, and no more`,
            ]
          : []),
      ];
    })
  );

/** What is wrong with one answer a Step asks: a range that runs backwards, a choice with nothing to choose, Body
 *  Condition asked as anything but its five scores. */
const answerProblems = (evidence: Evidence, path: string): string[] => {
  const problems: string[] = [];
  if (
    evidence.type === "number" &&
    evidence.min !== undefined &&
    evidence.max !== undefined &&
    evidence.min > evidence.max
  ) {
    problems.push(`${path}: the range runs backwards`);
  }
  if (evidence.type === "choice" && (evidence.choices?.length ?? 0) === 0) {
    problems.push(`${path}.choices: a choice needs something to choose`);
  }
  if (evidence.means === "body_condition" && !offersTheFiveScores(evidence)) {
    problems.push(
      `${path}: body condition is asked as the five scores, one to five`
    );
  }
  return problems;
};

/** Structural problems that are not about language: an SOP with no steps, a malformed time,
 *  a number with no range, a choice with nothing to choose. */
export const findStructuralProblems = (content: SopContent): string[] => {
  const problems: string[] = [
    ...pairProblems(content),
    ...renewsTheWrongPaper(content),
    ...intervalProblems(content),
    ...oneOfEachProblems(content),
    ...lotNumberPlaceProblems(content),
    ...reportRoleProblems(content),
    ...sameIdProblems(content),
    ...ownReasonProblems(content),
  ];
  if (content.steps.length === 0) {
    problems.push("steps: an SOP needs at least one step");
  }
  // As the farm takes it: whole minutes, and never more than a day — the editor said Ready to 2000, and the farm
  // refused it with "look at each box".
  if (
    !Number.isInteger(content.graceMinutes) ||
    content.graceMinutes < 0 ||
    content.graceMinutes > MAX_GRACE_MINUTES
  ) {
    problems.push("graceMinutes: grace is whole minutes, at most a day");
  }
  // No Trigger is no longer work that never arrives: the Manager can raise a piece of work for
  // a Pen when the farm decides to do it, which is exactly how a campaign happens. A quarterly
  // deworming has no time of day, and giving it one would put it on the shed's list every
  // morning for ever.
  for (const [index, trigger] of content.triggers.entries()) {
    problems.push(...triggerProblems(trigger, index));
  }
  for (const [stepIndex, step] of content.steps.entries()) {
    if (step.evidence.length === 0) {
      problems.push(
        `steps[${stepIndex}].evidence: a step needs at least one kind of evidence`
      );
    }
    for (const [evidenceIndex, evidence] of step.evidence.entries()) {
      problems.push(
        ...answerProblems(
          evidence,
          `steps[${stepIndex}].evidence[${evidenceIndex}]`
        )
      );
    }
    problems.push(...effectProblems(step, stepIndex));
  }
  for (const rule of WHOSE_STEPS) {
    if (
      content.steps.some((step) => step.effect?.kind === rule.effect) &&
      !rule.roles.includes(content.assignedRole)
    ) {
      problems.push(`assignedRole: ${rule.problem}`);
    }
  }
  problems.push(
    ...pregnancyCheckProcedureProblems(content),
    ...farmWorkProblems(content)
  );
  return problems;
};

/**
 * Whether a Step writes the clinical record — a finding only a Vet may make, and so one the Vet's
 * correction window covers. A Pregnancy Check is; a dose given on a round is the farm's work, and
 * the Diagnosis and Prescription behind it are corrected where they are made.
 */
export const isClinicalStep = (step: Step): boolean =>
  step.effect?.kind === "pregnancy_check";

/**
 * Whether a Step writes the animal's health record — a clinical finding, or a dose given — and so falls under a Vet's
 * standing over their own health entries: a Vet who recorded a dose skipped can put it right, as the glossary gives
 * them, whoever else the farm's work is.
 */
export const isHealthStep = (step: Step): boolean =>
  isClinicalStep(step) || step.effect?.kind === "treatment";

/** Everything that stops a Version being published, in one list. */
export const findPublishBlockers = (content: SopContent): string[] => [
  ...findStructuralProblems(content),
  ...findMissingBangla(content).map((path) => `${path}: Bangla is required`),
];

/**
 * How many times a day this Playbook entry falls due — which is how often a Pen it feeds is
 * fed, and therefore what a day's Ration is divided by. Stated here and nowhere else: the
 * schedule that raises the work is the only honest answer to "how often".
 */
export const sessionsPerDayOf = (content: SopContent): number => {
  const times = content.triggers.flatMap((trigger) =>
    trigger.kind === "schedule" ? trigger.times : []
  );
  // Work raised by something that happened is fed as one session when it happens.
  return Math.max(times.length, 1);
};

const DAY_MS_FOR_WEEKS = 24 * 60 * 60 * 1000;
const DAYS_A_WEEK = 7;

/**
 * Whether a schedule falls on the farm day an instant is in. Every day unless it names days of the week; a schedule
 * kept every other week counts its weeks from a fixed Sunday, so a fortnight is the same fortnight whenever the
 * work was published; and one kept monthly falls on the first of its days in the month — the first seven days hold
 * exactly one of each.
 */
export const scheduleFallsOn = (
  trigger: {
    weekdays?: number[];
    everyOtherWeek?: boolean;
    firstOfTheMonth?: boolean;
    months?: number[];
  },
  at: Date
): boolean => {
  if (
    trigger.months?.length &&
    !trigger.months.includes(Number(farmDayOf(at).slice(5, 7)))
  ) {
    return false;
  }
  if (!trigger.weekdays?.length) {
    return true;
  }
  const midnight = Date.parse(`${farmDayOf(at)}T00:00:00Z`);
  const weekday = new Date(midnight).getUTCDay();
  if (!trigger.weekdays.includes(weekday)) {
    return false;
  }
  if (trigger.firstOfTheMonth) {
    return new Date(midnight).getUTCDate() <= DAYS_A_WEEK;
  }
  if (!trigger.everyOtherWeek) {
    return true;
  }
  // 1970-01-04 was a Sunday: weeks are counted from there.
  const week = Math.floor((midnight / DAY_MS_FOR_WEEKS - 3) / 7);
  return week % 2 === 0;
};

/** Does this SOP concern that animal? */
export const appliesToAnimal = (
  appliesTo: AppliesTo | undefined,
  animal: { side: Side; state: AnimalState; sex?: CalfSex }
): boolean => {
  if (!appliesTo) {
    return true;
  }
  if (appliesTo.side && appliesTo.side !== animal.side) {
    return false;
  }
  // Asked of an animal read without her sex, a procedure for one sex concerns nobody: never the wrong one.
  if (appliesTo.sex && appliesTo.sex !== animal.sex) {
    return false;
  }
  if (appliesTo.states && appliesTo.states.length > 0) {
    return appliesTo.states.includes(animal.state);
  }
  return true;
};

/** The Steps that stand between the Instance and being finished, in the order a phone should
 *  offer them: everything else first, then the closing Step — the bulk total — last. */
export const isClosingStep = (content: SopContent, step: Step): boolean =>
  !step.repeatPerAnimal &&
  content.steps.at(-1)?.id === step.id &&
  content.steps.length > 1;

/**
 * The Effects whose Step may be skipped though it is not done animal by animal.
 *
 * A dose, because the bottle is sometimes empty and the farm would rather be told so than have the
 * Step recorded as given. A service, because the farm serves some cows a second time in a heat and
 * not others, so the AI work carries a second service Step that "once was enough" has to pass.
 */
const EFFECTS_THAT_MAY_SKIP: ReadonlySet<StepEffect["kind"]> = new Set<
  StepEffect["kind"]
>(["treatment", "service"]);

/**
 * Whether a slot has an answer in it.
 *
 * Spaces are not an answer: a required note filled with nothing is a required note nobody filled in.
 */
const filledIn = (value: unknown): boolean => {
  if (typeof value === "string") {
    return value.trim() !== "";
  }
  return !(value === undefined || value === null);
};

/**
 * The required slots of a Step that still have no answer, by their place in its Evidence.
 *
 * Asked per slot and not by count: a Step with an optional note and a required number is not satisfied
 * by filling only the note. A photograph arrives as a Step photo of its own, so the Step is asked
 * whether it has one for that slot rather than looking in the answers.
 *
 * Said here because the farm refuses on it and the phone decides whether to offer the button on it, and
 * they had drifted: the phone asked whether a box was empty and the farm asked whether it was blank, so
 * a required note holding two spaces offered a button the farm would refuse.
 */
export const missingEvidence = (
  step: Pick<Step, "evidence">,
  answers: readonly unknown[],
  hasPhotoAt: (slot: number) => boolean
): number[] =>
  step.evidence
    .map((item, index) => ({ item, index }))
    .filter(
      ({ item, index }) =>
        item.required &&
        (item.type === "photo" ? !hasPhotoAt(index) : !filledIn(answers[index]))
    )
    .map(({ index }) => index);

/**
 * Whether a Step may be skipped with a reason.
 *
 * A Step done animal by animal may always skip the animal, because the animal is the thing being
 * skipped. A Step done once may still be skippable if its Effect says so.
 *
 * Said here rather than in the server, because both sides ask it and they disagreed: the server
 * allowed the Effect's skip and the phone drew its button on `repeatPerAnimal` alone, so the seeded
 * Playbook's dose Step — written with two skip reasons, ওষুধ শেষ among them — offered nobody on a
 * phone a way to say the medicine had run out.
 */
export const maySkip = (
  step: Pick<Step, "repeatPerAnimal" | "effect">
): boolean =>
  step.repeatPerAnimal ||
  (step.effect !== undefined && EFFECTS_THAT_MAY_SKIP.has(step.effect.kind));

/** A Step answered by doing it: a tick and nothing else — no figure, note, choice or photograph, nothing to skip it
 *  with, and nothing it writes beyond the tick. Its row is done in one tap, without a sheet to confirm on. */
export const isOneTap = (
  step: Pick<Step, "repeatPerAnimal" | "evidence" | "skipReasons" | "effect">
): boolean =>
  !step.repeatPerAnimal &&
  step.effect === undefined &&
  step.skipReasons.length === 0 &&
  step.evidence.every((item) => item.type === "tick");

/** One thing that is different between two Versions of an SOP, in the terms somebody who
 *  does the work would put it. Rendered by the reader's app in their own language. */
export type SopChange =
  | { kind: "step_added"; step: Bilingual }
  | { kind: "step_removed"; step: Bilingual }
  | { kind: "step_reworded"; step: Bilingual; was: Bilingual }
  | { kind: "step_evidence"; step: Bilingual }
  | { kind: "step_skip_reasons"; step: Bilingual }
  | { kind: "step_per_animal"; step: Bilingual; perAnimal: boolean }
  | { kind: "step_effect"; step: Bilingual }
  | { kind: "steps_reordered" }
  | { kind: "purpose_changed" }
  | { kind: "times_changed"; times: string[] }
  | { kind: "grace_changed"; minutes: number }
  | { kind: "who_changed"; role: RoleName }
  | { kind: "checker_changed"; role: RoleName | null }
  | { kind: "now_whole_farm" }
  | { kind: "now_per_pen" };

/** Everything about one piece of Evidence that a person would notice changing: not only
 *  what kind it is, but the unit it asks for, the range it calls odd, and what may be
 *  chosen — a move Step whose Pens changed is a changed Step. */
const evidenceShape = (step: Step): string =>
  step.evidence
    .map((item) =>
      [
        item.type,
        item.required ? "!" : "",
        item.unit?.bn ?? "",
        item.min ?? "",
        item.max ?? "",
        (item.choices ?? []).map((choice) => choice.value).join("|"),
      ].join(":")
    )
    .join(",");

const timesOf = (content: SopContent): string[] =>
  content.triggers.flatMap((trigger) =>
    trigger.kind === "schedule" ? trigger.times : []
  );

const sameWords = (a: Bilingual, b: Bilingual): boolean =>
  a.bn === b.bn && (a.en ?? "") === (b.en ?? "");

const skipShape = (step: Step): string =>
  step.skipReasons.map((reason) => reason.bn).join("|");

/** What is different about one Step that exists in both Versions. */
const stepChanges = (previous: Step, step: Step): SopChange[] => {
  const changes: SopChange[] = [];
  if (!sameWords(previous.text, step.text)) {
    changes.push({
      kind: "step_reworded",
      step: step.text,
      was: previous.text,
    });
  }
  if (evidenceShape(previous) !== evidenceShape(step)) {
    changes.push({ kind: "step_evidence", step: step.text });
  }
  if (skipShape(previous) !== skipShape(step)) {
    changes.push({ kind: "step_skip_reasons", step: step.text });
  }
  if (previous.repeatPerAnimal !== step.repeatPerAnimal) {
    changes.push({
      kind: "step_per_animal",
      step: step.text,
      perAnimal: step.repeatPerAnimal,
    });
  }
  if ((previous.effect?.kind ?? "") !== (step.effect?.kind ?? "")) {
    changes.push({ kind: "step_effect", step: step.text });
  }
  return changes;
};

/**
 * What is different between two Versions, for somebody about to do the work.
 *
 * Steps are matched by their id, so a reworded Step reads as a rewording rather than as one
 * Step gone and another arrived. Everything here is what a person would notice on the job —
 * a new Step, a Step that is gone, different words, something else to record, a different
 * order, a different time. Nothing about who published it or when: that is on the Card.
 *
 * An empty list means the Versions differ in ways nobody doing the work would see, and the
 * caller should say nothing rather than announce a change with nothing under it.
 */
export const describeChanges = (
  before: SopContent,
  after: SopContent
): SopChange[] => {
  const changes: SopChange[] = [];
  const was = new Map(before.steps.map((step) => [step.id, step]));
  const now = new Map(after.steps.map((step) => [step.id, step]));

  for (const step of after.steps) {
    const previous = was.get(step.id);
    if (previous) {
      changes.push(...stepChanges(previous, step));
    } else {
      changes.push({ kind: "step_added", step: step.text });
    }
  }
  for (const step of before.steps) {
    if (!now.has(step.id)) {
      changes.push({ kind: "step_removed", step: step.text });
    }
  }
  // The order Steps come in is the order they are done in, and the closing Step is the last
  // one — so moving them about changes the job even when every Step is the same.
  const kept = after.steps.filter((step) => was.has(step.id)).map((s) => s.id);
  const keptBefore = before.steps
    .filter((step) => now.has(step.id))
    .map((s) => s.id);
  if (kept.join(",") !== keptBefore.join(",")) {
    changes.push({ kind: "steps_reordered" });
  }

  if (!sameWords(before.purpose, after.purpose)) {
    changes.push({ kind: "purpose_changed" });
  }
  const wasTimes = timesOf(before);
  const nowTimes = timesOf(after);
  if (wasTimes.join(",") !== nowTimes.join(",")) {
    changes.push({ kind: "times_changed", times: nowTimes });
  }
  if (before.graceMinutes !== after.graceMinutes) {
    changes.push({ kind: "grace_changed", minutes: after.graceMinutes });
  }
  if (before.assignedRole !== after.assignedRole) {
    changes.push({ kind: "who_changed", role: after.assignedRole });
  }
  if (before.checkerRole !== after.checkerRole) {
    changes.push({ kind: "checker_changed", role: after.checkerRole });
  }
  // Once for the farm or once for each Pen is how many pieces of work arrive in a morning, which is a change anybody
  // doing the work would notice.
  if (Boolean(before.wholeFarm) !== Boolean(after.wholeFarm)) {
    changes.push({ kind: after.wholeFarm ? "now_whole_farm" : "now_per_pen" });
  }

  return changes;
};
