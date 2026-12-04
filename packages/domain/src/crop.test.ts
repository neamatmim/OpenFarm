import { describe, expect, it } from "vitest";

import { cropResultOf } from "./crop";

const NONE = { cuts: [], sold: [], takings: [], costs: [] };

describe("what a Crop came to", () => {
  it("is what was cut at the farm's own price, less what it cost", () => {
    expect(
      cropResultOf({
        ...NONE,
        cuts: [
          {
            feedItemId: "napier",
            quantity: 600,
            worthMoney: 3000,
            cutOn: "2060-05-01",
          },
          {
            feedItemId: "napier",
            quantity: 400,
            worthMoney: 2000,
            cutOn: "2060-05-01",
          },
        ],
        costs: [2200, 800],
      })
    ).toMatchObject({
      cutWorthMoney: 5000,
      costMoney: 3000,
      resultMoney: 2000,
      costPerUnitMoney: 3,
    });
  });

  it("counts what was sold once: at the farm's price as it was cut, and what it fetched above that", () => {
    const came = cropResultOf({
      ...NONE,
      cuts: [
        {
          feedItemId: "maize",
          quantity: 1000,
          worthMoney: 5000,
          cutOn: "2060-05-01",
        },
      ],
      sold: [
        {
          feedItemId: "maize",
          quantity: 200,
          worthMoney: 1800,
          soldOn: "2060-05-09",
        },
      ],
    });
    // 800 kg kept at ৳5, and 200 kg that fetched ৳9.
    expect(came.gaveMoney).toBe(800 * 5 + 1800);
    expect(came.soldOverMoney).toBe(800);
  });

  it("leaves what a sale came to as it was when more is cut after it", () => {
    const sold = {
      feedItemId: "maize",
      quantity: 200,
      worthMoney: 1800,
      soldOn: "2060-05-09",
    };
    const first = {
      feedItemId: "maize",
      quantity: 1000,
      worthMoney: 5000,
      cutOn: "2060-05-01",
    };
    const later = { ...first, worthMoney: 9000, cutOn: "2060-06-01" };
    const over = (cuts: (typeof first)[]) =>
      cropResultOf({ ...NONE, cuts, sold: [sold] }).soldOverMoney;
    expect(over([first])).toBe(800);
    expect(over([first, later])).toBe(800);
  });

  it("is less where it went for less than the farm's price", () => {
    expect(
      cropResultOf({
        ...NONE,
        cuts: [
          {
            feedItemId: "maize",
            quantity: 100,
            worthMoney: 500,
            cutOn: "2060-05-01",
          },
        ],
        sold: [
          {
            feedItemId: "maize",
            quantity: 100,
            worthMoney: 300,
            soldOn: "2060-05-09",
          },
        ],
      }).gaveMoney
    ).toBe(300);
  });

  it("gives an unpriced cut nothing until it has a price, and what was sold of it all it fetched", () => {
    expect(
      cropResultOf({
        ...NONE,
        cuts: [
          {
            feedItemId: "napier",
            quantity: 100,
            worthMoney: null,
            cutOn: "2060-05-01",
          },
        ],
        sold: [
          {
            feedItemId: "napier",
            quantity: 40,
            worthMoney: 200,
            soldOn: "2060-05-09",
          },
        ],
      })
    ).toMatchObject({
      gaveMoney: 200,
      feeds: [{ unpricedQuantity: 100, cutWorthMoney: 0 }],
    });
  });

  it("takes in a field sold standing, and says no cost a kilo of two feeds", () => {
    const came = cropResultOf({
      cuts: [
        {
          feedItemId: "grain",
          quantity: 100,
          worthMoney: 3000,
          cutOn: "2060-05-01",
        },
        {
          feedItemId: "straw",
          quantity: 50,
          worthMoney: 400,
          cutOn: "2060-05-01",
        },
      ],
      sold: [],
      takings: [1500],
      costs: [5500],
    });
    expect(came.resultMoney).toBe(-600);
    expect(came.costPerUnitMoney).toBeNull();
  });
});
