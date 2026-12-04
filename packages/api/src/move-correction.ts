import { eq } from "@OpenFarm/db/operators";
import { animalMove } from "@OpenFarm/db/schema/herd";
import { farmDayOf, isExitState } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import { refuseSettledVentures } from "./corrections/correction";
import { momentOnDay } from "./farm-clock";
import { herVenturesAround } from "./intake-store";

// The day of a Move put right (the Owner, 2026-12-04): walked in March and written in June, she stood in her old Pen
// three months longer than she did, and ate there, and was judged on its Ration. Only its day — where she went is the
// next Move's to say — and only a Move written by hand on her own Side: how she came is her Intake's, and a Move the
// Playbook made is its Step's.

const refuse = (message: string, refusal: string, more: object = {}) =>
  new ORPCError("BAD_REQUEST", { message, data: { refusal, ...more } });

/** A Move as its day is put right: hers, and who she is. */
export const moveToPutRight = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  id: string
) => {
  const move = await tx.query.animalMove.findFirst({
    where: { id, farmId },
    columns: {
      id: true,
      animalId: true,
      fromPenId: true,
      fromSide: true,
      toSide: true,
      completionId: true,
      movedAt: true,
    },
  });
  if (!move) {
    throw new ORPCError("NOT_FOUND", { message: "No such Move" });
  }
  if (
    move.fromPenId === null ||
    move.completionId !== null ||
    move.fromSide !== move.toSide
  ) {
    throw refuse("That Move's day is not put right here", "move_day_is_fixed");
  }
  return move;
};

/** A Move's moment, where she was here for it: on the day she went, just before she did, and refused after it — a cow walked to
 *  another Pen a week after she died ate there, and stood in its count. */
const whileSheWasHere = async (
  tx: Tx,
  animalId: string,
  movedAt: Date
): Promise<Date> => {
  const her = await tx.query.animal.findFirst({
    where: { id: animalId },
    columns: { state: true, stateChangedAt: true },
  });
  if (!her || !isExitState(her.state) || movedAt < her.stateChangedAt) {
    return movedAt;
  }
  if (farmDayOf(movedAt) > farmDayOf(her.stateChangedAt)) {
    throw refuse("She had left the farm by that day", "moved_after_she_left");
  }
  return new Date(her.stateChangedAt.getTime() - 1);
};

/** Puts a Move on the day it was made: after the one before it, and before the one after. */
export const putMoveOnDay = async (
  tx: Tx,
  farmId: string,
  id: string,
  change: { from: string; to: string },
  now: Date
): Promise<void> => {
  const move = await moveToPutRight(tx, farmId, id);
  if (farmDayOf(move.movedAt) !== change.from) {
    throw new ORPCError("CONFLICT", {
      message: "That was corrected by someone else since you opened it",
      data: { refusal: "changed_since" },
    });
  }
  if (change.to > farmDayOf(now)) {
    throw refuse(
      "She cannot have been walked on a day still to come",
      "moved_in_the_future"
    );
  }
  const moves = await tx.query.animalMove.findMany({
    where: { animalId: move.animalId },
    orderBy: { movedAt: "asc", id: "asc" },
    columns: { id: true, movedAt: true },
  });
  const at = moves.findIndex((one) => one.id === id);
  const before = moves[at - 1];
  const after = moves[at + 1];
  const movedAt = await whileSheWasHere(
    tx,
    move.animalId,
    momentOnDay(change.to, now, before?.movedAt ?? null)
  );
  if (
    (before && movedAt <= before.movedAt) ||
    (after && movedAt >= after.movedAt)
  ) {
    throw refuse(
      "She was walked somewhere else on that day's other side",
      "move_out_of_order"
    );
  }
  for (const day of [move.movedAt, movedAt]) {
    // oxlint-disable-next-line no-await-in-loop -- whose she was on the two days, one after the other
    const ventures = await herVenturesAround(tx, farmId, move.animalId, day);
    // oxlint-disable-next-line no-await-in-loop -- as above
    await refuseSettledVentures(tx, farmId, ventures);
  }
  await tx.update(animalMove).set({ movedAt }).where(eq(animalMove.id, id));
};
