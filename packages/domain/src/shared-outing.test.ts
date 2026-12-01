import { describe, expect, it } from "vitest";

import { outingCostByPurse, outingCountOf } from "./shared-outing";

const VENTURE = "venture-a";
const OTHER = "venture-b";

describe("what each purse pays of an outing's cost", () => {
  it("splits it by head between the Farm and a Venture on one lorry", () => {
    expect(
      outingCostByPurse(9000, [
        { purse: "", heads: 10, floated: true },
        { purse: VENTURE, heads: 5, floated: true },
      ])
    ).toEqual([
      { purse: "", amountMoney: 6000 },
      { purse: VENTURE, amountMoney: 3000 },
    ]);
  });

  it("adds up to the cost to the paisa, the remainder to the largest fractions", () => {
    const shares = outingCostByPurse(1000, [
      { purse: "", heads: 1, floated: false },
      { purse: VENTURE, heads: 1, floated: true },
      { purse: OTHER, heads: 1, floated: true },
    ]);
    expect(shares.map((one) => one.amountMoney)).toEqual([
      333.34, 333.33, 333.33,
    ]);
    expect(shares.reduce((sum, one) => sum + one.amountMoney, 0)).toBeCloseTo(
      1000,
      6
    );
  });

  it("is all one purse's where only it bought, whoever else's Float went", () => {
    expect(
      outingCostByPurse(4500, [
        { purse: "", heads: 0, floated: true },
        { purse: VENTURE, heads: 3, floated: true },
      ])
    ).toEqual([{ purse: VENTURE, amountMoney: 4500 }]);
  });

  it("is split evenly between the Floats that went when nothing came home", () => {
    expect(
      outingCostByPurse(3000, [
        { purse: "", heads: 0, floated: true },
        { purse: VENTURE, heads: 0, floated: true },
      ])
    ).toEqual([
      { purse: "", amountMoney: 1500 },
      { purse: VENTURE, amountMoney: 1500 },
    ]);
  });

  it("is the Farm's when nothing came home and no Float went", () => {
    expect(outingCostByPurse(2000, [])).toEqual([
      { purse: "", amountMoney: 2000 },
    ]);
  });

  it("books nothing for an outing that cost nothing", () => {
    expect(
      outingCostByPurse(0, [{ purse: VENTURE, heads: 2, floated: true }])
    ).toEqual([]);
  });
});

describe("counting an outing home once", () => {
  const floats = [
    { purse: "", handedMoney: 300_000, boughtMoney: 246_000, backMoney: 0 },
    {
      purse: VENTURE,
      handedMoney: 200_000,
      boughtMoney: 183_000,
      backMoney: 0,
    },
  ];

  it("says what each Float brings back, and nothing short when the cash is all of it", () => {
    expect(outingCountOf(floats, 71_000)).toEqual({
      parts: [
        { purse: "", backMoney: 54_000 },
        { purse: VENTURE, backMoney: 17_000 },
      ],
      gapMoney: 0,
      overspent: [],
    });
  });

  it("says how much is short or over", () => {
    expect(outingCountOf(floats, 70_000).gapMoney).toBe(1000);
    expect(outingCountOf(floats, 72_500).gapMoney).toBe(-1500);
  });

  it("names a Float that bought more than it was given, though the pocket adds up", () => {
    const borrowed = [
      { purse: "", handedMoney: 300_000, boughtMoney: 200_000, backMoney: 0 },
      {
        purse: VENTURE,
        handedMoney: 100_000,
        boughtMoney: 130_000,
        backMoney: 0,
      },
    ];
    expect(outingCountOf(borrowed, 70_000)).toMatchObject({
      gapMoney: 0,
      overspent: [{ purse: VENTURE, overMoney: 30_000 }],
    });
  });
});
