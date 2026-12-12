/**
 * The standard Rations as a chart to write a Ration by (the Owner, 2026-12-11): each standard Ration's lines, what
 * they come to a day for an animal of a given weight, and the farm's own Feed Items they are — so a Ration being
 * written may be filled from one, and changed to suit the farm before it is saved.
 */
import type { RationLine } from "./feed";
import { feedUnitOf } from "./feed-units";
import { nameAsCompared } from "./names";
import type {
  StandardFeedKey,
  StandardMoreFeedKey,
  StandardRationKey,
} from "./standard";
import {
  STANDARD_FEED_ITEMS,
  STANDARD_MORE_FEEDS,
  STANDARD_RATIONS,
} from "./standard";

/** Every standard feed by its names: those the Rations name, and those chosen on their own. */
export const ANY_STANDARD_FEED = {
  ...STANDARD_FEED_ITEMS,
  ...STANDARD_MORE_FEEDS,
};
export type AnyStandardFeedKey = StandardFeedKey | StandardMoreFeedKey;

/** A line as the chart shows it: a standard Ration's, or one a mix has put in its place — any standard feed. */
export type AnyStandardLine =
  | readonly [AnyStandardFeedKey, number]
  | readonly [AnyStandardFeedKey, number, "per100kg"];

/** The standard Rations in the order the chart reads them: a bought bull from arrival to the heaviest, then the calf,
 *  the cows and the sick. */
export const STANDARD_RATION_CHART = [
  "arrival",
  "bullStarter",
  "bullGrower",
  "bullFinisher",
  "bullLateFinisher",
  "heavyBull",
  "calf",
  "heifer",
  "milking",
  "dry",
  "sick",
] as const satisfies readonly StandardRationKey[];

/** What one standard line comes to a day for one animal of so many kilos: a line by the head is the same for all. */
export const standardKgADay = (
  [, kg, per]: AnyStandardLine,
  weightKg: number
): number => (per === "per100kg" ? (kg * weightKg) / 100 : kg);

/** The weight to work a standard Ration out at, where nobody said one: the middle of its band, or a band's one end. */
export const chartWeightOf = (key: StandardRationKey): number | null => {
  const ration = STANDARD_RATIONS[key];
  if (!("band" in ration)) {
    return null;
  }
  const { fromKg, toKg } = ration.band;
  if (fromKg !== null && toKg !== null) {
    return (fromKg + toKg) / 2;
  }
  return fromKg ?? toKg;
};

/**
 * The other names a farm's list may call a standard feed by — the way it is said in the market and spelled on two
 * keyboards: "ধানের কুড়া" for rice polish, "ভুট্টা ভাঙ্গা" for crushed maize. Only for finding the farm's own feed;
 * the standard's name is the one a feed is added by.
 */
const ALSO_CALLED: Partial<Record<AnyStandardFeedKey, readonly string[]>> = {
  ricePolish: ["চালের কুড়া", "ধানের কুঁড়া", "ধানের কুড়া", "কুঁড়া", "কুড়া"],
  maize: ["ভাঙ্গা ভুট্টা", "ভুট্টা ভাঙা", "ভুট্টা ভাঙ্গা", "ভুট্টা", "Maize", "Broken maize"],
  bran: ["গমের ভূষি", "ভুসি", "Bran"],
  mustardCake: ["সরিষা খৈল", "সরিষার খইল", "সরিষা খইল", "Mustard cake"],
  soybeanMeal: ["সয়াবিন মিল", "সয়াবিন খইল", "সয়াবিনের খৈল", "Soybean cake"],
  minerals: ["মিনারেল", "মিনারেল প্রিমিক্স", "Minerals"],
  salt: ["খাবার লবণ"],
  silage: ["সাইলেজ", "ভুট্টা সাইলেজ", "Silage"],
  molasses: ["চিটা গুড়", "ঝোলাগুড়", "মোলাসেস"],
  urea: ["ইউরিয়া", "ইউরিয়া সার", "Urea"],
  ureaStraw: [
    "ইউরিয়া মোলাসেস খড়",
    "ইউএমএস",
    "ইউএমএস খড়",
    "UMS",
    "Urea molasses straw",
  ],
  finishingMix: [
    "শেষ পর্যায়ের মিশ্রণ",
    "ফিনিশিং মিশ্রণ",
    "ফিনিশার মিশ্রণ",
    "Finishing mix",
    "Finisher mix",
  ],
  bakingSoda: [
    "বেকিং সোডা",
    "খাবারের সোডা",
    "সোডিয়াম বাইকার্বনেট",
    "Sodium bicarbonate",
  ],
};

/** A Feed Item as the chart reads the farm's list. */
export interface FarmFeed {
  id: string;
  nameBn: string;
  nameEn?: string | null;
  unit: string;
  retiredAt: Date | null;
}

/** The farm's Feed Item that goes by a standard feed's name, in either language or as the market says it, as the farm
 *  compares names — one on the list before one taken off it. */
export const farmFeedFor = (
  key: AnyStandardFeedKey,
  feeds: readonly FarmFeed[]
): FarmFeed | null => {
  const wanted = new Set(
    [
      ANY_STANDARD_FEED[key].bn,
      ANY_STANDARD_FEED[key].en,
      ...(ALSO_CALLED[key] ?? []),
    ].map(nameAsCompared)
  );
  const named = feeds.filter((one) =>
    [one.nameBn, one.nameEn ?? ""]
      .filter((name) => name !== "")
      .some((name) => wanted.has(nameAsCompared(name)))
  );
  return named.find((one) => one.retiredAt === null) ?? named[0] ?? null;
};

/** Why a standard line has no feed of the farm's to go in: none goes by its name on the list, or the farm's is counted
 *  in liters or bundles, which the standard's kilos cannot be put in. */
export type ChartGap = "not_had" | "not_in_kilos";

/** One line of a standard Ration held against the farm's list: the standard's feed, and the farm's where it has it. */
export interface ChartLine {
  feed: AnyStandardFeedKey;
  line: AnyStandardLine;
  feedItemId: string | null;
  gap: ChartGap | null;
}

/** What keeps a standard line out of the farm's Ration, or nothing where the farm's feed may take it. */
export const chartGapOf = (had: FarmFeed | null): ChartGap | null => {
  if (had === null || had.retiredAt !== null) {
    return "not_had";
  }
  return feedUnitOf(had.unit) === "kg" ? null : "not_in_kilos";
};

/**
 * Standard lines held against the farm's Feed Items: every line, with the farm's feed it is where the farm has one
 * on its list, and the Ration's lines as the farm would save them — the lines whose feed the farm has not, left out
 * and said, never invented.
 */
export const linesOnTheFarm = (
  standard: readonly AnyStandardLine[],
  feeds: readonly FarmFeed[]
): { lines: ChartLine[]; fills: RationLine[] } => {
  const lines = standard.map((line): ChartLine => {
    const had = farmFeedFor(line[0], feeds);
    const gap = chartGapOf(had);
    return {
      feed: line[0],
      line,
      feedItemId: had && gap === null ? had.id : null,
      gap,
    };
  });
  const fills = lines.flatMap(({ line, feedItemId }) => {
    if (feedItemId === null) {
      return [];
    }
    const [, kg, per] = line;
    return [
      per === "per100kg"
        ? { feedItemId, kgPer100KgPerDay: kg }
        : { feedItemId, kgPerAnimalPerDay: kg },
    ];
  });
  return { lines, fills };
};

/** A standard Ration held against the farm's Feed Items, as it is written. */
export const standardRationOnTheFarm = (
  key: StandardRationKey,
  feeds: readonly FarmFeed[]
): { lines: ChartLine[]; fills: RationLine[] } =>
  linesOnTheFarm(STANDARD_RATIONS[key].items, feeds);
