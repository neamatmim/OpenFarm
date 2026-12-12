import { describe, expect, it } from "vitest";

import {
  enoughOfMix,
  leastOfMix,
  mixShares,
  STANDARD_MIXES,
  standardMixOnTheFarm,
} from "./standard-mix";

const feed = (id: string, nameBn: string, unit = "kg") => ({
  id,
  nameBn,
  nameEn: null,
  unit,
  retiredAt: null,
});

describe("a standard mix", () => {
  it("is a hundred parts", () => {
    for (const mix of Object.values(STANDARD_MIXES)) {
      let parts = 0;
      for (const [, part] of mix.parts) {
        parts += part;
      }
      expect(parts).toBe(100);
    }
  });

  it("gives each feed its share of the kilos made", () => {
    expect(mixShares("fattening", 100)).toEqual([35, 27, 15, 12, 7, 2, 1, 1]);
    expect(mixShares("fattening", 250)).toEqual([
      87.5, 67.5, 37.5, 30, 17.5, 5, 2.5, 2.5,
    ]);
  });

  it("comes to the kilos made, what rounding leaves on the biggest share", () => {
    const shares = mixShares("fattening", 33.3);
    let given = 0;
    for (const share of shares) {
      given += share;
    }
    expect(given).toBeCloseTo(33.3, 5);
    for (const share of shares) {
      expect(Math.round(share * 10) / 10).toBeCloseTo(share, 9);
    }
  });

  it("is made in enough to put a tenth of a kilo of its smallest part in", () => {
    expect(leastOfMix("fattening")).toBe(10);
    expect(Math.min(...mixShares("fattening", 10))).toBe(0.1);
    expect(enoughOfMix("fattening", 10)).toBe(true);
    expect(enoughOfMix("fattening", 9.9)).toBe(false);
    expect(enoughOfMix("fattening", Number.NaN)).toBe(false);
  });

  it("goes in as the farm's own feeds, and says those it has not", () => {
    const made = standardMixOnTheFarm("fattening", 100, [
      feed("mix", "মোটাতাজাকরণ দানাদার মিশ্রণ"),
      feed("maize", "ভাঙা ভুট্টা"),
      feed("polish", "চালের কুঁড়া"),
      feed("salt", "লবণ", "bundle"),
    ]);
    expect(made.makes).toEqual({ feedItemId: "mix", gap: null });
    expect(made.inputs.slice(0, 3)).toEqual([
      { feed: "maize", part: 35, kg: 35, feedItemId: "maize", gap: null },
      { feed: "bran", part: 27, kg: 27, feedItemId: null, gap: "not_had" },
      { feed: "ricePolish", part: 15, kg: 15, feedItemId: "polish", gap: null },
    ]);
    expect(made.inputs.find((one) => one.feed === "salt")).toMatchObject({
      feed: "salt",
      feedItemId: null,
      gap: "not_in_kilos",
    });
  });

  it("finds the feeds by the names the market calls them", () => {
    const made = standardMixOnTheFarm("fattening", 100, [
      feed("polish", "ধানের কুড়া"),
      feed("maize", "ভুট্টা ভাঙ্গা"),
      feed("cake", "সরিষা খৈল"),
    ]);
    expect(made.inputs.map((one) => one.feedItemId)).toEqual([
      "maize",
      null,
      "polish",
      "cake",
      null,
      null,
      null,
      null,
    ]);
  });

  it("puts baking soda in, found by what the shop calls it", () => {
    const made = standardMixOnTheFarm("fattening", 100, [
      feed("soda", "বেকিং সোডা"),
    ]);
    expect(made.inputs.at(-1)).toEqual({
      feed: "bakingSoda",
      part: 1,
      kg: 1,
      feedItemId: "soda",
      gap: null,
    });
  });

  it("says when the farm has nothing to make it as", () => {
    expect(standardMixOnTheFarm("fattening", 100, []).makes).toEqual({
      feedItemId: null,
      gap: "not_had",
    });
  });
});
