import { describe, expect, it } from "vitest";

import { workToKeep } from "./keep-the-work";

const NOW = Date.parse("2026-12-04T02:00:00.000Z");
const MINUTE = 60_000;
const work = (
  id: string,
  over: Partial<{ assignedTo: string; claimedBy: string }> = {}
) => ({ id, assignedTo: null, claimedBy: null, ...over });

describe("the day's work read onto the phone", () => {
  it("is what this person may do, and not what somebody else holds", () => {
    expect(
      workToKeep(
        [
          work("free"),
          work("mine", { claimedBy: "me" }),
          work("theirs", { claimedBy: "somebody" }),
          work("pinned", { assignedTo: "somebody" }),
        ],
        { me: "me", keptAt: () => 0, now: NOW }
      )
    ).toEqual(["free", "mine"]);
  });

  it("is left alone while the phone has read it within the hour", () => {
    const kept = new Map([
      ["just", NOW - 5 * MINUTE],
      ["old", NOW - 90 * MINUTE],
    ]);
    expect(
      workToKeep([work("just"), work("old"), work("never")], {
        me: "me",
        keptAt: (id) => kept.get(id),
        now: NOW,
      })
    ).toEqual(["old", "never"]);
  });

  it("is a day's work, not the whole farm's", () => {
    const everything = Array.from({ length: 200 }, (_, at) => work(`w${at}`));
    expect(
      workToKeep(everything, { me: "me", keptAt: () => 0, now: NOW })
    ).toHaveLength(60);
  });
});
