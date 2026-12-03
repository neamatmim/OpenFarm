import { describe, expect, it } from "vitest";

import {
  blankPrice,
  priceFrom,
  startsTwice,
  typedPricesFrom,
  wrongWith,
} from "./typed-price";

const typed = (from: string, low: string, high: string) => ({
  ...blankPrice(),
  from,
  low,
  high,
});
const first = typed("", "৬০০", "660");

describe("a price by weight as it is typed", () => {
  it("is sent lightest first, whatever order it was typed in, Bangla digits and all", () => {
    expect(
      priceFrom({
        first,
        bands: [typed("৪০০", "৫০০", "৫৪০"), typed("250", "560", "600")],
      })
    ).toEqual({
      lowMoneyPerKg: 600,
      highMoneyPerKg: 660,
      bands: [
        { fromKg: 250, lowMoneyPerKg: 560, highMoneyPerKg: 600 },
        { fromKg: 400, lowMoneyPerKg: 500, highMoneyPerKg: 540 },
      ],
    });
  });

  it("is not sent while a figure is missing, a low is over its high, or two start at one weight", () => {
    const good = typed("250", "560", "600");
    expect(priceFrom({ first, bands: [typed("250", "560", "")] })).toBeNull();
    expect(priceFrom({ first, bands: [typed("", "560", "600")] })).toBeNull();
    expect(
      priceFrom({ first, bands: [typed("250", "600", "560")] })
    ).toBeNull();
    expect(
      priceFrom({ first: typed("", "600", ""), bands: [good] })
    ).toBeNull();
    const twice = { first, bands: [good, typed("২৫০", "500", "540")] };
    expect(startsTwice(twice)).toBe(true);
    expect(priceFrom(twice)).toBeNull();
  });

  it("is one price for every animal with none added", () => {
    expect(priceFrom({ first, bands: [] })).toEqual({
      lowMoneyPerKg: 600,
      highMoneyPerKg: 660,
      bands: [],
    });
  });

  it("opens on what is set, and says a low over its high", () => {
    const set = typedPricesFrom({
      lowMoneyPerKg: 600,
      highMoneyPerKg: 660,
      bands: [{ fromKg: 250, lowMoneyPerKg: 560, highMoneyPerKg: 600 }],
    });
    expect(set.first).toMatchObject({ from: "", low: "600", high: "660" });
    expect(set.bands).toMatchObject([{ from: "250", low: "560", high: "600" }]);
    expect(typedPricesFrom(null)).toMatchObject({
      first: { from: "", low: "", high: "" },
      bands: [],
    });
    expect(wrongWith(typed("", "600", "560"))).toBe("projection.lowAboveHigh");
    expect(wrongWith(typed("", "600", ""))).toBeNull();
  });
});
