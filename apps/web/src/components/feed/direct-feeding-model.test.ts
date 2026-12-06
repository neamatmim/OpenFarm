import { describe, expect, it } from "vitest";

import type { DaySaid } from "./direct-feeding-model";
import {
  isWhole,
  linesOf,
  mayWrite,
  typedAtFirst,
} from "./direct-feeding-model";

const free: DaySaid = {
  day: "2038-04-02",
  held: null,
  beyondReach: false,
  onRation: true,
  lines: [
    { feedItemId: "grain", targetKg: 6.04 },
    { feedItemId: "straw", targetKg: 12 },
  ],
};

describe("a Pen's day of feed, written directly", () => {
  it("starts on, each feed at what the Ration owed, and sends what was typed", () => {
    const typed = typedAtFirst(free);
    expect(typed).toEqual({ on: true, kg: { grain: "6", straw: "12" } });
    expect(
      linesOf(free, { ...typed, kg: { ...typed.kg, grain: "5.5" } })
    ).toEqual([
      { feedItemId: "grain", givenKg: 5.5 },
      { feedItemId: "straw", givenKg: 12 },
    ]);
  });

  it("starts a day written already, open in the Playbook, out of reach or on no Ration as left out", () => {
    for (const day of [
      { ...free, held: "fed_that_day_already" },
      { ...free, held: "feeding_work_open" },
      { ...free, beyondReach: true },
      { ...free, onRation: false },
    ]) {
      expect(mayWrite(day)).toBe(false);
      expect(typedAtFirst(day).on).toBe(false);
    }
  });

  it("is whole when every feed has a figure, or the day is left out", () => {
    const typed = typedAtFirst(free);
    expect(isWhole(free, typed)).toBe(true);
    expect(isWhole(free, { ...typed, kg: { grain: "", straw: "12" } })).toBe(
      false
    );
    expect(isWhole(free, { ...typed, kg: { grain: "-1", straw: "12" } })).toBe(
      false
    );
    expect(isWhole(free, { on: false, kg: {} })).toBe(true);
  });
});
