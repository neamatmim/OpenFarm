import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import { eq, inArray } from "@OpenFarm/db/operators";
import { penRation, penRationSpell } from "@OpenFarm/db/schema/feed";
import type { RationSpell, RationSpellsWritten } from "@OpenFarm/domain";
import { rationSpellLastDay, farmDayOf } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import { linesOf, refuseFeedsNotFed } from "./feed-store";

// A Pen's Ration history as it is kept: the spells, and the Ration the Pen is on now, which is the spell still open.
// Every way of writing either goes through `writeRationSpells`, so the two never say different things.

/** A Pen's Ration Spells, oldest first. */
export const rationSpellsOf = (
  db: Pick<Database, "query"> | Tx,
  farmId: string,
  penId: string
): Promise<RationSpell[]> =>
  db.query.penRationSpell.findMany({
    where: { farmId, penId },
    columns: { id: true, rationId: true, from: true, until: true },
    orderBy: { from: "asc", id: "asc" },
  });

/** Whether a Ration is this farm's; nothing more, for a spell of days gone by. */
export const requireRation = async (
  tx: Tx,
  farmId: string,
  rationId: string
) => {
  const known = await tx.query.ration.findFirst({
    where: { id: rationId, farmId },
    columns: { id: true, retiredAt: true },
    with: { currentVersion: true },
  });
  if (!known) {
    throw new ORPCError("NOT_FOUND", { message: "No such ration" });
  }
  return known;
};

/** Whether a Pen may be fed on a Ration from now: one not retired, of feeds the farm still buys and counts. */
const requireFedNow = async (tx: Tx, farmId: string, rationId: string) => {
  const known = await requireRation(tx, farmId, rationId);
  if (known.retiredAt) {
    throw new ORPCError("BAD_REQUEST", {
      message: "That ration is retired: restore it to feed a Pen on it",
      data: { refusal: "ration_retired" },
    });
  }
  // Nor a Ration that feeds a feed retired since it was written: the Pen would be fed what the farm no longer buys,
  // counts or warns of, as saving the Ration would refuse.
  const lines = linesOf(known.currentVersion?.items);
  const feeds = await tx.query.feedItem.findMany({
    where: { farmId, id: { in: lines.map((line) => line.feedItemId) } },
    columns: { id: true, nameBn: true, unit: true, retiredAt: true },
  });
  refuseFeedsNotFed(feeds, lines);
};

const REFUSED = {
  pen_on_another_ration: "The Pen was on another Ration then",
  pen_put_on_ration_since: "The Pen went on a Ration since that day",
  ration_spell_ends_before_it_begins: "It ends before it begins",
  ration_spell_not_yet: "That day has not come",
  ration_spell_beside_left_no_days: "The Ration beside it is left no days",
} as const;

/** The history as the rules would have it, or their refusal. */
export const spellsOrRefusal = (
  written: RationSpellsWritten
): RationSpell[] => {
  if ("refusal" in written) {
    throw new ORPCError("BAD_REQUEST", {
      message: REFUSED[written.refusal],
      data: { refusal: written.refusal },
    });
  }
  return written.spells;
};

const runningOf = (spells: readonly RationSpell[]) =>
  spells.find((spell) => spell.until === null);

const sameSpell = (a: RationSpell, b: RationSpell) =>
  a.rationId === b.rationId &&
  a.from.getTime() === b.from.getTime() &&
  a.until?.getTime() === b.until?.getTime();

/**
 * Writes a Pen's Ration history: the spells gone, changed and new, and the Ration the Pen is on now — with the day it
 * went on it, which every gain on the Ration is counted from. A Ration the Pen was not on before is one it may be fed.
 */
export const writeRationSpells = async (
  tx: Tx,
  {
    farmId,
    penId,
    was,
    spells,
    actorId,
  }: {
    farmId: string;
    penId: string;
    was: readonly RationSpell[];
    spells: readonly RationSpell[];
    actorId: string;
  }
): Promise<void> => {
  const running = runningOf(spells);
  const wasRunning = runningOf(was);
  if (running && running.rationId !== wasRunning?.rationId) {
    await requireFedNow(tx, farmId, running.rationId);
  }
  const kept = new Map(was.map((spell) => [spell.id, spell]));
  const gone = was.filter(
    (spell) => !spells.some((one) => one.id === spell.id)
  );
  if (gone.length > 0) {
    await tx.delete(penRationSpell).where(
      inArray(
        penRationSpell.id,
        gone.map((spell) => spell.id)
      )
    );
  }
  for (const spell of spells) {
    const before = kept.get(spell.id);
    const { rationId, from, until } = spell;
    if (!before) {
      // oxlint-disable-next-line no-await-in-loop -- a spell or two, one write after another
      await tx.insert(penRationSpell).values({ ...spell, farmId, penId });
    } else if (!sameSpell(before, spell)) {
      // oxlint-disable-next-line no-await-in-loop -- as above
      await tx
        .update(penRationSpell)
        .set({ rationId, from, until })
        .where(eq(penRationSpell.id, spell.id));
    }
  }
  if (!running) {
    await tx.delete(penRation).where(eq(penRation.penId, penId));
    return;
  }
  if (wasRunning && sameSpell(wasRunning, running)) {
    return;
  }
  const onIt = {
    rationId: running.rationId,
    assignedAt: running.from,
    // Whoever put the Pen on it, not whoever put its day right.
    ...(wasRunning?.rationId === running.rationId
      ? {}
      : { assignedBy: actorId }),
  };
  await tx
    .insert(penRation)
    .values({ penId, farmId, ...onIt })
    .onConflictDoUpdate({ target: penRation.penId, set: onIt });
};

/** A spell as the trail records it and as a person says it: its Ration, its first day, and its last where it has one. */
export const saidSpell = (spell: RationSpell) => ({
  rationId: spell.rationId,
  fromDay: farmDayOf(spell.from),
  untilDay: rationSpellLastDay(spell),
});

/** A new spell's id. */
export const newSpellId = (now: Date) => uuidv7(now);
