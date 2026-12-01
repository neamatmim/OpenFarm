import { monthlyPaymentAllocationOf } from "@OpenFarm/domain";
import { describe, expect, it } from "vitest";

import {
  paymentsPictureOf,
  venturePaymentsPictureOf,
} from "./payments-picture";

// A Unit of fifty thousand: forty thousand of cattle money, then 2,500 on each 10th, February to May.
const MONTHLY = {
  cattlePartMoney: 40_000,
  sums: [
    { dueOn: "2074-02-10", amount: 2500 },
    { dueOn: "2074-03-10", amount: 2500 },
    { dueOn: "2074-04-10", amount: 2500 },
    { dueOn: "2074-05-10", amount: 2500 },
  ],
};
// Signed while the Venture was Open, before any sum's day.
const SIGNED = "2074-01-03";
const paid = (units: number, paidMoney: number, today: string) =>
  monthlyPaymentAllocationOf({
    units,
    unitPriceMoney: 50_000,
    monthly: MONTHLY,
    paidMoney,
    today,
  });

describe("one Investor's payments", () => {
  it("says a Cattle Part not in is due while the Venture gathers, and missed once it buys", () => {
    const short = paid(3, 100_000, "2074-01-20");
    expect(paymentsPictureOf(short, "2074-01-20", true, SIGNED)).toMatchObject({
      cattleLeftMoney: 20_000,
      cattleState: "due",
      owedNowMoney: 20_000,
      missedMoney: 0,
      next: { dueOn: "2074-02-10", leftMoney: 7500 },
    });
    expect(paymentsPictureOf(short, "2074-01-20", false, SIGNED)).toMatchObject(
      {
        cattleState: "missed",
        missedMoney: 20_000,
      }
    );
  });

  it("owes now every sum fallen due, and counts as missed only those past their seven days", () => {
    // Cattle in and nothing since: February's missed, March's late, on March 12th.
    expect(
      paymentsPictureOf(
        paid(3, 120_000, "2074-03-12"),
        "2074-03-12",
        false,
        SIGNED
      )
    ).toMatchObject({
      owedNowMoney: 15_000,
      missedMoney: 7500,
      next: { dueOn: "2074-04-10", leftMoney: 7500 },
    });
  });
});

describe("a Venture's payments at once", () => {
  it("adds every Investor's, and says the soonest next day with what is to come on it", () => {
    const today = "2074-02-20";
    const all = venturePaymentsPictureOf(
      [
        // Paid up to February: next is March's 7,500.
        { allocation: paid(3, 127_500, today), signedOn: SIGNED },
        // Cattle in only: February missed, next March's 5,000.
        { allocation: paid(2, 80_000, today), signedOn: SIGNED },
        // Paid through March early: next is April's.
        { allocation: paid(1, 45_000, today), signedOn: SIGNED },
      ],
      today,
      false
    );
    expect(all).toEqual({
      cattleLeftMoney: 0,
      owedNowMoney: 5000,
      missedMoney: 5000,
      owedMoney: 22_500 + 20_000 + 5000,
      next: { dueOn: "2074-03-10", leftMoney: 12_500 },
    });
  });
});

describe("an Investor who joined while the Venture was buying (ADR 0037)", () => {
  it("owes the Cattle Part and the sums gone by from the day they signed: due that day, missed a week on", () => {
    const signedOn = "2074-03-12";
    expect(
      paymentsPictureOf(paid(1, 0, signedOn), signedOn, false, signedOn)
    ).toMatchObject({
      cattleState: "due",
      owedNowMoney: 40_000 + 5000,
      missedMoney: 0,
    });
    expect(
      paymentsPictureOf(paid(1, 0, "2074-03-20"), "2074-03-20", false, signedOn)
    ).toMatchObject({ cattleState: "missed", missedMoney: 45_000 });
  });
});
