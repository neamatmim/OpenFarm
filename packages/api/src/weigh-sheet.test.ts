import { describe, expect, it } from "vitest";

import { dayWritten, readWeighSheet, weightWritten } from "./weigh-sheet";

const said = (text: string) => {
  const sheet = readWeighSheet(text);
  return {
    readings: sheet.readings.map((one) => [one.tag, one.day, one.weightKg]),
    unread: sheet.unread.map((one) => [one.line, one.refusal, one.value]),
  };
};

describe("a day as people write one", () => {
  it("is read with the year first, the day first, or the month named, in either numerals", () => {
    for (const written of [
      "2026-12-03",
      "3/12/2026",
      "03-12-26",
      "৩/১২/২০২৬",
      "3.12.2026",
      "3-Dec-26",
      "03 December 2026",
    ]) {
      expect([written, dayWritten(written)]).toEqual([written, "2026-12-03"]);
    }
  });

  it("is none where the calendar has no such day", () => {
    for (const written of ["31/2/2026", "12/31/2026", "ওজন", ""]) {
      expect([written, dayWritten(written)]).toEqual([written, null]);
    }
  });
});

describe("a weight as people write one", () => {
  it("is read in either numerals, with its unit or without", () => {
    expect(["205", "২০৫.৫", "205 kg", "২০৫ কেজি"].map(weightWritten)).toEqual([
      205, 205.5, 205, 205,
    ]);
    expect(["0", "-5", "5000", "ভালো"].map(weightWritten)).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });
});

describe("a pasted sheet of weights", () => {
  it("has a reading to a row where it is headed so, in either language and any order", () => {
    expect(
      said("ট্যাগ\tওজন\tতারিখ\nF-0001\t205\t3/10/2026\nF-0002\t২১০\t৩/১০/২০২৬")
    ).toEqual({
      readings: [
        ["F-0001", "2026-10-03", 205],
        ["F-0002", "2026-10-03", 210],
      ],
      unread: [],
    });
  });

  it("needs no heading where it begins with a reading", () => {
    expect(
      said("F-0001,2026-10-03,205\nF-0001,2026-10-18,214").readings
    ).toEqual([
      ["F-0001", "2026-10-03", 205],
      ["F-0001", "2026-10-18", 214],
    ]);
  });

  it("has a day over each column otherwise, a blank being an animal not weighed", () => {
    expect(
      said("tag,3/10/2026,18/10/2026\nF-0001,205,214\nF-0002,,190")
    ).toEqual({
      readings: [
        ["F-0001", "2026-10-03", 205],
        ["F-0001", "2026-10-18", 214],
        ["F-0002", "2026-10-18", 190],
      ],
      unread: [],
    });
  });

  it("says each cell it cannot read, and reads the rest of the row", () => {
    expect(
      said("tag,3/10/2026,কবে\nF-0001,মোটা,214\nF-0002,190,\n,200,")
    ).toEqual({
      readings: [["F-0002", "2026-10-03", 190]],
      unread: [
        [2, "weigh_sheet_weight", "মোটা"],
        [2, "weigh_sheet_day", "কবে"],
        [4, "weigh_sheet_no_tag", "200"],
      ],
    });
  });
});
