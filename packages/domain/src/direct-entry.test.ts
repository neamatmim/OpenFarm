import { describe, expect, it } from "vitest";

import { DIRECT_KINDS, directContent } from "./direct-entry";
import { findPublishBlockers, nameAsCompared, raisesItsOwnWork } from "./index";
import { standardPlaybook } from "./standard-playbook";

describe("a Direct Procedure", () => {
  it("could be published as it is, raises nothing of itself, and writes only what its standard writes", () => {
    for (const kind of DIRECT_KINDS) {
      const content = directContent(kind);
      expect(findPublishBlockers(content)).toEqual([]);
      expect(content.triggers.every(raisesItsOwnWork)).toBe(true);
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
});
