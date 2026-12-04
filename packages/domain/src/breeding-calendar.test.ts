import { describe, expect, it } from "vitest";

import type { CowOnCalendar } from "./breeding-calendar";
import { calendarOf } from "./breeding-calendar";

const DAYS = {
  pregnancyCheckAfterDays: 45,
  dryOffLeadDays: 60,
  calvingPrepLeadDays: 7,
  heatWatchAfterCalvingDays: 60,
  firstServiceMonths: 18,
  deshiFirstServiceMonths: 30,
};
const YEAR = { from: "2070-01-01", to: "2071-12-31" };

const OPEN: CowOnCalendar = {
  id: "her",
  state: "milking",
  bornAt: null,
  deshi: false,
  expectedCalvingAt: null,
  lastCalvedAt: new Date("2070-01-10T06:00:00.000Z"),
  calvedAt: [new Date("2070-01-10T06:00:00.000Z")],
  heats: [],
  services: [],
  checks: [],
};

const daysOf = (her: Partial<CowOnCalendar>) =>
  calendarOf({ ...OPEN, ...her }, DAYS, YEAR).map((one) => [one.kind, one.day]);

const SERVED = [{ id: "s1", servedAt: new Date("2070-04-01T06:00:00.000Z") }];

describe("a cow's days", () => {
  it("are when she is first looked at for heat, until she is seen in it", () => {
    expect(daysOf({})).toEqual([
      ["calved", "2070-01-10"],
      ["first_heat", "2070-03-11"],
    ]);
    expect(daysOf({ heats: [new Date("2070-02-20T06:00:00.000Z")] })).toEqual([
      ["calved", "2070-01-10"],
    ]);
  });

  it("are, once served, when she may be back in heat and when she is checked, until one answers", () => {
    expect(daysOf({ services: SERVED, calvedAt: [] })).toEqual([
      ["served", "2070-04-01"],
      ["return_heat", "2070-04-19"],
      ["pregnancy_check", "2070-05-16"],
    ]);
    expect(
      daysOf({
        services: SERVED,
        calvedAt: [],
        checks: [
          {
            serviceId: "s1",
            result: "negative",
            checkedAt: new Date("2070-05-16T06:00:00.000Z"),
          },
        ],
      })
    ).toEqual([["served", "2070-04-01"]]);
  });

  it("are, carrying, when she is dried off, made ready and calves", () => {
    const expectedCalvingAt = new Date("2071-01-09T06:00:00.000Z");
    expect(daysOf({ expectedCalvingAt, calvedAt: [] })).toEqual([
      ["dry_off", "2070-11-10"],
      ["calving_prep", "2071-01-02"],
      ["calving", "2071-01-09"],
    ]);
    // Dry already, she has no drying off to come.
    expect(
      daysOf({ expectedCalvingAt, calvedAt: [], state: "dry" }).map(
        ([kind]) => kind
      )
    ).toEqual(["calving_prep", "calving"]);
  });

  it("are, for a heifer never served, the day she is old enough for her breed", () => {
    const heifer = {
      state: "heifer",
      lastCalvedAt: null,
      calvedAt: [],
      bornAt: new Date("2068-12-31T06:00:00.000Z"),
    };
    expect(daysOf(heifer)).toEqual([["first_service", "2070-06-30"]]);
    expect(daysOf({ ...heifer, deshi: true })).toEqual([
      ["first_service", "2071-06-30"],
    ]);
  });
});
