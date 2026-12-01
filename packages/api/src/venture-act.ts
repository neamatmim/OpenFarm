import { and, eq } from "@OpenFarm/db/operators";
import { ventureMovement } from "@OpenFarm/db/schema/venture-account";
import type { VentureState } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { AuditedWrite, Tx } from "./audit";
import { audited } from "./audit";
import { lockTheFarm } from "./farm-lock";
import { closeTheFloat } from "./venture-store";

/** The context an act has: the Role is settled and the Farm is certain. */
type ActorContext = Parameters<typeof audited>[0] & { farm: { id: string } };

/** A Venture as an act is given it: the row the farm holds, re-read inside the lock. */
export type VentureRow = NonNullable<
  Awaited<ReturnType<Tx["query"]["venture"]["findFirst"]>>
>;

/**
 * One act on a Venture: where it may be done from, what it writes, and how the trail says so.
 *
 * Everything else about doing it — finding the Venture, taking the lock, refusing a Venture whose
 * Settlement is approved, reading it again behind the lock, and holding it to the same states a
 * second time — is the same for every act and belongs to `actOnVenture`.
 */
export interface VentureAct {
  /** Which Venture. Refused as not found when it is not this Farm's. */
  ventureId: string;
  /**
   * The states it may be done from, and what to tell somebody whose Venture is elsewhere.
   *
   * Asked behind the lock and nowhere else. A state read before the lock is only true until the next
   * act commits, so a second check would be the one that counts and the first would only change which
   * refusal a Venture in two kinds of trouble at once gives back. An act that wants to say no early —
   * before somebody fills a form — says so in its own preamble, as drawing a Float does.
   */
  from: readonly VentureState[];
  wrongState: string;
  /**
   * Whether an approved Settlement refuses it.
   *
   * True for anything that would move a figure the Investors were paid on. A Settlement freezes what
   * the Venture held, and an act that changes it afterwards makes the papers everybody keeps disagree
   * with the books.
   */
  refusedOnceSettled?: boolean;
  /** The Audit Event it is written under, as any other audited write describes one. */
  trail: AuditedWrite;
  /** What it writes, on the act's own transaction, with the Venture as it stands behind the lock. */
  apply: (tx: Tx, venture: VentureRow) => Promise<void>;
}

/** This Farm's Venture, or nothing the caller may act on. */
export const ours = async (
  context: ActorContext,
  id: string
): Promise<VentureRow> => {
  const row = await context.db.query.venture.findFirst({
    where: { id, farmId: context.farm.id },
  });
  if (!row) {
    throw new ORPCError("NOT_FOUND", { message: "No such Venture" });
  }
  return row;
};

/** Refuses an act on a Venture whose Settlement the Owner has already approved. */
export const assertNotSettledUp = async (
  tx: Tx,
  farmId: string,
  ventureId: string
): Promise<void> => {
  const approved = await tx.query.ventureSettlement.findFirst({
    where: { farmId, ventureId },
    columns: { id: true },
  });
  if (approved) {
    throw new ORPCError("BAD_REQUEST", {
      message: "This Venture's Settlement has been approved",
      data: { refusal: "already_approved" },
    });
  }
};

/**
 * Does one act on a Venture, in the order every act on a Venture has to be done in.
 *
 * Find it and refuse what is not ours; then, on one transaction: lock the Farm, refuse a Venture whose
 * Settlement is approved, read it again behind the lock, hold it to the states the act allows, and
 * write — with the Audit Event standing or falling with the write.
 *
 * Written once because it was written twenty-one times, and one of them left the lock out: capital
 * against an Agreement was counted outside the transaction that wrote it, so two payments arriving
 * together could both be taken. The order is not a thing each act should be trusted to remember.
 */
export const actOnVenture = async (
  context: ActorContext,
  act: VentureAct
): Promise<void> => {
  const row = await ours(context, act.ventureId);
  await audited(context).write(act.trail, async (tx) => {
    await lockTheFarm(tx, context.farm.id);
    if (act.refusedOnceSettled) {
      await assertNotSettledUp(tx, context.farm.id, row.id);
    }
    const standing = await tx.query.venture.findFirst({
      where: { id: row.id, farmId: context.farm.id },
    });
    if (!standing || !act.from.includes(standing.state)) {
      throw new ORPCError("BAD_REQUEST", {
        message: act.wrongState,
        data: { refusal: "venture_wrong_state" },
      });
    }
    await act.apply(tx, standing);
  });
};

/**
 * A Venture's Float on an outing: the one the Venture named, or the outing's only one. Where several Ventures' Floats
 * went on it and none is named, which one is meant cannot be guessed (ADR 0038).
 */
export const theVenturesFloat = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  buyingTripId: string,
  ventureId?: string
) => {
  const floats = await tx.query.ventureMovement.findMany({
    where: {
      farmId,
      buyingTripId,
      kind: "float_out",
      ...(ventureId === undefined ? {} : { ventureId }),
    },
    limit: 2,
  });
  if (floats.length > 1) {
    throw new ORPCError("BAD_REQUEST", {
      message: "Several Ventures' Floats went on that outing: name whose",
      data: { refusal: "name_the_venture" },
    });
  }
  return floats[0];
};

/**
 * A Venture Float's count taken back: its homecoming goes and the Float is open again, to be counted afresh. Refused
 * once the Venture is settled up, whose figures it is part of. Behind the Farm lock, as counting it is.
 */
export const uncountVentureFloat = async (
  tx: Tx,
  farmId: string,
  buyingTripId: string,
  /** Whose Float, where several Ventures' went on the outing (ADR 0038). */
  ventureId?: string
): Promise<{ id: string }> => {
  await lockTheFarm(tx, farmId);
  const float = await theVenturesFloat(tx, farmId, buyingTripId, ventureId);
  if (!float?.reconciledAt) {
    throw new ORPCError("BAD_REQUEST", {
      message: "That Float has not been counted",
      data: { refusal: "float_not_counted" },
    });
  }
  await assertNotSettledUp(tx, farmId, float.ventureId);
  await tx
    .delete(ventureMovement)
    .where(
      and(
        eq(ventureMovement.farmId, farmId),
        eq(ventureMovement.refundsId, float.id),
        eq(ventureMovement.kind, "float_back")
      )
    );
  await closeTheFloat(tx, {
    farmId,
    buyingTripId,
    ventureId: float.ventureId,
    at: null,
    by: null,
  });
  return { id: float.id };
};
