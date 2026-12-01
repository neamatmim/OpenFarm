import { describe, expect, it } from "vitest";

import { floatEstimateOf } from "./float-estimate";

const NOW = new Date("2026-12-01T06:00:00.000Z");
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);

const buy = (
  market: string | null,
  weightKg: number,
  priceMoney: number,
  { marketTollMoney = 0, days = 10 } = {}
) => ({
  arrivedAt: daysAgo(days),
  livestockMarket: market,
  weightKg,
  priceMoney,
  marketTollMoney,
});

const GABTOLI = "Gabtoli";

describe("the Float suggested before an outing", () => {
  it("reckons the animals at the market's own price a kilo and middle weight, with toll, outing and a tenth more", () => {
    const estimate = floatEstimateOf(
      { heads: 10, market: GABTOLI, now: NOW },
      [
        buy(GABTOLI, 200, 90_000, { marketTollMoney: 1000 }),
        buy(GABTOLI, 250, 112_500, { marketTollMoney: 1000 }),
        buy(GABTOLI, 300, 135_000, { marketTollMoney: 1000 }),
        // Elsewhere, dearer: not read where the market has enough of its own.
        buy("Hili", 250, 150_000),
      ],
      [{ wentOn: daysAgo(5), livestockMarket: "gabtoli", costMoney: 6000 }]
    );
    // 450 a kilo, 250 kg the middle: 11,25,000 for ten, 10,000 toll, 6,000 lorry, a tenth more is 1,14,100.
    expect(estimate).toEqual({
      animalsMoney: 1_125_000,
      tollMoney: 10_000,
      outingMoney: 6000,
      cushionMoney: 114_100,
      totalMoney: 1_256_000,
      basis: {
        livestockMarket: GABTOLI,
        buys: 3,
        moneyPerKg: 450,
        weightKg: 250,
        tollPerHeadMoney: 1000,
        outingMoney: 6000,
        outingFrom: "recent",
      },
    });
  });

  it("reads all the farm's buys where the market has too few of its own", () => {
    const estimate = floatEstimateOf(
      { heads: 1, market: GABTOLI, now: NOW },
      [buy(GABTOLI, 200, 90_000), buy("Hili", 200, 110_000)],
      []
    );
    expect(estimate?.basis).toMatchObject({
      livestockMarket: null,
      buys: 2,
      moneyPerKg: 500,
    });
  });

  it("takes the weight the Owner says, and the outing's own costs once written", () => {
    const estimate = floatEstimateOf(
      {
        heads: 2,
        weightKg: 400,
        market: null,
        outingCostMoney: 4500,
        now: NOW,
      },
      [buy(null, 200, 100_000)],
      [{ wentOn: daysAgo(5), livestockMarket: GABTOLI, costMoney: 9000 }]
    );
    expect(estimate).toMatchObject({
      animalsMoney: 400_000,
      outingMoney: 4500,
      basis: { weightKg: 400, outingFrom: "its_own" },
    });
  });

  it("reads nothing older than two months, and suggests nothing with nothing to read or no animal meant", () => {
    const old = [buy(GABTOLI, 200, 90_000, { days: 61 })];
    expect(
      floatEstimateOf({ heads: 5, market: GABTOLI, now: NOW }, old, [])
    ).toBeNull();
    expect(
      floatEstimateOf(
        { heads: 0, market: GABTOLI, now: NOW },
        [buy(GABTOLI, 200, 90_000)],
        []
      )
    ).toBeNull();
  });

  it("rounds up to a thousand", () => {
    const estimate = floatEstimateOf(
      { heads: 1, market: null, now: NOW },
      [buy(null, 100, 10_001)],
      []
    );
    // 10,001 and a tenth: 11,001.1, so 12,000.
    expect(estimate?.totalMoney).toBe(12_000);
  });
});
