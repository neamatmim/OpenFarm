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
  StandardLine,
  StandardRationKey,
} from "./standard";
import { STANDARD_FEED_ITEMS, STANDARD_RATIONS } from "./standard";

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
  [, kg, per]: StandardLine,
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

/** A Feed Item as the chart reads the farm's list. */
interface FarmFeed {
  id: string;
  nameBn: string;
  nameEn?: string | null;
  unit: string;
  retiredAt: Date | null;
}

/** The farm's Feed Item that goes by a standard feed's name, in either language, as the farm compares names — one on
 *  the list before one taken off it. */
export const farmFeedFor = (
  key: StandardFeedKey,
  feeds: readonly FarmFeed[]
): FarmFeed | null => {
  const wanted = new Set(
    [STANDARD_FEED_ITEMS[key].bn, STANDARD_FEED_ITEMS[key].en].map(
      nameAsCompared
    )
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
  feed: StandardFeedKey;
  line: StandardLine;
  feedItemId: string | null;
  gap: ChartGap | null;
}

/** What keeps a standard line out of the farm's Ration, or nothing where the farm's feed may take it. */
const gapOf = (had: FarmFeed | null): ChartGap | null => {
  if (had === null || had.retiredAt !== null) {
    return "not_had";
  }
  return feedUnitOf(had.unit) === "kg" ? null : "not_in_kilos";
};

/**
 * A standard Ration held against the farm's Feed Items: every line, with the farm's feed it is where the farm has one
 * on its list, and the Ration's lines as the farm would save them — the lines whose feed the farm has not, left out
 * and said, never invented.
 */
export const standardRationOnTheFarm = (
  key: StandardRationKey,
  feeds: readonly FarmFeed[]
): { lines: ChartLine[]; fills: RationLine[] } => {
  const lines = STANDARD_RATIONS[key].items.map((line): ChartLine => {
    const had = farmFeedFor(line[0], feeds);
    const gap = gapOf(had);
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
