/**
 * The standard lists a farm may start with instead of an empty store: the Feed Items a Bangladeshi dairy and
 * fattening farm feeds, the Rations those make, the medicines its Vet is most often asked for, and the diseases the
 * DLS must be told of. Names only — a price, a stock level, a Pen a Ration is fed to and a product's withdrawal days
 * are the farm's own facts, and the days the Vet's alone.
 */
import type { ExpectedGain } from "./expected-gain";
import type { RationLine, WeightBand } from "./feed";
import type { StandardSopNeed } from "./standard-playbook";

interface Named {
  bn: string;
  en: string;
}

export const STANDARD_FEED_ITEMS = {
  napier: { bn: "নেপিয়ার ঘাস", en: "Napier grass" },
  straw: { bn: "ধানের খড়", en: "Rice straw" },
  silage: { bn: "ভুট্টার সাইলেজ", en: "Maize silage" },
  bran: { bn: "গমের ভুসি", en: "Wheat bran" },
  mustardCake: { bn: "সরিষার খৈল", en: "Mustard oil cake" },
  maize: { bn: "ভাঙা ভুট্টা", en: "Crushed maize" },
  pulseHusk: { bn: "ডালের ভুসি", en: "Pulse husk" },
  concentrate: { bn: "ডেইরি কনসেনট্রেট", en: "Dairy concentrate" },
  minerals: { bn: "মিনারেল মিক্সচার", en: "Mineral mixture" },
  salt: { bn: "লবণ", en: "Salt" },
} as const satisfies Record<string, Named>;
export type StandardFeedKey = keyof typeof STANDARD_FEED_ITEMS;

export const STANDARD_FEED_KEYS = Object.keys(
  STANDARD_FEED_ITEMS
) as StandardFeedKey[];

/**
 * Feeds many farms buy or mix and no standard Ration names, so each is chosen on its own and never comes with the rest: the weekly
 * count asks after every feed on the list, and one the farm never buys is a line to answer for nothing.
 */
export const STANDARD_MORE_FEEDS = {
  molasses: { bn: "চিটাগুড়", en: "Molasses" },
  ricePolish: { bn: "চালের কুঁড়া", en: "Rice polish" },
  soybeanMeal: { bn: "সয়াবিন খৈল", en: "Soybean meal" },
  fatteningFeed: {
    bn: "মোটাতাজাকরণ ফিড (কেনা)",
    en: "Fattening feed (bought)",
  },
  // Poison by itself: it is mixed with molasses and straw, which is a feed made on the farm of its own.
  urea: { bn: "ইউরিয়া (খড় মাখাতে)", en: "Urea (for treating straw)" },
  // Sodium bicarbonate, a buffer in a concentrate — never washing soda, which burns.
  bakingSoda: { bn: "খাবার সোডা", en: "Baking soda" },
  // Made on the farm from straw, molasses and urea when there is no grass (standard-mix.ts).
  ureaStraw: { bn: "ইউরিয়া-মোলাসেস খড়", en: "Urea-molasses straw" },
  // Made on the farm, not bought: what the standard fattening mix makes (standard-mix.ts).
  fatteningMix: {
    bn: "মোটাতাজাকরণ দানাদার মিশ্রণ",
    en: "Fattening concentrate mix",
  },
  // Made on the farm too: the standard finishing mix, for a bull's last month or two (standard-mix.ts).
  finishingMix: {
    bn: "শেষ পর্যায়ের দানাদার মিশ্রণ",
    en: "Finishing concentrate mix",
  },
} as const satisfies Record<string, Named>;
export type StandardMoreFeedKey = keyof typeof STANDARD_MORE_FEEDS;
export const STANDARD_MORE_FEED_KEYS = Object.keys(
  STANDARD_MORE_FEEDS
) as StandardMoreFeedKey[];

/** What a cattle farm makes that no animal eats (CONTEXT.md: **Farm Product**), each in what it is sold by. */
export const STANDARD_FARM_PRODUCTS = {
  manure: { bn: "গোবর সার", en: "Cow dung manure", unit: "trolley" },
  wormCompost: { bn: "ভার্মিকম্পোস্ট", en: "Worm compost", unit: "kg" },
  dungCakes: { bn: "ঘুঁটে", en: "Dried dung cakes", unit: "sack" },
} as const satisfies Record<
  string,
  Named & { unit: "kg" | "sack" | "trolley" }
>;
export type StandardProductKey = keyof typeof STANDARD_FARM_PRODUCTS;
export const STANDARD_PRODUCT_KEYS = Object.keys(
  STANDARD_FARM_PRODUCTS
) as StandardProductKey[];

/** One line of a standard Ration: so many kg a day for each animal, or — marked — for every 100 kg of body weight. */
export type StandardLine =
  | readonly [StandardFeedKey, number]
  | readonly [StandardFeedKey, number, "per100kg"];

/** A Ration as the standard gives it: its lines, the weights it is written for, what it should put on them, and what
 *  it was worked out from. */
export interface StandardRation {
  name: Named;
  items: readonly StandardLine[];
  band?: WeightBand;
  gain?: ExpectedGain;
  /** Said with its first Version, so a farm reading it later knows where the figures came from. */
  note?: string;
}

/** A standard line as the farm's Ration keeps it, once its Feed Item has an id on this farm. */
export const rationLineOf = (
  [key, kg, per]: StandardLine,
  idOf: (key: StandardFeedKey) => string
): RationLine =>
  per === "per100kg"
    ? { feedItemId: idOf(key), kgPer100KgPerDay: kg }
    : { feedItemId: idOf(key), kgPerAnimalPerDay: kg };

/**
 * The fattening Rations by weight, 100 kg to 1000 kg, worked out from published standards rather than guessed:
 *
 * - Dry matter a day falls as a bull grows: about 2.9% of body weight at 125 kg down to 2.0% past 500 kg — ICAR 2013
 *   (2.5–3.0% for young stock) and NASEM 2016 via Univ. of Arkansas MP391 (about 2.0% for bulls of 635–816 kg).
 * - Concentrate is 45–55% of that dry matter: BLRI/BAU trials found 55:45 concentrate to roughage the cheapest for
 *   the same gain (Rashid et al. 2015, JAST 5:286), and ICAR puts the ceiling at 60% against acidosis.
 * - Crude protein 13.7% for the youngest down to 11% for the heaviest — above the temperate tables, as Bangladeshi
 *   trials formulate (12.5–14.5%; Joya et al. 2026 find tropical calves need more than NRC 1996).
 * - Mustard cake stays under 1–1.5 kg a day even for a 1000 kg bull (NDDB 2012); minerals 50 g a head for growing
 *   stock (NDDB), salt about 25–60 g.
 * - Feeds as analyzed in the region: napier 17% dry matter and 10.5% protein, rice straw 92% and 4%, crushed maize
 *   89% and 9.5%, wheat bran 89% and 15.5%, mustard cake 92% and 36%, pulse husk 89% and 16.7% (Feedipedia, NDDB
 *   2012, Siddque et al. 2015).
 *
 * Under 100 kg a calf lives on milk and calf starter, which is the calf's Ration, by the head. A bull bought in eats
 * the arrival Ration first, at 30% concentrate: cattle are stepped up to grain over three weeks at least (Merck).
 * Starting points, to be checked against the farm's own feed and the Vet — the Leftovers and the Average Daily Gain
 * say whether they suit.
 *
 * Each carries the gain it should put on a settled, dewormed crossbred bull eating it in full (docs/research/
 * expected-daily-gain.md): the low end at or under what the NRC (1996) energy equations give for the middle of the
 * band, the high end what crossbreds reached on like concentrate in Bangladeshi trials (Siddque 2015; Rashid 2015),
 * held near a kilo a day because the one higher figure is one trial of five bulls. Past 500 kg less, as intake falls
 * to 2% of weight and the gain is fatter. No BLRI, DLS or FAO source states a gain for a fattening ration; these are
 * the farm's to replace with its own.
 */
const BY_WEIGHT_NOTE =
  "প্রকাশিত খাদ্যমান (ICAR, NASEM, BLRI/BAU গবেষণা, NDDB) থেকে হিসাব করা; খাবার প্রতি ১০০ কেজি ওজনে, মিনারেল ও লবণ প্রতি পশু। নিজের খাবার আর ভেটের সাথে মিলিয়ে নিন।";

export const STANDARD_RATIONS = {
  milking: {
    name: { bn: "দোহনকালীন গাভীর রেশন", en: "Milking cow ration" },
    items: [
      ["napier", 25],
      ["straw", 4],
      ["silage", 8],
      ["concentrate", 6],
      ["mustardCake", 1],
      ["minerals", 0.1],
    ],
  },
  dry: {
    name: { bn: "শুকনো ও গর্ভবতী গাভীর রেশন", en: "Dry and close-up cow ration" },
    items: [
      ["napier", 20],
      ["straw", 5],
      ["bran", 2],
      ["mustardCake", 0.5],
      ["minerals", 0.1],
    ],
  },
  heifer: {
    name: { bn: "বকনার রেশন", en: "Heifer ration" },
    items: [
      ["napier", 15],
      ["straw", 3],
      ["bran", 1.5],
      ["minerals", 0.05],
    ],
  },
  calf: {
    name: { bn: "বাছুরের রেশন", en: "Calf ration" },
    items: [
      ["napier", 3],
      ["bran", 0.8],
      ["concentrate", 0.5],
    ],
    // Milk and calf starter, by the head. A fattening calf past 100 kg is pointed out for the bull starter.
    band: { fromKg: null, toKg: 100 },
    // Holstein-cross calves 0.35–0.42 to six months on farms (Rahman 2015); L×HF calves of 78 kg 0.36–0.53 (Joya 2026).
    gain: { lowKg: 0.35, highKg: 0.55 },
  },
  // Bought in: mostly grass and straw for the first two or three weeks, while the rumen learns grain.
  arrival: {
    name: { bn: "নতুন আসা ষাঁড়ের রেশন", en: "New arrival ration" },
    items: [
      ["napier", 5.65, "per100kg"],
      ["straw", 0.85, "per100kg"],
      ["maize", 0.2, "per100kg"],
      ["bran", 0.3, "per100kg"],
      ["mustardCake", 0.2, "per100kg"],
      ["pulseHusk", 0.15, "per100kg"],
      ["minerals", 0.05],
      ["salt", 0.03],
    ],
    note: BY_WEIGHT_NOTE,
  },
  bullStarter: {
    name: { bn: "ষাঁড় শুরুর রেশন", en: "Bull starter ration" },
    items: [
      ["napier", 5.65, "per100kg"],
      ["straw", 0.7, "per100kg"],
      ["maize", 0.35, "per100kg"],
      ["bran", 0.45, "per100kg"],
      ["mustardCake", 0.45, "per100kg"],
      ["pulseHusk", 0.2, "per100kg"],
      ["minerals", 0.04],
      ["salt", 0.025],
    ],
    band: { fromKg: 100, toKg: 150 },
    gain: { lowKg: 0.5, highKg: 0.8 },
    note: BY_WEIGHT_NOTE,
  },
  bullGrower: {
    name: { bn: "বাড়ন্ত ষাঁড়ের রেশন", en: "Bull grower ration" },
    items: [
      ["napier", 4.8, "per100kg"],
      ["straw", 0.75, "per100kg"],
      ["maize", 0.4, "per100kg"],
      ["bran", 0.4, "per100kg"],
      ["mustardCake", 0.35, "per100kg"],
      ["pulseHusk", 0.2, "per100kg"],
      ["minerals", 0.05],
      ["salt", 0.035],
    ],
    band: { fromKg: 150, toKg: 250 },
    gain: { lowKg: 0.6, highKg: 0.9 },
    note: BY_WEIGHT_NOTE,
  },
  bullFinisher: {
    name: { bn: "ষাঁড় মোটাতাজাকরণ রেশন ১", en: "Bull finisher ration 1" },
    items: [
      ["napier", 3.7, "per100kg"],
      ["straw", 0.7, "per100kg"],
      ["maize", 0.55, "per100kg"],
      ["bran", 0.4, "per100kg"],
      ["mustardCake", 0.2, "per100kg"],
      ["pulseHusk", 0.2, "per100kg"],
      ["minerals", 0.06],
      ["salt", 0.04],
    ],
    band: { fromKg: 250, toKg: 350 },
    gain: { lowKg: 0.65, highKg: 1 },
    note: BY_WEIGHT_NOTE,
  },
  bullLateFinisher: {
    name: { bn: "ষাঁড় মোটাতাজাকরণ রেশন ২", en: "Bull finisher ration 2" },
    items: [
      ["napier", 3.05, "per100kg"],
      ["straw", 0.55, "per100kg"],
      ["maize", 0.65, "per100kg"],
      ["bran", 0.35, "per100kg"],
      ["mustardCake", 0.2, "per100kg"],
      ["pulseHusk", 0.2, "per100kg"],
      ["minerals", 0.08],
      ["salt", 0.05],
    ],
    band: { fromKg: 350, toKg: 500 },
    gain: { lowKg: 0.7, highKg: 1 },
    note: BY_WEIGHT_NOTE,
  },
  heavyBull: {
    name: { bn: "বড় ষাঁড়ের রেশন", en: "Heavy bull ration" },
    items: [
      ["napier", 2.4, "per100kg"],
      ["straw", 0.55, "per100kg"],
      ["maize", 0.6, "per100kg"],
      ["bran", 0.3, "per100kg"],
      ["mustardCake", 0.1, "per100kg"],
      ["pulseHusk", 0.2, "per100kg"],
      ["minerals", 0.1],
      ["salt", 0.06],
    ],
    band: { fromKg: 500, toKg: null },
    gain: { lowKg: 0.55, highKg: 0.85 },
    note: BY_WEIGHT_NOTE,
  },
  sick: {
    name: { bn: "অসুস্থ পশুর নরম রেশন", en: "Sick animal soft ration" },
    items: [
      ["napier", 10],
      ["bran", 1],
      ["minerals", 0.05],
    ],
  },
} as const satisfies Record<string, StandardRation>;
export type StandardRationKey = keyof typeof STANDARD_RATIONS;

/** How firmly a standard Expected Gain stands on what was published: a figure trials of cattle like ours measured at
 *  that weight, one the trials only nearly reach, or one worked out where no trial went. */
export const GAIN_FIRMNESS = ["medium", "mediumLow", "low"] as const;
export type GainFirmness = (typeof GAIN_FIRMNESS)[number];

/**
 * How firm each standard Ration's Expected Gain is, and why, as docs/research/expected-daily-gain.md rates it — said
 * beside the figure on the Standards and sources page, so a weak one is known to be weak before the farm leans on it.
 * None is firmer than middling: the Bangladeshi trials are few, small and short.
 */
export const STANDARD_GAIN_FIRMNESS = {
  calf: {
    firmness: "mediumLow",
    why: {
      bn: "খামারের হলস্টেইন-সংকর বাছুর, আর সংকর ও রেড চিটাগাং বাছুরের গবেষণা।",
      en: "Holstein-cross calves on farms, and trials of crossbred and Red Chittagong calves.",
    },
  },
  bullStarter: {
    firmness: "low",
    why: {
      bn: "এত হালকা সংকর ষাঁড়ের কোনো গবেষণা নেই: রোগা ষাঁড়ে দানাদার, রেড চিটাগাং ষাঁড় আর খাদ্যশক্তির হিসাব থেকে।",
      en: "No trial of crossbred bulls this light: worked from thin bulls on concentrate, Red Chittagong bulls and feed-energy arithmetic.",
    },
  },
  bullGrower: {
    firmness: "mediumLow",
    why: {
      bn: "বেশি দানাদারে ব্রাহমা-সংকর ষাঁড় আর খাদ্যশক্তির হিসাব; হলস্টেইন-সংকরের দুটি গবেষণায় তিন গুণ অমিল।",
      en: "Brahman-cross bulls on richer rations and feed-energy arithmetic; two Holstein-cross trials disagree threefold.",
    },
  },
  bullFinisher: {
    firmness: "medium",
    why: {
      bn: "একই রকম দানাদারে দেশের হলস্টেইন-সংকর ও ব্রাহমা-সংকর গবেষণা, আর ৩০০ কেজিতে BLRI-এর নিজের সংখ্যা।",
      en: "Holstein-cross and Brahman-cross trials in Bangladesh on like concentrate, and BLRI's own figure at 300 kg.",
    },
  },
  bullLateFinisher: {
    firmness: "mediumLow",
    why: {
      bn: "প্রায় ৪৩০ কেজি পর্যন্ত ব্রাহমা-সংকর ষাঁড়; দেশে এর চেয়ে ভারী কোনো গবেষণা নেই।",
      en: "Brahman-cross bulls to about 430 kg; no Bangladeshi trial went heavier.",
    },
  },
  heavyBull: {
    firmness: "low",
    why: {
      bn: "দেশে কোনো গবেষণা নেই: শুধু খাদ্যশক্তির হিসাব।",
      en: "No Bangladeshi trial: feed-energy arithmetic only.",
    },
  },
} as const satisfies Partial<
  Record<StandardRationKey, { firmness: GainFirmness; why: Named }>
>;

/** Put on the Drug List for the Vet to fill in: without withdrawal days nothing may prescribe them yet. */
export const STANDARD_DRUGS = {
  oxytet: {
    bn: "অক্সিটেট্রাসাইক্লিন ২০% ইনজেকশন",
    en: "Oxytetracycline 20% LA injection",
  },
  penstrep: { bn: "পেনিসিলিন-স্ট্রেপটোমাইসিন", en: "Penicillin-Streptomycin" },
  ceftiofur: { bn: "সেফটিওফার ইনজেকশন", en: "Ceftiofur injection" },
  meloxicam: { bn: "মেলোক্সিক্যাম ইনজেকশন", en: "Meloxicam injection" },
  intramammary: {
    bn: "ওলানের টিউব (ক্লক্সাসিলিন)",
    en: "Intramammary tube (Cloxacillin)",
  },
  calcium: { bn: "ক্যালসিয়াম বোরোগ্লুকোনেট", en: "Calcium borogluconate" },
  fmd: { bn: "এফএমডি টিকা (ট্রাইভ্যালেন্ট)", en: "FMD vaccine (trivalent)" },
  lsd: { bn: "লাম্পি স্কিন টিকা", en: "Lumpy skin disease vaccine" },
  albendazole: { bn: "অ্যালবেনডাজল কৃমিনাশক", en: "Albendazole drench" },
  // For liver fluke, which two Bangladesh studies (2022, 2026) found triclabendazole no longer clears.
  oxyclozanide: {
    bn: "অক্সিক্লোজানাইড (কলিজা কৃমির ওষুধ)",
    en: "Oxyclozanide (liver fluke drench)",
  },
  hs: { bn: "গলাফোলা রোগের টিকা", en: "Hemorrhagic septicemia (HS) vaccine" },
  bq: { bn: "বাদলা রোগের টিকা", en: "Black quarter (BQ) vaccine" },
  anthrax: { bn: "তড়কা রোগের টিকা", en: "Anthrax vaccine" },
  // A heifer calf's, once, at four to eight months (the Owner, 2026-12-06). The Vet may name another strain.
  brucella: {
    bn: "ব্রুসেলা রোগের টিকা (এস-১৯)",
    en: "Brucellosis vaccine (S19)",
  },
  // For the calf's roundworm, Toxocara vitulorum: 97% in trials, where piperazine cleared 42–57%
  // (docs/research/newborn-calf-care.md §5). The Vet may name another.
  pyrantel: {
    bn: "পাইরান্টেল (বাছুরের গোল কৃমি)",
    en: "Pyrantel (calf roundworm)",
  },
  cypermethrin: {
    bn: "সাইপারমেথ্রিন স্প্রে (আঁটুলি ও মাছি)",
    en: "Cypermethrin spray (ticks and flies)",
  },
} as const satisfies Record<string, Named>;
export type StandardDrugKey = keyof typeof STANDARD_DRUGS;

/** The standard product each campaign in the Standard Playbook would give, offered first when the Owner adopts it. */
export const STANDARD_DRUG_FOR: Record<
  Exclude<StandardSopNeed, "calvingPen" | "weanedBullPen">,
  StandardDrugKey
> = {
  fmdVaccine: "fmd",
  lsdVaccine: "lsd",
  dewormer: "albendazole",
  flukeDrench: "oxyclozanide",
  hsVaccine: "hs",
  bqVaccine: "bq",
  anthraxVaccine: "anthrax",
  tickSpray: "cypermethrin",
  calfDewormer: "pyrantel",
  brucellaVaccine: "brucella",
};

/**
 * The diseases a farm must report to the Upazila Livestock Office, with the other names a Vet or a farm writes them by —
 * the letters, the old spellings, the name without "রোগ" — so a report is never missed for a spelling.
 */
export const STANDARD_NOTIFIABLE_DISEASES = [
  {
    bn: "ক্ষুরা রোগ",
    en: "Foot-and-mouth disease",
    otherNames: ["ক্ষুরা", "খুরা রোগ", "খুরা", "এফএমডি", "FMD"],
  },
  {
    bn: "তড়কা",
    en: "Anthrax",
    otherNames: ["তড়কা রোগ", "অ্যানথ্রাক্স", "এনথ্রাক্স"],
  },
  {
    bn: "লাম্পি স্কিন ডিজিজ",
    en: "Lumpy skin disease",
    otherNames: ["লাম্পি", "লাম্পি স্কিন", "এলএসডি", "LSD"],
  },
  {
    bn: "গলাফোলা",
    en: "Hemorrhagic septicemia",
    otherNames: [
      "গলা ফোলা",
      "গলাফোলা রোগ",
      "হেমোরেজিক সেপ্টিসেমিয়া",
      "Hemorrhagic septicemia",
      "HS",
    ],
  },
  {
    bn: "বাদলা",
    en: "Black quarter",
    otherNames: ["বাদলা রোগ", "ব্ল্যাক কোয়ার্টার", "Blackleg", "BQ"],
  },
  {
    bn: "ব্রুসেলোসিস",
    en: "Brucellosis",
    otherNames: ["ব্রুসেলা", "Brucella"],
  },
] as const satisfies readonly (Named & { otherNames: readonly string[] })[];

/**
 * The breeds a Bangladeshi dairy and fattening farm meets: the local cattle and the four local breeds BLRI
 * recognizes, and the imported breeds and their crosses. Spelled as the farm writes them — ক্রস, not সংকর. Every farm
 * is given these the first time it opens its list, and keeps any it already wrote under the same name.
 */
export const STANDARD_BREEDS = {
  local: { bn: "দেশি", en: "Local" },
  redChittagong: { bn: "রেড চিটাগাং", en: "Red Chittagong" },
  pabna: { bn: "পাবনা ক্যাটল", en: "Pabna" },
  munshiganj: { bn: "মুন্সিগঞ্জ ক্যাটল", en: "Munshiganj" },
  northBengalGrey: { bn: "নর্থ বেঙ্গল গ্রে", en: "North Bengal Grey" },
  friesian: { bn: "হলস্টেইন ফ্রিজিয়ান", en: "Holstein Friesian" },
  friesianCross: {
    bn: "হলস্টেইন ফ্রিজিয়ান ক্রস",
    en: "Holstein Friesian cross",
  },
  sahiwal: { bn: "শাহীওয়াল", en: "Sahiwal" },
  sahiwalCross: { bn: "শাহীওয়াল ক্রস", en: "Sahiwal cross" },
  jersey: { bn: "জার্সি", en: "Jersey" },
  jerseyCross: { bn: "জার্সি ক্রস", en: "Jersey cross" },
  redSindhi: { bn: "রেড সিন্ধি", en: "Red Sindhi" },
  brahman: { bn: "ব্রাহমা", en: "Brahman" },
  brahmanCross: { bn: "ব্রাহমা ক্রস", en: "Brahman cross" },
} as const satisfies Record<string, Named>;
export type StandardBreedKey = keyof typeof STANDARD_BREEDS;
export const STANDARD_BREED_KEYS = Object.keys(
  STANDARD_BREEDS
) as StandardBreedKey[];

/** The standard breeds that are deshi, the country's own cattle: local cattle and the local breeds BLRI recognizes. The
 *  crosses and the pure imported breeds are not — no trial found them gaining less than a cross on the same Ration
 *  (docs/research/expected-daily-gain.md §4). */
export const DESHI_BREEDS: readonly StandardBreedKey[] = [
  "local",
  "redChittagong",
  "pabna",
  "munshiganj",
  "northBengalGrey",
];

/** What the Owner may start the farm with, a tick each. Rations bring the Feed Items they name. */
export const STANDARD_KINDS = [
  "feed",
  "rations",
  "health",
  "products",
] as const;
export type StandardKind = (typeof STANDARD_KINDS)[number];
