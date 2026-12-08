import type { VentureMovementKind } from "@OpenFarm/db/schema/venture-account";
import { ventureMovement } from "@OpenFarm/db/schema/venture-account";
import { roundMoney, startOfFarmDay } from "@OpenFarm/domain";

import type { Tx } from "./audit";
import type { Booking } from "./money-store";
import { bookMoney, farmAccountShownOf } from "./money-store";
import { refuse } from "./refuse";
import type { VentureRow } from "./venture-store";
import {
  budgetsOf,
  heldByEach,
  NOTHING_HELD,
  signedForEach,
} from "./venture-store";

// A **Prepayment** (ADR 0040): what a Venture sends the Farm ahead of the feed and medicine its animals will need. It
// is the Venture's money in the Farm's account until a Reimbursement takes it: never the Farm's income, never a charge,
// and what is left of it goes back before the Settlement.

/** The kinds that move what the Farm holds ahead. */
const PREPAID_KINDS = [
  "prepayment",
  "prepayment_used",
  "prepayment_back",
] as const satisfies readonly VentureMovementKind[];

/** What one movement does to what the Farm holds ahead. */
export const prepaidBy = (one: {
  kind: string;
  amountMoney: number;
}): number => {
  if (one.kind === "prepayment") {
    return one.amountMoney;
  }
  return one.kind === "prepayment_used" || one.kind === "prepayment_back"
    ? -one.amountMoney
    : 0;
};

/** What the Farm holds ahead of each of these Ventures' money today. */
export const prepaidByEach = async (
  db: Pick<Tx, "query">,
  farmId: string,
  ventureIds: readonly string[]
): Promise<Map<string, number>> => {
  const rows = await db.query.ventureMovement.findMany({
    where: {
      farmId,
      ventureId: { in: [...ventureIds] },
      kind: { in: [...PREPAID_KINDS] },
    },
    columns: { ventureId: true, kind: true, amountMoney: true },
  });
  const held = new Map(ventureIds.map((id) => [id, 0]));
  for (const one of rows) {
    held.set(
      one.ventureId,
      roundMoney((held.get(one.ventureId) ?? 0) + prepaidBy(one))
    );
  }
  return held;
};

/**
 * What the Farm holds ahead of every Venture's money today, together (the Owner, 2026-12-08): in the Farm's accounts and
 * counted in its own money, as a loan is (ADR 0040), but the Ventures' until it is used — so said beside that figure.
 */
export const heldAheadByTheFarm = async (
  db: Pick<Tx, "query">,
  farmId: string
): Promise<number> => {
  const rows = await db.query.ventureMovement.findMany({
    where: { farmId, kind: { in: [...PREPAID_KINDS] } },
    columns: { kind: true, amountMoney: true },
  });
  return roundMoney(rows.reduce((sum, one) => sum + prepaidBy(one), 0));
};

/** What the Farm holds ahead of one Venture's money today. */
export const prepaidOf = async (
  db: Pick<Tx, "query">,
  farmId: string,
  ventureId: string
): Promise<number> => {
  const held = await prepaidByEach(db, farmId, [ventureId]);
  return held.get(ventureId) ?? 0;
};

/** What a Reimbursement takes of what the Farm holds ahead, and what is left of it to send. */
export const splitOfPrepaid = (totalMoney: number, prepaidMoney: number) => {
  const usedMoney = roundMoney(Math.max(0, Math.min(prepaidMoney, totalMoney)));
  return { usedMoney, sentMoney: roundMoney(totalMoney - usedMoney) };
};

/**
 * What a Venture has left today to keep its animals with: its Running Budget as the account holds it, the cattle side
 * set apart while it still buys. What a Prepayment or a Reimbursement may take out, and no more.
 */
export const keepMoneyLeftOf = async (
  db: Pick<Tx, "query">,
  farmId: string,
  venture: VentureRow
): Promise<number> => {
  const [held, signed] = await Promise.all([
    heldByEach(db, farmId, [venture.id]),
    signedForEach(db, farmId, [venture.id]),
  ]);
  return budgetsOf(
    venture,
    held.get(venture.id) ?? NOTHING_HELD,
    signed.get(venture.id)?.units ?? 0
  ).runningBudgetHeldMoney;
};

/**
 * Refuses more out than the Venture has left to keep its animals with. The money that buys cattle is never the Farm's to
 * hold ahead, whatever the account holds between them.
 */
export const assertKeepMoneyHolds = async (
  tx: Tx,
  farmId: string,
  venture: VentureRow,
  amountMoney: number
): Promise<void> => {
  const runningBudgetHeldMoney = await keepMoneyLeftOf(tx, farmId, venture);
  if (amountMoney > runningBudgetHeldMoney) {
    throw refuse(
      "prepayment_over_keep_money",
      "That is more than the Venture has left to keep its animals with",
      { leftMoney: Math.max(0, runningBudgetHeldMoney) }
    );
  }
};

/**
 * Less than this is not held, nor too much sent back. A month's costs come to paisa and a transfer is of whole taka, so
 * what is left of a Prepayment is told and sent back rounded; the paisa go where a Settlement's other roundings do.
 */
export const PREPAID_ROUNDING_MONEY = 1;

/** Whether the Farm holds any of it, paisa apart. */
export const holdsAnyAhead = (prepaidMoney: number): boolean =>
  Math.abs(prepaidMoney) >= PREPAID_ROUNDING_MONEY;

/** Refuses more back than the Farm holds. */
export const assertTheFarmHolds = (
  prepaidMoney: number,
  amountMoney: number
): void => {
  if (amountMoney >= prepaidMoney + PREPAID_ROUNDING_MONEY) {
    throw refuse(
      "prepayment_back_over",
      "That is more than the Farm holds of the Venture's money",
      { prepaidMoney }
    );
  }
};

/** A transfer between the Venture's account and the Farm's, as its form said it. */
interface Transfer {
  id: string;
  ventureId: string;
  amountMoney: number;
  movedOn: string;
  reference: string;
}

/** Writes one side of a Prepayment in the Venture's account and the other in the Farm's books: one transfer. */
export const writePrepaid = async (
  tx: Tx,
  booking: Booking,
  kind: (typeof PREPAID_KINDS)[number],
  transfer: Transfer,
  /** The Reimbursement that took it, for what one used. */
  reimbursementId?: string
): Promise<void> => {
  await tx.insert(ventureMovement).values({
    id: transfer.id,
    farmId: booking.farm.id,
    ventureId: transfer.ventureId,
    kind,
    amountMoney: transfer.amountMoney,
    movedOn: transfer.movedOn,
    reference: transfer.reference,
    ...(reimbursementId === undefined ? {} : { refundsId: reimbursementId }),
    recordedBy: booking.actorId,
    createdAt: booking.now,
  });
  await bookMoney(tx, booking, {
    source: (
      {
        prepayment: "venture_prepaid",
        prepayment_used: "venture_prepaid_used",
        prepayment_back: "venture_prepaid_back",
      } as const
    )[kind],
    sourceId: transfer.id,
    amountMoney: transfer.amountMoney,
    occurredAt: startOfFarmDay(transfer.movedOn),
    counterpartyId: null,
    paymentMethod: "bank",
  });
};

/**
 * How what a Reimbursement takes of a Prepayment is written, with no transfer of its own to name: after the latest
 * Prepayment's reference and the month, since a reference is on a Farm Account once. `own` is the month's own money, where
 * it was met whole and nothing was sent; `used` is what was taken. The two come and go on one Farm Account, so which does
 * not matter to it: the one the Prepayment came into, or any still open where that one has closed.
 */
export const takenSaid = async (
  tx: Tx,
  farmId: string,
  ventureId: string,
  month: string
): Promise<{ own: string; used: string; farmAccountId?: string }> => {
  const latest = await tx.query.ventureMovement.findFirst({
    where: { farmId, ventureId, kind: "prepayment" },
    orderBy: { movedOn: "desc", id: "desc" },
    columns: { id: true, reference: true },
  });
  if (!latest) {
    throw refuse("no_such_prepayment", "The Farm holds nothing ahead");
  }
  const cameInto = await farmAccountShownOf(
    tx,
    farmId,
    "venture_prepaid",
    latest.id
  );
  const open = await tx.query.farmAccount.findMany({
    where: { farmId, kind: "bank", retiredAt: { isNull: true } },
    orderBy: { createdAt: "asc", id: "asc" },
    columns: { id: true },
  });
  const account =
    open.find((one) => one.id === cameInto.farmAccountId) ?? open[0];
  return {
    own: `${latest.reference}/${month}`,
    used: `${latest.reference}/${month}/P`,
    ...(account ? { farmAccountId: account.id } : {}),
  };
};
