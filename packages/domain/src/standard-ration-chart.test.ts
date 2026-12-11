import { describe, expect, it } from "vitest";

import { STANDARD_RATIONS } from "./standard";
import {
  chartWeightOf,
  farmFeedFor,
  STANDARD_RATION_CHART,
  standardKgADay,
  standardRationOnTheFarm,
} from "./standard-ration-chart";

const feed = (
  id: string,
  nameBn: string,
  more: { nameEn?: string; retiredAt?: Date; unit?: string } = {}
) => ({
  id,
  nameBn,
  nameEn: more.nameEn ?? null,
  unit: more.unit ?? "kg",
  retiredAt: more.retiredAt ?? null,
});

describe("the standard ration chart", () => {
  it("reads every standard Ration once", () => {
    expect(new Set(STANDARD_RATION_CHART).size).toBe(
      Object.keys(STANDARD_RATIONS).length
    );
  });

  it("works a line by weight out for the animal, and gives a line by the head as it is", () => {
    expect(standardKgADay(["napier", 3.7, "per100kg"], 300)).toBeCloseTo(11.1);
    expect(standardKgADay(["salt", 0.04], 300)).toBe(0.04);
  });

  it("works a Ration out at the middle of its band, or its one end", () => {
    expect(chartWeightOf("bullFinisher")).toBe(300);
    expect(chartWeightOf("heavyBull")).toBe(500);
    expect(chartWeightOf("calf")).toBe(100);
    expect(chartWeightOf("milking")).toBeNull();
  });

  it("finds the farm's feed by either name, however it was spaced or capitalized", () => {
    const feeds = [
      feed("bran", "গমের  ভুসি "),
      feed("straw", "খড়", { nameEn: "rice STRAW" }),
    ];
    expect(farmFeedFor("bran", feeds)?.id).toBe("bran");
    expect(farmFeedFor("straw", feeds)?.id).toBe("straw");
    expect(farmFeedFor("maize", feeds)).toBeNull();
  });

  it("prefers a feed on the list to one taken off it", () => {
    const feeds = [
      feed("old", "লবণ", { retiredAt: new Date("2026-01-01") }),
      feed("new", "Salt"),
    ];
    expect(farmFeedFor("salt", feeds)?.id).toBe("new");
  });

  it("fills a Ration with the farm's feeds, leaving out what the farm has not", () => {
    const { lines, fills } = standardRationOnTheFarm("bullFinisher", [
      feed("n", "নেপিয়ার ঘাস"),
      feed("s", "লবণ"),
      feed("m", "ভাঙা ভুট্টা", { retiredAt: new Date("2026-01-01") }),
    ]);
    expect(lines).toHaveLength(8);
    expect(lines.filter((one) => one.feedItemId !== null)).toHaveLength(2);
    expect(fills).toEqual([
      { feedItemId: "n", kgPer100KgPerDay: 3.7 },
      { feedItemId: "s", kgPerAnimalPerDay: 0.04 },
    ]);
    expect(lines.find((one) => one.feed === "maize")?.gap).toBe("not_had");
  });

  it("puts no kilos in a feed the farm counts by the bundle", () => {
    const { lines, fills } = standardRationOnTheFarm("bullFinisher", [
      feed("n", "নেপিয়ার ঘাস", { unit: "bundle" }),
    ]);
    expect(fills).toEqual([]);
    expect(lines.find((one) => one.feed === "napier")).toMatchObject({
      feedItemId: null,
      gap: "not_in_kilos",
    });
  });
});
