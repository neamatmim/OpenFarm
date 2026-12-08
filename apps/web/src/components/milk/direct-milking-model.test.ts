import { NOT_IN_THE_PAPER } from "@OpenFarm/domain";
import { describe, expect, it } from "vitest";

import { NOTHING_TYPED, cowsOf, isWhole, tankOf } from "./direct-milking-model";

const cows = [{ id: "c1" }, { id: "c2" }, { id: "c3" }];

describe("a session of milking, written directly", () => {
  it("fills the tank with what the cows add up to, until it is typed", () => {
    const typed = { ...NOTHING_TYPED, liters: { c1: "12.25", c2: "8" } };
    expect(tankOf(cows, typed)).toBe("20.3");
    expect(tankOf(cows, { ...typed, tank: "19" })).toBe("19");
  });

  it("sends a cow left empty as passed, not in the paper unless another reason is chosen", () => {
    const typed = {
      ...NOTHING_TYPED,
      liters: { c1: "12", c2: "" },
      why: { c2: "অসুস্থ" },
    };
    expect(cowsOf(cows, typed)).toEqual([
      { animalId: "c1", liters: 12 },
      { animalId: "c2", liters: null, skipReason: "অসুস্থ" },
      { animalId: "c3", liters: null, skipReason: NOT_IN_THE_PAPER.bn },
    ]);
  });

  it("is whole with a cow given, every box a figure or empty, and the tank a figure", () => {
    expect(isWhole(cows, NOTHING_TYPED)).toBe(false);
    expect(isWhole(cows, { ...NOTHING_TYPED, liters: { c1: "12" } })).toBe(
      true
    );
    expect(isWhole(cows, { ...NOTHING_TYPED, liters: { c1: "-2" } })).toBe(
      false
    );
    expect(
      isWhole(cows, { ...NOTHING_TYPED, liters: { c1: "12" }, tank: "" })
    ).toBe(false);
  });

  it("waits, for Barn Staff writing what they milked, for a reason chosen for each cow left empty", () => {
    const typed = { ...NOTHING_TYPED, liters: { c1: "12" } };
    expect(isWhole(cows, typed, "chosen")).toBe(false);
    expect(
      isWhole(cows, { ...typed, why: { c2: "অসুস্থ", c3: "শুকনো" } }, "chosen")
    ).toBe(true);
  });
});
