import { describe, expect, it } from "vitest";

import { directFormsToKeep } from "./keep-the-direct-forms";

describe("Barn Staff's direct forms kept on the phone", () => {
  it("are each Pen's feeding today, yesterday and both, and each milking of both days, as the forms ask them", () => {
    expect(
      directFormsToKeep(["p1"], { feeding: true, milking: true }, "2026-12-08")
    ).toEqual([
      {
        kind: "feeding",
        input: { penId: "p1", from: "2026-12-08", to: "2026-12-08" },
      },
      {
        kind: "feeding",
        input: { penId: "p1", from: "2026-12-07", to: "2026-12-07" },
      },
      {
        kind: "feeding",
        input: { penId: "p1", from: "2026-12-07", to: "2026-12-08" },
      },
      {
        kind: "milking",
        input: { penId: "p1", day: "2026-12-08", session: "morning" },
      },
      {
        kind: "milking",
        input: { penId: "p1", day: "2026-12-08", session: "evening" },
      },
      {
        kind: "milking",
        input: { penId: "p1", day: "2026-12-07", session: "morning" },
      },
      {
        kind: "milking",
        input: { penId: "p1", day: "2026-12-07", session: "evening" },
      },
    ]);
  });

  it("are none of what the Playbook keeps, and none for nobody's Pens", () => {
    expect(
      directFormsToKeep(["p1"], { feeding: false, milking: true }, "2026-12-08")
        .map((one) => one.kind)
        .every((kind) => kind === "milking")
    ).toBe(true);
    expect(
      directFormsToKeep([], { feeding: true, milking: true }, "2026-12-08")
    ).toEqual([]);
  });
});
