import { NOT_IN_THE_PAPER } from "@OpenFarm/domain";
import { describe, expect, it } from "vitest";

import type { StepSaid, WorkSaid } from "./write-up-late-model";
import {
  answersOf,
  isWhole,
  placeOf,
  spreadTotal,
  typedAtFirst,
} from "./write-up-late-model";

const clear: StepSaid = {
  id: "clear",
  repeatPerAnimal: false,
  evidence: [{ type: "tick", required: true }],
  skipReasons: [],
  effect: null,
};
const feed: StepSaid = { ...clear, id: "feed", effect: "feeding" };
const cool: StepSaid = {
  ...clear,
  id: "cool",
  evidence: [
    {
      type: "choice",
      required: true,
      choices: [{ value: "wetted" }, { value: "not_hot" }],
    },
  ],
};
const milk: StepSaid = {
  id: "milk",
  repeatPerAnimal: true,
  evidence: [{ type: "number", required: true }],
  skipReasons: [{ bn: "অসুস্থ" }],
  effect: "milk_record",
};
const tank: StepSaid = {
  ...clear,
  id: "tank",
  evidence: [{ type: "number", required: true }],
  effect: "bulk_total",
};

const fed: WorkSaid = {
  id: "w1",
  done: [],
  owed: [],
  feed: { lines: [{ feedItemId: "grain", targetKg: 6.04 }] },
};

describe("work written up late, as the sheet holds it", () => {
  it("answers a tick or a choice once for all, a figure on each line, and each animal for herself", () => {
    expect([clear, feed, cool, milk, tank].map(placeOf)).toEqual([
      "shared",
      "shared",
      "shared",
      "animal",
      "row",
    ]);
  });

  it("starts each feed as its Ration owed, and sends the feed with the step's tick and the choice made once", () => {
    const steps = [clear, feed, cool];
    const typed = typedAtFirst(steps, fed);
    expect(typed.feed).toEqual({ grain: "6" });
    expect(
      answersOf(steps, fed, typed, {
        steps: { cool: ["not_hot"] },
        skipWith: {},
      })
    ).toEqual([
      { stepId: "clear", evidence: [true] },
      {
        stepId: "feed",
        evidence: [true],
        feeding: [{ feedItemId: "grain", givenKg: 6 }],
      },
      { stepId: "cool", evidence: ["not_hot"] },
    ]);
  });

  it("passes a cow left empty as not in the paper, unless another reason is chosen, and skips what is written already", () => {
    const steps = [milk, tank];
    const work: WorkSaid = {
      id: "w2",
      done: [{ stepId: "milk", animalId: "c3" }],
      owed: [
        { id: "c1", tagNumber: "D-0001" },
        { id: "c2", tagNumber: "D-0002" },
        { id: "c3", tagNumber: "D-0003" },
      ],
      feed: null,
    };
    const typed = {
      ...typedAtFirst(steps, work),
      animals: { milk: { c1: "12.5", c2: "" } },
      row: { tank: ["12.5"] },
    };
    expect(isWhole(steps, work, typed)).toBe(true);
    expect(answersOf(steps, work, typed, { steps: {}, skipWith: {} })).toEqual([
      { stepId: "milk", animalTag: "D-0001", evidence: [12.5] },
      {
        stepId: "milk",
        animalTag: "D-0002",
        evidence: [],
        skipReason: NOT_IN_THE_PAPER.bn,
      },
      { stepId: "tank", evidence: [12.5] },
    ]);
    expect(
      answersOf(steps, work, typed, {
        steps: {},
        skipWith: { milk: "অসুস্থ" },
      })[1]
    ).toMatchObject({ skipReason: "অসুস্থ" });
    expect(isWhole(steps, work, { ...typed, row: { tank: [""] } })).toBe(false);
  });

  it("spreads a total as each session was owed, to a tenth, adding up to what was typed", () => {
    expect(spreadTotal(100, [6, 6, 9])).toEqual([28.5, 28.5, 43]);
    expect(spreadTotal(10, [0, 0, 0])).toEqual([3.3, 3.3, 3.4]);
    const shares = spreadTotal(77.7, [1, 2, 3, 4]);
    expect(shares.reduce((all, one) => all + one, 0)).toBeCloseTo(77.7);
  });
});
