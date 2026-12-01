import { describe, expect, it } from "vitest";

import type { Venture } from "./ventures";
import {
  decisionIsDue,
  floorCountsSigned,
  mayStartBuying,
  pastWindUp,
  raisedMoney,
  shortOfFloor,
  towardsItsFloor,
  troubleWith,
} from "./ventures";

// An Open Venture short of its Floor has a day by which it must start buying or be called off. The Owner hears of it
// a week ahead, while there is still time to bring in the rest, and not before — nor once the Floor is met.

const NOW = new Date("2026-09-23T06:00:00.000Z");

const open = (fields: Partial<Venture>): Venture =>
  ({
    state: "open",
    floorMoney: 700_000,
    capitalInMoney: 100_000,
    capitalPaid: "before_buying",
    signedFor: { units: 2, people: 1 },
    unitPriceMoney: 50_000,
    decideBy: "2026-09-30",
    ...fields,
  }) as Venture;

describe("a decision coming due", () => {
  it("is said a week ahead of the day, with the Floor unmet", () => {
    expect(decisionIsDue(open({ decideBy: "2026-09-30" }), NOW)).toBe(true);
  });

  it("is said once the day has gone by", () => {
    expect(decisionIsDue(open({ decideBy: "2026-09-01" }), NOW)).toBe(true);
  });

  it("is not said while the day is more than a week off", () => {
    expect(decisionIsDue(open({ decideBy: "2026-10-01" }), NOW)).toBe(false);
  });

  it("is not said once the Floor is met", () => {
    expect(decisionIsDue(open({ capitalInMoney: 700_000 }), NOW)).toBe(false);
  });

  it("is not said of a run that has started buying", () => {
    expect(decisionIsDue(open({ state: "buying" }), NOW)).toBe(false);
  });

  it("is one of the troubles that wants the Owner, with how short it is", () => {
    // `troubleWith` reads today's clock, so the day is put a year back to be past on any clock that runs this.
    const due = open({ decideBy: "2025-09-30", bank: undefined });
    expect(troubleWith(due)).toContainEqual({
      word: "decision_due",
      decideBy: "2025-09-30",
      shortMoney: 600_000,
    });
  });

  it("paid by the month, is the trouble of signatures still wanted, with no money in", () => {
    const due = open({
      capitalPaid: "by_the_month",
      capitalInMoney: 0,
      decideBy: "2025-09-30",
      bank: undefined,
    });
    expect(troubleWith(due)).toContainEqual({
      word: "decision_due_unsigned",
      decideBy: "2025-09-30",
      shortMoney: 600_000,
    });
  });
});

// The Floor's line and the bar over it read one figure. Paid by the month that figure is signatures and not cash, which
// is why the page has to say which it is: the Floor can be met with nothing yet in the account.
describe("what a Venture has towards its Floor", () => {
  it("paid by the month, is the Units signed for, with no money in yet", () => {
    const signed = open({
      capitalPaid: "by_the_month",
      capitalInMoney: 0,
      signedFor: { units: 14, people: 3 },
    });
    expect(floorCountsSigned(signed)).toBe(true);
    expect(towardsItsFloor(signed)).toBe(700_000);
    expect(shortOfFloor(signed)).toBe(0);
  });

  it("paid before buying, is the money held, however many have signed", () => {
    const held = open({ signedFor: { units: 14, people: 3 } });
    expect(floorCountsSigned(held)).toBe(false);
    expect(towardsItsFloor(held)).toBe(100_000);
    expect(shortOfFloor(held)).toBe(600_000);
  });

  it("from an answer cached before Ventures were paid by the month, is the money held", () => {
    const old = open({ capitalPaid: undefined });
    expect(floorCountsSigned(old)).toBe(false);
    expect(towardsItsFloor(old)).toBe(100_000);
  });
});

// ADR 0036: an Agreement rescinded while Open gets its money back, and the Venture has raised that much less; short of
// the Cattle Parts, buying may still start once the Floor is met, the Owner saying how much is short.
describe("an Open Venture after a rescinding", () => {
  it("has raised what came in less what went back", () => {
    expect(
      raisedMoney(open({ capitalInMoney: 180_000, refundedMoney: 20_000 }))
    ).toBe(160_000);
  });

  it("may start buying on its Floor however much of the Cattle Parts is short", () => {
    const short = open({
      capitalPaid: "by_the_month",
      floorMoney: 0,
      cattleMoneyShortMoney: 120_000,
    });
    expect(mayStartBuying(short)).toBe(true);
  });
});

const running = (fields: Partial<Venture>): Venture =>
  ({
    state: "fattening",
    animalsStanding: 3,
    windUpEndsOn: "2025-01-01",
    ...fields,
  }) as Venture;

// A run that ends badly — its window over and its animals never sold, or all of them dead — never reaches Selling. It
// still has to be ended: what is left is bought back, and what the account holds is settled.
describe("a run past its Wind-up Period", () => {
  it("is past it while fattening, with animals still hers", () => {
    expect(pastWindUp(running({ state: "fattening" }))).toBe(true);
  });

  it("is past it while selling, as before", () => {
    expect(pastWindUp(running({ state: "selling" }))).toBe(true);
  });

  it("is not, with no animal left to buy back", () => {
    expect(pastWindUp(running({ animalsStanding: 0 }))).toBe(false);
  });

  it("is not, while the period has still to run out", () => {
    expect(pastWindUp(running({ windUpEndsOn: "9999-01-01" }))).toBe(false);
  });
});

describe("Pay-in Notes still to check", () => {
  it("are a trouble that wants the Owner, with how many", () => {
    const waiting = open({
      decideBy: "2099-09-30",
      bank: undefined,
      payInNotesWaiting: 2,
    });
    expect(troubleWith(waiting)).toContainEqual({
      word: "pay_in_notes",
      count: 2,
    });
  });

  it("are no trouble when none wait, or on a list kept from before they were counted", () => {
    const none = open({
      decideBy: "2099-09-30",
      bank: undefined,
      payInNotesWaiting: 0,
    });
    const before = open({ decideBy: "2099-09-30", bank: undefined });
    for (const one of [none, before]) {
      expect(troubleWith(one).map((trouble) => trouble.word)).not.toContain(
        "pay_in_notes"
      );
    }
  });
});

describe("what else on a Venture waits for the Owner", () => {
  it("names Monthly Sums missed, a month owed the Farm, statements, Requests and payouts, each with its figure", () => {
    const waiting = open({
      decideBy: "2099-09-30",
      bank: undefined,
      sumsMissedMoney: 5000,
      reimbursementDue: { month: "2099-08", owedMoney: 3000 },
      statementsDue: 2,
      requestsWaiting: 1,
      payoutsUnsent: 3,
    });
    expect(troubleWith(waiting)).toEqual(
      expect.arrayContaining([
        { word: "sums_missed", missedMoney: 5000 },
        { word: "reimbursement_due", month: "2099-08", owedMoney: 3000 },
        { word: "statements_due", count: 2 },
        { word: "requests_waiting", count: 1 },
        { word: "payouts_unsent", count: 3 },
      ])
    );
  });

  it("names none of them on a list kept from before they were counted, or when none wait", () => {
    const before = open({ decideBy: "2099-09-30", bank: undefined });
    const none = open({
      decideBy: "2099-09-30",
      bank: undefined,
      sumsMissedMoney: 0,
      reimbursementDue: null,
      statementsDue: 0,
      requestsWaiting: 0,
      payoutsUnsent: 0,
    });
    for (const one of [before, none]) {
      expect(troubleWith(one)).toEqual([]);
    }
  });
});
