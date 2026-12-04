import { describe, expect, it } from "vitest";

import type { DatedMoney, ForecastKind } from "./cash-forecast";
import { cashForecastOf, monthlyDaysIn, paceOf } from "./cash-forecast";

const on = (
  day: string,
  kind: ForecastKind,
  amountMoney: number
): DatedMoney => ({ day, kind, amountMoney, nameBn: null, nameEn: null });

const TODAY = "2070-06-10";

describe("the days ahead", () => {
  it("leave what there is, with what each day brings and takes", () => {
    const said = cashForecastOf({
      today: TODAY,
      weeks: 2,
      openingMoney: 10_000,
      dated: [
        on("2070-06-12", "buyers", 5000),
        on("2070-06-18", "wages", 12_000),
        // Past the last day, it is nobody's yet.
        on("2070-06-24", "suppliers", 99_000),
      ],
      daily: [{ kind: "milk", perDayMoney: 100, atOnce: 1, afterDays: 0 }],
    });
    expect(said.weeks).toMatchObject([
      {
        from: "2070-06-10",
        to: "2070-06-16",
        // Six days of milk: today's has been sold.
        inMoney: 5600,
        outMoney: 0,
        endMoney: 15_600,
      },
      { inMoney: 700, outMoney: 12_000, endMoney: 4300 },
    ]);
    expect(said.endMoney).toBe(4300);
    expect(said.lowest).toEqual({ day: "2070-06-18", money: 3800 });
    expect(said.shortFrom).toBeNull();
  });

  it("count a bill past its day today, and say the first day there is not enough", () => {
    const said = cashForecastOf({
      today: TODAY,
      weeks: 1,
      openingMoney: 1000,
      dated: [
        on("2070-05-01", "suppliers", 1500),
        on("2070-06-12", "buyers", 900),
      ],
      daily: [],
    });
    expect(said.shortFrom).toBe(TODAY);
    expect(said.lowest).toEqual({ day: TODAY, money: -500 });
    expect(said.weeks[0]?.dated[0]?.day).toBe(TODAY);
    expect(said.endMoney).toBe(400);
  });

  it("bring what is sold on credit the days later it is paid", () => {
    const said = cashForecastOf({
      today: TODAY,
      weeks: 2,
      openingMoney: 0,
      dated: [],
      daily: [{ kind: "milk", perDayMoney: 100, atOnce: 0.25, afterDays: 10 }],
    });
    // Thirteen days at ৳25, and of the rest the first three days' ৳75 by the fortnight's end.
    expect(said.endMoney).toBe(13 * 25 + 3 * 75);
  });
});

describe("a pace", () => {
  it("is what a day came to, how much at once, and how long the rest took", () => {
    expect(
      paceOf(
        [
          { worthMoney: 300, atOnceMoney: 300, afterDays: 0 },
          { worthMoney: 600, atOnceMoney: 0, afterDays: 30 },
          { worthMoney: 300, atOnceMoney: 0, afterDays: 15 },
        ],
        10
      )
    ).toEqual({ perDayMoney: 120, atOnce: 0.25, afterDays: 25 });
    expect(paceOf([], 10)).toBeNull();
  });
});

describe("a day of the month", () => {
  it("falls on a short month's last day, and only from today on", () => {
    expect(monthlyDaysIn(31, "2070-01-31", "2070-03-30")).toEqual([
      "2070-01-31",
      "2070-02-28",
    ]);
    expect(monthlyDaysIn(5, TODAY, "2070-08-05")).toEqual([
      "2070-07-05",
      "2070-08-05",
    ]);
  });
});
