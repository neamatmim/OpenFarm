/**
 * The standard mixes a farm may make its own concentrate by (the Owner, 2026-12-12): so many parts in a hundred of
 * each feed, and the Feed Making they come to for as many kilos as the farm will make — each feed its share, to a
 * tenth of a kilo, the shares coming to the whole.
 */
import { SMALLEST_FEED_AMOUNT } from "./feed";
import { feedUnitOf } from "./feed-units";
import type { StandardRationKey } from "./standard";
import { STANDARD_RATIONS } from "./standard";
import type {
  AnyStandardFeedKey,
  AnyStandardLine,
  ChartGap,
  FarmFeed,
} from "./standard-ration-chart";
import { chartGapOf, farmFeedFor } from "./standard-ration-chart";

/** One standard mix: the feed it makes, and each feed that goes in by its parts in a hundred. */
export interface StandardMix {
  makes: AnyStandardFeedKey;
  parts: readonly (readonly [AnyStandardFeedKey, number])[];
}

/**
 * The fattening concentrate, mixed from what the Owner's farm buys: maize for energy, wheat bran and rice polish for
 * fiber and fat, mustard and soybean cake for protein, with minerals and salt, and a part of baking soda against the
 * acid a rumen on grain makes — 1 in a hundred, the usual buffer, taken from the maize (the Owner, 2026-12-12). About 16–17% crude protein as fed, from
 * the regional figures standard.ts's Rations are worked from (maize 9.5%, wheat bran 15.5%, rice polish about 12.5%,
 * mustard cake 36%, soybean meal about 44%). Mustard cake kept to 12 and rice polish to 15 in a hundred: the cake is
 * bitter and harms past about 15, and polish turns rancid. A starting point, to be checked against the farm's own feed
 * and the Vet.
 */
export const STANDARD_MIXES = {
  /**
   * Urea-molasses straw, for when there is no grass: straw 82, molasses 15 and urea 3 in a hundred, as BLRI makes it —
   * the urea and molasses wetted and worked through chopped straw. Urea is poison given wrong: never to a calf under six
   * months, never dry or in the drinking water, a little at first.
   */
  ums: {
    makes: "ureaStraw",
    parts: [
      ["straw", 82],
      ["molasses", 15],
      ["urea", 3],
    ],
  },
  fattening: {
    makes: "fatteningMix",
    parts: [
      ["maize", 35],
      ["bran", 27],
      ["ricePolish", 15],
      ["mustardCake", 12],
      ["soybeanMeal", 7],
      ["minerals", 2],
      ["salt", 1],
      ["bakingSoda", 1],
    ],
  },
  /**
   * The finishing concentrate, for a bull's last month or two before sale (the Owner, 2026-12-13): more maize for the
   * energy that lays on finish, less cake, since a heavy bull is past building most of his frame — about 15% crude
   * protein as fed by the same regional figures, against the fattening mix's 16–17%, and cheaper by the cake it leaves
   * out. The same minerals, salt and baking soda; the same limits on mustard cake and rice polish.
   */
  finishing: {
    makes: "finishingMix",
    parts: [
      ["maize", 45],
      ["bran", 25],
      ["ricePolish", 12],
      ["mustardCake", 10],
      ["soybeanMeal", 4],
      ["minerals", 2],
      ["salt", 1],
      ["bakingSoda", 1],
    ],
  },
} as const satisfies Record<string, StandardMix>;
export type StandardMixKey = keyof typeof STANDARD_MIXES;

/** The standard Rations of a bull near sale, past 350 kg, read on the finishing mix; every other on the fattening mix. */
const ON_THE_FINISHING_MIX: ReadonlySet<StandardRationKey> = new Set([
  "bullLateFinisher",
  "heavyBull",
]);

/**
 * Which standard mix a bull's standard Ration is read on (the Owner, 2026-12-13): the finishing mix for one near sale,
 * the fattening mix for the rest — or the other, where the farm keeps only that one on its list.
 */
export const standardMixFor = (
  key: StandardRationKey,
  feeds: readonly FarmFeed[] = []
): "fattening" | "finishing" => {
  const meant = ON_THE_FINISHING_MIX.has(key) ? "finishing" : "fattening";
  const other = meant === "finishing" ? "fattening" : "finishing";
  const has = (mix: "fattening" | "finishing") =>
    chartGapOf(farmFeedFor(STANDARD_MIXES[mix].makes, feeds)) === null;
  return !has(meant) && has(other) ? other : meant;
};

/** The least a standard mix is made in: what puts a tenth of a kilo of its smallest part in. */
export const leastOfMix = (key: StandardMixKey): number => {
  let smallest = Number.POSITIVE_INFINITY;
  for (const [, part] of STANDARD_MIXES[key].parts) {
    smallest = Math.min(smallest, part);
  }
  return (SMALLEST_FEED_AMOUNT * 100) / smallest;
};

/** Whether so many kilos of a standard mix may be made: enough for a tenth of a kilo of its smallest part. */
export const enoughOfMix = (key: StandardMixKey, totalKg: number): boolean =>
  Number.isFinite(totalKg) && totalKg >= leastOfMix(key);

/** A figure to a tenth, as the store keeps feed. */
const toATenth = (kg: number): number => Math.round(kg * 10) / 10;

/** Each part's kilos for so many kilos of the mix, to a tenth, what rounding leaves put on the biggest part. */
export const mixShares = (key: StandardMixKey, totalKg: number): number[] => {
  const { parts } = STANDARD_MIXES[key];
  const shares = parts.map(([, part]) => toATenth((totalKg * part) / 100));
  let given = 0;
  let biggest = 0;
  for (const [at, share] of shares.entries()) {
    given += share;
    if (share > (shares[biggest] ?? 0)) {
      biggest = at;
    }
  }
  shares[biggest] = toATenth((shares[biggest] ?? 0) + totalKg - given);
  return shares;
};

/** One feed going into a standard mix: the farm's feed it is where it has one it may take kilos of, and its kilos. */
export interface MixInput {
  feed: AnyStandardFeedKey;
  part: number;
  kg: number;
  /** What goes in, in the farm's own unit for it: its kilos, or the liters they are of a feed it counts in liters. */
  amount: number;
  unit: "kg" | "liter";
  feedItemId: string | null;
  gap: ChartGap | null;
}

/** What a liter weighs of a standard feed a farm may count in liters: molasses, about 1.4 kg. */
export const KG_PER_LITER: Partial<Record<AnyStandardFeedKey, number>> = {
  molasses: 1.4,
};

/** One feed going in, held against the farm's: in kilos, or in liters where the farm counts it so and its weight is known. */
const inputOf = (
  feed: AnyStandardFeedKey,
  part: number,
  kg: number,
  feeds: readonly FarmFeed[]
): MixInput => {
  const had = farmFeedFor(feed, feeds);
  const gap = chartGapOf(had);
  const perLiter = KG_PER_LITER[feed];
  if (
    had &&
    gap === "not_in_kilos" &&
    perLiter !== undefined &&
    feedUnitOf(had.unit) === "liter"
  ) {
    return {
      feed,
      part,
      kg,
      amount: Math.round((kg / perLiter) * 10) / 10,
      unit: "liter",
      feedItemId: had.id,
      gap: null,
    };
  }
  return {
    feed,
    part,
    kg,
    amount: kg,
    unit: "kg",
    feedItemId: had && gap === null ? had.id : null,
    gap,
  };
};

/**
 * A standard mix held against the farm's Feed Items, for so many kilos: the feed it makes, where the farm has it, and
 * each feed going in with its kilos — the farm's own where it has one by name counted in kilos, and said where not.
 */
export const standardMixOnTheFarm = (
  key: StandardMixKey,
  totalKg: number,
  feeds: readonly FarmFeed[]
): {
  makes: { feedItemId: string | null; gap: ChartGap | null };
  inputs: MixInput[];
} => {
  const mix = STANDARD_MIXES[key];
  const shares = mixShares(key, totalKg);
  const madeAs = farmFeedFor(mix.makes, feeds);
  const madeGap = chartGapOf(madeAs);
  return {
    makes: {
      feedItemId: madeAs && madeGap === null ? madeAs.id : null,
      gap: madeGap,
    },
    inputs: mix.parts.map(([feed, part], at) =>
      inputOf(feed, part, shares[at] ?? 0, feeds)
    ),
  };
};

/** What a fattening Ration gives beside its concentrate: grass, straw, silage and urea-molasses straw, fed as they are. */
export const ROUGHAGE: ReadonlySet<AnyStandardFeedKey> = new Set([
  "napier",
  "straw",
  "silage",
  "ureaStraw",
]);

/** The lightest bull a fattening Ration is fed, where its band names none: a mix's salt and minerals are checked at it. */
const LIGHTEST_BULL_KG = 100;

/** The grams a top-up of salt or minerals is rounded to. */
const TOP_UP_GRAMS = 5;

/** The least top-up worth a line of its own: ten grams. Less is a pinch nobody weighs, and the mix nearly gives it. */
const LEAST_TOP_UP_GRAMS = 10;

/** A line of concentrate given by weight: what a mix takes the place of. */
export const isConcentrate = (line: AnyStandardLine): boolean =>
  line[2] === "per100kg" && !ROUGHAGE.has(line[0]);

/**
 * Whether a standard Ration may be fed on a standard mix: its concentrate all by weight, as a fattening bull's is, and
 * whatever it gives by the head a part of the mix too. A cow's or a calf's, given by the head, may not.
 */
export const mayGoOnTheMix = (
  key: StandardRationKey,
  mix: StandardMixKey
): boolean => {
  const lines: readonly AnyStandardLine[] = STANDARD_RATIONS[key].items;
  const inTheMix = new Set<AnyStandardFeedKey>(
    STANDARD_MIXES[mix].parts.map(([feed]) => feed)
  );
  return (
    lines.some(isConcentrate) &&
    lines.every(
      (line) =>
        line[2] === "per100kg" || ROUGHAGE.has(line[0]) || inTheMix.has(line[0])
    )
  );
};

/**
 * A standard fattening Ration fed on a standard mix (the Owner, 2026-12-12): its grass and straw as they are, its
 * concentrate lines — maize, bran, cakes, husk — as one line of the mix of the same kilos for every 100 kg, and of the
 * salt and minerals it gives by the head only what the mix does not already give the lightest bull it is written for,
 * to five grams; none where the mix gives all but a pinch of it.
 */
export const rationOnTheMix = (
  key: StandardRationKey,
  mix: StandardMixKey
): AnyStandardLine[] => {
  const ration = STANDARD_RATIONS[key];
  const lines: readonly AnyStandardLine[] = ration.items;
  const weightKg =
    ("band" in ration ? ration.band.fromKg : null) ?? LIGHTEST_BULL_KG;
  let hundredths = 0;
  for (const line of lines) {
    if (isConcentrate(line)) {
      hundredths += Math.round(line[1] * 100);
    }
  }
  const mixPer100Kg = hundredths / 100;
  const partOf = new Map<AnyStandardFeedKey, number>(STANDARD_MIXES[mix].parts);
  const onTheMix: AnyStandardLine[] = lines.filter((line) =>
    ROUGHAGE.has(line[0])
  );
  onTheMix.push([STANDARD_MIXES[mix].makes, mixPer100Kg, "per100kg"]);
  for (const line of lines) {
    if (line[2] === "per100kg" || ROUGHAGE.has(line[0])) {
      continue;
    }
    const givenGrams =
      (mixPer100Kg * weightKg * (partOf.get(line[0]) ?? 0) * 1000) / 10_000;
    const short =
      Math.round((line[1] * 1000 - givenGrams) / TOP_UP_GRAMS) * TOP_UP_GRAMS;
    if (short >= LEAST_TOP_UP_GRAMS) {
      onTheMix.push([line[0], short / 1000]);
    }
  }
  return onTheMix;
};
