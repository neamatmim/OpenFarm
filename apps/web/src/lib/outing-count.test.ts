import { describe, expect, it } from "vitest";

import { outingSumOf } from "./outing-count";

const floats = [{ dueMoney: 48_666.67 }, { dueMoney: 49_333.33 }];

describe("an outing's cash as it is typed", () => {
  it("balances only on every Float's part together, to the paisa", () => {
    expect(outingSumOf(floats, "98000")).toMatchObject({
      dueMoney: 98_000,
      balances: true,
    });
    expect(outingSumOf(floats, "98000.01").balances).toBe(false);
  });

  it("says how far short or over, short positive", () => {
    expect(outingSumOf(floats, "97000").shortMoney).toBe(1000);
    expect(outingSumOf(floats, "98500").shortMoney).toBe(-500);
  });

  it("does not balance before anything is typed", () => {
    expect(outingSumOf([{ dueMoney: 0 }], "")).toMatchObject({
      typed: false,
      balances: false,
    });
  });
});
