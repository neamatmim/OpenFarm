import { describe, expect, it } from "vitest";

import { fetchedBy, kgOf, rangeAtWeight } from "./price-by-weight";

describe("a price by weight", () => {
  const market = {
    lowMoneyPerKg: 600,
    highMoneyPerKg: 660,
    // Written heaviest first: which comes first in the list is no part of it.
    bands: [
      { fromKg: 400, lowMoneyPerKg: 500, highMoneyPerKg: 540 },
      { fromKg: 250, lowMoneyPerKg: 560, highMoneyPerKg: 600 },
    ],
  };

  it("is the price of the heaviest band she has reached, from its first kilo", () => {
    expect(rangeAtWeight(market, 249.9)).toEqual({
      lowMoneyPerKg: 600,
      highMoneyPerKg: 660,
    });
    expect(rangeAtWeight(market, 250)).toEqual({
      lowMoneyPerKg: 560,
      highMoneyPerKg: 600,
    });
    expect(rangeAtWeight(market, 399.9)?.lowMoneyPerKg).toBe(560);
    expect(rangeAtWeight(market, 650)?.lowMoneyPerKg).toBe(500);
  });

  it("is one price for every animal where there are no bands, weighed or not", () => {
    const one = { lowMoneyPerKg: 560, highMoneyPerKg: 620, bands: [] };
    expect(rangeAtWeight(one, 500)?.highMoneyPerKg).toBe(620);
    expect(rangeAtWeight(one, null)?.highMoneyPerKg).toBe(620);
  });

  it("is nothing where none is set, or set by weight and she has none", () => {
    expect(rangeAtWeight(null, 300)).toBeNull();
    expect(rangeAtWeight(market, null)).toBeNull();
  });
});

describe("what some animals fetch", () => {
  it("is each animal at the price of her own weight, not the herd's average", () => {
    const herd = [
      { animals: 2, kgEach: 200 },
      { animals: 1, kgEach: 500 },
    ];
    // 400 kg at ৳600 to ৳660 and 500 kg at ৳500 to ৳540: the average head is 300 kg, which would be another price.
    const price = {
      lowMoneyPerKg: 600,
      highMoneyPerKg: 660,
      bands: [
        { fromKg: 250, lowMoneyPerKg: 560, highMoneyPerKg: 600 },
        { fromKg: 400, lowMoneyPerKg: 500, highMoneyPerKg: 540 },
      ],
    };
    expect(kgOf(herd)).toBe(900);
    expect(fetchedBy(herd, price)).toEqual({
      lowMoney: 400 * 600 + 500 * 500,
      highMoney: 400 * 660 + 500 * 540,
    });
    expect(fetchedBy([], price)).toEqual({ lowMoney: 0, highMoney: 0 });
  });
});
