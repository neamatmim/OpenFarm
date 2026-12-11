import { describe, expect, it } from "vitest";

import type { KeepMonth } from "./keep-by-month";
import { keepAverages } from "./keep-by-month";
import { headDaysOfVenture } from "./overheads";

const month = (
  name: string,
  totalMoney: number,
  headMonths: number,
  soFar = false
): KeepMonth => ({ month: name, totalMoney, headMonths, soFar });

const at = (day: string) => new Date(`2026-11-${day}T00:00:00Z`);

describe("a Venture's keep, month by month", () => {
  it("averages its latest three whole months, and all of them, leaving this month out", () => {
    const { lately, whole } = keepAverages([
      month("2026-08", 40_000, 20),
      month("2026-09", 60_000, 20),
      month("2026-10", 66_000, 22),
      month("2026-11", 54_000, 18),
      month("2026-12", 9000, 18, true),
    ]);
    expect(lately).toEqual({
      months: 3,
      monthlyMoney: 60_000,
      // ৳180,000 over sixty head-months.
      perHeadMoney: 3000,
    });
    expect(whole).toEqual({
      months: 4,
      monthlyMoney: 55_000,
      perHeadMoney: 2750,
    });
  });

  it("counts no month without animals in it, and says nothing before a whole month has passed", () => {
    expect(
      keepAverages([month("2026-07", 0, 0), month("2026-08", 30_000, 10)]).whole
    ).toEqual({ months: 1, monthlyMoney: 30_000, perHeadMoney: 3000 });
    expect(keepAverages([month("2026-12", 9000, 18, true)])).toEqual({
      lately: null,
      whole: null,
    });
  });

  it("counts a Venture's days only while each animal was its own", () => {
    const days = headDaysOfVenture(
      [
        // Here all month, the Venture's until she was sold to the Farm on the 11th.
        { animalId: "a", side: "fattening", from: at("01"), until: null },
        // Came on the 21st.
        { animalId: "b", side: "fattening", from: at("21"), until: null },
        // Another Venture's.
        { animalId: "c", side: "fattening", from: at("01"), until: null },
      ],
      (animalId) => {
        if (animalId === "a") {
          return [
            { from: new Date(0), ventureId: "v" },
            { from: at("11"), ventureId: null },
          ];
        }
        return [{ from: new Date(0), ventureId: animalId === "b" ? "v" : "w" }];
      },
      "v",
      { from: at("01"), until: new Date("2026-12-01T00:00:00Z") }
    );
    expect(days).toBe(20);
  });
});
