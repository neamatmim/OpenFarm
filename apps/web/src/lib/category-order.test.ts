import { describe, expect, it } from "vitest";

import { categoriesFor } from "./category-order";

const one = (id: string, direction: "in" | "out", timesLately?: number) => ({
  id,
  direction,
  timesLately,
});
const ids = (rows: { id: string }[]) => rows.map((row) => row.id);

describe("the Categories offered for money one way", () => {
  it("has those written under most first and apart, and the rest as they were", () => {
    const { often, rest } = categoriesFor(
      [
        one("loan", "in", 0),
        one("power", "out", 3),
        one("rent", "out", 0),
        one("wages", "out", 11),
        one("repairs", "out"),
      ],
      "out"
    );
    expect(ids(often)).toEqual(["wages", "power"]);
    expect(ids(rest)).toEqual(["rent", "repairs"]);
  });

  it("keeps the short list short", () => {
    const { often, rest } = categoriesFor(
      ["a", "b", "c", "d", "e", "f"].map((id, at) => one(id, "in", 9 - at)),
      "in"
    );
    expect(ids(often)).toEqual(["a", "b", "c", "d", "e"]);
    expect(ids(rest)).toEqual(["f"]);
  });
});
