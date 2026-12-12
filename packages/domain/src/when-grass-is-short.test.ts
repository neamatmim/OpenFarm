import { describe, expect, it } from "vitest";

import { STANDARD_RATIONS } from "./standard";
import { rationOnTheMix } from "./standard-mix";
import { mayBeShortOfGrass, whenGrassIs } from "./when-grass-is-short";

// The 250–350 kg bull on the mix: napier 3.7, straw 0.7, mix 1.35 for every 100 kg.
const finisher = rationOnTheMix("bullFinisher", "fattening");

describe("a bull's Ration when grass is short", () => {
  it("is offered for a bull's Ration, its napier by weight, not a cow's", () => {
    expect(mayBeShortOfGrass(STANDARD_RATIONS.bullFinisher.items)).toBe(true);
    expect(mayBeShortOfGrass(STANDARD_RATIONS.arrival.items)).toBe(true);
    expect(mayBeShortOfGrass(STANDARD_RATIONS.milking.items)).toBe(false);
  });

  it("is as written when there is grass", () => {
    expect(whenGrassIs("bullFinisher", finisher, "full")).toEqual(finisher);
  });

  it("gives half the grass and straw for the rest", () => {
    // 1.85 kg of napier is 0.31 kg of dry matter: a third of a kilo of straw more.
    expect(whenGrassIs("bullFinisher", finisher, "half")).toEqual([
      ["napier", 1.85, "per100kg"],
      ["straw", 1.05, "per100kg"],
      ["fatteningMix", 1.35, "per100kg"],
    ]);
  });

  it("gives silage for all the grass, by the dry matter", () => {
    expect(whenGrassIs("bullFinisher", finisher, "silage")).toEqual([
      ["silage", 2.1, "per100kg"],
      ["straw", 0.7, "per100kg"],
      ["fatteningMix", 1.35, "per100kg"],
    ]);
  });

  it("gives urea-molasses straw for no grass, and a tenth more concentrate", () => {
    expect(whenGrassIs("bullFinisher", finisher, "none")).toEqual([
      ["straw", 0.7, "per100kg"],
      ["fatteningMix", 1.5, "per100kg"],
      ["ureaStraw", 0.7, "per100kg"],
    ]);
  });

  it("gives no more than a kilo of urea-molasses straw, plain straw for the rest", () => {
    // Napier 5.65 is 0.96 kg of dry matter: a kilo of UMS holds 0.89 of it.
    const starter = whenGrassIs(
      "bullStarter",
      rationOnTheMix("bullStarter", "fattening"),
      "none"
    );
    expect(starter.find((line) => line[0] === "ureaStraw")?.[1]).toBe(1);
    expect(starter.find((line) => line[0] === "straw")?.[1]).toBe(0.8);
    // 1.45 a tenth up is 1.595: no more than 1.6.
    expect(starter.find((line) => line[0] === "fatteningMix")?.[1]).toBe(1.6);
  });

  it("gives a bull just bought in no urea, only straw", () => {
    const arrival = whenGrassIs(
      "arrival",
      STANDARD_RATIONS.arrival.items,
      "none"
    );
    expect(arrival.some((line) => line[0] === "ureaStraw")).toBe(false);
    expect(arrival.some((line) => line[0] === "napier")).toBe(false);
    // 0.85 and 5.65 napier's dry matter in straw (1.04).
    expect(arrival.find((line) => line[0] === "straw")?.[1]).toBe(1.9);
  });

  it("never takes concentrate past 1.6 for every 100 kg", () => {
    expect(
      whenGrassIs(
        "bullFinisher",
        [
          ["napier", 3, "per100kg"],
          ["fatteningMix", 1.55, "per100kg"],
        ],
        "none"
      ).find((line) => line[0] === "fatteningMix")?.[1]
    ).toBe(1.6);
  });
});
