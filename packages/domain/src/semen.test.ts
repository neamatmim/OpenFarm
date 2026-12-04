import { describe, expect, it } from "vitest";

import type { CowServed, StrawMoved } from "./semen";
import { semenResults, strawKeyOf, strawNamed, strawsLeft } from "./semen";

const moved = (
  id: string,
  kind: StrawMoved["kind"],
  straws: number,
  movedOn: string,
  recordedAt = `${movedOn}T04:00:00.000Z`
): StrawMoved => ({
  id,
  kind,
  straws,
  movedOn,
  recordedAt: new Date(recordedAt),
});

const at = (instant: string) => new Date(instant);

describe("a straw's number", () => {
  it("is the same however it was spaced, cased or in which digits", () => {
    expect(strawKeyOf("BRAC - 102")).toBe("brac 102");
    expect(strawKeyOf("brac১০২")).toBe("brac 102");
    expect(strawKeyOf("এসিআই-৭")).toBe(strawKeyOf("এসিআই ৭"));
    expect(strawKeyOf("--")).toBe("");
  });

  it("is found among the words it was written with, whole, and the longer of two", () => {
    const keys = ["JX-9024", "102", "BRAC-102"].map(strawKeyOf);
    expect(strawNamed("জার্সি — স্ট্র নং JX-৯০২৪", keys)).toBe("jx 9024");
    expect(strawNamed("Holstein 102", keys)).toBe("102");
    expect(strawNamed("brac 102, কালাম", keys)).toBe("brac 102");
    expect(strawNamed("1102", keys)).toBeNull();
    expect(strawNamed("", keys)).toBeNull();
  });
});

describe("the straws left", () => {
  it("are those that came, less those lost and those given since the first came", () => {
    expect(
      strawsLeft(
        [
          moved("a", "bought", 10, "2070-01-05"),
          moved("b", "lost", 1, "2070-01-20"),
          moved("c", "bought", 5, "2070-02-01"),
        ],
        [
          // Somebody else's straw, before the farm kept any.
          at("2070-01-02T06:00:00.000Z"),
          at("2070-01-10T06:00:00.000Z"),
          at("2070-02-03T06:00:00.000Z"),
        ]
      )
    ).toBe(12);
    expect(strawsLeft([], [at("2070-01-02T06:00:00.000Z")])).toBe(0);
  });

  it("leave out one given the morning the first were written in", () => {
    const tank = moved(
      "a",
      "bought",
      10,
      "2070-01-05",
      "2070-01-05T10:00:00.000Z"
    );
    expect(strawsLeft([tank], [at("2070-01-05T04:00:00.000Z")])).toBe(9);
  });

  it("are what was last counted, and what came and went after it", () => {
    const movements = [
      moved("a", "bought", 10, "2070-01-05"),
      moved("b", "counted", 6, "2070-02-01", "2070-02-01T06:00:00.000Z"),
      moved("c", "bought", 2, "2070-02-01", "2070-02-01T08:00:00.000Z"),
    ];
    expect(
      strawsLeft(movements, [
        at("2070-01-10T06:00:00.000Z"),
        // That morning, before the count; and after it.
        at("2070-02-01T04:00:00.000Z"),
        at("2070-02-01T09:00:00.000Z"),
      ])
    ).toBe(7);
  });

  it("fall below nothing where more were given than came in", () => {
    expect(
      strawsLeft(
        [moved("a", "bought", 1, "2070-01-05")],
        [at("2070-01-10T06:00:00.000Z"), at("2070-01-12T06:00:00.000Z")]
      )
    ).toBe(-1);
  });
});

describe("what came of each Semen", () => {
  const cow = (
    id: string,
    services: [string, string, string | null][],
    checks: [string, "positive" | "negative", string][]
  ): CowServed => ({
    id,
    services: services.map(([its, servedAt, strawKey]) => ({
      id: its,
      animalId: id,
      servedAt: at(servedAt),
      strawKey,
    })),
    checks: checks.map(([serviceId, result, checkedAt], index) => ({
      id: `${id}-${index}`,
      serviceId,
      result,
      checkedAt: at(checkedAt),
    })),
    calvings: [],
  });

  it("is of the Attempts begun with it: those answered, and those that took", () => {
    const results = semenResults([
      cow(
        "one",
        [
          ["s1", "2070-01-01T06:00:00.000Z", "a"],
          // The same heat: still the first straw's.
          ["s2", "2070-01-01T18:00:00.000Z", "b"],
          // Back in heat, and then she took.
          ["s3", "2070-01-22T06:00:00.000Z", "b"],
        ],
        [["s3", "positive", "2070-03-10T06:00:00.000Z"]]
      ),
      cow("two", [["s4", "2070-02-01T06:00:00.000Z", "a"]], []),
      cow("three", [["s5", "2070-02-01T06:00:00.000Z", null]], []),
    ]);
    expect(results.get("a")).toEqual({ attempts: 2, answered: 1, took: 0 });
    expect(results.get("b")).toEqual({ attempts: 1, answered: 1, took: 1 });
    expect(results.size).toBe(2);
  });
});
