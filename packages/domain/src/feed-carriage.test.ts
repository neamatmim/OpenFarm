import { describe, expect, it } from "vitest";

import { carriageShares, landedPriceOf } from "./feed-carriage";

describe("a Feed Carriage shared over the lots it brought", () => {
  it("shares the fare by how much of each came", () => {
    expect(
      carriageShares(1500, [
        { id: "bran", quantity: 2000 },
        { id: "cake", quantity: 500 },
      ])
    ).toEqual([
      { id: "bran", shareMoney: 1200 },
      { id: "cake", shareMoney: 300 },
    ]);
  });

  it("comes to the carriage to the paisa, what rounding leaves on the biggest lot", () => {
    const shares = carriageShares(1000, [
      { id: "a", quantity: 1 },
      { id: "b", quantity: 1 },
      { id: "c", quantity: 1 },
    ]);
    expect(shares.reduce((sum, one) => sum + one.shareMoney, 0)).toBe(1000);
    expect(shares.map((one) => one.shareMoney).toSorted()).toEqual([
      333.33, 333.33, 333.34,
    ]);
  });

  it("puts all of it on one lot, and shares it alike over lots of nothing", () => {
    expect(carriageShares(800, [{ id: "a", quantity: 40 }])).toEqual([
      { id: "a", shareMoney: 800 },
    ]);
    expect(
      carriageShares(100, [
        { id: "a", quantity: 0 },
        { id: "b", quantity: 0 },
      ])
    ).toEqual([
      { id: "a", shareMoney: 50 },
      { id: "b", shareMoney: 50 },
    ]);
  });

  it("adds the carriage to a lot's price, never to a lot with none", () => {
    expect(landedPriceOf(30_000, 1200)).toBe(31_200);
    expect(landedPriceOf(null, 1200)).toBeNull();
  });
});
