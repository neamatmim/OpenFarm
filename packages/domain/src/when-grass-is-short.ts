/**
 * A fattening bull's standard Ration when there is little grass or none (the Owner, 2026-12-12): what the grass gave
 * made up from straw, silage or urea-molasses straw, by the dry matter it held, so the bull eats about as much as
 * before. Worked from the regional figures standard.ts's Rations stand on: napier 17% dry matter, rice straw 92%, maize
 * silage about 30%, urea-molasses straw about 89%.
 */
import type { StandardRationKey } from "./standard";
import { isConcentrate } from "./standard-mix";
import type {
  AnyStandardFeedKey,
  AnyStandardLine,
} from "./standard-ration-chart";

/** How much grass there is: all of it, half, none but silage, or none at all. */
export const GRASS = ["full", "half", "silage", "none"] as const;
export type Grass = (typeof GRASS)[number];

/** The share of each roughage that is dry matter, what one kilo of another stands in for. */
const DRY_MATTER = {
  napier: 0.17,
  straw: 0.92,
  silage: 0.3,
  ureaStraw: 0.89,
} as const;

/**
 * The most urea-molasses straw for every 100 kg a day: a kilo, 30 g of urea — under one percent of what a bull eats in
 * a day, where urea stays safe. What it cannot make up is made up with plain straw.
 */
const MOST_UREA_STRAW_PER_100KG = 1;

/** With no grass the concentrate goes up by a tenth, for the protein and energy straw lacks — never past 1.6 kg for every
 *  100 kg, where the rumen turns acid. */
const MORE_CONCENTRATE = 1.1;
const MOST_CONCENTRATE_PER_100KG = 1.6;

/** A bull just bought in is given no urea: it is settling, eating little, and its rumen is learning a new feed. */
const NO_UREA: ReadonlySet<StandardRationKey> = new Set(["arrival"]);

/** A figure to the nearest fiftieth of a kilo, as the standard Rations are written. */
const toAFiftieth = (kg: number): number => Math.round(kg * 20) / 20;

/** Whether a Ration's grass may be made up: a fattening bull's, its napier given by weight. */
export const mayBeShortOfGrass = (lines: readonly AnyStandardLine[]): boolean =>
  lines.some((line) => line[0] === "napier" && line[2] === "per100kg");

/** The kilos of one roughage that hold the dry matter of so many kilos of another. */
const asMuchAs = (
  kg: number,
  from: keyof typeof DRY_MATTER,
  to: keyof typeof DRY_MATTER
): number => (kg * DRY_MATTER[from]) / DRY_MATTER[to];

/** The lines with so much more straw for every 100 kg, a line of straw put in where there was none. */
const moreStraw = (
  lines: readonly AnyStandardLine[],
  kg: number
): AnyStandardLine[] => {
  const hasStraw = lines.some((line) => line[0] === "straw");
  const added = lines.map((line): AnyStandardLine =>
    line[0] === "straw"
      ? ["straw", toAFiftieth(line[1] + kg), "per100kg"]
      : line
  );
  return hasStraw ? added : [...added, ["straw", toAFiftieth(kg), "per100kg"]];
};

/** The concentrate given by weight raised by a tenth, the whole of it no more than the most a rumen takes. */
const moreConcentrate = (
  lines: readonly AnyStandardLine[]
): AnyStandardLine[] => {
  let given = 0;
  for (const line of lines) {
    if (isConcentrate(line)) {
      given += line[1];
    }
  }
  const wanted = Math.min(
    given * MORE_CONCENTRATE,
    Math.max(given, MOST_CONCENTRATE_PER_100KG)
  );
  const by = given > 0 ? wanted / given : 1;
  return lines.map((line): AnyStandardLine =>
    isConcentrate(line)
      ? [line[0], toAFiftieth(line[1] * by), "per100kg"]
      : line
  );
};

/**
 * A fattening Ration's lines with as much grass as there is: half the napier and straw for the rest; silage for all
 * of it; or none — urea-molasses straw up to a kilo for every 100 kg and plain straw for what that leaves, with a tenth
 * more concentrate. A bull just bought in gets plain straw and no urea. Lines with no napier by weight are as they were.
 */
export const whenGrassIs = (
  key: StandardRationKey,
  lines: readonly AnyStandardLine[],
  grass: Grass
): AnyStandardLine[] => {
  const napier = lines.find(
    (line) => line[0] === "napier" && line[2] === "per100kg"
  );
  if (grass === "full" || napier === undefined) {
    return [...lines];
  }
  const [, grassKg] = napier;
  const without = lines.filter((line) => line !== napier);
  if (grass === "half") {
    return moreStraw(
      lines.map((line): AnyStandardLine =>
        line === napier
          ? ["napier", toAFiftieth(grassKg / 2), "per100kg"]
          : line
      ),
      asMuchAs(grassKg / 2, "napier", "straw")
    );
  }
  if (grass === "silage") {
    return lines.map((line): AnyStandardLine =>
      line === napier
        ? [
            "silage",
            toAFiftieth(asMuchAs(grassKg, "napier", "silage")),
            "per100kg",
          ]
        : line
    );
  }
  if (NO_UREA.has(key)) {
    return moreStraw(without, asMuchAs(grassKg, "napier", "straw"));
  }
  const ureaStraw = toAFiftieth(
    Math.min(
      asMuchAs(grassKg, "napier", "ureaStraw"),
      MOST_UREA_STRAW_PER_100KG
    )
  );
  const leftKg = grassKg - asMuchAs(ureaStraw, "ureaStraw", "napier");
  const withStraw = moreConcentrate([
    ...without,
    ["ureaStraw" satisfies AnyStandardFeedKey, ureaStraw, "per100kg"],
  ]);
  return leftKg > 0.05
    ? moreStraw(withStraw, asMuchAs(leftKg, "napier", "straw"))
    : withStraw;
};
