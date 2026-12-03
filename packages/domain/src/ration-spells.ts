import { farmDayOf, startOfFarmDay } from "./farm-clock";
import { addDays } from "./fattening";

/**
 * A Pen's Ration history (the Owner, 2026-12-04): its Ration Spells end to end, never two at once, the one open now with
 * no end. Put right as whole days. Where two spells meet, the day between them is one day: moving the end of one moves
 * the start of the next, so a Pen never loses its feed to a correction. A spell taken out is taken over by the one before
 * it, which is what the Pen was eating if it was never on the other. Two that meet on the same Ration are one.
 */
export interface RationSpell {
  id: string;
  rationId: string;
  from: Date;
  /** Null while the Pen is on it. */
  until: Date | null;
}

/** Why a Pen's Ration history cannot be written so. */
export type RationSpellRefusal =
  /** The Pen was on another Ration then. */
  | "pen_on_another_ration"
  /** It went on a Ration on or after the day it is being put on this one from. */
  | "pen_put_on_ration_since"
  | "ration_spell_ends_before_it_begins"
  | "ration_spell_not_yet"
  /** The spell beside it would be left no days: it is taken out, not squeezed out. */
  | "ration_spell_beside_left_no_days";

export type RationSpellsWritten =
  | { spells: RationSpell[] }
  | { refusal: RationSpellRefusal };

const refused = (refusal: RationSpellRefusal): RationSpellsWritten => ({
  refusal,
});

const inOrder = (spells: readonly RationSpell[]) =>
  spells.toSorted((a, b) => a.from.getTime() - b.from.getTime());

const meet = (
  before: RationSpell | undefined,
  after: RationSpell | undefined
): boolean =>
  before !== undefined &&
  after !== undefined &&
  before.until?.getTime() === after.from.getTime();

/** In order, and two that meet on one Ration as the one spell they are. */
const joined = (spells: readonly RationSpell[]): RationSpell[] => {
  const whole: RationSpell[] = [];
  for (const spell of inOrder(spells)) {
    const last = whole.at(-1);
    if (last && last.rationId === spell.rationId && meet(last, spell)) {
      whole[whole.length - 1] = { ...last, until: spell.until };
    } else {
      whole.push(spell);
    }
  }
  return whole;
};

/** Why a spell's own days cannot be: one still to come, or the last before the first. */
const refusedDays = (
  { from, until }: Pick<RationSpell, "from" | "until">,
  now: Date
): RationSpellRefusal | null => {
  if (from > now || (until !== null && until > now)) {
    return "ration_spell_not_yet";
  }
  return until !== null && until <= from
    ? "ration_spell_ends_before_it_begins"
    : null;
};

/** The moment a spell from this day begins: the day's first, and now for today. */
export const rationSpellFrom = (day: string, now: Date): Date =>
  day === farmDayOf(now) ? now : startOfFarmDay(day);

/** The moment a spell whose last day was this one ends: the next day's first, and now for today. */
export const rationSpellUntil = (lastDay: string, now: Date): Date =>
  lastDay === farmDayOf(now) ? now : startOfFarmDay(addDays(lastDay, 1));

/** The last day a spell ran, as a person says it; null while it runs. */
export const rationSpellLastDay = ({
  until,
}: Pick<RationSpell, "until">): string | null =>
  until === null ? null : farmDayOf(new Date(until.getTime() - 1));

/** A Pen put on a Ration from a moment: what it was on ends then. */
export const putOnRation = (
  spells: readonly RationSpell[],
  one: Omit<RationSpell, "until">,
  now: Date
): RationSpellsWritten => {
  if (one.from > now) {
    return refused("ration_spell_not_yet");
  }
  // Put on another in the same moment, it was never on the first.
  const ran = spells.filter(
    (spell) =>
      !(
        spell.from.getTime() === one.from.getTime() &&
        one.from.getTime() === now.getTime()
      )
  );
  if (ran.some((spell) => spell.from >= one.from)) {
    return refused("pen_put_on_ration_since");
  }
  const last = inOrder(ran).at(-1);
  if (last?.until && last.until > one.from) {
    return refused("pen_on_another_ration");
  }
  return {
    spells: joined([
      ...ran.map((spell) =>
        spell.until === null ? { ...spell, until: one.from } : spell
      ),
      { ...one, until: null },
    ]),
  };
};

/** A spell written into the history: to its end, or — left out — until the Pen's next Ration, or now. */
export const addRationSpell = (
  spells: readonly RationSpell[],
  one: RationSpell,
  now: Date
): RationSpellsWritten => {
  const next = inOrder(spells).find((spell) => spell.from > one.from);
  const until = one.until ?? next?.from ?? null;
  const refusal = refusedDays({ from: one.from, until }, now);
  if (refusal) {
    return refused(refusal);
  }
  const overlaps = spells.some(
    (spell) =>
      (until === null || spell.from < until) &&
      (spell.until === null || spell.until > one.from)
  );
  return overlaps
    ? refused("pen_on_another_ration")
    : { spells: joined([...spells, { ...one, until }]) };
};

/** What putting a spell right may change; what is left out stays as it was. An end of null is none given. */
export interface RationSpellChange {
  rationId?: string;
  from?: Date;
  until?: Date | null;
}

/** Where a spell put right would stand among the others: between the one before it and the one after, each moved with
 *  it where the two meet. */
interface Placed {
  was: RationSpell;
  from: Date;
  until: Date | null;
  before: RationSpell | undefined;
  after: RationSpell | undefined;
  beforeMoves: boolean;
  afterMoves: boolean;
}

/** Why a spell may not begin when it would: over the one before it, or leaving that none. */
const refusedBefore = ({
  from,
  before,
  beforeMoves,
}: Placed): RationSpellRefusal | null => {
  if (!before) {
    return null;
  }
  if (beforeMoves) {
    return from <= before.from ? "ration_spell_beside_left_no_days" : null;
  }
  return before.until && from < before.until ? "pen_on_another_ration" : null;
};

/** Why a spell may not end when it would: over the one after it, or leaving that none. */
const refusedAfter = ({
  until,
  after,
  afterMoves,
}: Placed): RationSpellRefusal | null => {
  if (!after) {
    return null;
  }
  if (until === null) {
    return "pen_on_another_ration";
  }
  if (afterMoves) {
    return after.until && until >= after.until
      ? "ration_spell_beside_left_no_days"
      : null;
  }
  return until > after.from ? "pen_on_another_ration" : null;
};

/** A spell put right: its Ration, its days, or both, the spells it meets moved with it. */
export const correctRationSpell = (
  spells: readonly RationSpell[],
  id: string,
  change: RationSpellChange,
  now: Date
): RationSpellsWritten => {
  const ordered = inOrder(spells);
  const at = ordered.findIndex((spell) => spell.id === id);
  const was = ordered[at];
  if (!was) {
    return { spells: ordered };
  }
  const before = ordered[at - 1];
  const after = ordered[at + 1];
  const placed: Placed = {
    was,
    from: change.from ?? was.from,
    // An end taken away is none given: until the Pen's next Ration began, or still.
    until:
      change.until === undefined
        ? was.until
        : (change.until ?? after?.from ?? null),
    before,
    after,
    beforeMoves: meet(before, was),
    afterMoves: meet(was, after),
  };
  const refusal =
    refusedDays(placed, now) ?? refusedBefore(placed) ?? refusedAfter(placed);
  if (refusal) {
    return refused(refusal);
  }
  const { from, until } = placed;
  const rationId = change.rationId ?? was.rationId;
  return {
    spells: joined([
      ...ordered.filter(
        (one) => one !== was && one !== before && one !== after
      ),
      ...(before
        ? [placed.beforeMoves ? { ...before, until: from } : before]
        : []),
      { ...was, rationId, from, until },
      ...(after
        ? [placed.afterMoves && until ? { ...after, from: until } : after]
        : []),
    ]),
  };
};

/** A spell that never was taken out, and the one it took over from left to go on in its place. */
export const removeRationSpell = (
  spells: readonly RationSpell[],
  id: string
): RationSpell[] => {
  const ordered = inOrder(spells);
  const at = ordered.findIndex((spell) => spell.id === id);
  const gone = ordered[at];
  const before = ordered[at - 1];
  if (!gone) {
    return ordered;
  }
  return joined(
    ordered.flatMap((spell) => {
      if (spell === gone) {
        return [];
      }
      return spell === before && meet(before, gone)
        ? [{ ...spell, until: gone.until }]
        : [spell];
    })
  );
};
