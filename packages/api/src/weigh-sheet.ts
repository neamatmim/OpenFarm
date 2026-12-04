import { isAFarmDay } from "@OpenFarm/domain";
import { latinDigitsOf } from "@OpenFarm/i18n";

import type { CsvRow } from "./csv";
import { csvLineAsWritten, parseCsv, separatorOf } from "./csv";

// The farm's paper weigh-ins as a spreadsheet holds them, read into one reading at a time (the Owner, 2026-12-04): a row
// for each reading — tag, day, weight — or a row for each animal with the days along the top. Pure: what is on the farm
// is not asked here.

/** One reading as the sheet says it. */
export interface SheetReading {
  line: number;
  tag: string;
  /** A farm day, "YYYY-MM-DD". */
  day: string;
  weightKg: number;
}

/** A cell that could not be read: where it is, and what was written there. */
export interface SheetUnread {
  line: number;
  tag: string;
  value: string;
  refusal: "weigh_sheet_no_tag" | "weigh_sheet_day" | "weigh_sheet_weight";
}

export interface WeighSheet {
  readings: SheetReading[];
  unread: SheetUnread[];
  /** The rows by their line, as written, to be handed back where some of one was not taken. */
  rows: ReadonlyMap<number, string>;
  /** The header as written; nothing where the sheet began with a reading. */
  header: string | null;
}

const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

const padded = (part: string) => part.padStart(2, "0");

/** A year as a spreadsheet may shorten it: 26 is 2026. */
const wholeYear = (year: string) => (year.length === 2 ? `20${year}` : year);

const YEAR_FIRST = /^(?<y>\d{4})[-/.](?<m>\d{1,2})[-/.](?<d>\d{1,2})$/u;
const DAY_FIRST = /^(?<d>\d{1,2})[-/. ](?<m>\d{1,2})[-/. ](?<y>\d{4}|\d{2})$/u;
const MONTH_NAMED =
  /^(?<d>\d{1,2})[-/. ](?<m>[a-z]{3})[a-z]*[-/. ,]+(?<y>\d{4}|\d{2})$/iu;

/**
 * A day as people write one, in either numerals: the year first, or the day first as Bangladesh writes it — 3/12/2026 is
 * the 3rd of December — or with the month's name. Nothing for what is no day.
 */
export const dayWritten = (written: string): string | null => {
  const said = latinDigitsOf(written.trim());
  const parts = (
    YEAR_FIRST.exec(said) ??
    DAY_FIRST.exec(said) ??
    MONTH_NAMED.exec(said)
  )?.groups;
  if (!(parts?.y && parts.m && parts.d)) {
    return null;
  }
  const named = MONTHS.indexOf(parts.m.toLowerCase());
  const month = named === -1 ? parts.m : String(named + 1);
  const day = `${wholeYear(parts.y)}-${padded(month)}-${padded(parts.d)}`;
  return isAFarmDay(day) ? day : null;
};

/** A weight as people write one: 205, ২০৫.৫, 205 kg, 205 কেজি. Nothing for what is none. */
export const weightWritten = (written: string): number | null => {
  const said = latinDigitsOf(written)
    .trim()
    .replace(/\s*(?:kg|কেজি)\.?$/iu, "");
  const kg = /^\d+(?:\.\d+)?$/u.test(said) ? Number(said) : Number.NaN;
  return kg > 0 && kg <= 2000 ? kg : null;
};

const DAY_HEADS = new Set(["date", "day", "weighed_on", "তারিখ", "দিন"]);
const WEIGHT_HEADS = new Set(["weight", "weight_kg", "kg", "ওজন", "কেজি"]);

const headOf = (cell: string) =>
  cell.trim().toLowerCase().replaceAll(/\s+/gu, "_");

/** What a row's own cells are read into, whichever way the sheet runs. */
interface Cell {
  day: string | null;
  daySaid: string;
  weight: string;
}

const readRow = (
  row: CsvRow,
  cells: readonly Cell[],
  sheet: { readings: SheetReading[]; unread: SheetUnread[] }
) => {
  const tag = row.values[0] ?? "";
  if (tag === "") {
    sheet.unread.push({
      line: row.line,
      tag,
      value: row.values.find((value) => value !== "") ?? "",
      refusal: "weigh_sheet_no_tag",
    });
    return;
  }
  for (const cell of cells) {
    if (cell.day === null) {
      sheet.unread.push({
        line: row.line,
        tag,
        value: cell.daySaid,
        refusal: "weigh_sheet_day",
      });
      continue;
    }
    const weightKg = weightWritten(cell.weight);
    if (weightKg === null) {
      sheet.unread.push({
        line: row.line,
        tag,
        value: cell.weight,
        refusal: "weigh_sheet_weight",
      });
      continue;
    }
    sheet.readings.push({ line: row.line, tag, day: cell.day, weightKg });
  }
};

/**
 * A pasted sheet as its readings. One headed day and weight — or beginning straight with a reading — has a reading to a
 * row; any other has a day over each column, and a blank cell is an animal not weighed that day.
 */
export const readWeighSheet = (text: string): WeighSheet => {
  const all = parseCsv(text, separatorOf(text)).filter(
    (row) => !row.values[0]?.startsWith("#")
  );
  const [first, ...rest] = all;
  const sheet = {
    readings: [] as SheetReading[],
    unread: [] as SheetUnread[],
  };
  if (!first) {
    return { ...sheet, rows: new Map(), header: null };
  }
  const heads = first.values.map(headOf);
  const dayAt = heads.findIndex((head) => DAY_HEADS.has(head));
  const weightAt = heads.findIndex((head) => WEIGHT_HEADS.has(head));
  const beginsWithAReading =
    dayWritten(first.values[1] ?? "") !== null &&
    weightWritten(first.values[2] ?? "") !== null;
  const aReadingToARow = beginsWithAReading || (dayAt > 0 && weightAt > 0);
  const rows = beginsWithAReading ? all : rest;
  for (const row of rows) {
    const daySaid = row.values[dayAt > 0 ? dayAt : 1] ?? "";
    const cells = aReadingToARow
      ? [
          {
            day: dayWritten(daySaid),
            daySaid,
            weight: row.values[weightAt > 0 ? weightAt : 2] ?? "",
          },
        ]
      : first.values.flatMap((head, column): Cell[] => {
          const weight = row.values[column] ?? "";
          return column === 0 || weight === ""
            ? []
            : [{ day: dayWritten(head), daySaid: head, weight }];
        });
    readRow(row, cells, sheet);
  }
  return {
    ...sheet,
    rows: new Map(rows.map((row) => [row.line, csvLineAsWritten(row.values)])),
    header: beginsWithAReading ? null : csvLineAsWritten(first.values),
  };
};
