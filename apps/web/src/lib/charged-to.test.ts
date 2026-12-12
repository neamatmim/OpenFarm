import { describe, expect, it } from "vitest";

import { chargedToAnswer, chargedToSent, chargedToShown } from "./charged-to";
import { changesFrom, optionalChoice } from "./correcting";

// Money entered by hand put right: its Side, and whose animals of it a Herd Cost is charged to (ADR 0051). The farm takes
// a Correction against what it says the record holds, so what is sent as "from" must be the record's own, exactly.

describe("whose animals a Herd Cost is charged to", () => {
  it("is sent as nothing for every owner's, as the Farm's own, or as one Venture's", () => {
    expect(chargedToSent("")).toBeUndefined();
    expect(chargedToSent("farm")).toEqual({ ventureId: null });
    expect(chargedToSent("v1")).toEqual({ ventureId: "v1" });
  });

  it("shows what the record holds", () => {
    expect(chargedToShown(null)).toBe("");
    expect(chargedToShown({ ventureId: null })).toBe("farm");
    expect(chargedToShown({ ventureId: "v1" })).toBe("v1");
  });

  it("is put right from what it holds to what was chosen, every owner's sent as nothing", () => {
    const answers = { chargedTo: chargedToAnswer({ ventureId: "v1" }) };
    expect(changesFrom(answers, { chargedTo: "farm" })).toEqual({
      chargedTo: { from: { ventureId: "v1" }, to: { ventureId: null } },
    });
    expect(changesFrom(answers, { chargedTo: "" })).toEqual({
      chargedTo: { from: { ventureId: "v1" }, to: null },
    });
    expect(changesFrom(answers, { chargedTo: "v1" })).toEqual({});
  });

  it("puts a Side right, or takes it away as the whole farm's", () => {
    const answers = {
      side: optionalChoice<"dairy" | "fattening">("fattening"),
    };
    expect(changesFrom(answers, { side: "" })).toEqual({
      side: { from: "fattening", to: null },
    });
    expect(changesFrom(answers, { side: "dairy" })).toEqual({
      side: { from: "fattening", to: "dairy" },
    });
    expect(changesFrom(answers, { side: "fattening" })).toEqual({});
    expect(
      changesFrom({ side: optionalChoice(null) }, { side: "fattening" })
    ).toEqual({ side: { from: null, to: "fattening" } });
  });
});
