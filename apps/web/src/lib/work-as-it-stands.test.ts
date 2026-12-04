import { describe, expect, it } from "vitest";

import type { OutboxEntry } from "./outbox";
import { withWhatIsWaiting } from "./work-as-it-stands";

const KALI = { id: "kali", tagNumber: "D-0001" };
const LAL = { id: "lal", tagNumber: "D-0002" };
const work = {
  id: "work",
  state: "due",
  animals: [KALI, LAL],
  completions: [] as { id: string; stepId: string; animalId: string | null }[],
};

const waiting = (
  kind: OutboxEntry["kind"],
  body: object,
  id = "an-entry"
): OutboxEntry =>
  ({
    id,
    seq: 1,
    kind,
    body,
    recordedAt: "2026-12-05T00:00:00.000Z",
  }) as OutboxEntry;

const milked = (tag: string, id: string, liters = 8) =>
  waiting(
    "step_completion",
    { instanceId: "work", stepId: "milk", animalTag: tag, evidence: [liters] },
    id
  );

describe("a piece of work as it stands", () => {
  it("shows what the phone holds over a farm that has not been told: no cow milked in the shed goes back to not done", () => {
    const shown = withWhatIsWaiting(work, [
      waiting("instance_claim", { instanceId: "work" }),
      milked("D-0001", "first"),
    ]);
    expect(shown.state).toBe("in_progress");
    expect(shown.completions).toMatchObject([
      { id: "first", stepId: "milk", animalId: "kali", status: "done" },
    ]);
  });

  it("shows it once when the farm has it too, and leaves the farm's where somebody else answered first", () => {
    const told = {
      ...work,
      completions: [
        { id: "first", stepId: "milk", animalId: "kali" },
        { id: "hers", stepId: "milk", animalId: "lal" },
      ],
    };
    const shown = withWhatIsWaiting(told, [
      milked("D-0001", "first"),
      milked("D-0002", "second"),
    ]);
    expect(shown.completions.map((one) => one.id)).toEqual(["first", "hers"]);
  });

  it("shows a Correction waiting behind the Step it puts right, and finished work as finished", () => {
    const shown = withWhatIsWaiting(work, [
      milked("D-0001", "first", 80),
      waiting("step_correction", {
        completionId: "first",
        changes: { answer: { to: { evidence: [8] } } },
      }),
      waiting("instance_complete", { instanceId: "work" }),
    ]);
    expect(shown.completions).toMatchObject([{ id: "first", evidence: [8] }]);
    expect(shown.state).toBe("completed");
  });

  it("leaves alone what is waiting for other work, or for an animal no longer here", () => {
    expect(
      withWhatIsWaiting(work, [
        waiting("instance_claim", { instanceId: "other" }),
        milked("D-0099", "gone"),
        waiting("observation", { tagNumber: "D-0001", saw: "cough" }),
      ])
    ).toEqual(work);
  });
});
