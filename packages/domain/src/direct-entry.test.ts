import { describe, expect, it } from "vitest";

import { DIRECT_KINDS, directContent } from "./direct-entry";
import {
  STAYS_A_HEIFER,
  findPublishBlockers,
  nameAsCompared,
  raisesItsOwnWork,
} from "./index";
import { standardPlaybook } from "./standard-playbook";

describe("a Direct Procedure", () => {
  it("could be published as it is, raises nothing of itself, and writes only what its standard writes", () => {
    for (const kind of DIRECT_KINDS) {
      // A farm with a calf to wean has a Pen she stands in.
      const content = directContent(kind, { pens: [{ id: "p", name: "পেন" }] });
      expect(findPublishBlockers(content)).toEqual([]);
      // A check is of a service, and says so; nothing raises a Direct Procedure's work by its triggers.
      expect(
        content.triggers.every(
          (trigger) =>
            raisesItsOwnWork(trigger) ||
            (kind === "pregnancyCheck" &&
              trigger.kind === "event" &&
              trigger.event === "service")
        )
      ).toBe(true);
      expect(content.steps.length).toBeGreaterThan(0);
      expect(content.steps.every((step) => step.effect)).toBe(true);
    }
  });

  it("is called by no standard's name, so it is never taken for one nor clashes with one adopted", () => {
    const standards = Object.values(standardPlaybook()).flatMap((one) =>
      [one.name.bn, one.name.en ?? ""].map(nameAsCompared)
    );
    for (const kind of DIRECT_KINDS) {
      const { name } = directContent(kind);
      expect(standards).not.toContain(nameAsCompared(name.bn));
      expect(standards).not.toContain(nameAsCompared(name.en ?? ""));
    }
  });

  it("weans a calf into any Pen the farm keeps, or keeps her a heifer, and could be published so", () => {
    const content = directContent("weaning", {
      pens: [
        { id: "p1", name: "ষাঁড় পেন ক" },
        { id: "p2", name: "বাছুর পেন" },
      ],
    });
    expect(findPublishBlockers(content)).toEqual([]);
    const wean = content.steps.find((step) => step.effect?.kind === "wean");
    expect(wean?.evidence[0]?.choices?.map((choice) => choice.value)).toEqual([
      STAYS_A_HEIFER,
      "p1",
      "p2",
    ]);
    expect(content.steps.map((step) => step.id)).toEqual(["weigh", "wean"]);
  });
});
