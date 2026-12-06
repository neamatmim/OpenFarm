import { describe, expect, it } from "vitest";

import {
  countLinesOf,
  headsOf,
  headsWhole,
  isCash,
  isCounted,
  unexplainedIn,
} from "./direct-count-model";

const items = [{ id: "a" }, { id: "b" }];

describe("a count written directly", () => {
  it("goes only with every item of the store counted, a nought included", () => {
    expect(isCounted(items, { a: "12" })).toBe(false);
    expect(isCounted(items, { a: "12", b: "0" })).toBe(true);
    expect(isCounted(items, { a: "12", b: "-1" })).toBe(false);
    expect(isCounted([], {})).toBe(false);
  });

  it("sends each item's count, with its reason only where one is written", () => {
    expect(
      countLinesOf(items, { a: "12.5", b: "0" }, { a: "  ইঁদুর ", b: " " })
    ).toEqual([
      { id: "a", counted: 12.5, reason: "ইঁদুর" },
      { id: "b", counted: 0 },
    ]);
  });

  it("sends the Pens counted in whole head, leaving the empty and those open in the Playbook", () => {
    const pens = [{ id: "p1" }, { id: "p2" }, { id: "p3" }];
    expect(headsWhole(pens, {})).toBe(false);
    expect(headsWhole(pens, { p1: "2.5" })).toBe(false);
    expect(headsWhole(pens, { p1: "12", p2: "" })).toBe(true);
    expect(headsOf(pens, { p1: "12", p2: "0", p3: "4" }, ["p3"])).toEqual([
      { penId: "p1", counted: 12 },
      { penId: "p2", counted: 0 },
    ]);
  });

  it("takes the cash as a figure", () => {
    expect([isCash(""), isCash("-5"), isCash("0"), isCash("1500")]).toEqual([
      false,
      false,
      true,
      true,
    ]);
  });

  it("names the items a count refused for wanting a reason, of the store or the medicine", () => {
    expect(
      unexplainedIn({
        data: { refusal: "difference_needs_reason", feedItemIds: ["a"] },
      })
    ).toEqual(["a"]);
    expect(
      unexplainedIn({
        data: { refusal: "difference_needs_reason", drugProductIds: ["b"] },
      })
    ).toEqual(["b"]);
    expect(unexplainedIn({ data: { refusal: "count_work_open" } })).toEqual([]);
  });
});
