import { describe, expect, it } from "vitest";

import {
  enoughOfMix,
  leastOfMix,
  mayGoOnTheMix,
  rationOnTheMix,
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
      expect.objectContaining({
        feed: "maize",
        kg: 35,
        feedItemId: "maize",
        gap: null,
      }),
      expect.objectContaining({
        feed: "bran",
        feedItemId: null,
        gap: "not_had",
      }),
      expect.objectContaining({
        feed: "ricePolish",
        kg: 15,
        feedItemId: "polish",
      }),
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
      amount: 1,
      unit: "kg",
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

describe("urea-molasses straw", () => {
  it("is straw, molasses and urea, 82, 15 and 3", () => {
    expect(mixShares("ums", 100)).toEqual([82, 15, 3]);
    expect(leastOfMix("ums")).toBeCloseTo(3.33, 2);
  });

  it("puts molasses in by the liter where the farm counts it in liters", () => {
    const made = standardMixOnTheFarm("ums", 100, [
      feed("straw", "ধানের খড়"),
      feed("molasses", "চিটাগুড়", "liter"),
      feed("urea", "ইউরিয়া"),
      feed("ums", "ইউএমএস"),
    ]);
    expect(made.makes.feedItemId).toBe("ums");
    // 15 kg of molasses at 1.4 kg a liter.
    expect(made.inputs[1]).toMatchObject({
      kg: 15,
      amount: 10.7,
      unit: "liter",
      feedItemId: "molasses",
      gap: null,
    });
    expect(made.inputs[2]).toMatchObject({ amount: 3, feedItemId: "urea" });
  });

  it("does not put a feed of no known weight in by the liter", () => {
    const made = standardMixOnTheFarm("ums", 100, [
      feed("urea", "ইউরিয়া", "liter"),
    ]);
    expect(made.inputs[2]).toMatchObject({
      feedItemId: null,
      gap: "not_in_kilos",
    });
  });
});

describe("a standard Ration fed on the mix", () => {
  it("is a bull's, not a cow's or a calf's", () => {
    expect(mayGoOnTheMix("arrival", "fattening")).toBe(true);
    expect(mayGoOnTheMix("bullFinisher", "fattening")).toBe(true);
    expect(mayGoOnTheMix("heavyBull", "fattening")).toBe(true);
    expect(mayGoOnTheMix("milking", "fattening")).toBe(false);
    expect(mayGoOnTheMix("calf", "fattening")).toBe(false);
    expect(mayGoOnTheMix("sick", "fattening")).toBe(false);
  });

  it("gives the concentrate as one line of the mix, grass and straw as they are", () => {
    // 0.55 maize, 0.4 bran, 0.2 mustard cake, 0.2 pulse husk for every 100 kg.
    expect(rationOnTheMix("bullFinisher", "fattening")).toEqual([
      ["napier", 3.7, "per100kg"],
      ["straw", 0.7, "per100kg"],
      // A 250 kg bull has 33.75 g of salt from 3.375 kg of mix, and is written 40: a pinch short, no line of salt.
      ["fatteningMix", 1.35, "per100kg"],
    ]);
  });

  it("tops up the salt and minerals a newly arrived bull eats too little mix to get", () => {
    // 0.85 kg of mix for 100 kg: 17 g of minerals and 8.5 g of salt, of the 50 g and 30 g it is written.
    expect(rationOnTheMix("arrival", "fattening").slice(2)).toEqual([
      ["fatteningMix", 0.85, "per100kg"],
      ["minerals", 0.035],
      ["salt", 0.02],
    ]);
  });

  it("gives no more salt or minerals where the mix gives enough", () => {
    expect(rationOnTheMix("heavyBull", "fattening")).toEqual([
      ["napier", 2.4, "per100kg"],
      ["straw", 0.55, "per100kg"],
      ["fatteningMix", 1.2, "per100kg"],
    ]);
  });
});
