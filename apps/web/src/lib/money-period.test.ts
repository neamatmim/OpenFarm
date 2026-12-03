import { describe, expect, it } from "vitest";

import { readsMoneyFrom } from "./money-period";

const NOW = new Date("2026-12-04T06:00:00.000Z");
const YEAR = { current: { from: "2026-07-01" }, failed: false };

describe("the day the money page reads from", () => {
  it("is the first of this Financial Year when nobody chose another", () => {
    expect(readsMoneyFrom(undefined, YEAR, NOW)).toBe("2026-07-01");
  });

  it("is the day chosen, or named by the address, whatever the year", () => {
    expect(readsMoneyFrom("2025-02-03", YEAR, NOW)).toBe("2025-02-03");
  });

  it("is not settled while the farm's years are being read", () => {
    expect(
      readsMoneyFrom(undefined, { current: undefined, failed: false }, NOW)
    ).toBeNull();
  });

  it("is this month's first where the years cannot be read", () => {
    expect(
      readsMoneyFrom(undefined, { current: undefined, failed: true }, NOW)
    ).toBe("2026-12-01");
  });
});
