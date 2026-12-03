import { describe, expect, it } from "vitest";

import {
  bandsFrom,
  blankPrice,
  typedFrom,
  wrongWith,
} from "./market-price-typed";

const typed = (from: string, low: string, high: string) => ({
  ...blankPrice(),
  from,
  low,
  high,
});

describe("the market price as it is typed", () => {
  it("is sent lightest first, whatever order it was typed in, Bangla digits and all", () => {
    expect(
      bandsFrom([typed("৪০০", "৫০০", "৫৪০"), typed("250", "560", "600")])
    ).toEqual({
      twice: false,
      bands: [
        { fromKg: 250, lowMoneyPerKg: 560, highMoneyPerKg: 600 },
        { fromKg: 400, lowMoneyPerKg: 500, highMoneyPerKg: 540 },
      ],
    });
  });

  it("is not sent while a figure is missing, a low is over its high, or two start at one weight", () => {
    expect(bandsFrom([typed("250", "560", "")]).bands).toBeNull();
    expect(bandsFrom([typed("", "560", "600")]).bands).toBeNull();
    expect(bandsFrom([typed("250", "600", "560")]).bands).toBeNull();
    expect(
      bandsFrom([typed("250", "560", "600"), typed("২৫০", "500", "540")])
    ).toEqual({ twice: true, bands: null });
  });

  it("is one price for every animal with none added", () => {
    expect(bandsFrom([])).toEqual({ twice: false, bands: [] });
  });

  it("opens on what is set, and says a low over its high", () => {
    expect(
      typedFrom({ fromKg: 250, lowMoneyPerKg: 560, highMoneyPerKg: 600 })
    ).toMatchObject({ from: "250", low: "560", high: "600" });
    expect(typedFrom(null)).toMatchObject({ from: "", low: "", high: "" });
    expect(wrongWith(typed("", "600", "560"))).toBe("projection.lowAboveHigh");
    expect(wrongWith(typed("", "600", ""))).toBeNull();
  });
});
