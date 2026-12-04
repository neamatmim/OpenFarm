import { describe, expect, it } from "vitest";

import { agreedMoney, earnestHeld, metTogether } from "./reservation";

const farms = (priceMoney: number, isReserved = true) => ({
  priceMoney,
  isAVentures: false,
  isReserved,
});
const ventures = (priceMoney: number) => ({
  priceMoney,
  isAVentures: true,
  isReserved: true,
});

describe("what was agreed for an animal", () => {
  it("is her price, or her weight at the rate, and nothing until she is weighed", () => {
    expect(agreedMoney({ priceMoney: 120_000, perKgMoney: null }, null)).toBe(
      120_000
    );
    expect(agreedMoney({ priceMoney: null, perKgMoney: 520 }, 301.5)).toBe(
      156_780
    );
    expect(agreedMoney({ priceMoney: null, perKgMoney: 520 }, null)).toBeNull();
  });
});

describe("Earnest Money held", () => {
  it("is what came, less what met a price and what went back", () => {
    expect(
      earnestHeld([
        { kind: "taken", amountMoney: 20_000 },
        { kind: "taken", amountMoney: 5000.5 },
        { kind: "used", amountMoney: 10_000 },
        { kind: "returned", amountMoney: 3000 },
      ])
    ).toBe(12_000.5);
  });
});

describe("several animals going to one buyer together", () => {
  it("are paid in full where nothing is said of what he paid, less the Earnest Money", () => {
    expect(
      metTogether([farms(100_000), farms(90_000)], { earnestMoney: 110_000 })
    ).toEqual([
      { earnestMoney: 100_000, paidMoney: 0, owedMoney: 0 },
      { earnestMoney: 10_000, paidMoney: 80_000, owedMoney: 0 },
    ]);
  });

  it("have a Venture's paid first and in full, and the rest owed on the Farm's", () => {
    expect(
      metTogether([farms(100_000), ventures(90_000)], {
        earnestMoney: 30_000,
        paidMoney: 120_000,
      })
    ).toEqual([
      { earnestMoney: 30_000, paidMoney: 30_000, owedMoney: 40_000 },
      { earnestMoney: 0, paidMoney: 90_000, owedMoney: 0 },
    ]);
  });

  it("have Earnest Money only where they were promised, and no more of anything than they came to", () => {
    expect(
      metTogether([farms(50_000, false), farms(60_000)], {
        earnestMoney: 20_000,
        paidMoney: 90_000,
      })
    ).toEqual([
      { earnestMoney: 0, paidMoney: 50_000, owedMoney: 0 },
      { earnestMoney: 20_000, paidMoney: 40_000, owedMoney: 0 },
    ]);
    const tooMuch = { refusal: "paid_more_than_price" };
    expect(
      metTogether([farms(50_000)], { earnestMoney: 10_000, paidMoney: 40_001 })
    ).toEqual(tooMuch);
    expect(metTogether([farms(50_000, false)], { earnestMoney: 1 })).toEqual(
      tooMuch
    );
  });
});
