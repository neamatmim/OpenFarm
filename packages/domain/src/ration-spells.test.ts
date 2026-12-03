import { describe, expect, it } from "vitest";

import { farmDayOf, startOfFarmDay } from "./farm-clock";
import type { RationSpell, RationSpellsWritten } from "./ration-spells";
import {
  addRationSpell,
  correctRationSpell,
  putOnRation,
  rationSpellFrom,
  rationSpellLastDay,
  rationSpellUntil,
  removeRationSpell,
} from "./ration-spells";

const NOW = new Date("2026-12-20T06:00:00.000Z");
const day = (of: number) => `2026-12-${String(of).padStart(2, "0")}`;

/** A spell by its days: the last one it ran, or none while it runs. */
const spell = (
  rationId: string,
  from: number,
  last: number | null
): RationSpell => ({
  id: `${rationId}-${from}`,
  rationId,
  from: startOfFarmDay(day(from)),
  until: last === null ? null : startOfFarmDay(day(last + 1)),
});

const firstDay = (one: RationSpell) => Number(farmDayOf(one.from).slice(-2));

/** The history as days: "A 1–9, B 10–". */
const said = (written: RationSpellsWritten | RationSpell[]) => {
  if ("refusal" in written) {
    return written.refusal;
  }
  const spells = "spells" in written ? written.spells : written;
  return spells
    .map((one) => {
      const last = rationSpellLastDay(one);
      return `${one.rationId} ${firstDay(one)}–${last === null ? "" : Number(last.slice(-2))}`;
    })
    .join(", ");
};
/** A from the 1st to the 9th, B from the 10th to the 14th, C from the 15th and still. */
const HISTORY = [spell("A", 1, 9), spell("B", 10, 14), spell("C", 15, null)];

describe("a Pen put on a Ration", () => {
  it("ends what it was on, from the day said", () => {
    const one = { id: "new", rationId: "D", from: startOfFarmDay(day(18)) };
    expect(said(putOnRation(HISTORY, one, NOW))).toBe(
      "A 1–9, B 10–14, C 15–17, D 18–"
    );
  });

  it("is refused from a day before it went on the one it is on, and from one still to come", () => {
    const from = (of: number) => ({
      id: "new",
      rationId: "D",
      from: startOfFarmDay(day(of)),
    });
    expect(said(putOnRation(HISTORY, from(15), NOW))).toBe(
      "pen_put_on_ration_since"
    );
    expect(said(putOnRation(HISTORY, from(21), NOW))).toBe(
      "ration_spell_not_yet"
    );
  });

  it("was never on one it left in the same moment", () => {
    const again = [
      ...HISTORY.slice(0, 2),
      { ...spell("C", 15, null), from: NOW },
    ];
    expect(
      said(putOnRation(again, { id: "new", rationId: "D", from: NOW }, NOW))
    ).toBe("A 1–9, B 10–14, D 20–");
  });

  it("begins at this moment for today, and at the day's first for a day past", () => {
    expect(rationSpellFrom(day(20), NOW)).toEqual(NOW);
    expect(rationSpellFrom(day(19), NOW)).toEqual(startOfFarmDay(day(19)));
    expect(rationSpellUntil(day(20), NOW)).toEqual(NOW);
    expect(rationSpellUntil(day(19), NOW)).toEqual(startOfFarmDay(day(20)));
  });
});

describe("a spell written into the history", () => {
  const LATER = [spell("B", 10, 14), spell("C", 15, null)];

  it("stands before the others, to its last day", () => {
    expect(said(addRationSpell(LATER, spell("A", 1, 5), NOW))).toBe(
      "A 1–5, B 10–14, C 15–"
    );
  });

  it("runs until the Pen's next Ration where its end is not said", () => {
    expect(said(addRationSpell(LATER, spell("A", 1, null), NOW))).toBe(
      "A 1–9, B 10–14, C 15–"
    );
  });

  it("is refused where the Pen was on another, and backwards", () => {
    expect(said(addRationSpell(LATER, spell("A", 8, 10), NOW))).toBe(
      "pen_on_another_ration"
    );
    expect(said(addRationSpell(LATER, spell("A", 16, null), NOW))).toBe(
      "pen_on_another_ration"
    );
    expect(said(addRationSpell(LATER, spell("A", 5, 3), NOW))).toBe(
      "ration_spell_ends_before_it_begins"
    );
  });

  it("joins the one it meets on the same Ration", () => {
    expect(said(addRationSpell(LATER, spell("B", 5, null), NOW))).toBe(
      "B 5–14, C 15–"
    );
  });
});

describe("a spell put right", () => {
  const correct = (
    id: string,
    change: Parameters<typeof correctRationSpell>[2]
  ) => said(correctRationSpell(HISTORY, id, change, NOW));

  it("moves the day it meets its neighbors with it", () => {
    expect(correct("C-15", { from: startOfFarmDay(day(12)) })).toBe(
      "A 1–9, B 10–11, C 12–"
    );
    expect(correct("C-15", { from: startOfFarmDay(day(18)) })).toBe(
      "A 1–9, B 10–17, C 18–"
    );
    expect(correct("A-1", { until: startOfFarmDay(day(13)) })).toBe(
      "A 1–12, B 13–14, C 15–"
    );
  });

  it("never squeezes a neighbor out", () => {
    expect(correct("C-15", { from: startOfFarmDay(day(10)) })).toBe(
      "ration_spell_beside_left_no_days"
    );
    expect(correct("A-1", { until: startOfFarmDay(day(15)) })).toBe(
      "ration_spell_beside_left_no_days"
    );
  });

  it("is one with its neighbor once both are on the same Ration", () => {
    expect(correct("B-10", { rationId: "C" })).toBe("A 1–9, C 10–");
    expect(correct("B-10", { rationId: "D" })).toBe("A 1–9, D 10–14, C 15–");
  });

  it("ends the one running, and leaves the Pen on none", () => {
    expect(correct("C-15", { until: startOfFarmDay(day(18)) })).toBe(
      "A 1–9, B 10–14, C 15–17"
    );
  });

  it("runs again once its end is taken away, and only where nothing came after", () => {
    const ended = [spell("A", 1, 9), spell("B", 12, 14)];
    expect(said(correctRationSpell(ended, "B-12", { until: null }, NOW))).toBe(
      "A 1–9, B 12–"
    );
    // Before another, its end is where that one began.
    expect(said(correctRationSpell(ended, "A-1", { until: null }, NOW))).toBe(
      "A 1–11, B 12–14"
    );
    expect(
      said(
        correctRationSpell(ended, "B-12", { from: startOfFarmDay(day(8)) }, NOW)
      )
    ).toBe("pen_on_another_ration");
  });

  it("is refused backwards, and a day still to come", () => {
    expect(correct("B-10", { from: startOfFarmDay(day(16)) })).toBe(
      "ration_spell_ends_before_it_begins"
    );
    expect(correct("C-15", { until: startOfFarmDay(day(25)) })).toBe(
      "ration_spell_not_yet"
    );
  });
});

describe("a spell taken out", () => {
  it("leaves the one before to go on in its place", () => {
    expect(said(removeRationSpell(HISTORY, "C-15"))).toBe("A 1–9, B 10–");
    expect(said(removeRationSpell(HISTORY, "B-10"))).toBe("A 1–14, C 15–");
  });

  it("leaves the days empty where none came before it", () => {
    expect(said(removeRationSpell(HISTORY, "A-1"))).toBe("B 10–14, C 15–");
  });

  it("makes one of the two it stood between on the same Ration", () => {
    const interrupted = [
      spell("A", 1, 9),
      spell("B", 10, 14),
      spell("A", 15, null),
    ];
    expect(said(removeRationSpell(interrupted, "B-10"))).toBe("A 1–");
  });
});
