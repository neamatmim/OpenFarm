import { describe, expect, it } from "vitest";

import { projectedOnCapitalOf, projectedSettlement } from "./projection";
import { splitOfProfit } from "./venture";

describe("a Projection", () => {
  it("prices the herd at the low and the high price, and divides each as a Settlement would", () => {
    // Three thousand kilos at the window, twelve lakh charged, sixty per cent to twenty Units. At ৳450 a kilo the
    // herd fetches 13.5 lakh and makes 1.5 lakh; at ৳550 it fetches 16.5 lakh and makes 4.5 lakh.
    const projected = projectedSettlement({
      herd: [{ animals: 1, kgEach: 3000 }],
      realizedMoney: 0,
      chargedMoney: 1_200_000,
      investorsPercent: 60,
      units: 20,
      sale: { lowMoneyPerKg: 450, highMoneyPerKg: 550, bands: [] },
    });

    expect(projected.low).toMatchObject({
      proceedsMoney: 1_350_000,
      profitMoney: 150_000,
      perUnitMoney: 4500,
    });
    expect(projected.high).toMatchObject({
      proceedsMoney: 1_650_000,
      profitMoney: 450_000,
      perUnitMoney: 13_500,
    });
  });

  it("is the Settlement's own split of the profit it comes to, not a sum of its own", () => {
    const projected = projectedSettlement({
      herd: [{ animals: 1, kgEach: 2999.7 }],
      realizedMoney: 12_345,
      chargedMoney: 1_200_000,
      investorsPercent: 55,
      units: 17,
      sale: { lowMoneyPerKg: 452, highMoneyPerKg: 553, bands: [] },
    });
    for (const side of [projected.low, projected.high]) {
      expect(side).toMatchObject(
        splitOfProfit({
          profitMoney: side.profitMoney,
          investorsPercent: 55,
          units: 17,
        })
      );
    }
  });

  it("counts what the animals already sold fetched, at what they fetched", () => {
    // Half a lakh from animals already on a buyer's lorry comes in at both ends, whatever the price to come.
    const projected = projectedSettlement({
      herd: [{ animals: 1, kgEach: 1000 }],
      realizedMoney: 50_000,
      chargedMoney: 400_000,
      investorsPercent: 60,
      units: 10,
      sale: { lowMoneyPerKg: 400, highMoneyPerKg: 500, bands: [] },
    });
    expect(projected.low.proceedsMoney).toBe(450_000);
    expect(projected.high.proceedsMoney).toBe(550_000);
  });

  it("says a loss where the low price comes to one, divided as a loss is", () => {
    // At ৳350 the three thousand kilos fetch 10.5 lakh against twelve lakh charged: 1.5 lakh lost, of which the
    // Investors' sixty per cent comes off their capital at ৳4,500 a Unit.
    const projected = projectedSettlement({
      herd: [{ animals: 1, kgEach: 3000 }],
      realizedMoney: 0,
      chargedMoney: 1_200_000,
      investorsPercent: 60,
      units: 20,
      sale: { lowMoneyPerKg: 350, highMoneyPerKg: 450, bands: [] },
    });
    expect(projected.low.profitMoney).toBe(-150_000);
    expect(projected.low.perUnitMoney).toBe(-4500);
  });
});

describe("a Projection that allows for deaths", () => {
  it("sells fewer at the low end by the share expected to die, and still charges what they cost", () => {
    // Five per cent of the herd not living to be sold: 2,850 of the 3,000 kilos at ৳450 fetch ৳12,82,500, against the
    // same twelve lakh charged — a profit of ৳82,500. The high end is every animal living: 3,000 kilos at ৳550.
    const projected = projectedSettlement({
      herd: [{ animals: 1, kgEach: 3000 }],
      realizedMoney: 0,
      chargedMoney: 1_200_000,
      investorsPercent: 60,
      units: 20,
      sale: { lowMoneyPerKg: 450, highMoneyPerKg: 550, bands: [] },
      deathsPercent: 5,
    });
    expect(projected.low).toMatchObject({
      kgAtSale: 2850,
      proceedsMoney: 1_282_500,
      profitMoney: 82_500,
    });
    expect(projected.high).toMatchObject({
      kgAtSale: 3000,
      proceedsMoney: 1_650_000,
      profitMoney: 450_000,
    });
  });

  it("never takes deaths off what was already sold", () => {
    // Half a lakh already fetched; ten per cent of the 1,000 kilos still to sell does not live: 900 at ৳400.
    const projected = projectedSettlement({
      herd: [{ animals: 1, kgEach: 1000 }],
      realizedMoney: 50_000,
      chargedMoney: 400_000,
      investorsPercent: 60,
      units: 10,
      sale: { lowMoneyPerKg: 400, highMoneyPerKg: 500, bands: [] },
      deathsPercent: 10,
    });
    expect(projected.low.proceedsMoney).toBe(410_000);
  });
});

describe("a Projection priced by weight", () => {
  it("sells each animal at the price of her own weight, and says what a kilo comes to over them all", () => {
    // Two of 200 kg at ৳600 to ৳700 and one of 400 kg at ৳500 to ৳600: 800 kg for ৳4,40,000 to ৳5,20,000.
    const projected = projectedSettlement({
      herd: [
        { animals: 2, kgEach: 200 },
        { animals: 1, kgEach: 400 },
      ],
      realizedMoney: 0,
      chargedMoney: 400_000,
      investorsPercent: 60,
      units: 10,
      sale: {
        lowMoneyPerKg: 600,
        highMoneyPerKg: 700,
        bands: [{ fromKg: 300, lowMoneyPerKg: 500, highMoneyPerKg: 600 }],
      },
      deathsPercent: 10,
    });
    // A tenth of them not living comes off what they would fetch, not off what a kilo does.
    expect(projected.low).toMatchObject({
      saleMoneyPerKg: 550,
      kgAtSale: 720,
      proceedsMoney: 396_000,
      profitMoney: -4000,
    });
    expect(projected.high).toMatchObject({
      saleMoneyPerKg: 650,
      kgAtSale: 800,
      proceedsMoney: 520_000,
    });
  });
});

/** A Projection's two ends, as far as the Investors' share of each. */
const ends = (low: number, high: number) => ({
  low: { investorsMoney: low } as never,
  high: { investorsMoney: high } as never,
});

describe("a Projection read over the Investors' capital, for the Owner", () => {
  it("says each end per hundred taka of capital over the planned days, and puts it a year past the floor", () => {
    const read = projectedOnCapitalOf({
      projected: ends(-20_000, 120_000),
      capitalMoney: 1_000_000,
      from: new Date("2027-03-01T00:00:00.000Z"),
      until: new Date("2027-06-29T00:00:00.000Z"),
      floorDays: 60,
    });
    expect(read).toEqual({
      low: {
        capitalMoney: 1_000_000,
        shareMoney: -20_000,
        per100: -2,
        averageDays: 120,
        perYear: -6.1,
      },
      high: {
        capitalMoney: 1_000_000,
        shareMoney: 120_000,
        per100: 12,
        averageDays: 120,
        perYear: 36.5,
      },
    });
  });

  it("is not put a year for a run shorter than the floor, and is nothing with no capital", () => {
    const short = projectedOnCapitalOf({
      projected: ends(10_000, 30_000),
      capitalMoney: 500_000,
      from: new Date("2027-03-01T00:00:00.000Z"),
      until: new Date("2027-04-15T00:00:00.000Z"),
      floorDays: 60,
    });
    expect([short?.low.perYear, short?.high.perYear]).toEqual([null, null]);
    expect(
      projectedOnCapitalOf({
        projected: ends(10_000, 30_000),
        capitalMoney: 0,
        from: new Date("2027-03-01T00:00:00.000Z"),
        until: new Date("2027-06-29T00:00:00.000Z"),
        floorDays: 60,
      })
    ).toBeNull();
  });
});
