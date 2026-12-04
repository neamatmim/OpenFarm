import { describe, expect, it } from "vitest";

import type { AttendanceDay, WageTerms } from "./attendance";
import { daysOfMonth, monthsAttendanceOf } from "./attendance";

const MONTHLY: WageTerms = {
  paidBy: "month",
  rateMoney: 15_000,
  paidDaysOff: 2,
  startedOn: "2070-01-01",
  leftOn: null,
};
const DAILY: WageTerms = {
  paidBy: "day",
  rateMoney: 600,
  paidDaysOff: null,
  startedOn: "2070-01-01",
  leftOn: null,
};

const marked = (
  mark: AttendanceDay["mark"],
  days: readonly number[],
  dayMoney: number | null = null
): AttendanceDay[] =>
  days.map((day) => ({
    day: `2070-06-${String(day).padStart(2, "0")}`,
    mark,
    dayMoney,
  }));

const june = (terms: WageTerms, marks: AttendanceDay[], today = "2070-07-05") =>
  monthsAttendanceOf(terms, marks, "2070-06", today);

describe("a month's days", () => {
  it("are every one of them, in a short month as in a long one", () => {
    expect(daysOfMonth("2070-06")).toHaveLength(30);
    expect(daysOfMonth("2072-02").at(-1)).toBe("2072-02-29");
  });
});

describe("a wage by the month", () => {
  it("is whole while the days off are within those that cost nothing", () => {
    expect(
      june(MONTHLY, [...marked("off", [5]), ...marked("half", [9, 10])])
    ).toMatchObject({ daysNotWorked: 2, wageMoney: 15_000, cutMoney: 0 });
  });

  it("loses a day's share for each day beyond them", () => {
    // Four days not worked, two of them free: two days of ৳500.
    expect(
      june(MONTHLY, [...marked("off", [5, 6]), ...marked("absent", [7, 8])])
    ).toMatchObject({ off: 2, absent: 2, cutMoney: 1000, wageMoney: 14_000 });
  });

  it("is never cut where nothing is agreed, nor below nothing", () => {
    const all = marked(
      "absent",
      Array.from({ length: 30 }, (_, index) => index + 1)
    );
    expect(june({ ...MONTHLY, paidDaysOff: null }, all).wageMoney).toBe(15_000);
    expect(june({ ...MONTHLY, paidDaysOff: 0 }, all).wageMoney).toBe(0);
  });

  it("is for the days they worked here, where they began or left in it", () => {
    expect(june({ ...MONTHLY, startedOn: "2070-06-16" }, [])).toMatchObject({
      wageMoney: 7500,
      unmarked: 15,
    });
    expect(june({ ...MONTHLY, leftOn: "2070-06-10" }, []).wageMoney).toBe(5000);
    expect(june({ ...MONTHLY, leftOn: "2070-05-10" }, []).wageMoney).toBe(0);
  });
});

describe("a wage by the day", () => {
  it("is each day worked at what that day paid, a half day half of it", () => {
    expect(
      june(DAILY, [
        ...marked("present", [1, 2], 600),
        ...marked("present", [3], 700),
        ...marked("half", [4], 700),
        ...marked("off", [5], 700),
      ])
    ).toMatchObject({ daysWorked: 3.5, wageMoney: 2250, cutMoney: 0 });
  });

  it("is nothing for a day nobody marked, which is counted as one nobody did", () => {
    const said = june(DAILY, marked("present", [1, 2], 600), "2070-06-10");
    expect(said).toMatchObject({ wageMoney: 1200, unmarked: 8 });
  });
});
