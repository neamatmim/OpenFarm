import { describe, expect, it } from "vitest";

import { workTogether } from "./work-together";

const MIDNIGHT = "2026-12-03T18:00:00.000Z";
const one = (
  id: string,
  definitionId: string,
  over: Partial<{ penId: string; animalId: string | null; dueAt: string }> = {}
) => ({
  id,
  definitionId,
  penId: "quarantine",
  animalId: `animal-${id}`,
  dueAt: MIDNIGHT,
  ...over,
});
const ids = (runs: { id: string }[][]) =>
  runs.map((run) => run.map((work) => work.id));

describe("the day's work put together", () => {
  it("is one run for the same job of several animals in a Pen, where its first stood", () => {
    expect(
      ids(
        workTogether([
          one("a", "release"),
          one("milking", "milking", { animalId: null }),
          one("b", "release"),
          one("c", "release"),
        ])
      )
    ).toEqual([["a", "b", "c"], ["milking"]]);
  });

  it("leaves two apart, another Pen's, another time's, and a Pen's own work", () => {
    const apart = [
      one("a", "release"),
      one("b", "release"),
      one("c", "release", { penId: "other" }),
      one("d", "release", { dueAt: "2026-12-04T18:00:00.000Z" }),
      one("e", "feeding", { animalId: null }),
      one("f", "feeding", { animalId: null }),
      one("g", "feeding", { animalId: null }),
    ];
    expect(ids(workTogether(apart))).toEqual(apart.map((work) => [work.id]));
  });
});
