import type { PaymentMethod } from "@OpenFarm/db/schema/money";
import type { PurseKey, PurseOnAnOuting } from "@OpenFarm/domain";
import { THE_FARMS_PURSE_KEY, outingCostByPurse } from "@OpenFarm/domain";
import { z } from "zod";

import type { Tx } from "./audit";
import { ownerWhenBought } from "./intake-store";
import type { Booking } from "./money-store";
import {
  bookMoney,
  changeByOfBooking,
  moneySnapshotOf,
  takeOffTheBooks,
} from "./money-store";

/** Taka. One part of what an outing cost beyond the animals: the broker, the lorry, keeping the men. */
export const tripCostInput = z.number().min(0).max(10_000_000);

/** Which kind of outing a Money Event is for. */
type TripSource = "buying_trip" | "selling_trip";

/** What an outing cost the farm, its parts added up: the broker, the lorry, keeping the men, and the hands hired for
 *  the day. A selling outing has no broker of its own: a broker's fee for one sale is recorded on that Sale. */
export const tripCostOf = (trip: {
  brokerMoney?: number;
  transportMoney: number;
  keepMoney: number;
  laborMoney: number;
}): number =>
  (trip.brokerMoney ?? 0) +
  trip.transportMoney +
  trip.keepMoney +
  trip.laborMoney;

/** A buying outing's money as its trail shows it: each purse's share, the Farm's first (ADR 0038). */
const sharesSnapshotOf = async (tx: Tx, farmId: string, tripId: string) => {
  const shares = await tx.query.moneyEvent.findMany({
    where: { farmId, source: "buying_trip", sourceId: tripId },
    columns: {
      purseVentureId: true,
      amountMoney: true,
      paymentMethod: true,
      approval: true,
      heldBy: true,
      farmAccountId: true,
      reference: true,
    },
  });
  return shares.toSorted((a, b) =>
    (a.purseVentureId ?? "").localeCompare(b.purseVentureId ?? "")
  );
};

/** What an outing's row and its animals come to, however the farm went: the trail's word for either kind. */
const snapshotOf = async (
  tx: Tx,
  row: {
    id: string;
    farmId: string;
    wentTo: string;
    transportMoney: number;
    keepMoney: number;
    laborMoney: number;
    wentOn: Date;
  },
  source: TripSource,
  animals: number
) => ({
  wentTo: row.wentTo,
  costMoney: tripCostOf(row),
  wentOn: row.wentOn,
  animals,
  money:
    source === "buying_trip"
      ? await sharesSnapshotOf(tx, row.farmId, row.id)
      : await moneySnapshotOf(tx, row.farmId, source, row.id),
});

/**
 * Books what an outing cost the farm: one Money Event for the whole day, under that kind of outing's own
 * Category, so the same lorry cannot also be typed in by hand. An outing that cost nothing books nothing —
 * unless it was booked at a price before, which a Correction then puts right. In the purse given, or left as
 * it was booked where none is.
 */
const bookOuting = async (
  tx: Tx,
  booking: Booking,
  row:
    | {
        id: string;
        farmId: string;
        transportMoney: number;
        keepMoney: number;
        laborMoney: number;
        wentOn: Date;
        brokerMoney?: number;
      }
    | undefined,
  source: TripSource,
  paymentMethod: PaymentMethod | undefined,
  purseVentureId?: string | null,
  heldBy?: string
) => {
  if (!row) {
    return;
  }
  const costMoney = tripCostOf(row);
  if (
    costMoney > 0 ||
    (await moneySnapshotOf(tx, row.farmId, source, row.id))
  ) {
    await bookMoney(tx, booking, {
      source,
      sourceId: row.id,
      amountMoney: costMoney,
      occurredAt: row.wentOn,
      counterpartyId: null,
      paymentMethod,
      purseVentureId,
      ...(heldBy === undefined ? {} : { heldBy }),
    });
  }
};

/** The Ventures whose Buying Floats went on an outing: none, one, or several (ADR 0038). */
export const venturesFloatedOn = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  tripId: string
): Promise<string[]> => {
  const floats = await tx.query.ventureMovement.findMany({
    where: { farmId, buyingTripId: tripId, kind: "float_out" },
    columns: { ventureId: true },
    orderBy: { ventureId: "asc" },
  });
  return floats.map((one) => one.ventureId);
};

/**
 * Every purse on an outing: the animals each bought there — whose money bought her, whoever she has been sold on to
 * since — and whether its Float went on it. The Farm's own Float is a Handover naming the outing.
 */
export const pursesOnTheOuting = async (
  tx: Tx,
  farmId: string,
  tripId: string
): Promise<PurseOnAnOuting[]> => {
  const [arrivals, ventures, farmsFloat] = await Promise.all([
    tx.query.intake.findMany({
      where: { farmId, buyingTripId: tripId },
      columns: { animalId: true },
    }),
    venturesFloatedOn(tx, farmId, tripId),
    tx.query.handover.findFirst({
      where: { farmId, buyingTripId: tripId, float: "out" },
      columns: { id: true },
    }),
  ]);
  const heads = new Map<PurseKey, number>();
  // One outing's lorry: a few dozen animals at most.
  const owners = await Promise.all(
    arrivals.map((one) => ownerWhenBought(tx, one.animalId))
  );
  for (const owner of owners) {
    const purse = owner ?? THE_FARMS_PURSE_KEY;
    heads.set(purse, (heads.get(purse) ?? 0) + 1);
  }
  const floated = new Set<PurseKey>([
    ...ventures,
    ...(farmsFloat ? [THE_FARMS_PURSE_KEY] : []),
  ]);
  return [...new Set([...heads.keys(), ...floated])].map((purse) => ({
    purse,
    heads: heads.get(purse) ?? 0,
    floated: floated.has(purse),
  }));
};

/** The outing as the trail records it: where it went, what it cost, and who came home on it. */
export const readTrip = async (tx: Tx, farmId: string, id: string) => {
  const row = await tx.query.buyingTrip.findFirst({
    where: { id, farmId },
    with: { intakes: { columns: { animalId: true } } },
  });
  return row
    ? await snapshotOf(tx, row, "buying_trip", row.intakes.length)
    : null;
};

/** The selling outing as the trail records it, and who stood on the lorry. */
export const readSellingTrip = async (tx: Tx, farmId: string, id: string) => {
  const row = await tx.query.sellingTrip.findFirst({ where: { id, farmId } });
  if (!row) {
    return null;
  }
  const taken = await tx.query.sellingTripAnimal.findMany({
    where: { sellingTripId: id },
    columns: { animalId: true },
  });
  return await snapshotOf(tx, row, "selling_trip", taken.length);
};

/**
 * Books what a buying outing cost, purse by purse (ADR 0038): each purse that bought on it — the Farm, or a Venture
 * whose Float went — pays its share by head, out of its own money, as one Money Event of its own; one nobody came home
 * on is shared by the Floats that went, or is the Farm's. Asked again whenever the outing's cost, its animals or its
 * Floats change, so the shares always add up to what it cost and follow who bought what. A purse with no share any
 * more has its Money Event taken off the books. How it was paid, and whose hand, are the outing's: given, or as they
 * were booked.
 */
export const bookTripMoney = async (
  tx: Tx,
  booking: Booking,
  tripId: string,
  paymentMethod?: PaymentMethod,
  /** Whose hand paid in cash, where the writer named another's. */
  heldBy?: string
) => {
  const row = await tx.query.buyingTrip.findFirst({ where: { id: tripId } });
  if (!row) {
    return;
  }
  const booked = await tx.query.moneyEvent.findMany({
    where: { farmId: row.farmId, source: "buying_trip", sourceId: row.id },
    columns: {
      id: true,
      purseVentureId: true,
      paymentMethod: true,
      heldBy: true,
    },
    orderBy: { id: "asc" },
  });
  const costMoney = tripCostOf(row);
  const shares = outingCostByPurse(
    costMoney,
    await pursesOnTheOuting(tx, row.farmId, row.id)
  );
  // An outing that cost nothing and never booked anything books nothing; one booked at a price before keeps its
  // purse's Money Event at nothing, as a Correction to any record's money does.
  if (shares.length === 0 && booked.length === 0) {
    return;
  }
  const [kept] = booked;
  const method = paymentMethod ?? kept?.paymentMethod;
  const hand = heldBy ?? kept?.heldBy ?? undefined;
  const toBook =
    shares.length === 0
      ? [
          {
            purse: kept?.purseVentureId ?? THE_FARMS_PURSE_KEY,
            amountMoney: 0,
          },
        ]
      : shares;
  const sharing = new Set(toBook.map((one) => one.purse));
  await takeOffTheBooks(
    tx,
    changeByOfBooking(booking),
    booked
      .filter((one) => !sharing.has(one.purseVentureId ?? THE_FARMS_PURSE_KEY))
      .map((one) => one.id)
  );
  for (const share of toBook) {
    // oxlint-disable-next-line no-await-in-loop -- one transaction, one Money Event at a time
    await bookMoney(tx, booking, {
      source: "buying_trip",
      sourceId: row.id,
      amountMoney: share.amountMoney,
      occurredAt: row.wentOn,
      counterpartyId: null,
      paymentMethod: method,
      purseVentureId: share.purse === THE_FARMS_PURSE_KEY ? null : share.purse,
      ...(hand === undefined ? {} : { heldBy: hand }),
    });
  }
};

export const bookSellingTripMoney = async (
  tx: Tx,
  booking: Booking,
  tripId: string,
  paymentMethod: PaymentMethod | undefined
) =>
  await bookOuting(
    tx,
    booking,
    await tx.query.sellingTrip.findFirst({ where: { id: tripId } }),
    "selling_trip",
    paymentMethod
  );
