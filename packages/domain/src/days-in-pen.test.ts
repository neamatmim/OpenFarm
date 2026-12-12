import { describe, expect, it } from "vitest";

import { daysInPenOf, SETTLING_DAYS, stillSettling } from "./days-in-pen";
import { atFarmTime } from "./farm-clock";

// How long she has stood in her Pen, counted in the farm's own days: moved in late on the 1st and asked about early on
// the 13th is twelve days, whatever the hours.

describe("the days she has stood in her Pen", () => {
  it("counts the farm's days, not the hours", () => {
    expect(
      daysInPenOf(
        atFarmTime("2026-12-01", "23:30"),
        atFarmTime("2026-12-13", "06:00")
      )
    ).toBe(12);
    expect(
      daysInPenOf(
        atFarmTime("2026-12-13", "00:10"),
        atFarmTime("2026-12-13", "23:50")
      )
    ).toBe(0);
  });

  it("is none for a Move written ahead of the clock", () => {
    expect(
      daysInPenOf(
        atFarmTime("2026-12-14", "09:00"),
        atFarmTime("2026-12-13", "09:00")
      )
    ).toBe(0);
  });

  it("says she is still settling for a week, and has settled from the seventh day", () => {
    const came = atFarmTime("2026-12-01", "10:00");
    expect(SETTLING_DAYS).toBe(7);
    expect(stillSettling(came, atFarmTime("2026-12-07", "18:00"))).toBe(true);
    expect(stillSettling(came, atFarmTime("2026-12-08", "06:00"))).toBe(false);
  });
});
