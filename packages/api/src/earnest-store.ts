import { uuidv7 } from "@OpenFarm/db/ids";
import { eq } from "@OpenFarm/db/operators";
import type { PaymentMethod } from "@OpenFarm/db/schema/money";
import { earnestMoney, reservedAnimal } from "@OpenFarm/db/schema/reservation";
import { earnestHeld, farmDayOf } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import type { ChangeBy } from "./closed-month-store";
import type { Booking } from "./money-store";
import { bookMoney, forgetTheMoneyOf } from "./money-store";

// **Earnest Money** as a Sale meets it (the Owner, 2026-12-04; ADR 0046). What was paid ahead is the Farm's to hold, not its
// income: the Sale books her whole price, and what the Earnest Money met of it goes out of what was held the same day.

const refuse = (message: string, refusal: string, figures: object = {}) =>
  new ORPCError("BAD_REQUEST", { message, data: { refusal, ...figures } });

/** How the Farm handed on to a Venture what it held of its buyer's: by bank into the Venture Account, or in notes. */
export interface PassedOn {
  paymentMethod: PaymentMethod;
  farmAccountId?: string;
  reference?: string;
  heldBy?: string;
}

/** What the farm holds of one Reservation's Earnest Money now. */
export const heldOn = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  reservationId: string
): Promise<number> =>
  earnestHeld(
    await tx.query.earnestMoney.findMany({
      where: { farmId, reservationId },
      columns: { kind: true, amountMoney: true },
    })
  );

/** How the Earnest Money that met this price left what was held: the way the rest of the price came, so the hand or the
 *  account ends with what it really has; for a Venture's, the way the Farm handed it on. */
const wayItWent = async (
  tx: Tx,
  farmId: string,
  saleId: string,
  passed: PassedOn | undefined,
  isAVentures: boolean,
  booked: boolean
): Promise<PassedOn | null> => {
  if (isAVentures && (passed || booked)) {
    return passed ?? null;
  }
  const price = await tx.query.moneyEvent.findFirst({
    where: { farmId, source: "sale", sourceId: saleId },
    columns: {
      paymentMethod: true,
      farmAccountId: true,
      reference: true,
      heldBy: true,
    },
  });
  if (isAVentures && price?.paymentMethod !== "cash") {
    throw refuse(
      "Say how the Earnest Money was handed on to the Venture",
      "earnest_handed_on_how"
    );
  }
  return {
    paymentMethod: price?.paymentMethod ?? "cash",
    ...(price?.farmAccountId ? { farmAccountId: price.farmAccountId } : {}),
    // One transfer is one reference on an account; this is the part of it that was never in it.
    ...(price?.reference ? { reference: `${price.reference} · বায়না` } : {}),
    ...(price?.heldBy ? { heldBy: price.heldBy } : {}),
  };
};

/** What Earnest Money met of each of these Sales' prices: paid ahead, and so no part of what the buyer paid on the day. */
export const earnestMetOn = async (
  db: Pick<Tx, "query">,
  farmId: string,
  saleIds: readonly string[]
): Promise<Map<string, number>> => {
  const met = await db.query.earnestMoney.findMany({
    where: { farmId, saleId: { in: [...saleIds] } },
    columns: { saleId: true, amountMoney: true },
  });
  return new Map(met.map((one) => [one.saleId ?? "", one.amountMoney]));
};

/**
 * Books what the Earnest Money met of a Sale's price, as the Sale now says it: nothing where none did. Refused where it
 * would have met more than was paid, which is a price put right to less than he had paid ahead.
 */
export const bookEarnestMet = async (
  tx: Tx,
  booking: Booking,
  sale: {
    id: string;
    farmId: string;
    counterpartyId: string;
    soldAt: Date;
    paidMoney: number;
    isAVentures: boolean;
  },
  passed?: PassedOn
): Promise<void> => {
  const met = await tx.query.earnestMoney.findFirst({
    where: { farmId: sale.farmId, saleId: sale.id },
  });
  if (!met) {
    return;
  }
  if (met.amountMoney > sale.paidMoney) {
    throw refuse(
      "The Earnest Money met more of her price than that",
      "earnest_over_what_was_paid",
      { earnestMoney: met.amountMoney }
    );
  }
  const booked = await tx.query.moneyEvent.findFirst({
    where: { farmId: sale.farmId, source: "earnest_used", sourceId: met.id },
    columns: { id: true },
  });
  const way = await wayItWent(
    tx,
    sale.farmId,
    sale.id,
    passed,
    sale.isAVentures,
    booked !== undefined
  );
  await bookMoney(
    tx,
    {
      ...booking,
      account: {
        sources: ["earnest_used"],
        ...(way?.farmAccountId ? { farmAccountId: way.farmAccountId } : {}),
        ...(way?.reference ? { reference: way.reference } : {}),
      },
    },
    {
      source: "earnest_used",
      sourceId: met.id,
      amountMoney: met.amountMoney,
      occurredAt: sale.soldAt,
      counterpartyId: sale.counterpartyId,
      ...(way ? { paymentMethod: way.paymentMethod } : {}),
      ...(way?.heldBy ? { heldBy: way.heldBy } : {}),
    }
  );
  const movedOn = farmDayOf(sale.soldAt);
  if (met.movedOn !== movedOn) {
    await tx
      .update(earnestMoney)
      .set({ movedOn })
      .where(eq(earnestMoney.id, met.id));
  }
};

/** Her as a Reservation holds her now, where one does: promised, and neither sold by it nor let go. */
export const promisedNow = (tx: Tx, farmId: string, animalId: string) =>
  tx.query.reservedAnimal.findFirst({
    where: {
      farmId,
      animalId,
      saleId: { isNull: true },
      letGoOn: { isNull: true },
    },
    columns: { id: true, reservationId: true },
    with: {
      reservation: {
        columns: { counterpartyId: true },
        with: { buyer: { columns: { name: true } } },
      },
    },
  });

/**
 * Her Sale as her Reservation takes it: hers now, and what was paid ahead set against her price. Refused where she is
 * promised to somebody else — he is let go first, and told — and where more is asked of the Earnest Money than is held.
 */
export const goesAsPromised = async (
  tx: Tx,
  sale: {
    id: string;
    farmId: string;
    animalId: string;
    counterpartyId: string;
    soldAt: Date;
    earnestMoney: number;
  },
  by: {
    actorId: string;
    role: typeof earnestMoney.$inferInsert.recordedByRole;
    now: Date;
  }
): Promise<void> => {
  const promised = await promisedNow(tx, sale.farmId, sale.animalId);
  if (promised && promised.reservation.counterpartyId !== sale.counterpartyId) {
    throw refuse("She is promised to another buyer", "promised_to_another", {
      buyer: promised.reservation.buyer.name,
    });
  }
  if (promised) {
    await tx
      .update(reservedAnimal)
      .set({ saleId: sale.id })
      .where(eq(reservedAnimal.id, promised.id));
  }
  if (sale.earnestMoney <= 0) {
    return;
  }
  const held = promised
    ? await heldOn(tx, sale.farmId, promised.reservationId)
    : 0;
  if (!promised || sale.earnestMoney > held) {
    throw refuse(
      "The farm does not hold that much of his",
      "earnest_not_held",
      {
        held,
      }
    );
  }
  await tx.insert(earnestMoney).values({
    id: uuidv7(by.now),
    farmId: sale.farmId,
    reservationId: promised.reservationId,
    kind: "used",
    amountMoney: sale.earnestMoney,
    movedOn: farmDayOf(sale.soldAt),
    saleId: sale.id,
    recordedBy: by.actorId,
    recordedByRole: by.role,
    recordedAt: by.now,
  });
};

/** A Sale voided, as her Reservation takes it: she is promised again, and what met her price is held again. */
export const promisedAgain = async (
  tx: Tx,
  by: ChangeBy,
  saleId: string
): Promise<void> => {
  const met = await tx.query.earnestMoney.findFirst({
    where: { farmId: by.farmId, saleId },
    columns: { id: true },
  });
  if (met) {
    await forgetTheMoneyOf(tx, by, "earnest_used", met.id);
    await tx.delete(earnestMoney).where(eq(earnestMoney.id, met.id));
  }
  await tx
    .update(reservedAnimal)
    .set({ saleId: null })
    .where(eq(reservedAnimal.saleId, saleId));
};
