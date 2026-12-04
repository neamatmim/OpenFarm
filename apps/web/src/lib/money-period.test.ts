import { describe, expect, it } from "vitest";

import { financialYears, lastMonth, thisMonth } from "./money-period";

const NOW = new Date("2026-12-04T06:00:00.000Z");

describe("the periods the money page offers", () => {
  it("opens on this month up to today, on the farm's clock", () => {
    expect(thisMonth(NOW)).toEqual({ from: "2026-12-01", to: "2026-12-04" });
    // Already the first of January on the farm.
    expect(thisMonth(new Date("2026-12-31T19:00:00.000Z"))).toEqual({
      from: "2027-01-01",
      to: "2027-01-01",
    });
  });

  it("has the whole of the month before, over a year's end and in February", () => {
    expect(lastMonth(NOW)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(lastMonth(new Date("2028-03-10T06:00:00.000Z"))).toEqual({
      from: "2028-02-01",
      to: "2028-02-29",
    });
    expect(lastMonth(new Date("2027-01-10T06:00:00.000Z"))).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });
  });

  it("has this Financial Year up to today, and the whole of the last", () => {
    const years = {
      current: { from: "2026-07-01", to: "2027-06-30" },
      previous: { from: "2025-07-01", to: "2026-06-30" },
    };
    expect(financialYears(years, NOW)).toEqual({
      current: { from: "2026-07-01", to: "2026-12-04" },
      previous: { from: "2025-07-01", to: "2026-06-30" },
    });
  });
});
