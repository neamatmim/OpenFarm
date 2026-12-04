import { describe, expect, it } from "vitest";

import { workTogether } from "./work-together";

const MIDNIGHT = "2026-12-03T18:00:00.000Z";
const one = (
  id: string,
  definitionId: string,
  over: Partial<{
    penId: string | null;
    animalId: string | null;
    dueAt: string;
    state: string;
  }> = {}
) => ({
  id,
  definitionId,
  penId: "quarantine",
  animalId: `animal-${id}`,
  dueAt: MIDNIGHT,
  state: "due",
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

  it("is one run for the same round of several Pens, due at one time", () => {
    const fed = (id: string, dueAt = MIDNIGHT) =>
      one(id, "feeding", { animalId: null, penId: `pen-${id}`, dueAt });
    const evening = "2026-12-04T10:00:00.000Z";
    expect(
      ids(workTogether([fed("a"), fed("b"), fed("c"), fed("d", evening)]))
    ).toEqual([["a", "b", "c"], ["d"]]);
  });

  it("keeps what somebody has begun on its own", () => {
    expect(
      ids(
        workTogether([
          one("a", "release"),
          one("b", "release", { state: "in_progress" }),
          one("c", "release"),
          one("d", "release"),
        ])
      )
    ).toEqual([["a", "c", "d"], ["b"]]);
  });

  it("leaves two apart, another Pen's animals, another time's, and the whole farm's work", () => {
    const apart = [
      one("a", "release"),
      one("b", "release"),
      one("c", "release", { penId: "other" }),
      one("d", "release", { dueAt: "2026-12-04T18:00:00.000Z" }),
      one("e", "gate", { animalId: null, penId: null }),
      one("f", "gate", { animalId: null, penId: null }),
      one("g", "gate", { animalId: null, penId: null }),
    ];
    expect(ids(workTogether(apart))).toEqual(apart.map((work) => [work.id]));
  });
});
