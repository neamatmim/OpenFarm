import { describe, expect, it } from "vitest";

import { standardPlaybook } from "./standard-playbook";

// How long the standard Playbook keeps a bought bull apart: the DLS's twenty-one days, the Owner's choice (2026-12-12).
const playbook = standardPlaybook({});

describe("the standard quarantine", () => {
  it("lets a bought bull out twenty-one days after he went in, saying so", () => {
    const release = playbook.quarantineRelease;
    expect(release.triggers).toEqual([
      { kind: "state", state: "quarantine", offsetDays: 21 },
    ]);
    expect(release.purpose.bn).toContain("একুশ দিনে");
    expect(release.purpose.en).toContain("twenty-one days");
  });

  it("still doses him on his own arrival days, the last of them on the day he comes out", () => {
    const arrivalDays = Object.values(playbook)
      .flatMap((sop) => sop.triggers)
      .flatMap((one) =>
        one.kind === "event" && one.event === "arrival"
          ? [one.offsetDays ?? 0]
          : []
      );
    // Dewormed on the 7th, FMD and lumpy skin on the 10th, HS and BQ on the 14th, anthrax on the 21st.
    expect(Math.max(...arrivalDays.filter((day) => day < 100))).toBe(21);
  });
});
