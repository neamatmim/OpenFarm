/**
 * The standard mixes a farm may make its own concentrate by (the Owner, 2026-12-12): so many parts in a hundred of
 * each feed, and the Feed Making they come to for as many kilos as the farm will make — each feed its share, to a
 * tenth of a kilo, the shares coming to the whole.
 */
import { SMALLEST_FEED_AMOUNT } from "./feed";
import type {
  AnyStandardFeedKey,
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
} as const satisfies Record<string, StandardMix>;
export type StandardMixKey = keyof typeof STANDARD_MIXES;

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
  feedItemId: string | null;
  gap: ChartGap | null;
}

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
    inputs: mix.parts.map(([feed, part], at) => {
      const had = farmFeedFor(feed, feeds);
      const gap = chartGapOf(had);
      return {
        feed,
        part,
        kg: shares[at] ?? 0,
        feedItemId: had && gap === null ? had.id : null,
        gap,
      };
    }),
  };
};
