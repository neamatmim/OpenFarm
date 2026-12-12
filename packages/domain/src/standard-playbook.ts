/**
 * The Standard Playbook: the SOPs OpenFarm offers a farm to start from. None of it is the farm's until the Owner
 * adopts one — reads it, names the farm's own Pen or product where it asks for one, and publishes it. Until then it
 * raises no work, because it is not in the database at all.
 */
import { BODY_CONDITION } from "./body-condition";
import { HEAT } from "./breeding";
import type { AnimalState } from "./lifecycle";
import type { Evidence, SopContent, Step } from "./sop";
import { CALVED, STAYS_A_HEIFER, UNWELL, UNWELL_URGENT } from "./sop";

const choice = (
  required: boolean,
  options: [value: string, bn: string, en: string][],
  /** What is being asked, said above the buttons. */
  label?: [bn: string, en: string]
): Evidence => ({
  type: "choice",
  required,
  ...(label ? { label: { bn: label[0], en: label[1] } } : {}),
  choices: options.map(([value, bn, en]) => ({ value, label: { bn, en } })),
});

const liters = (max: number): Evidence => ({
  type: "number",
  required: true,
  unit: { bn: "লিটার", en: "liters" },
  min: 0,
  max,
});

const milkingSession = (time: string, bn: string, en: string): SopContent => ({
  name: { bn, en },
  purpose: {
    bn: "প্রতিটি গাভীর দুধ মেপে লিখুন, তারপর ট্যাংকের মোট",
    en: "Measure and record each cow's milk, then the tank total",
  },
  triggers: [{ kind: "schedule", times: [time] }],
  appliesTo: { side: "dairy", states: ["milking"] },
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 90,
  steps: [
    {
      id: "udder",
      text: {
        bn: "ওলান ধুয়ে শুকিয়ে নিন, প্রথম তিন ধারা ফেলে দিন",
        en: "Wash and dry the udder, strip the first three squirts",
      },
      repeatPerAnimal: false,
      evidence: [{ type: "tick", required: true }],
      skipReasons: [],
    },
    {
      id: "milk",
      text: { bn: "গাভীর দুধ দোহন করে মাপুন", en: "Milk the cow and measure it" },
      repeatPerAnimal: true,
      evidence: [liters(40)],
      skipReasons: [
        // Means she is unwell: an Observation of her, and so the Manager's work to see to her.
        { bn: "অসুস্থ", en: "Unwell", means: "unwell" },
        { bn: "লাথি মারছে, দোহন করা যায়নি", en: "Kicking, could not be milked" },
      ],
      effect: { kind: "milk_record" },
    },
    // A teat dipped after milking closes it to the germs of the floor and the next cow's hands: the cheapest guard
    // against mastitis there is (DLS GLPP 2023, the Owner 2026-12-06).
    {
      id: "dip",
      text: {
        bn: "প্রতিটি গাভীর দোহনের পর চার বাঁট টিট-ডিপ দ্রবণে ডোবান",
        en: "Dip all four teats of each cow in teat dip after milking",
      },
      repeatPerAnimal: false,
      evidence: [{ type: "tick", required: true }],
      skipReasons: [],
    },
    {
      id: "tank",
      text: { bn: "বাল্ক ট্যাংকে মোট দুধ", en: "Total into the bulk tank" },
      repeatPerAnimal: false,
      evidence: [liters(2000)],
      skipReasons: [],
      effect: { kind: "bulk_total" },
    },
  ],
});

const feeding = (): SopContent => ({
  name: { bn: "খাবার দেওয়া", en: "Feeding" },
  purpose: {
    bn: "পেনের রেশন অনুযায়ী খাবার দিন, আর আগের বেলার বেঁচে যাওয়া খাবার লিখুন",
    en: "Feed the pen its ration and record what was left from the last feed",
  },
  triggers: [{ kind: "schedule", times: ["07:00", "17:30"] }],
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 120,
  steps: [
    // The trough cleared of the last feed before the next goes in (DLS GLPP 2023): what was left is written with the
    // feed, and stale feed left under fresh is feed that spoils.
    {
      id: "clear",
      text: {
        bn: "আগের বেলার পড়ে থাকা খাবার সরিয়ে পাত্র পরিষ্কার করুন",
        en: "Clear the last feed's leftovers and clean the trough",
      },
      repeatPerAnimal: false,
      evidence: [{ type: "tick", required: true }],
      skipReasons: [],
    },
    {
      id: "feed",
      text: { bn: "রেশন অনুযায়ী খাবার দিন", en: "Feed to the ration" },
      repeatPerAnimal: false,
      evidence: [{ type: "tick", required: true }],
      skipReasons: [],
      effect: { kind: "feeding" },
    },
    {
      id: "water",
      text: {
        bn: "পানির পাত্র পরিষ্কার করে ভরে দিন",
        en: "Clean and fill the water troughs",
      },
      repeatPerAnimal: false,
      evidence: [{ type: "tick", required: true }],
      skipReasons: [],
    },
    // Bangladesh summers: wet the back, never the head (DLS GLPP 2023 §14.1.7). Asked every feed — there is no season
    // a trigger can name — and answered either way.
    {
      id: "cool",
      text: {
        bn: "গরমের দিনে পিঠে পানি ছিটিয়ে দিন — মাথায় নয়",
        en: "On a hot day, wet their backs — never the head",
      },
      repeatPerAnimal: false,
      // Said either way, so a winter's feed does not read as backs wetted.
      evidence: [
        choice(true, [
          ["wetted", "পিঠে পানি দেওয়া হয়েছে", "Backs wetted"],
          ["not_hot", "আজ গরম নয়", "Not hot today"],
        ]),
      ],
      skipReasons: [],
    },
  ],
});

/** What the round may see of an animal worth writing down. `heat` is the one the breeding chain listens for. */
export const ROUND_WORDS = {
  heat: HEAT,
  lame: "lame",
  offFeed: "off_feed",
  mastitis: "mastitis",
  cough: "cough",
  bloat: "bloat",
  diarrhea: "diarrhea",
  breathing: "breathing",
  sores: "mouth_foot_sores",
  // A calf's own: not sucking, and a navel gone bad — the two the first weeks turn on (docs/research/newborn-calf-care.md
  // §2, §4).
  notSuckling: "not_suckling",
  navel: "navel_swollen",
  // Not offered on the round: what a milker says of a cow skipped as unwell, not knowing why.
  unwell: "unwell",
  // A cow's first days after calving: down and unable to rise is milk fever until the Vet says otherwise, and an
  // afterbirth not passed twelve hours on needs the Vet (Merck).
  downCow: "down_cow",
  afterbirth: "afterbirth_retained",
  // What the month's mastitis test and the year's blood and skin tests find (the Owner, 2026-12-06): each is work for
  // the Manager and the Vet, as anything the round sees is.
  hiddenMastitis: "mastitis_cmt",
  brucellosis: "brucellosis_positive",
  tuberculosis: "tuberculosis_positive",
} as const;

/** What the round may see that cannot wait for tomorrow: bloat and labored breathing kill within hours, a cow down
 *  after calving is milk fever until the Vet says otherwise, and a retained afterbirth needs the Vet (Merck). */
export const URGENT_ROUND_WORDS: readonly string[] = [
  ROUND_WORDS.bloat,
  ROUND_WORDS.breathing,
  ROUND_WORDS.downCow,
  ROUND_WORDS.afterbirth,
];

/** What each urgent word says, in both languages, as the round and the after-calving check offer it: what a notice
 *  of the urgent work names, read in either language although the Observation keeps only the Bangla. */
export const URGENT_SIGHT_WORDS: Readonly<
  Record<string, { bn: string; en: string }>
> = {
  [ROUND_WORDS.bloat]: { bn: "পেট ফাঁপা", en: "Bloated" },
  [ROUND_WORDS.breathing]: { bn: "শ্বাসকষ্ট", en: "Labored breathing" },
  [ROUND_WORDS.downCow]: {
    bn: "বসে আছে, উঠতে পারছে না",
    en: "Down, cannot rise",
  },
  [ROUND_WORDS.afterbirth]: {
    bn: "ফুল পড়েনি (১২ ঘণ্টা পেরিয়ে)",
    en: "Afterbirth not passed after 12 hours",
  },
};

/** One urgent word as a choice offers it: the value and its words, from the one table. */
const urgentChoice = (word: string): [string, string, string] => {
  const said = URGENT_SIGHT_WORDS[word];
  return [word, said?.bn ?? word, said?.en ?? word];
};

/**
 * What an Observation raises: a Heat raises the breeding chain's work and nothing here; anything else the round saw is
 * work for the Manager — the urgent words on an hour's clock, the rest on a day's.
 */
export const eventOfObservation = (
  saw: string
): typeof UNWELL | typeof UNWELL_URGENT | null => {
  if (saw === HEAT) {
    return null;
  }
  return URGENT_ROUND_WORDS.includes(saw) ? UNWELL_URGENT : UNWELL;
};

/** Whether what was seen asks for somebody to look at her health: anything but a heat, which is the breeding work's.
 *  The one rule the Manager's unwell work and the "Vet asked" mark on "Giving less" both read. */
export const asksAfterHerHealth = (saw: string): boolean =>
  eventOfObservation(saw) !== null;

const healthRound = (): SopContent => ({
  name: { bn: "স্বাস্থ্য ও গরম পর্যবেক্ষণ", en: "Health and heat round" },
  purpose: {
    bn: "প্রতিদিন প্রতিটি পশু দেখে যা চোখে পড়ে লিখুন — গরম, খোঁড়ানো, খাবারে অরুচি, পেট ফাঁপা, পাতলা পায়খানা, শ্বাসকষ্ট",
    en: "Look at every animal every day and write down what you see — heat, lameness, off feed, bloat, scours, labored breathing",
  },
  // Every morning (DLS GLPP 2023: monitor every animal daily). Pneumonia comes in the first fortnight after a bull is
  // bought, and grain overload within a day of it (Merck) — a round walked when somebody remembers finds both late.
  triggers: [{ kind: "schedule", times: ["08:00"] }],
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 180,
  steps: [
    {
      id: "look",
      text: { bn: "পশুটিকে ভালো করে দেখুন", en: "Look the animal over" },
      repeatPerAnimal: true,
      evidence: [
        choice(true, [
          [ROUND_WORDS.heat, "গরম হয়েছে", "In heat"],
          [ROUND_WORDS.lame, "খোঁড়াচ্ছে", "Lame"],
          [ROUND_WORDS.offFeed, "খাবারে অরুচি", "Off feed"],
          [ROUND_WORDS.mastitis, "ওলান ফোলা/শক্ত", "Swollen or hard udder"],
          [ROUND_WORDS.cough, "কাশি", "Coughing"],
          urgentChoice(ROUND_WORDS.bloat),
          [ROUND_WORDS.diarrhea, "পাতলা পায়খানা", "Scours"],
          urgentChoice(ROUND_WORDS.breathing),
          [ROUND_WORDS.sores, "মুখে বা ক্ষুরে ঘা", "Sores on mouth or feet"],
          [ROUND_WORDS.notSuckling, "বাছুর দুধ টানছে না", "Calf not suckling"],
          [ROUND_WORDS.navel, "নাভি ফোলা বা পুঁজ", "Navel swollen or discharging"],
        ]),
      ],
      // A well animal is passed with nothing written against her: the round's record is what was worth seeing,
      // and what the Vet reads is only that.
      skipReasons: [
        {
          bn: "সুস্থ — চোখে পড়ার মতো কিছু নেই",
          en: "Well — nothing to note",
          means: "nothing_to_note",
        },
        // Means she may be gone: the farm opens a Missing and tells the Owner and the Manager.
        { bn: "পশু পাওয়া যায়নি", en: "Animal not found", means: "not_found" },
      ],
      effect: { kind: "observation" },
    },
  ],
});

const serviceEvidence: Evidence[] = [
  choice(
    true,
    [
      ["ai", "কৃত্রিম প্রজনন", "Artificial insemination"],
      ["natural", "ষাঁড় দিয়ে", "Natural service"],
    ],
    ["কীভাবে পাল দেওয়া হলো", "How she was served"]
  ),
  {
    type: "note",
    required: true,
    label: { bn: "স্ট্র নম্বর, বা কোন ষাঁড়", en: "Straw number, or which bull" },
  },
  {
    type: "note",
    required: false,
    label: { bn: "কে দিলেন (টেকনিশিয়ান)", en: "Who served her (technician)" },
  },
  {
    type: "datetime",
    required: true,
    label: { bn: "কখন পাল দেওয়া হলো", en: "When she was served" },
  },
];

const artificialInsemination = (): SopContent => ({
  name: { bn: "কৃত্রিম প্রজনন", en: "Artificial insemination" },
  purpose: {
    bn: "গরম হওয়া গাভীকে এআই উইন্ডোর মধ্যে প্রজনন করান — স্ট্র নম্বর ও টেকনিশিয়ানের নাম লিখুন",
    en: "Serve a cow in heat inside the AI window — record the straw and the technician",
  },
  triggers: [{ kind: "event", event: HEAT }],
  // Heifers and cows: a heat seen on a calf raises nothing to serve.
  appliesTo: {
    side: "dairy",
    states: ["heifer", "pregnant_heifer", "milking", "dry"],
  },
  assignedRole: "manager",
  checkerRole: null,
  graceMinutes: 120,
  steps: [
    {
      id: "serve",
      text: { bn: "প্রজনন করান", en: "Serve her" },
      repeatPerAnimal: false,
      evidence: serviceEvidence,
      skipReasons: [],
      effect: { kind: "service" },
    },
  ],
});

const pregnancyCheck = (): SopContent => ({
  name: { bn: "গর্ভ পরীক্ষা", en: "Pregnancy check" },
  purpose: {
    bn: "প্রজননের পর নির্ধারিত দিনে রেকটাল পরীক্ষা করে ফলাফল লিখুন",
    en: "Palpate on the farm's day after service and record the result",
  },
  triggers: [{ kind: "event", event: "service" }],
  appliesTo: { side: "dairy" },
  assignedRole: "vet",
  checkerRole: null,
  graceMinutes: 24 * 60,
  steps: [
    {
      id: "check",
      text: { bn: "গর্ভ পরীক্ষা করুন", en: "Check for pregnancy" },
      repeatPerAnimal: false,
      evidence: [
        choice(true, [
          ["positive", "গর্ভবতী", "Pregnant"],
          ["negative", "গর্ভবতী নয়", "Not pregnant"],
        ]),
      ],
      skipReasons: [],
      effect: { kind: "pregnancy_check" },
    },
  ],
});

const dryOff = (): SopContent => ({
  name: { bn: "দুধ বন্ধ করা", en: "Dry-off" },
  purpose: {
    bn: "প্রসবের আগে গাভীর দুধ বন্ধ করুন, ওলানে ড্রাই-কাউ থেরাপি দিন",
    en: "Dry the cow off before calving and give dry-cow therapy",
  },
  triggers: [{ kind: "before_calving", lead: "dry_off" }],
  appliesTo: { side: "dairy", states: ["milking"] },
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 24 * 60,
  steps: [
    {
      id: "dry",
      text: { bn: "দোহন বন্ধ করুন", en: "Stop milking her" },
      repeatPerAnimal: true,
      // Her flesh as she goes dry, while she is in front of somebody: what she carries into the dry period is what she
      // calves on.
      evidence: [{ type: "tick", required: true }, BODY_CONDITION],
      skipReasons: [{ bn: "পাওয়া যায়নি", en: "Not found" }],
      effect: { kind: "dry_off" },
    },
  ],
});

const calvingPrep = (calvingPenId: string | undefined): SopContent => ({
  name: { bn: "প্রসবের প্রস্তুতি", en: "Calving preparation" },
  purpose: {
    bn: "প্রসবের কয়েক দিন আগে গাভীকে পরিষ্কার প্রসব পেনে নিন",
    en: "Walk the cow to the clean calving pen a few days before she is due",
  },
  triggers: [{ kind: "before_calving", lead: "calving_prep" }],
  appliesTo: { side: "dairy" },
  assignedRole: "staff",
  checkerRole: null,
  graceMinutes: 24 * 60,
  steps: [
    {
      id: "walk",
      text: { bn: "প্রসব পেনে নিন", en: "Walk her to the calving pen" },
      repeatPerAnimal: true,
      evidence: [
        choice(
          true,
          calvingPenId ? [[calvingPenId, "প্রসব পেন", "Calving pen"]] : []
        ),
      ],
      skipReasons: [{ bn: "পাওয়া যায়নি", en: "Not found" }],
      effect: { kind: "move" },
    },
  ],
});

const calf: [value: string, bn: string, en: string][] = [
  ["female", "বকনা", "Heifer calf"],
  ["male", "এঁড়ে", "Bull calf"],
];
const outcome: [value: string, bn: string, en: string][] = [
  ["alive", "জীবিত", "Alive"],
  ["stillborn", "মৃত", "Stillborn"],
];

const calvingRecord = (): SopContent => ({
  name: { bn: "প্রসব রেকর্ড", en: "Calving record" },
  purpose: {
    bn: "প্রসব পেনের গাভী দেখুন — প্রসব হলে সময়, কেমন হলো আর বাছুরের তথ্য লিখুন",
    en: "Check the calving pen — when a cow has calved, record when, how it went and each calf",
  },
  triggers: [],
  appliesTo: { side: "dairy" },
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 240,
  steps: [
    {
      id: "calved",
      text: { bn: "বাচ্চা দিয়েছে কি?", en: "Has she calved?" },
      repeatPerAnimal: true,
      evidence: [
        {
          type: "datetime",
          required: true,
          label: { bn: "কখন বাচ্চা দিয়েছে", en: "When she calved" },
        },
        choice(
          true,
          [
            ["unassisted", "নিজে নিজে", "Unassisted"],
            ["assisted", "সাহায্য লেগেছে", "Assisted"],
            ["vet", "ভেট লেগেছে", "Vet needed"],
          ],
          ["কেমন হলো", "How it went"]
        ),
        choice(true, calf, ["প্রথম বাছুর", "First calf"]),
        choice(true, outcome, [
          "প্রথম বাছুর জীবিত কি না",
          "First calf, alive or not",
        ]),
        choice(false, calf, ["দ্বিতীয় বাছুর (যমজ হলে)", "Second calf (twins)"]),
        choice(false, outcome, [
          "দ্বিতীয় বাছুর জীবিত কি না",
          "Second calf, alive or not",
        ]),
        choice(false, calf, ["তৃতীয় বাছুর (তিনটি হলে)", "Third calf (triplets)"]),
        choice(false, outcome, [
          "তৃতীয় বাছুর জীবিত কি না",
          "Third calf, alive or not",
        ]),
        // After the calves, which the Calving's shape fixes: her flesh at calving, as she starts her Lactation.
        BODY_CONDITION,
      ],
      skipReasons: [{ bn: "এখনো বাচ্চা দেয়নি", en: "Not calved yet" }],
      effect: { kind: "calving" },
    },
  ],
});

const weighIn = (): SopContent => ({
  name: { bn: "ওজন নেওয়া", en: "Weigh-in" },
  purpose: {
    bn: "মোটাতাজাকরণের প্রতিটি পশুকে ক্রাশে তুলে ওজন নিন — প্রতি দুই সপ্তাহে",
    en: "Put each fattening animal through the crush and weigh it — every fortnight",
  },
  // Every other Saturday morning, before the heat.
  triggers: [
    { kind: "schedule", times: ["07:00"], weekdays: [6], everyOtherWeek: true },
  ],
  appliesTo: {
    side: "fattening",
    states: ["quarantine", "fattening", "ready_for_sale"],
  },
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 240,
  steps: [
    {
      id: "weigh",
      text: { bn: "ক্রাশে তুলে ওজন নিন", en: "Weigh on the scale" },
      repeatPerAnimal: true,
      evidence: [
        {
          type: "number",
          required: true,
          label: { bn: "ওজন", en: "Weight" },
          unit: { bn: "কেজি", en: "kg" },
          min: 20,
          max: 1200,
        },
        // Body condition, one to five, for whoever has an eye for it (DLS GLPP 2023 §16.2.4.1.2): kept with the
        // weight, never asked of anybody who has not.
        BODY_CONDITION,
      ],
      skipReasons: [{ bn: "ক্রাশে ওঠেনি", en: "Would not go up the crush" }],
      effect: { kind: "weigh_in" },
    },
  ],
});

/** A heifer's weight worth a second look: below 60 kg or above 600. */
const HEIFER_WEIGHT_KG = { min: 60, max: 600 } as const;

// DLS: "Heifers' weight should be monitored regularly and adjusted the feed with supplements to get the target weights
// for cross heifers about 250 and 300 kg at 18 months of age" (NG-GLPP §12.1.1.1(l)); "Puberty for heifers is governed by
// size and weight, not age" (§12.1.1.1.1(b)(8)). Monthly, on the first Saturday, while the crush is out for the
// fattening pens' weighing (docs/research/cow-watch.md §3).
const heiferWeighIn = (): SopContent => ({
  name: { bn: "বকনার ওজন", en: "Heifer weigh-in" },
  purpose: {
    bn: "প্রতি মাসে প্রতিটি বকনার ওজন নিন — দেড় বছরে ২৫০ কেজির দিকে সে ঠিকমতো বাড়ছে কিনা",
    en: "Weigh each heifer every month — is she growing toward 250 kg by eighteen months",
  },
  triggers: [
    {
      kind: "schedule",
      times: ["07:00"],
      weekdays: [6],
      firstOfTheMonth: true,
    },
  ],
  appliesTo: { side: "dairy", states: ["heifer"] },
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 240,
  steps: [
    {
      id: "weigh",
      text: { bn: "ওজন নিন (দাঁড়িপাল্লা বা ফিতা)", en: "Weigh her (scale or tape)" },
      repeatPerAnimal: true,
      evidence: [
        {
          type: "number",
          required: true,
          label: { bn: "ওজন", en: "Weight" },
          unit: { bn: "কেজি", en: "kg" },
          min: HEIFER_WEIGHT_KG.min,
          max: HEIFER_WEIGHT_KG.max,
        },
        BODY_CONDITION,
      ],
      skipReasons: [{ bn: "দাঁড়িপাল্লা বা ফিতা নেই", en: "No scale or tape to hand" }],
      effect: { kind: "weigh_in" },
    },
  ],
});

/** A campaign's dose of the product the farm named. Named nothing, it is a prescribed dose's shape, which the
 *  Playbook refuses to publish without a Prescription to raise it: the Owner is told to choose the product. */
const campaignDose = (productId: string | undefined) =>
  productId
    ? { kind: "treatment" as const, productId }
    : { kind: "treatment" as const };

const vaccination = (
  productId: string | undefined,
  bn: string,
  en: string
): SopContent => ({
  name: { bn, en },
  purpose: {
    bn: "ভায়ালের লট নম্বর লিখে পেনের প্রতিটি পশুকে টিকা দিন",
    en: "Record the vial's lot number and vaccinate every animal in the pen",
  },
  triggers: [],
  assignedRole: "staff",
  checkerRole: "vet",
  graceMinutes: 6 * 60,
  steps: [
    {
      id: "lot",
      text: { bn: "ভায়ালের লট নম্বর লিখুন", en: "Write the vial's lot number" },
      repeatPerAnimal: false,
      evidence: [{ type: "note", required: true }],
      skipReasons: [],
      effect: { kind: "lot_number" },
    },
    {
      id: "dose",
      text: { bn: "টিকা দিন", en: "Give the dose" },
      repeatPerAnimal: true,
      evidence: [
        { type: "tick", required: true },
        { type: "note", required: false },
      ],
      skipReasons: [
        { bn: "অসুস্থ — পরে দেওয়া হবে", en: "Unwell — to be given later" },
      ],
      effect: campaignDose(productId),
    },
  ],
});

const deworming = (productId: string | undefined): SopContent => ({
  ...vaccination(productId, "কৃমিনাশক খাওয়ানো", "Deworming"),
  purpose: {
    bn: "পেনের প্রতিটি পশুকে ওজন অনুযায়ী কৃমিনাশক খাওয়ান",
    en: "Drench every animal in the pen by weight",
  },
  steps: [
    {
      id: "dose",
      text: { bn: "কৃমিনাশক খাওয়ান", en: "Give the drench" },
      repeatPerAnimal: true,
      evidence: [
        { type: "tick", required: true },
        { type: "note", required: false },
      ],
      skipReasons: [
        { bn: "অসুস্থ — পরে দেওয়া হবে", en: "Unwell — to be given later" },
      ],
      effect: campaignDose(productId),
    },
  ],
});

const treatmentDose = (): SopContent => ({
  name: { bn: "চিকিৎসা — ডোজ দেওয়া", en: "Treatment — give the dose" },
  purpose: {
    bn: "ভেটের প্রেসক্রিপশন অনুযায়ী সময়মতো ডোজ দিন এবং লিখে রাখুন",
    en: "Give the dose the Vet prescribed, on time, and record it",
  },
  triggers: [{ kind: "prescription" }],
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 120,
  steps: [
    {
      id: "dose",
      text: { bn: "ডোজ দিন", en: "Give the dose" },
      repeatPerAnimal: false,
      evidence: [{ type: "tick", required: true }],
      skipReasons: [
        { bn: "পশু পাওয়া যায়নি", en: "Animal not found" },
        { bn: "ওষুধ শেষ", en: "Out of the medicine" },
      ],
      effect: { kind: "treatment" },
    },
  ],
});

const burial = (): SopContent => ({
  name: { bn: "মৃত পশুর সৎকার", en: "Carcass disposal" },
  purpose: {
    bn: "মৃত পশুকে নিয়ম অনুযায়ী অন্তত ছয় ফুট গভীরে চুন দিয়ে পুঁতে ফেলুন",
    en: "Bury the carcass at least six feet deep with lime, as the rule requires",
  },
  triggers: [{ kind: "event", event: "death" }],
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 6 * 60,
  steps: [
    {
      id: "bury",
      text: { bn: "গর্ত করে চুন দিয়ে পুঁতে দিন", en: "Dig, lime and bury" },
      repeatPerAnimal: false,
      evidence: [
        { type: "tick", required: true },
        { type: "note", required: false },
      ],
      skipReasons: [],
    },
  ],
});

const dlsReport = (): SopContent => ({
  name: {
    bn: "উপজেলা প্রাণিসম্পদ অফিসে জানানো",
    en: "Report to the Upazila Livestock Office",
  },
  purpose: {
    bn: "জানানো বাধ্যতামূলক রোগের চিঠি দেরি না করে পৌঁছে দিন, রেফারেন্স নম্বর লিখুন",
    en: "Deliver the notifiable-disease letter without delay and record its reference",
  },
  triggers: [{ kind: "notifiable_disease" }],
  assignedRole: "manager",
  checkerRole: null,
  graceMinutes: 0,
  steps: [
    {
      id: "deliver",
      text: { bn: "চিঠি পৌঁছে দিন", en: "Deliver the letter" },
      repeatPerAnimal: false,
      evidence: [{ type: "note", required: true }],
      skipReasons: [],
      effect: { kind: "dls_report" },
    },
  ],
});

/**
 * What the round saw of an animal, answered by somebody: the Vet rung, or the Manager has looked again. The Vet visits
 * weekly, and an Observation that only waited on the Vet's list could wait a week and then drop off it. The Manager
 * answers, because a Diagnosis is the Vet's alone (BVC Act) and the Manager is who rings the Vet; the Vet's Diagnosis
 * answers it too, and calls the work off. Late in a day — or in an hour for bloat and labored breathing, which kill
 * within hours (Merck). Late work goes to the Manager and then to the Owner, as all work does.
 */
const seeToUnwell = (urgent: boolean): SopContent => ({
  name: urgent
    ? { bn: "জরুরি: অসুস্থ পশু দেখুন", en: "Urgent: see to an unwell animal" }
    : { bn: "অসুস্থ পশু দেখুন", en: "See to an unwell animal" },
  purpose: {
    bn: "রাউন্ডে যে পশুকে অসুস্থ দেখা গেছে তাকে আবার দেখুন, দরকার হলে ডাক্তারকে ডাকুন",
    en: "Look again at an animal the round saw unwell, and ring the Vet where she needs one",
  },
  triggers: [{ kind: "event", event: urgent ? UNWELL_URGENT : UNWELL }],
  assignedRole: "manager",
  checkerRole: null,
  graceMinutes: urgent ? 60 : 24 * 60,
  steps: [
    {
      id: "answer",
      text: { bn: "কী করা হলো?", en: "What was done?" },
      repeatPerAnimal: true,
      evidence: [
        choice(
          true,
          [
            ["vet_called", "ডাক্তারকে ডাকা হয়েছে", "The Vet has been called"],
            [
              "watching",
              "আবার দেখা হয়েছে — নজরে রাখা হচ্ছে",
              "Looked again — watching her",
            ],
            ["better", "ভালো হয়ে গেছে", "Better now"],
          ],
          ["কী করা হলো", "What was done"]
        ),
        {
          type: "note",
          required: false,
          label: { bn: "আর যা বলার", en: "Anything else to say" },
        },
      ],
      skipReasons: [],
    },
  ],
});

const stockCount = (): SopContent => ({
  name: { bn: "সাপ্তাহিক গুদাম গণনা", en: "Weekly stock count" },
  purpose: {
    bn: "গুদামে প্রতিটি খাদ্য আসলে কত আছে মেপে লিখুন, হিসাবের সাথে না মিললে কারণ লিখুন",
    en: "Weigh what is really in the store and give a reason where it differs from the book",
  },
  // Raised by the clock each Friday morning, once for the whole farm: there is one store, however many Pens stand full.
  // A count nobody makes goes late, to the Manager and then the Owner, rather than simply never happening.
  triggers: [{ kind: "schedule", times: ["09:00"], weekdays: [5] }],
  wholeFarm: true,
  assignedRole: "manager",
  // The Manager both takes the feed in and counts it; the Owner signs the count off (the Owner, 2026-09-29).
  checkerRole: "owner",
  graceMinutes: 24 * 60,
  steps: [
    {
      id: "count",
      text: { bn: "প্রতিটি খাদ্য গুনুন", en: "Count every feed" },
      repeatPerAnimal: false,
      evidence: [{ type: "tick", required: true }],
      skipReasons: [],
      effect: { kind: "stock_count" },
    },
  ],
});

/**
 * The monthly medicine count: every product on the Drug List counted in doses, blind — the phone does not say how many
 * the farm thinks there are — on the first Friday of the month, by the Manager who buys it, signed off by the Owner.
 * A shortfall is doses gone that no Treatment says went into an animal: a pharmacy dose nobody wrote, a spill, a
 * theft (the Owner, 2026-09-30).
 */
const medicineCount = (): SopContent => ({
  name: { bn: "মাসিক ওষুধ গণনা", en: "Monthly medicine count" },
  purpose: {
    bn: "প্রতিটি ওষুধ কত ডোজ আসলে আছে গুনে লিখুন, হিসাবের সাথে না মিললে কারণ লিখুন",
    en: "Count how many doses of each medicine are really there, and give a reason where it differs from the book",
  },
  // The first Friday of each month, after the feed count: one store of medicine, however many Pens.
  triggers: [
    {
      kind: "schedule",
      times: ["10:00"],
      weekdays: [5],
      firstOfTheMonth: true,
    },
  ],
  wholeFarm: true,
  assignedRole: "manager",
  checkerRole: "owner",
  graceMinutes: 24 * 60,
  steps: [
    {
      id: "count",
      text: {
        bn: "প্রতিটি ওষুধের ডোজ গুনুন",
        en: "Count the doses of every medicine",
      },
      repeatPerAnimal: false,
      evidence: [{ type: "tick", required: true }],
      skipReasons: [],
      effect: { kind: "medicine_count" },
    },
  ],
});

/**
 * The evening Head Count: each Pen counted at lock-up by the number standing in it, blind — the phone does not say how
 * many the register expects — and set against the animals the register puts there at that moment. Theft is at night,
 * and the count at lock-up and the 08:00 round bracket it (the Owner, 2026-09-29). Barn Staff count; a difference goes
 * to the Manager, who walks the Pen and counts again.
 */
const headCount = (): SopContent => ({
  name: { bn: "সন্ধ্যার মাথা গণনা", en: "Evening head count" },
  purpose: {
    bn: "গোয়াল বন্ধের সময় পেনে কয়টি পশু আছে গুনে লিখুন",
    en: "At lock-up, count how many animals are standing in the pen",
  },
  triggers: [{ kind: "schedule", times: ["19:00"] }],
  assignedRole: "staff",
  // The Manager recounts only where the count differs, which the farm tells them of: no checker on every Pen, every
  // evening (the Owner, 2026-09-29).
  checkerRole: null,
  graceMinutes: 120,
  steps: [
    {
      id: "count",
      text: {
        bn: "পেনে কয়টি পশু আছে গুনুন",
        en: "Count the animals in the pen",
      },
      repeatPerAnimal: false,
      evidence: [
        {
          type: "number",
          required: true,
          unit: { bn: "টি", en: "head" },
          min: 0,
          max: 500,
        },
      ],
      skipReasons: [],
      effect: { kind: "head_count" },
    },
  ],
});

/**
 * The weekly **Cash Count**: the Manager counts the farm's cash in their own hand, blind — the phone does not say what
 * the farm thinks they hold — and the Owner signs it off (the Owner, 2026-09-30). The count wins: the hand holds what
 * was counted from then on, and a shortfall past the Owner's line is told to the Owner. Friday evening, after the
 * week's market days.
 */
const cashCount = (): SopContent => ({
  name: { bn: "সাপ্তাহিক নগদ গণনা", en: "Weekly cash count" },
  purpose: {
    bn: "হাতে থাকা খামারের নগদ গুনে লিখুন, না মিললে কারণ লিখুন",
    en: "Count the farm's cash in your hand, and say why where it may differ",
  },
  triggers: [{ kind: "schedule", times: ["18:00"], weekdays: [5] }],
  wholeFarm: true,
  assignedRole: "manager",
  checkerRole: "owner",
  graceMinutes: 24 * 60,
  steps: [
    {
      id: "count",
      text: {
        bn: "হাতে থাকা খামারের নগদ গুনুন",
        en: "Count the farm's cash in your hand",
      },
      repeatPerAnimal: false,
      evidence: [
        {
          type: "number",
          required: true,
          label: { bn: "হাতে কত টাকা", en: "Cash in hand" },
          unit: { bn: "টাকা", en: "taka" },
          min: 0,
          max: 10_000_000,
        },
        {
          type: "note",
          required: false,
          label: { bn: "কম-বেশি হলে কেন", en: "Why, if it is over or short" },
        },
      ],
      skipReasons: [],
      effect: { kind: "cash_count" },
    },
  ],
});

const biosecurity = (): SopContent => ({
  name: { bn: "খামার জীবাণু নিরাপত্তা", en: "Biosecurity check" },
  purpose: {
    bn: "ফুটবাথ, শেড পরিষ্কার আর দর্শনার্থী খাতা প্রতিদিন দেখুন",
    en: "Check the footbath, shed hygiene and the visitor book every day",
  },
  triggers: [{ kind: "schedule", times: ["09:00"] }],
  // One footbath and one visitor book, however many Pens stand full.
  wholeFarm: true,
  assignedRole: "manager",
  checkerRole: null,
  graceMinutes: 240,
  steps: [
    {
      id: "footbath",
      text: { bn: "ফুটবাথে জীবাণুনাশক আছে", en: "Footbath has disinfectant" },
      repeatPerAnimal: false,
      evidence: [{ type: "tick", required: true }],
      skipReasons: [],
    },
    {
      id: "visitors",
      text: { bn: "আজ কতজন দর্শনার্থী এসেছে", en: "Visitors today" },
      repeatPerAnimal: false,
      evidence: [
        {
          type: "number",
          required: true,
          unit: { bn: "জন", en: "people" },
          min: 0,
          max: 50,
        },
      ],
      skipReasons: [],
    },
  ],
});

// ── The bought-in bull, arrival to sale ────────────────────────────────────────────────────────────────────────────
//
// Worked from the DLS National Guidelines on Good Livestock Production Practices (June 2023) §12.1.1.2 and §13.1.1 —
// a bought bull kept apart 21 to 30 days, dewormed after his first week, sprayed for ticks, released if nothing
// abnormal shows — with the Meat Rules 2021 for what goes with him when he is sold, WOAH on lumpy skin (three weeks
// to protection) and Merck on the first fortnight's pneumonia. Each counted from his own arrival, so a lorry that
// came in over three days is dewormed over three days.

/** How long a bought bull is kept apart: the DLS's twenty-one days, the shorter of its two figures — the Owner's choice
 *  (2026-12-12), over the thirty this was first written with. */
const QUARANTINE_DAYS = 21;
/** Dewormed once his first week has shown nothing wrong (DLS GLPP 2023 §12.1.1.2(n)). */
const DEWORM_AFTER_DAYS = 7;
/** FMD and lumpy skin together, in separate syringes, once he is dewormed and settled (WOAH 2021). */
const VACCINATE_AFTER_DAYS = 10;
/** HS and BQ a few days after, on the Vet's advice. */
const HS_BQ_AFTER_DAYS = 14;
/** Anthrax last: no antibiotic within a week of it (Merck), so it is kept clear of the first doses. */
const ANTHRAX_AFTER_DAYS = 21;
/** FMD again, and a second drench, four months on (DLS: FMD every four to six months, deworming the same). */
const BOOSTER_AFTER_DAYS = 120;
/** The herd's own FMD Campaign and its deworming come round on the same four months (DLS: FMD every four to six months,
 *  deworming the same) — the shorter end, so an animal is never counted protected longer than the guidance allows. */
const HERD_CAMPAIGN_MONTHS = 4;

/** A herd Campaign that comes round by its **Campaign Interval**. */
const comesRound = (content: SopContent): SopContent => ({
  ...content,
  triggers: [{ kind: "every_months", months: HERD_CAMPAIGN_MONTHS }],
});

/** Every step of work raised about one bull is his alone. */
const hisStep = (
  id: string,
  bn: string,
  en: string,
  extra: Partial<Step> = {}
): Step => ({
  id,
  text: { bn, en },
  repeatPerAnimal: true,
  evidence: [{ type: "tick", required: true }],
  skipReasons: [],
  ...extra,
});

const UNWELL_LATER = {
  bn: "অসুস্থ — পরে দেওয়া হবে",
  en: "Unwell — to be given later",
};

const arrivalCheck = (): SopContent => ({
  name: { bn: "নতুন ষাঁড় আসার দিন", en: "Arrival check" },
  purpose: {
    bn: "হাট থেকে আসা ষাঁড়কে পানি-স্যালাইন ও শুধু খড়-ঘাস দিন, ধুয়ে দিন, ক্ষুরা রোগের লক্ষণ দেখুন আর গোবরের নমুনা নিন",
    en: "Water and electrolytes, straw or grass only, a wash, a look for FMD, and a dung sample for the bought bull",
  },
  triggers: [{ kind: "event", event: "arrival" }],
  appliesTo: { side: "fattening" },
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 6 * 60,
  steps: [
    hisStep(
      "water",
      "পানি আর স্যালাইন দিন; প্রথম খাবার শুধু খড় বা ঘাস",
      "Water and electrolytes; the first feed straw or grass only"
    ),
    hisStep(
      "wash",
      "জীবাণুনাশক সাবান-পানিতে ধুয়ে মুছে দিন",
      "Wash with antiseptic soap and water, and dry"
    ),
    hisStep(
      "look",
      "ক্ষুরা রোগ আর অসুখের লক্ষণ দেখুন",
      "Look him over for FMD and illness",
      {
        evidence: [
          choice(true, [
            [ROUND_WORDS.sores, "মুখে বা ক্ষুরে ঘা", "Sores on mouth or feet"],
            [ROUND_WORDS.lame, "খোঁড়াচ্ছে", "Lame"],
            [ROUND_WORDS.cough, "কাশি বা নাক দিয়ে পানি", "Cough or runny nose"],
            [ROUND_WORDS.diarrhea, "পাতলা পায়খানা", "Scours"],
          ]),
        ],
        skipReasons: [
          {
            bn: "সুস্থ — চোখে পড়ার মতো কিছু নেই",
            en: "Well — nothing to note",
            means: "nothing_to_note",
          },
        ],
        effect: { kind: "observation" },
      }
    ),
    hisStep(
      "dung",
      "কৃমির ডিম পরীক্ষার জন্য গোবরের নমুনা পাঠান",
      "Send a dung sample to be tested for worm eggs",
      {
        skipReasons: [{ bn: "নমুনা নেওয়া যায়নি", en: "No sample could be taken" }],
      }
    ),
  ],
});

/** A dose given to each bull on his own day, of the product the farm named — or refused publishing until it names one. */
const hisDose = (
  productId: string | undefined,
  bn: string,
  en: string,
  purpose: { bn: string; en: string },
  afterDays: number
): SopContent => ({
  ...vaccination(productId, bn, en),
  purpose,
  triggers: [{ kind: "event", event: "arrival", offsetDays: afterDays }],
  appliesTo: { side: "fattening" },
});

/** A drench to each bull on his own day: no vial, so no Lot Number is asked. */
const hisDrench = (
  productId: string | undefined,
  bn: string,
  en: string,
  purpose: { bn: string; en: string },
  afterDays: number
): SopContent => ({
  ...deworming(productId),
  name: { bn, en },
  purpose,
  triggers: [{ kind: "event", event: "arrival", offsetDays: afterDays }],
  appliesTo: { side: "fattening" },
});

const arrivalDeworming = (productId: string | undefined): SopContent =>
  hisDrench(
    productId,
    "নতুন ষাঁড়ের কৃমিনাশক",
    "Arrival deworming",
    {
      bn: "আসার এক সপ্তাহ পরে সুস্থ ষাঁড়কে ওজন অনুযায়ী কলিজা কৃমির ওষুধ খাওয়ান — অক্সিক্লোজানাইড বা নাইট্রক্সিনিল; বাংলাদেশে ট্রাইক্লাবেনডাজল আর কাজ করছে না",
      en: "A week after he came, drench the well bull by weight for liver fluke — oxyclozanide or nitroxynil; triclabendazole is failing in Bangladesh",
    },
    DEWORM_AFTER_DAYS
  );

const arrivalFmd = (productId: string | undefined): SopContent =>
  hisDose(
    productId,
    "নতুন ষাঁড়ের ক্ষুরা রোগের টিকা",
    "Arrival FMD vaccination",
    {
      bn: "আসার দশ দিন পরে সুস্থ ষাঁড়কে ক্ষুরা রোগের টিকা দিন — লাম্পি স্কিনের টিকার সাথে একই দিনে, আলাদা সিরিঞ্জে, গলার অন্য পাশে",
      en: "Ten days after he came, vaccinate the well bull for FMD — the same day as lumpy skin, in its own syringe, on the other side of the neck",
    },
    VACCINATE_AFTER_DAYS
  );

const arrivalLsd = (productId: string | undefined): SopContent =>
  hisDose(
    productId,
    "নতুন ষাঁড়ের লাম্পি স্কিন টিকা",
    "Arrival lumpy skin vaccination",
    {
      bn: "আসার দশ দিন পরে সুস্থ ষাঁড়কে লাম্পি স্কিনের টিকা দিন — সুরক্ষা আসতে তিন সপ্তাহ লাগে, কোয়ারেন্টিন শেষের প্রায় দশ দিন পরে; পালে ঢোকার পরও সে কয়দিন চামড়ায় গুটি খেয়াল রাখুন",
      en: "Ten days after he came, vaccinate the well bull for lumpy skin — protection takes three weeks, some ten days after quarantine ends; watch his skin for nodules in those days in the herd",
    },
    VACCINATE_AFTER_DAYS
  );

const hsVaccination = (productId: string | undefined): SopContent =>
  hisDose(
    productId,
    "গলাফোলা রোগের টিকা",
    "HS vaccination",
    {
      bn: "ভেটের পরামর্শে আসার দুই সপ্তাহ পরে গলাফোলার টিকা দিন; প্রতি ছয় মাসে আবার",
      en: "On the Vet's advice, vaccinate for hemorrhagic septicemia a fortnight after he came; again every six months",
    },
    HS_BQ_AFTER_DAYS
  );

const bqVaccination = (productId: string | undefined): SopContent =>
  hisDose(
    productId,
    "বাদলা রোগের টিকা",
    "BQ vaccination",
    {
      bn: "ভেটের পরামর্শে আসার দুই সপ্তাহ পরে বাদলার টিকা দিন; আড়াই-তিন বছরের বেশি বয়সে লাগে না",
      en: "On the Vet's advice, vaccinate for black quarter a fortnight after he came; not needed past two and a half to three years",
    },
    HS_BQ_AFTER_DAYS
  );

const anthraxVaccination = (productId: string | undefined): SopContent =>
  hisDose(
    productId,
    "তড়কা রোগের টিকা",
    "Anthrax vaccination",
    {
      bn: "যেখানে তড়কা হয়, সেখানে ভেটের পরামর্শে দিন — টিকার পর এক সপ্তাহ কোনো অ্যান্টিবায়োটিক নয়",
      en: "Where anthrax occurs, on the Vet's advice — no antibiotic for a week after it",
    },
    ANTHRAX_AFTER_DAYS
  );

const fmdBooster = (productId: string | undefined): SopContent =>
  hisDose(
    productId,
    "ক্ষুরা রোগের দ্বিতীয় টিকা",
    "FMD booster",
    {
      bn: "আসার চার মাস পরে যে ষাঁড় এখনো আছে, তাকে আবার ক্ষুরা রোগের টিকা দিন",
      en: "Four months after he came, vaccinate the bull still here for FMD again",
    },
    BOOSTER_AFTER_DAYS
  );

const dewormBooster = (productId: string | undefined): SopContent =>
  hisDrench(
    productId,
    "দ্বিতীয় কৃমিনাশক",
    "Second deworming",
    {
      bn: "আসার চার মাস পরে যে ষাঁড় এখনো আছে, তাকে আবার কৃমিনাশক খাওয়ান — প্রথমবারের চেয়ে অন্য ধরনের ওষুধ",
      en: "Four months after he came, drench the bull still here again — a different class of drug from the first",
    },
    BOOSTER_AFTER_DAYS
  );

const tickSpray = (productId: string | undefined): SopContent => ({
  name: { bn: "আঁটুলি ও মাছির স্প্রে", en: "Tick and fly spray" },
  purpose: {
    bn: "প্রতি সপ্তাহে মোটাতাজাকরণের পশুদের আঁটুলি-মাছির স্প্রে দিন, আর খাবারের পাত্রে চুনকাম করুন — বিক্রির জন্য প্রস্তুত ষাঁড়কে নয়",
    en: "Spray the fattening animals for ticks and flies each week, and whitewash the troughs — not a bull ready for sale",
  },
  // Weekly (DLS GLPP 2023 §14.1.6.3.1): lumpy skin rides on biting flies. Never the bull ready for sale, whose
  // withdrawal would hold up his sale.
  triggers: [{ kind: "schedule", times: ["08:30"], weekdays: [1] }],
  appliesTo: { side: "fattening", states: ["quarantine", "fattening"] },
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 8 * 60,
  steps: [
    {
      id: "spray",
      text: { bn: "স্প্রে করুন", en: "Spray him" },
      repeatPerAnimal: true,
      evidence: [{ type: "tick", required: true }],
      // A spray's meat withdrawal outlasts the week between sprays, so a bull sprayed every week is never clear to
      // sell: the last month before his sale, he is left out.
      skipReasons: [
        UNWELL_LATER,
        {
          bn: "এক মাসের মধ্যে বিক্রি — স্প্রে নয়",
          en: "Sold within a month — not sprayed",
        },
      ],
      effect: campaignDose(productId),
    },
    {
      id: "troughs",
      text: { bn: "খাবারের পাত্রে চুনকাম করুন", en: "Whitewash the troughs" },
      repeatPerAnimal: false,
      evidence: [{ type: "tick", required: true }],
      skipReasons: [],
    },
  ],
});

const quarantineRelease = (): SopContent => ({
  name: { bn: "কোয়ারেন্টিন শেষ", en: "Quarantine release" },
  purpose: {
    bn: "একুশ দিনে অস্বাভাবিক কিছু না দেখা গেলে ষাঁড়কে কোয়ারেন্টিন থেকে ছেড়ে তার ওজনে মানানসই রেশনের পেনে নিন",
    en: "After twenty-one days with nothing abnormal, let the bull out of quarantine to the pen whose ration suits his weight",
  },
  triggers: [
    { kind: "state", state: "quarantine", offsetDays: QUARANTINE_DAYS },
  ],
  appliesTo: { side: "fattening", states: ["quarantine"] },
  assignedRole: "manager",
  checkerRole: "vet",
  graceMinutes: 24 * 60,
  steps: [
    hisStep(
      "healthy",
      "ষাঁড় সুস্থ — একুশ দিনে অস্বাভাবিক কিছু দেখা যায়নি",
      "He is well — nothing abnormal in twenty-one days",
      {
        skipReasons: [
          { bn: "অসুস্থ — কোয়ারেন্টিনে থাকবে", en: "Unwell — stays in quarantine" },
        ],
      }
    ),
    hisStep(
      "doses",
      "কৃমিনাশক আর টিকা সব দেওয়া হয়েছে",
      "Every drench and vaccine has been given"
    ),
    hisStep(
      "release",
      "কোয়ারেন্টিন থেকে ছেড়ে মানানসই পেনে নিন",
      "Let him out, to the pen that suits him",
      {
        skipReasons: [
          { bn: "অসুস্থ — কোয়ারেন্টিনে থাকবে", en: "Unwell — stays in quarantine" },
        ],
        effect: { kind: "release" },
      }
    ),
  ],
});

const shedDisinfection = (): SopContent => ({
  name: { bn: "শেড জীবাণুমুক্ত করা", en: "Shed disinfection" },
  purpose: {
    bn: "সপ্তাহে দুই দিন পেন ঘষে পরিষ্কার করে জীবাণুনাশক দিন",
    en: "Twice a week, scrub the pen and disinfect it",
  },
  // Scrubbed daily and disinfected twice a week (DLS GLPP 2023 §13.1.1): the daily scrub is the feed round's; this is
  // the disinfectant, Tuesdays and Fridays.
  triggers: [{ kind: "schedule", times: ["10:00"], weekdays: [2, 5] }],
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 6 * 60,
  steps: [
    {
      id: "scrub",
      text: {
        bn: "মেঝে আর পাত্র ঘষে পরিষ্কার করুন",
        en: "Scrub the floor and troughs",
      },
      repeatPerAnimal: false,
      evidence: [{ type: "tick", required: true }],
      skipReasons: [],
    },
    {
      id: "disinfect",
      text: { bn: "জীবাণুনাশক ছিটিয়ে দিন", en: "Spray the disinfectant" },
      repeatPerAnimal: false,
      evidence: [{ type: "tick", required: true }],
      skipReasons: [],
    },
  ],
});

const preSale = (): SopContent => ({
  name: { bn: "বিক্রির আগের যাচাই", en: "Pre-sale check" },
  purpose: {
    bn: "বিক্রির জন্য প্রস্তুত ষাঁড়ের শেষ ওজন নিন, ভেটের স্বাস্থ্য সনদ আর চলাচলের অনুমতি রাখুন; যাওয়ার দিন গাড়ি জীবাণুমুক্ত করে ঠান্ডা সময়ে তুলুন",
    en: "For the bull ready for sale: a last weight, the Vet's health certificate and the movement permit; on the day, a disinfected vehicle and loading in the cool",
  },
  // Meat Rules 2021 r.10 (a Vet looks at every treatment of the last thirty days) and r.18 (the vehicle, the card, the
  // space); DLS GLPP 2023 §16.1.4 (a permit and a certificate, travel in the coolest hours). The farm already refuses
  // a bull ready for sale while any withdrawal runs; this is what goes with him.
  triggers: [{ kind: "state", state: "ready_for_sale" }],
  appliesTo: { side: "fattening", states: ["ready_for_sale"] },
  assignedRole: "manager",
  checkerRole: null,
  graceMinutes: 24 * 60,
  steps: [
    hisStep("weigh", "শেষ ওজন নিন", "Take his last weight", {
      evidence: [
        {
          type: "number",
          required: true,
          unit: { bn: "কেজি", en: "kg" },
          min: 20,
          max: 1200,
        },
      ],
      skipReasons: [{ bn: "ক্রাশে ওঠেনি", en: "Would not go up the crush" }],
      effect: { kind: "weigh_in" },
    }),
    hisStep(
      "clean",
      "কোনো স্টেরয়েড বা হরমোন দেওয়া হয়নি — আইনে নিষিদ্ধ",
      "No steroid or hormone was ever given — the law forbids it"
    ),
    hisStep(
      "papers",
      "ভেটের স্বাস্থ্য সনদ আর চলাচলের অনুমতির ছবি",
      "Photo of the Vet's health certificate and the movement permit",
      {
        evidence: [{ type: "photo", required: false }],
      }
    ),
    hisStep(
      "vehicle",
      "যাওয়ার দিন: গাড়ি জীবাণুমুক্ত, ঠান্ডা সময়ে তোলা, পানি-খাবার দিয়ে",
      "On the day: vehicle disinfected, loaded in the cool, watered and fed first",
      {
        evidence: [{ type: "tick", required: false }],
        skipReasons: [
          {
            bn: "খামার থেকেই বিক্রি — গাড়ি লাগেনি",
            en: "Sold at the farm gate — no vehicle",
          },
        ],
      }
    ),
  ],
});

// ── The newborn calf ──────────────────────────────────────────────────────────────────────────────────────────────────
//
// Worked from the DLS National Guidelines on Good Livestock Production Practices (June 2023) chapter XI and Godden,
// Lombard & Woolums (2019) — docs/research/newborn-calf-care.md, "Recommended figures". Raised for each calf the moment
// her Calving is recorded: a live calf is an arrival on the Dairy side, and a bought bull's arrival, on the Fattening
// side, never raises it. Two jobs and not one, because they run to two clocks: the first colostrum is late at two hours
// (the Owner, 2026-09-29), the second at twelve — one job would read as late at two hours with its second feed not due.

/** A calf's first colostrum is late two hours after she is born (the Owner's choice; Godden 2019, Teagasc). */
const FIRST_COLOSTRUM_GRACE_MINUTES = 2 * 60;
/** Her second feed within twelve hours, and the navel dipped again then (NG-GLPP §11.2(c), §11.1(h)). */
const SECOND_FEED_GRACE_MINUTES = 12 * 60;
/** A birth weight worth a second look: below 12 kg or above 45 (crossbred calves 15–40 kg, Hridoy 2025; Red Chittagong
 *  13.9–16.2 kg on average, Nahar 2016). Not the fattening weigh-in's 20 kg, which a deshi calf is under. */
const BIRTH_WEIGHT_KG = { min: 12, max: 45 } as const;

/** The newborn is the calf's own; a calf registered long after her birth is not newborn, and says so. */
const NOT_NEWBORN = {
  bn: "নবজাতক নয় — পরে খাতায় তোলা",
  en: "Not newborn — registered later",
};

/** She sucked her dam: fed, and nobody measured how much. */
const SUCKLED_HER_DAM = {
  bn: "মায়ের বাঁট থেকে নিজে খেয়েছে — পরিমাণ জানা নেই",
  en: "Sucked her dam — amount not known",
};

const newbornCalfCare = (): SopContent => ({
  name: { bn: "নবজাতক বাছুরের যত্ন", en: "Newborn calf care" },
  purpose: {
    bn: "জন্মের পরপরই: বাছুর সুস্থ কিনা দেখুন, নাভি আয়োডিনে ডোবান, ওজন নিন, ২ ঘণ্টার মধ্যে শাল দুধ খাওয়ান, কানে ট্যাগ দিন",
    en: "Straight after birth: check she is well, dip the navel in iodine, weigh her, give colostrum within 2 hours, tag her ear",
  },
  triggers: [{ kind: "event", event: "arrival" }],
  appliesTo: { side: "dairy", states: ["calf"] },
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: FIRST_COLOSTRUM_GRACE_MINUTES,
  steps: [
    hisStep(
      "well",
      "বাছুর শ্বাস নিচ্ছে, ৫ মিনিটে উঠে বসেছে, দেড় ঘণ্টার মধ্যে দাঁড়িয়ে দুধ টানছে? পায়ুপথ খোলা, হাত-পা-চোখ ঠিক আছে?",
      "Breathing, sitting up by 5 minutes, standing and sucking by 90? Anus open, legs and eyes sound?",
      {
        evidence: [
          choice(true, [
            ["weak", "দুর্বল — উঠে দাঁড়াতে পারছে না", "Weak — cannot stand"],
            [ROUND_WORDS.notSuckling, "দুধ টানছে না", "Not sucking"],
            urgentChoice(ROUND_WORDS.breathing),
            [
              "defect",
              "পায়ুপথ বন্ধ, বা হাত-পা-চোখে সমস্যা",
              "Anus closed, or legs or eyes wrong",
            ],
          ]),
        ],
        // A sound calf is one tap: nothing written against her, as a well animal on the round.
        skipReasons: [
          {
            bn: "সুস্থ — শ্বাস নিচ্ছে, দাঁড়িয়েছে, দুধ টানছে",
            en: "Well — breathing, standing and sucking",
            means: "nothing_to_note",
          },
          NOT_NEWBORN,
        ],
        effect: { kind: "observation" },
      }
    ),
    hisStep(
      "navel",
      "নাভি ৭% আয়োডিনে পুরোটা ডুবিয়ে দিন — স্প্রে নয়",
      "Dip the whole navel in 7% iodine — dip, not spray",
      { skipReasons: [NOT_NEWBORN] }
    ),
    hisStep("weigh", "ওজন নিন (দাঁড়িপাল্লা বা ফিতা)", "Weigh her (scale or tape)", {
      evidence: [
        {
          type: "number",
          required: true,
          unit: { bn: "কেজি", en: "kg" },
          min: BIRTH_WEIGHT_KG.min,
          max: BIRTH_WEIGHT_KG.max,
        },
      ],
      skipReasons: [
        { bn: "দাঁড়িপাল্লা বা ফিতা নেই", en: "No scale or tape to hand" },
        NOT_NEWBORN,
      ],
      effect: { kind: "weigh_in" },
    }),
    hisStep(
      "colostrum",
      "প্রথম শাল দুধ: ওজনের দশ ভাগের এক ভাগ — ৩০ কেজির বাছুরে ৩ লিটার; ২ ঘণ্টার মধ্যে, কখনো ৬ ঘণ্টার পরে নয়",
      "First colostrum: a tenth of her weight — 3 L for a 30 kg calf; within 2 hours, never after 6",
      {
        evidence: [liters(6)],
        skipReasons: [SUCKLED_HER_DAM, NOT_NEWBORN],
      }
    ),
    hisStep("tag", "কানে ট্যাগ লাগান", "Put her ear tag in", {
      skipReasons: [
        { bn: "ট্যাগ হাতে নেই — পরে লাগানো হবে", en: "No tag to hand — later" },
        NOT_NEWBORN,
      ],
    }),
  ],
});

/** The days a cow is looked at after calving: milk fever and a retained afterbirth show in the first three, and
 *  ketosis within the first week (the Owner, 2026-09-29: five days). */
const DAYS_LOOKED_AT_AFTER_CALVING = 5;

/**
 * The cow herself in her first days after calving, once a day: down and unable to rise, the afterbirth not passed, off
 * her feed, a hard udder. What is seen is an Observation, so the Manager's work to see to her follows — within the hour
 * for a cow down or an afterbirth held. Hung on her Calving, not on her reaching Milking: a cow put in Milking on the
 * opening register, or by hand, has not just calved. Ketosis is read through her feed and her milk falling.
 */
const afterCalvingCheck = (): SopContent => ({
  name: { bn: "বিয়ানোর পর গাভী দেখা", en: "The cow after calving" },
  purpose: {
    bn: "বিয়ানোর পর প্রথম পাঁচ দিন প্রতিদিন গাভী দেখুন — উঠতে পারছে কিনা, ফুল পড়েছে কিনা, খাচ্ছে কিনা, ওলান ঠিক আছে কিনা",
    en: "Look at the cow each day for five days after calving — can she rise, has the afterbirth passed, is she eating, is her udder soft",
  },
  triggers: Array.from({ length: DAYS_LOOKED_AT_AFTER_CALVING }, (_, day) => ({
    kind: "event" as const,
    event: CALVED,
    offsetDays: day,
  })),
  appliesTo: { side: "dairy" },
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 24 * 60,
  steps: [
    {
      id: "look",
      text: { bn: "গাভীটিকে ভালো করে দেখুন", en: "Look the cow over" },
      repeatPerAnimal: true,
      evidence: [
        choice(true, [
          urgentChoice(ROUND_WORDS.downCow),
          urgentChoice(ROUND_WORDS.afterbirth),
          [ROUND_WORDS.offFeed, "খাবারে অরুচি", "Off feed"],
          [ROUND_WORDS.mastitis, "ওলান ফোলা/শক্ত", "Swollen or hard udder"],
        ]),
      ],
      skipReasons: [
        {
          bn: "সুস্থ — চোখে পড়ার মতো কিছু নেই",
          en: "Well — nothing to note",
          means: "nothing_to_note",
        },
      ],
      effect: { kind: "observation" },
    },
  ],
});

const newbornSecondFeed = (): SopContent => ({
  name: { bn: "বাছুরের দ্বিতীয় শাল দুধ", en: "Calf's second colostrum" },
  purpose: {
    bn: "জন্মের ১২ ঘণ্টার মধ্যে দ্বিতীয়বার শাল দুধ, আর নাভি আবার আয়োডিনে ডোবানো ও দেখা",
    en: "A second colostrum feed within 12 hours of birth, and the navel dipped again and looked at",
  },
  triggers: [{ kind: "event", event: "arrival" }],
  appliesTo: { side: "dairy", states: ["calf"] },
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: SECOND_FEED_GRACE_MINUTES,
  steps: [
    hisStep(
      "colostrum",
      "দ্বিতীয় শাল দুধ: প্রথমবারের অর্ধেকের মতো",
      "Second colostrum: about half the first",
      {
        evidence: [liters(4)],
        skipReasons: [SUCKLED_HER_DAM, NOT_NEWBORN],
      }
    ),
    hisStep(
      "navel",
      "নাভি আবার আয়োডিনে ডোবান; ফোলা, গরম বা পুঁজ দেখলে লিখুন",
      "Dip the navel again; note it if it is swollen, hot or discharging",
      {
        evidence: [
          choice(true, [
            [ROUND_WORDS.navel, "নাভি ফোলা বা পুঁজ", "Navel swollen or discharging"],
          ]),
        ],
        skipReasons: [
          {
            bn: "ডোবানো হয়েছে — নাভি ঠিক আছে",
            en: "Dipped — the navel is sound",
          },
          NOT_NEWBORN,
        ],
        effect: { kind: "observation" },
      }
    ),
  ],
});

// ── Weaning ─────────────────────────────────────────────────────────────────────────────────────────────────────────
//
// At three months (the Owner, 2026-09-29), with a weigh-in. DLS weans when a calf eats 1 kg of starter a day for three
// days and names 100–120 kg, which a crossbred calf does not reach by 90 days (about 64 kg at three months), so the
// weight is written down and never stops the weaning (NG-GLPP §12.1.1.1.1(b); docs/research/newborn-calf-care.md §7).

/** Weaned at three months, from the day she became a calf — her birth, for one born here. The standard Weaning raises
 *  her weaning then, and the farm's figures read a calf as grown from this age: one figure, so the two never part. */
export const WEANING_AFTER_DAYS = 90;

/** A weaning weight worth a second look: below 30 kg or above 200 (a crossbred calf is about 64 kg at 90 days). */
const WEANING_WEIGHT_KG = { min: 30, max: 200 } as const;

const NOT_READY_TO_WEAN = {
  bn: "এখনো নয় — দিনে ১ কেজি দানাদার খাচ্ছে না",
  en: "Not yet — not eating 1 kg of starter a day",
};

const weaning = (weanedBullPenId: string | undefined): SopContent => ({
  name: { bn: "বাছুরের দুধ ছাড়ানো", en: "Weaning" },
  purpose: {
    bn: "তিন মাসে: ওজন নিন, তারপর বকনা বকনা হিসেবে থাকে আর এঁড়ে বাছুর মোটাতাজাকরণ পেনে যায়",
    en: "At three months: weigh her, then a heifer calf stays a heifer and a bull calf goes to the fattening pen",
  },
  triggers: [{ kind: "state", state: "calf", offsetDays: WEANING_AFTER_DAYS }],
  appliesTo: { side: "dairy", states: ["calf"] },
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 24 * 60,
  steps: [
    hisStep(
      "starter",
      "তিন দিন ধরে দিনে ১ কেজি দানাদার (স্টার্টার) খাচ্ছে?",
      "Eating 1 kg of starter a day for three days?",
      { skipReasons: [NOT_READY_TO_WEAN] }
    ),
    hisStep("weigh", "ওজন নিন", "Weigh her", {
      evidence: [
        {
          type: "number",
          required: true,
          unit: { bn: "কেজি", en: "kg" },
          min: WEANING_WEIGHT_KG.min,
          max: WEANING_WEIGHT_KG.max,
        },
      ],
      skipReasons: [{ bn: "দাঁড়িপাল্লা বা ফিতা নেই", en: "No scale or tape to hand" }],
      effect: { kind: "weigh_in" },
    }),
    hisStep(
      "wean",
      "দুধ ছাড়ান: বকনা এখানেই থাকবে, এঁড়ে বাছুর মোটাতাজাকরণ পেনে যাবে",
      "Wean her: a heifer calf stays here, a bull calf goes to the fattening pen",
      {
        evidence: [
          choice(true, [
            [STAYS_A_HEIFER, "বকনা হিসেবে থাকবে", "Stays as a heifer"],
            ...(weanedBullPenId
              ? [
                  [weanedBullPenId, "মোটাতাজাকরণ পেন", "The fattening pen"] as [
                    string,
                    string,
                    string,
                  ],
                ]
              : []),
          ]),
        ],
        skipReasons: [NOT_READY_TO_WEAN, { bn: "পাওয়া যায়নি", en: "Not found" }],
        effect: { kind: "wean" },
      }
    ),
  ],
});

// ── The calf's doses ────────────────────────────────────────────────────────────────────────────────────────────────
//
// Counted from her arrival, which for a calf born here is her birth. Ages from the DLS National Guidelines on Good
// Livestock Production Practices (June 2023) Appendix 31, and the worming from Roberts (1989, 1992) on _Toxocara
// vitulorum_, which reaches a calf in her dam's milk for about nine days — docs/research/newborn-calf-care.md §5–6.
// Each waits for the product the Vet names, with its withdrawal days, before it can be adopted. Brucellosis (heifer
// calves, four to eight months) is left out: a procedure cannot yet be told "heifers only".

/** Wormed at two weeks, once the worm has stopped coming in the milk (Roberts: 10–16 days). DLS Appendix 35 gives
 *  piperazine at 5–6 days, which is earlier than the infection ends and the weakest drug in trials; the Vet chooses. */
const CALF_DEWORM_AFTER_DAYS = 14;
/** FMD and anthrax from four months (NG-GLPP Appendix 31). */
const CALF_FIRST_VACCINES_AFTER_DAYS = 120;
/** The FMD booster a month after the first dose (NG-GLPP Appendix 31); six-monthly after that is the herd's campaign. */
const CALF_FMD_BOOSTER_AFTER_DAYS = 150;
/** HS and BQ from six months (NG-GLPP Appendix 31). */
const CALF_HS_BQ_AFTER_DAYS = 180;

/** Every calf and young heifer, however far along she is, and never a bought bull. */
const CALVES_AND_HEIFERS = {
  side: "dairy",
  states: ["calf", "heifer"],
} as const satisfies SopContent["appliesTo"];

/** A dose given to each calf on her own day. */
const herDose = (
  productId: string | undefined,
  bn: string,
  en: string,
  purpose: { bn: string; en: string },
  afterDays: number
): SopContent => ({
  ...hisDose(productId, bn, en, purpose, afterDays),
  appliesTo: CALVES_AND_HEIFERS,
});

const calfDeworming = (productId: string | undefined): SopContent => ({
  ...hisDrench(
    productId,
    "বাছুরের কৃমিনাশক",
    "Calf deworming",
    {
      bn: "দুই সপ্তাহ বয়সে বাছুরকে ওজন অনুযায়ী গোল কৃমির ওষুধ খাওয়ান — মায়ের দুধ দিয়ে কৃমি আসে প্রায় নয় দিন পর্যন্ত",
      en: "At two weeks, drench the calf by weight for roundworm — it reaches her in her dam's milk for about nine days",
    },
    CALF_DEWORM_AFTER_DAYS
  ),
  appliesTo: CALVES_AND_HEIFERS,
});

const calfFmd = (productId: string | undefined): SopContent =>
  herDose(
    productId,
    "বাছুরের ক্ষুরা রোগের টিকা",
    "Calf FMD vaccination",
    {
      bn: "চার মাস বয়সে প্রথম ক্ষুরা রোগের টিকা; এক মাস পরে বুস্টার",
      en: "The first FMD dose at four months; a booster a month later",
    },
    CALF_FIRST_VACCINES_AFTER_DAYS
  );

const calfFmdBooster = (productId: string | undefined): SopContent =>
  herDose(
    productId,
    "বাছুরের ক্ষুরা রোগের বুস্টার",
    "Calf FMD booster",
    {
      bn: "প্রথম ডোজের এক মাস পরে ক্ষুরা রোগের বুস্টার; তারপর খামারের ছয় মাস অন্তর টিকায়",
      en: "The FMD booster a month after the first dose; after that, the herd's six-monthly round",
    },
    CALF_FMD_BOOSTER_AFTER_DAYS
  );

const calfAnthrax = (productId: string | undefined): SopContent =>
  herDose(
    productId,
    "বাছুরের তড়কা রোগের টিকা",
    "Calf anthrax vaccination",
    {
      bn: "চার মাস বয়সে তড়কার টিকা, যেখানে তড়কা হয় — টিকার পর এক সপ্তাহ কোনো অ্যান্টিবায়োটিক নয়",
      en: "Anthrax at four months, where it occurs — no antibiotic for a week after it",
    },
    CALF_FIRST_VACCINES_AFTER_DAYS
  );

const calfHs = (productId: string | undefined): SopContent =>
  herDose(
    productId,
    "বাছুরের গলাফোলা রোগের টিকা",
    "Calf HS vaccination",
    {
      bn: "ছয় মাস বয়সে গলাফোলার টিকা; তারপর প্রতি বছর",
      en: "Hemorrhagic septicemia at six months; then every year",
    },
    CALF_HS_BQ_AFTER_DAYS
  );

const calfBq = (productId: string | undefined): SopContent =>
  herDose(
    productId,
    "বাছুরের বাদলা রোগের টিকা",
    "Calf BQ vaccination",
    {
      bn: "ছয় মাস বয়সে বাদলার টিকা; তারপর প্রতি বছর",
      en: "Black quarter at six months; then every year",
    },
    CALF_HS_BQ_AFTER_DAYS
  );

/** Under this much the tank is due its nitrogen: the AI companies' own floor is 10 cm, and the extension services say 15 and
 *  more, which leaves the week before the next look. */
const NITROGEN_LOW_CM = 15;

/**
 * Whoever came today written on the Attendance page before the Manager goes home. A day nobody marked is a day's wage asked
 * about at the end of the month, when nobody remembers. The marks are kept there and not here: a Step answers one question,
 * and the day asks it of every Wage Earner.
 */
const attendanceMarked = (): SopContent => ({
  name: { bn: "আজকের হাজিরা লেখা", en: "Mark today's attendance" },
  purpose: {
    bn: "কে এলেন, কে আধা দিন, কে ছুটিতে: দিনেরটা দিনেই হাজিরা ও মজুরি পাতায় লিখুন। মাস শেষের মজুরি এখান থেকেই আসে",
    en: "Who came, who came for half the day, who was off: written on the Attendance page the same day. The month's wages come from it",
  },
  triggers: [{ kind: "schedule", times: ["18:00"] }],
  wholeFarm: true,
  assignedRole: "manager",
  checkerRole: null,
  graceMinutes: 180,
  steps: [
    {
      id: "marked",
      text: {
        bn: "হাজিরা ও মজুরি পাতায় আজ সবার হাজিরা লেখা হয়েছে",
        en: "Everybody is marked for today on the Attendance page",
      },
      repeatPerAnimal: false,
      evidence: [{ type: "tick", required: true }],
      skipReasons: [],
    },
  ],
});

/** The semen tank's nitrogen, once a week: let run dry, every straw in it is lost, and nothing about the tank says so from
 *  outside but the frost on its neck. How it is measured and what the frost means are the AI companies' own words (Semex,
 *  Semen tank management, 2018). */
const semenNitrogen = (): SopContent => ({
  name: { bn: "সিমেনের নাইট্রোজেন দেখা", en: "Check the semen tank's nitrogen" },
  purpose: {
    bn: "ট্যাংকের তরল নাইট্রোজেন মেপে লিখুন। ফুরিয়ে গেলে সব সিমেন নষ্ট হয়",
    en: "Measure the liquid nitrogen and write it down. Let it run out and every straw is lost",
  },
  triggers: [{ kind: "schedule", times: ["10:00"], weekdays: [6] }],
  wholeFarm: true,
  assignedRole: "manager",
  checkerRole: null,
  graceMinutes: 24 * 60,
  steps: [
    {
      id: "frost",
      text: {
        bn: "ট্যাংকের গলার বাইরে বরফ জমেছে কি না দেখুন। জমলে ট্যাংক নষ্ট হচ্ছে: সিমেন তখনই অন্য ট্যাংকে নিন",
        en: "Look for frost outside the tank's neck. Frost there means the tank is failing: move the semen to another at once",
      },
      repeatPerAnimal: false,
      evidence: [
        {
          type: "choice",
          required: true,
          choices: [
            { value: "none", label: { bn: "বরফ নেই", en: "No frost" } },
            { value: "frost", label: { bn: "বরফ জমেছে", en: "Frost" } },
          ],
        },
      ],
      skipReasons: [],
    },
    {
      id: "level",
      text: {
        bn: "চশমা পরুন। কাঠ বা প্লাস্টিকের কাঠি (ধাতু বা পাইপ নয়) তলায় নামিয়ে বরফ জমা অংশ মাপুন। ১৫ সেমির কম হলে আজই নাইট্রোজেন আনান",
        en: "Wear glasses. Lower a wooden or plastic stick (never metal or a pipe) to the bottom and measure the frosted part. Under 15 cm, send for nitrogen today",
      },
      repeatPerAnimal: false,
      evidence: [
        {
          type: "number",
          required: true,
          label: { bn: "নাইট্রোজেন কতটা", en: "Nitrogen" },
          unit: { bn: "সেমি", en: "cm" },
          min: NITROGEN_LOW_CM,
          max: 60,
        },
      ],
      skipReasons: [],
    },
  ],
});

/** Every animal past being a calf, whose own doses come at her age: the herd a Campaign of the year is given to. Not one
 *  Ready for Sale, whose withdrawal would hold up the sale she is ready for. */
const PAST_CALFHOOD: AnimalState[] = [
  "heifer",
  "pregnant_heifer",
  "milking",
  "dry",
  "quarantine",
  "fattening",
];

/**
 * A herd Campaign given on the first Saturday of the months named (the Owner, 2026-12-06): the dairy herd's
 * vaccinations, which until then only a bull bought in was given, on his own days.
 */
const inTheMonths = (
  content: SopContent,
  months: number[],
  states: AnimalState[],
  purpose: { bn: string; en: string }
): SopContent => ({
  ...content,
  purpose,
  triggers: [
    {
      kind: "schedule",
      times: ["09:00"],
      weekdays: [6],
      firstOfTheMonth: true,
      months,
    },
  ],
  appliesTo: { states },
});

/** Hemorrhagic septicemia before the rains and again before winter: April and October (DLS GLPP 2023). */
const herdHsVaccination = (productId: string | undefined): SopContent =>
  inTheMonths(
    vaccination(productId, "পালের গলাফোলা টিকা", "Herd HS vaccination"),
    [4, 10],
    PAST_CALFHOOD,
    {
      bn: "বর্ষার আগে (এপ্রিল) আর শীতের আগে (অক্টোবর) পালের প্রতিটি পশুকে গলাফোলা টিকা দিন — বাছুর তার বয়সে নিজের টিকা পায়",
      en: "Vaccinate every animal for hemorrhagic septicemia before the rains (April) and before winter (October) — a calf has hers at her age",
    }
  );

/** Black quarter once a year before the rains, for the young stock it kills: up to two and a half to three years. */
const herdBqVaccination = (productId: string | undefined): SopContent =>
  inTheMonths(
    vaccination(productId, "পালের বাদলা টিকা", "Herd BQ vaccination"),
    [4],
    ["heifer", "pregnant_heifer", "quarantine", "fattening"],
    {
      bn: "প্রতি বছর বর্ষার আগে (এপ্রিল) বকনা আর মোটাতাজার পশুকে বাদলা টিকা দিন — তিন বছরের বেশি বয়সী পশুর লাগে না",
      en: "Vaccinate the heifers and the fattening animals for black quarter each year before the rains (April) — not needed past three years",
    }
  );

/** Anthrax once a year, where it occurs, on the Vet's advice: March, before the rains bring the spores up. */
const herdAnthraxVaccination = (productId: string | undefined): SopContent =>
  inTheMonths(
    vaccination(productId, "পালের তড়কা টিকা", "Herd anthrax vaccination"),
    [3],
    PAST_CALFHOOD,
    {
      bn: "যে এলাকায় তড়কা হয়, ভেটের পরামর্শে প্রতি বছর মার্চে পালের প্রতিটি পশুকে তড়কা টিকা দিন — টিকার পর এক সপ্তাহ অ্যান্টিবায়োটিক নয়",
      en: "Where anthrax occurs, on the Vet's advice, vaccinate every animal each March — no antibiotic for a week after it",
    }
  );

/**
 * Mastitis no eye can see: once a month after the morning milking, each quarter's milk in the paddle with the reagent
 * (the California Mastitis Test). A gel is mastitis before the udder swells, and work for the Manager and the Vet.
 */
const mastitisTest = (): SopContent => ({
  name: { bn: "ম্যাস্টাইটিস পরীক্ষা (সিএমটি)", en: "Mastitis test (CMT)" },
  purpose: {
    bn: "মাসে একবার সকালের দোহনের পর প্রতিটি দুধেল গাভীর চার বাঁটের দুধ সিএমটি প্যাডলে পরীক্ষা করুন — জেল জমলে লুকানো ম্যাস্টাইটিস",
    en: "Once a month after the morning milking, test each cow's four quarters in the CMT paddle — a gel is hidden mastitis",
  },
  triggers: [
    {
      kind: "schedule",
      times: ["07:00"],
      weekdays: [0],
      firstOfTheMonth: true,
    },
  ],
  appliesTo: { side: "dairy", states: ["milking"] },
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 6 * 60,
  steps: [
    {
      id: "cmt",
      text: {
        bn: "চার বাঁটের দুধ প্যাডলে নিয়ে সমান রিএজেন্ট মিশিয়ে ১০ সেকেন্ড ঘোরান",
        en: "Take each quarter's milk in the paddle, add as much reagent, swirl for ten seconds",
      },
      repeatPerAnimal: true,
      evidence: [
        choice(true, [
          [
            ROUND_WORDS.hiddenMastitis,
            "জেল জমেছে — পজিটিভ",
            "Gel formed — positive",
          ],
        ]),
      ],
      skipReasons: [
        {
          bn: "নেগেটিভ — সব বাঁট পরিষ্কার",
          en: "Negative — every quarter clear",
          means: "nothing_to_note",
        },
      ],
      effect: { kind: "observation" },
    },
  ],
});

/** The year's tests are a day's work at most: overdue the next day. */
const MAX_LATE_TEST_MINUTES = 24 * 60;

/**
 * Brucellosis and tuberculosis once a year, by the Vet: blood for brucellosis, a skin test for tuberculosis. Both pass
 * to the people who milk and drink — a positive animal is set apart and is work for the Manager and the Vet.
 */
const brucellaTbTest = (): SopContent => ({
  name: {
    bn: "ব্রুসেলোসিস ও যক্ষ্মা পরীক্ষা",
    en: "Brucellosis and tuberculosis test",
  },
  purpose: {
    bn: "বছরে একবার (জানুয়ারি) ভেট প্রতিটি গাভী আর বকনার রক্তে ব্রুসেলা আর চামড়ায় যক্ষ্মা পরীক্ষা করবেন — দুটোই মানুষের রোগ, পজিটিভ পশু আলাদা করুন",
    en: "Once a year (January) the Vet tests each cow and heifer: blood for brucellosis, skin for tuberculosis — both pass to people; set a positive animal apart",
  },
  triggers: [
    {
      kind: "schedule",
      times: ["10:00"],
      weekdays: [6],
      firstOfTheMonth: true,
      months: [1],
    },
  ],
  appliesTo: {
    side: "dairy",
    states: ["heifer", "pregnant_heifer", "milking", "dry"],
  },
  assignedRole: "vet",
  checkerRole: "manager",
  graceMinutes: MAX_LATE_TEST_MINUTES,
  steps: [
    {
      id: "test",
      text: {
        bn: "রক্তের নমুনা নিন আর গলার চামড়ায় টিউবারকুলিন দিন; ৭২ ঘণ্টা পর ফলাফল লিখুন",
        en: "Take blood, and inject tuberculin in the neck skin; write the result 72 hours on",
      },
      repeatPerAnimal: true,
      evidence: [
        choice(true, [
          [ROUND_WORDS.brucellosis, "ব্রুসেলা পজিটিভ", "Brucellosis positive"],
          [ROUND_WORDS.tuberculosis, "যক্ষ্মা পজিটিভ", "Tuberculosis positive"],
        ]),
      ],
      skipReasons: [
        {
          bn: "দুটোই নেগেটিভ",
          en: "Both negative",
          means: "nothing_to_note",
        },
      ],
      effect: { kind: "observation" },
    },
  ],
});

/**
 * The heifer calf's brucellosis vaccine, once, at four to eight months: five months after she was born here, on the
 * Vet's product (the Owner, 2026-12-06). Heifers only — a bull calf is never given it.
 */
const calfBrucella = (productId: string | undefined): SopContent => ({
  ...herDose(
    productId,
    "বকনা বাছুরের ব্রুসেলা টিকা",
    "Heifer calf brucellosis vaccine",
    {
      bn: "ভেটের পরামর্শে বকনা বাছুরকে চার থেকে আট মাস বয়সে একবার ব্রুসেলা টিকা দিন — এঁড়ে বাছুরকে নয়",
      en: "On the Vet's advice, vaccinate each heifer calf for brucellosis once at four to eight months — never a bull calf",
    },
    150
  ),
  appliesTo: { side: "dairy", states: ["calf", "heifer"], sex: "female" },
});

/** Vaccines spoil out of the cold, and nobody can see it: the fridge read morning and evening, two to eight degrees. */
const vaccineFridge = (): SopContent => ({
  name: { bn: "টিকার ফ্রিজের তাপমাত্রা", en: "Vaccine fridge temperature" },
  purpose: {
    bn: "সকাল-বিকেল টিকা রাখার ফ্রিজের থার্মোমিটার দেখে লিখুন — ২ থেকে ৮ ডিগ্রির বাইরে গেলে টিকা নষ্ট হতে পারে, ভেটকে জানান",
    en: "Morning and evening, read the vaccine fridge's thermometer — outside 2 to 8 degrees a vaccine may be spoiled; tell the Vet",
  },
  triggers: [{ kind: "schedule", times: ["09:00", "18:00"] }],
  wholeFarm: true,
  assignedRole: "manager",
  checkerRole: null,
  graceMinutes: 2 * 60,
  steps: [
    {
      id: "temperature",
      text: { bn: "থার্মোমিটার দেখুন", en: "Read the thermometer" },
      repeatPerAnimal: false,
      evidence: [
        {
          type: "number",
          required: true,
          label: { bn: "তাপমাত্রা", en: "Temperature" },
          unit: { bn: "°সে", en: "°C" },
          min: 2,
          max: 8,
        },
      ],
      skipReasons: [],
    },
  ],
});

/** The dairy herd's own tick spray: ticks carry the blood parasites that kill cows and calves. Midweek, apart from the
 *  bulls' Monday, on a product the Vet chooses for a cow in milk. */
const dairyTickSpray = (productId: string | undefined): SopContent => ({
  name: { bn: "গাভী-বাছুরের আঁটুলি স্প্রে", en: "Tick spray — dairy" },
  purpose: {
    bn: "প্রতি সপ্তাহে গাভী, বকনা আর বাছুরকে আঁটুলি-মাছির স্প্রে দিন — দুধেল গাভীর জন্য দুধে প্রত্যাহার নেই এমন ওষুধ ভেট বেছে দেবেন",
    en: "Spray the cows, heifers and calves for ticks and flies each week — on a product the Vet chooses with no milk withdrawal",
  },
  triggers: [{ kind: "schedule", times: ["08:30"], weekdays: [3] }],
  appliesTo: { side: "dairy" },
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 8 * 60,
  steps: [
    {
      id: "spray",
      text: { bn: "স্প্রে করুন", en: "Spray her" },
      repeatPerAnimal: true,
      evidence: [{ type: "tick", required: true }],
      skipReasons: [UNWELL_LATER],
      effect: campaignDose(productId),
    },
  ],
});

export type PlaybookKey =
  | "morningMilking"
  | "eveningMilking"
  | "feeding"
  | "healthRound"
  | "seeToUnwell"
  | "seeToUnwellUrgent"
  | "insemination"
  | "pregnancyCheck"
  | "dryOff"
  | "calvingPrep"
  | "calvingRecord"
  | "newbornCalfCare"
  | "newbornSecondFeed"
  | "afterCalvingCheck"
  | "weaning"
  | "calfDeworming"
  | "calfFmd"
  | "calfFmdBooster"
  | "calfAnthrax"
  | "calfHs"
  | "calfBq"
  | "weighIn"
  | "heiferWeighIn"
  | "fmdVaccination"
  | "lsdVaccination"
  | "deworming"
  | "treatmentDose"
  | "burial"
  | "dlsReport"
  | "stockCount"
  | "medicineCount"
  | "headCount"
  | "cashCount"
  | "attendanceMarked"
  | "semenNitrogen"
  | "biosecurity"
  | "arrivalCheck"
  | "arrivalDeworming"
  | "arrivalFmd"
  | "arrivalLsd"
  | "hsVaccination"
  | "bqVaccination"
  | "anthraxVaccination"
  | "tickSpray"
  | "quarantineRelease"
  | "shedDisinfection"
  | "fmdBooster"
  | "dewormBooster"
  | "preSale"
  | "herdHsVaccination"
  | "herdBqVaccination"
  | "herdAnthraxVaccination"
  | "mastitisTest"
  | "brucellaTbTest"
  | "calfBrucella"
  | "vaccineFridge"
  | "dairyTickSpray";

/** What a standard SOP asks of the farm before it can be published: the farm's own calving Pen, or the product on
 *  its Drug List a campaign gives. Left blank, the SOP is refused publishing and says why. */
export type StandardSopNeed =
  | "calvingPen"
  | "weanedBullPen"
  | "calfDewormer"
  | "fmdVaccine"
  | "lsdVaccine"
  | "dewormer"
  | "flukeDrench"
  | "hsVaccine"
  | "bqVaccine"
  | "anthraxVaccine"
  | "tickSpray"
  | "brucellaVaccine";

export const STANDARD_SOP_NEEDS: Partial<Record<PlaybookKey, StandardSopNeed>> =
  {
    calvingPrep: "calvingPen",
    weaning: "weanedBullPen",
    calfDeworming: "calfDewormer",
    calfFmd: "fmdVaccine",
    calfFmdBooster: "fmdVaccine",
    calfAnthrax: "anthraxVaccine",
    calfHs: "hsVaccine",
    calfBq: "bqVaccine",
    fmdVaccination: "fmdVaccine",
    lsdVaccination: "lsdVaccine",
    deworming: "dewormer",
    arrivalDeworming: "flukeDrench",
    arrivalFmd: "fmdVaccine",
    arrivalLsd: "lsdVaccine",
    hsVaccination: "hsVaccine",
    bqVaccination: "bqVaccine",
    anthraxVaccination: "anthraxVaccine",
    tickSpray: "tickSpray",
    fmdBooster: "fmdVaccine",
    dewormBooster: "dewormer",
    herdHsVaccination: "hsVaccine",
    herdBqVaccination: "bqVaccine",
    herdAnthraxVaccination: "anthraxVaccine",
    calfBrucella: "brucellaVaccine",
    dairyTickSpray: "tickSpray",
  };

/** The needs that are one of the farm's Pens rather than a product on its Drug List. */
export const PEN_NEEDS = [
  "calvingPen",
  "weanedBullPen",
] as const satisfies readonly StandardSopNeed[];

/** Whether a need is one of the farm's Pens. */
export const isPenNeed = (
  need: StandardSopNeed
): need is (typeof PEN_NEEDS)[number] =>
  (PEN_NEEDS as readonly string[]).includes(need);

/** The farm's own Pen or product for each need, where it has named one. */
export type StandardSopChoices = Partial<Record<StandardSopNeed, string>>;

/** The Standard Playbook, with whatever the farm has named filled in and anything it has not left blank. */
export const standardPlaybook = (
  chosen: StandardSopChoices = {}
): Record<PlaybookKey, SopContent> => ({
  morningMilking: milkingSession("05:30", "সকালের দোহন", "Morning milking"),
  eveningMilking: milkingSession("16:30", "বিকেলের দোহন", "Evening milking"),
  feeding: feeding(),
  healthRound: healthRound(),
  seeToUnwell: seeToUnwell(false),
  seeToUnwellUrgent: seeToUnwell(true),
  insemination: artificialInsemination(),
  pregnancyCheck: pregnancyCheck(),
  dryOff: dryOff(),
  calvingPrep: calvingPrep(chosen.calvingPen),
  calvingRecord: calvingRecord(),
  newbornCalfCare: newbornCalfCare(),
  newbornSecondFeed: newbornSecondFeed(),
  afterCalvingCheck: afterCalvingCheck(),
  weaning: weaning(chosen.weanedBullPen),
  calfDeworming: calfDeworming(chosen.calfDewormer),
  calfFmd: calfFmd(chosen.fmdVaccine),
  calfFmdBooster: calfFmdBooster(chosen.fmdVaccine),
  calfAnthrax: calfAnthrax(chosen.anthraxVaccine),
  calfHs: calfHs(chosen.hsVaccine),
  calfBq: calfBq(chosen.bqVaccine),
  weighIn: weighIn(),
  heiferWeighIn: heiferWeighIn(),
  fmdVaccination: comesRound(
    vaccination(chosen.fmdVaccine, "ক্ষুরা রোগের (এফএমডি) টিকা", "FMD vaccination")
  ),
  // Once a year in February, before the biting flies of the hot months that carry it (the Owner, 2026-12-06).
  lsdVaccination: inTheMonths(
    vaccination(
      chosen.lsdVaccine,
      "লাম্পি স্কিন রোগের টিকা",
      "Lumpy skin vaccination"
    ),
    [2],
    PAST_CALFHOOD,
    {
      bn: "প্রতি বছর ফেব্রুয়ারিতে, গরমের মাছি আসার আগে, পালের প্রতিটি পশুকে লাম্পি স্কিন টিকা দিন",
      en: "Each February, before the flies of the hot months, vaccinate every animal for lumpy skin",
    }
  ),
  deworming: comesRound(deworming(chosen.dewormer)),
  treatmentDose: treatmentDose(),
  burial: burial(),
  dlsReport: dlsReport(),
  stockCount: stockCount(),
  medicineCount: medicineCount(),
  headCount: headCount(),
  cashCount: cashCount(),
  attendanceMarked: attendanceMarked(),
  semenNitrogen: semenNitrogen(),
  biosecurity: biosecurity(),
  arrivalCheck: arrivalCheck(),
  arrivalDeworming: arrivalDeworming(chosen.flukeDrench),
  arrivalFmd: arrivalFmd(chosen.fmdVaccine),
  arrivalLsd: arrivalLsd(chosen.lsdVaccine),
  hsVaccination: hsVaccination(chosen.hsVaccine),
  bqVaccination: bqVaccination(chosen.bqVaccine),
  anthraxVaccination: anthraxVaccination(chosen.anthraxVaccine),
  tickSpray: tickSpray(chosen.tickSpray),
  quarantineRelease: quarantineRelease(),
  shedDisinfection: shedDisinfection(),
  fmdBooster: fmdBooster(chosen.fmdVaccine),
  dewormBooster: dewormBooster(chosen.dewormer),
  preSale: preSale(),
  herdHsVaccination: herdHsVaccination(chosen.hsVaccine),
  herdBqVaccination: herdBqVaccination(chosen.bqVaccine),
  herdAnthraxVaccination: herdAnthraxVaccination(chosen.anthraxVaccine),
  mastitisTest: mastitisTest(),
  brucellaTbTest: brucellaTbTest(),
  calfBrucella: calfBrucella(chosen.brucellaVaccine),
  vaccineFridge: vaccineFridge(),
  dairyTickSpray: dairyTickSpray(chosen.tickSpray),
});
