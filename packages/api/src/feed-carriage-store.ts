import { eq } from "@OpenFarm/db/operators";
import { feedCarriage, feedCarriageLot } from "@OpenFarm/db/schema/feed";
import type { PaymentMethod } from "@OpenFarm/db/schema/money";
import { carriageShares, startOfFarmDay } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import type { Tx } from "./audit";
import { audited } from "./audit";
import type { ChangeBy } from "./closed-month-store";
import type { Context } from "./context";
import { counterpartyNamed } from "./counterparty-store";
import { lockTheFarm } from "./farm-lock";
import {
  amountInput,
  counterpartyInput,
  farmAccountIdInput,
  paymentMethodInput,
  referenceInput,
} from "./money-inputs";
import {
  accountSaid,
  bookMoney,
  bookingOf,
  forgetTheMoneyOf,
  moneySnapshotOf,
} from "./money-store";
import { refuse } from "./refuse";
import { seenWhenDone } from "./writes-seen";

/** Who records feed coming in, on which farm, under which Role. */
type Recording = Context & {
  farm: NonNullable<Context["farm"]>;
  actor: NonNullable<Context["actor"]>;
};

/** The most lots one lorry, or one bill, is taken to have brought: more than any lorry carries, so the form never
 *  stops the farm short (the Owner, 2026-12-11: as many as they like). */
export const MOST_LOTS = 200;

/** What bringing feed here cost, as the form says it: how much, what for, who was paid and how. */
export const carriageInput = z.object({
  amountMoney: amountInput,
  /** What it was for, in the farm's words: "lorry fare", "unloading". */
  note: z.string().trim().min(1).max(200).optional(),
  /** Who was paid: chosen from the farm's people, or named afresh. */
  paidTo: counterpartyInput.extend({ id: z.string().min(1).optional() }),
  paymentMethod: paymentMethodInput,
  /** Which Farm Account mobile money or bank money came out of. */
  farmAccountId: farmAccountIdInput,
  /** Its transaction ID, or the check's or slip's number. */
  reference: referenceInput,
});
export type CarriageSaid = z.infer<typeof carriageInput>;

/** A Feed Carriage as the trail keeps it either side of a change: its lots and their shares, and its money. */
export const readCarriage = async (tx: Tx, id: string) => {
  const row = await tx.query.feedCarriage.findFirst({
    where: { id },
    with: { lots: { columns: { feedInId: true, shareMoney: true } } },
  });
  return row
    ? {
        ...row,
        money: await moneySnapshotOf(tx, row.farmId, "feed_carriage", id),
      }
    : null;
};

/** The lots a carriage is to be shared over, refused where one is not this farm's or was not bought. */
const lotsCarried = async (
  tx: Tx,
  farmId: string,
  lotIds: readonly string[]
) => {
  const wanted = [...new Set(lotIds)];
  const lots = await tx.query.feedIn.findMany({
    where: { farmId, id: { in: wanted } },
    columns: { id: true, kind: true, quantity: true },
  });
  if (lots.length !== wanted.length) {
    throw new ORPCError("NOT_FOUND", { message: "No such feed came in" });
  }
  // A Harvest is worth the farm's word for its fodder, and made feed what went into it: a lorry's fare is no part of
  // either, and only feed bought has a price for it to be added to.
  if (lots.some((one) => one.kind !== "purchase")) {
    throw refuse(
      "carriage_only_for_purchases",
      "Only feed bought carries what bringing it cost"
    );
  }
  return lots.map((one) => ({ id: one.id, quantity: Number(one.quantity) }));
};

/** Shares a carriage's cost over its lots, as they are now, in place of whatever it was shared as before. */
export const shareCarriage = async (
  tx: Tx,
  farmId: string,
  carriageId: string,
  amountMoney: number,
  lotIds: readonly string[]
) => {
  const lots = await lotsCarried(tx, farmId, lotIds);
  await tx
    .delete(feedCarriageLot)
    .where(eq(feedCarriageLot.carriageId, carriageId));
  await tx.insert(feedCarriageLot).values(
    carriageShares(amountMoney, lots).map((one) => ({
      carriageId,
      feedInId: one.id,
      shareMoney: one.shareMoney,
    }))
  );
};

/**
 * A Feed Carriage written (the Owner, 2026-12-11): what bringing the lots here cost, paid there and then to whoever
 * brought them — never their seller's bill — and shared over the lots by how much of each came, so their price in the
 * store is what having them here cost. On a transaction already held: a lot's own form writes it in the lot's.
 */
export const writeCarriage = async (
  tx: Tx,
  context: Recording,
  {
    id,
    lotIds,
    paidOn,
    said,
    role,
    now,
  }: {
    id: string;
    lotIds: readonly string[];
    /** The farm's day it was paid. */
    paidOn: string;
    said: CarriageSaid;
    role: NonNullable<Context["roleUsed"]>;
    now: Date;
  }
) => {
  if (lotIds.length === 0 || lotIds.length > MOST_LOTS) {
    throw refuse(
      "carriage_lots",
      "Name the lots it brought, at most two hundred"
    );
  }
  const paidAt = startOfFarmDay(paidOn);
  if (paidAt > now) {
    throw refuse(
      "paid_in_the_future",
      "Money cannot have been paid on a day that has not come yet"
    );
  }
  const already = await tx.query.feedCarriage.findFirst({
    where: { id, farmId: context.farm.id },
    columns: { id: true },
  });
  if (already) {
    return;
  }
  const counterpartyId = await counterpartyNamed(
    tx,
    context.farm.id,
    said.paidTo,
    now
  );
  await tx.insert(feedCarriage).values({
    id,
    farmId: context.farm.id,
    amountMoney: said.amountMoney,
    counterpartyId,
    paidOn: paidAt,
    note: said.note ?? null,
    recordedBy: context.actor.id,
    recordedByRole: role,
    recordedAt: now,
  });
  await shareCarriage(tx, context.farm.id, id, said.amountMoney, lotIds);
  await bookMoney(
    tx,
    bookingOf(context, role, now, accountSaid(["feed_carriage"], said)),
    {
      source: "feed_carriage",
      sourceId: id,
      amountMoney: said.amountMoney,
      occurredAt: paidAt,
      counterpartyId,
      paymentMethod: said.paymentMethod satisfies PaymentMethod,
    }
  );
  await audited(context).recordEvent(tx, {
    entity: "feed_carriage",
    entityId: id,
    action: "create",
    after: await readCarriage(tx, id),
  });
};

/** A Feed Carriage written on its own, for one lorry that brought lots already in: behind the farm's lock, so a second tap
 *  of the same carriage finds the first. */
export const recordCarriage = async (
  context: Recording,
  written: Parameters<typeof writeCarriage>[2]
) => {
  await seenWhenDone(
    context.db.transaction(async (tx) => {
      await lockTheFarm(tx, context.farm.id);
      await writeCarriage(tx, context, written);
    })
  );
};

/** A Feed Carriage taken off the books: its shares, its money and itself. */
export const takeCarriageAway = async (
  tx: Tx,
  by: ChangeBy,
  carriageId: string
) => {
  await forgetTheMoneyOf(tx, by, "feed_carriage", carriageId);
  await tx
    .delete(feedCarriageLot)
    .where(eq(feedCarriageLot.carriageId, carriageId));
  await tx.delete(feedCarriage).where(eq(feedCarriage.id, carriageId));
};

/**
 * The carriages that brought a lot, put right as the lot is: shared again by what each lot now says came, or — the lot
 * taken away — over the lots left; and one that brought nothing else is taken away with it, its money too, since a fare
 * for a lorry that never came was never paid for this farm's feed.
 */
export const carriagesFollowTheLot = async (
  tx: Tx,
  by: ChangeBy,
  lotId: string,
  { gone }: { gone: boolean }
) => {
  const lines = await tx.query.feedCarriageLot.findMany({
    where: { feedInId: lotId },
    columns: { carriageId: true },
  });
  for (const { carriageId } of lines) {
    // oxlint-disable-next-line no-await-in-loop -- one carriage at a time, in one transaction
    const carriage = await tx.query.feedCarriage.findFirst({
      where: { id: carriageId },
      columns: { id: true, farmId: true, amountMoney: true },
      with: { lots: { columns: { feedInId: true } } },
    });
    if (!carriage) {
      continue;
    }
    const rest = carriage.lots
      .map((one) => one.feedInId)
      .filter((id) => !(gone && id === lotId));
    if (rest.length > 0) {
      // oxlint-disable-next-line no-await-in-loop -- as above
      await shareCarriage(
        tx,
        carriage.farmId,
        carriage.id,
        carriage.amountMoney,
        rest
      );
      continue;
    }
    // oxlint-disable-next-line no-await-in-loop -- as above
    await takeCarriageAway(tx, by, carriage.id);
  }
};
