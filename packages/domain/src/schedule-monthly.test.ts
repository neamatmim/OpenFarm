import { describe, expect, it } from "vitest";

import type { SopContent } from "./sop";
import { appliesToAnimal, findPublishBlockers, scheduleFallsOn } from "./sop";

// Six in the morning at the farm is midnight in Greenwich: the farm day is the date written.
const on = (day: string) => new Date(`${day}T06:00:00.000Z`);
const firstFriday = { weekdays: [5], firstOfTheMonth: true };

describe("a schedule kept monthly", () => {
  it("falls on the first of its day in the month, and no other", () => {
    expect(scheduleFallsOn(firstFriday, on("2026-10-02"))).toBe(true);
    expect(scheduleFallsOn(firstFriday, on("2026-10-09"))).toBe(false);
    expect(scheduleFallsOn(firstFriday, on("2026-10-30"))).toBe(false);
    expect(scheduleFallsOn(firstFriday, on("2026-11-06"))).toBe(true);
  });

  it("falls on no other day of the week", () => {
    expect(scheduleFallsOn(firstFriday, on("2026-10-01"))).toBe(false);
  });
});

describe("a schedule kept to some months of the year", () => {
  // The first Saturday of April and October: the pre-monsoon and pre-winter vaccinations (the Owner, 2026-12-06).
  const aprilAndOctober = {
    weekdays: [6],
    firstOfTheMonth: true,
    months: [4, 10],
  };

  it("falls on its day only in the months it names", () => {
    expect(scheduleFallsOn(aprilAndOctober, on("2027-04-03"))).toBe(true);
    expect(scheduleFallsOn(aprilAndOctober, on("2027-10-02"))).toBe(true);
    expect(scheduleFallsOn(aprilAndOctober, on("2027-05-01"))).toBe(false);
    expect(scheduleFallsOn(aprilAndOctober, on("2027-04-10"))).toBe(false);
  });

  it("keeps to its months on every day of them where it names no day of the week", () => {
    expect(scheduleFallsOn({ months: [1] }, on("2027-01-17"))).toBe(true);
    expect(scheduleFallsOn({ months: [1] }, on("2027-02-17"))).toBe(false);
  });

  it("refuses a month that is not one", () => {
    const content: SopContent = {
      name: { bn: "টিকা" },
      purpose: { bn: "টিকা" },
      triggers: [{ kind: "schedule", times: ["09:00"], months: [0, 13] }],
      assignedRole: "staff",
      checkerRole: null,
      graceMinutes: 60,
      steps: [
        {
          id: "do",
          text: { bn: "করুন" },
          repeatPerAnimal: false,
          evidence: [{ type: "tick", required: true }],
          skipReasons: [],
        },
      ],
    };
    expect(findPublishBlockers(content)).toEqual(
      expect.arrayContaining([
        expect.stringContaining('"0" is not a month'),
        expect.stringContaining('"13" is not a month'),
      ])
    );
  });
});

describe("a procedure for one sex", () => {
  const heifersOnly = { side: "dairy", sex: "female" } as const;

  it("concerns only an animal of that sex, and never one read without her sex", () => {
    expect(
      appliesToAnimal(heifersOnly, {
        side: "dairy",
        state: "calf",
        sex: "female",
      })
    ).toBe(true);
    expect(
      appliesToAnimal(heifersOnly, {
        side: "dairy",
        state: "calf",
        sex: "male",
      })
    ).toBe(false);
    expect(appliesToAnimal(heifersOnly, { side: "dairy", state: "calf" })).toBe(
      false
    );
    expect(
      appliesToAnimal({ side: "dairy" }, { side: "dairy", state: "calf" })
    ).toBe(true);
  });
});
