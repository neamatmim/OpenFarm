import {
  CALLED_OFF_BY,
  INSTANCE_STATES as COLUMN_STATES,
} from "@OpenFarm/db/schema/instance";
import type { InstanceState, WorkTransition } from "@OpenFarm/domain";
import {
  INSTANCE_STATES,
  OPEN_INSTANCE_STATES,
  WORK_TRANSITIONS,
  awaitsSignOff,
  isFinished,
  isOpen,
  mayTransition,
  stateAfter,
} from "@OpenFarm/domain";
import { translate } from "@OpenFarm/i18n";
import type { MessageKey } from "@OpenFarm/i18n";
import { describe, expect, it } from "vitest";

import { RAISED_AGAIN_BY } from "./work-transitions";

// What can happen to an SOP Instance from each state it can be in, written out transition by transition so the rule reads at a
// glance. No database: the rule is about states, and the gaps were where one path allowed what another refused.

/** For each transition, what it leaves work in from each state — or "refused". */
const EXPECTED: Record<
  WorkTransition,
  Record<InstanceState, InstanceState | "refused">
> = {
  claim: {
    due: "in_progress",
    in_progress: "in_progress",
    sent_back: "in_progress",
    completed: "refused",
    approved: "refused",
    missed: "refused",
    called_off: "refused",
  },
  start: {
    due: "in_progress",
    in_progress: "refused",
    sent_back: "in_progress",
    completed: "refused",
    approved: "refused",
    missed: "refused",
    called_off: "refused",
  },
  record: {
    due: "due",
    in_progress: "in_progress",
    sent_back: "sent_back",
    completed: "refused",
    approved: "refused",
    missed: "refused",
    called_off: "refused",
  },
  finish: {
    due: "refused",
    in_progress: "completed",
    sent_back: "completed",
    completed: "refused",
    approved: "refused",
    missed: "refused",
    called_off: "refused",
  },
  assign: {
    due: "due",
    in_progress: "in_progress",
    sent_back: "sent_back",
    completed: "refused",
    approved: "refused",
    missed: "refused",
    called_off: "refused",
  },
  approve: {
    due: "refused",
    in_progress: "refused",
    sent_back: "refused",
    completed: "approved",
    approved: "refused",
    missed: "refused",
    called_off: "refused",
  },
  sendBack: {
    due: "refused",
    in_progress: "refused",
    sent_back: "refused",
    completed: "sent_back",
    approved: "refused",
    missed: "refused",
    called_off: "refused",
  },
  closeAsMissed: {
    due: "missed",
    in_progress: "missed",
    sent_back: "missed",
    completed: "refused",
    approved: "refused",
    missed: "refused",
    called_off: "refused",
  },
  callOff: {
    due: "called_off",
    in_progress: "called_off",
    sent_back: "called_off",
    completed: "refused",
    approved: "refused",
    missed: "refused",
    called_off: "refused",
  },
  raiseAgain: {
    due: "refused",
    in_progress: "refused",
    sent_back: "refused",
    completed: "refused",
    approved: "refused",
    missed: "refused",
    called_off: "due",
  },
};

describe("the transitions of an SOP Instance", () => {
  it("knows every state the database keeps", () => {
    expect([...INSTANCE_STATES]).toEqual([...COLUMN_STATES]);
  });

  it.each(Object.keys(WORK_TRANSITIONS) as WorkTransition[])(
    "%s, from every state",
    (transition) => {
      const actual = Object.fromEntries(
        INSTANCE_STATES.map((state) => [
          state,
          mayTransition(transition, state)
            ? stateAfter(transition, state)
            : "refused",
        ])
      );
      expect(actual).toEqual(EXPECTED[transition]);
    }
  );

  it("counts as open only the work a Step may still be recorded on", () => {
    expect(INSTANCE_STATES.filter((state) => isOpen(state))).toEqual([
      ...OPEN_INSTANCE_STATES,
    ]);
    // Settled, and nobody owes them: neither is late, however long ago they were due.
    expect(isOpen("missed")).toBe(false);
    expect(isOpen("called_off")).toBe(false);
  });

  it("waits for a checker only when the work has one", () => {
    expect(awaitsSignOff({ state: "completed", checkerRole: "manager" })).toBe(
      true
    );
    expect(awaitsSignOff({ state: "completed", checkerRole: null })).toBe(
      false
    );
    expect(awaitsSignOff({ state: "approved", checkerRole: "manager" })).toBe(
      false
    );
    expect(INSTANCE_STATES.filter((state) => isFinished(state))).toEqual([
      "completed",
      "approved",
    ]);
  });
});

// The audit trail names the reason by a key it builds from the word kept, so a reason with no words is no type error
// there — the page throws on it instead. Every reason has its words, in both languages.
const unsaid = (keys: string[]) =>
  keys.filter((key) =>
    (["en", "bn"] as const).some((language) => {
      try {
        return translate(language, key as MessageKey) === key;
      } catch {
        return true;
      }
    })
  );

describe("why work was called off or raised again, in the trail", () => {
  it("has words for every reason work is called off", () => {
    expect(
      unsaid(CALLED_OFF_BY.map((by) => `audit.calledOffBy.${by}`))
    ).toEqual([]);
  });

  it("has words for every reason work is raised again", () => {
    expect(
      unsaid(RAISED_AGAIN_BY.map((by) => `audit.raisedAgainBy.${by}`))
    ).toEqual([]);
  });
});
