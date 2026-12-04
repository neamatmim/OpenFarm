import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import { and, eq, inArray, isNull } from "@OpenFarm/db/operators";
import type { PaymentMethod } from "@OpenFarm/db/schema/money";
import {
  earnestMoney,
  reservation,
  reservedAnimal,
} from "@OpenFarm/db/schema/reservation";
import type { Agreed } from "@OpenFarm/domain";
import {
  agreedMoney,
  earnestHeld,
  farmDayOf,
  roundMoney,
  startOfFarmDay,
  tagNumberAsWritten,
} from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import { audited } from "./audit";
import { assertTheHand } from "./cash-store";
import type { Context } from "./context";
import { counterpartyNamed } from "./counterparty-store";
import { heldOn, promisedNow } from "./earnest-store";
import { lockTheFarm } from "./farm-lock";
import { loadLiveAnimal } from "./herd-store";
import { enteredOn } from "./money-by-hand-store";
import { accountSaid, bookMoney, bookingOf } from "./money-store";
import { saveOnce } from "./saved-once";
import { lastWeighingsBefore } from "./shrink-store";
import { seenWhenDone } from "./writes-seen";

// **Reservations** (the Owner, 2026-12-04; ADR 0046): Animals promised to a buyer before they leave, and the Earnest Money he
// paid on them.

type Keeping = Context & {
  farm: NonNullable<Context["farm"]>;
  actor: NonNullable<Context["actor"]>;
  roles: readonly string[];
  roleUsed: NonNullable<Context["roleUsed"]>;
};

const refuse = (message: string, refusal: string, figures: object = {}) =>
  new ORPCError("BAD_REQUEST", { message, data: { refusal, ...figures } });

const noSuchReservation = () =>
  new ORPCError("NOT_FOUND", { message: "No such reservation" });

/** One Animal as the form promises her: a price, or a rate a kilo. */
export interface PromisedSaid extends Agreed {
  tagNumber: string;
}

/** Earnest Money as it changed hands. */
export interface EarnestSaid {
  amountMoney: number;
  movedOn: string;
  paymentMethod: PaymentMethod;
  farmAccountId?: string | undefined;
  reference?: string | undefined;
  heldBy?: string | undefined;
  note?: string | undefined;
}

/** A Reservation as the trail keeps it. */
export const readReservation = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  id: string
) =>
  (await tx.query.reservation.findFirst({
    where: { id, farmId },
    with: {
      buyer: { columns: { name: true } },
      animals: { with: { animal: { columns: { tagNumber: true } } } },
    },
  })) ?? null;

const notToCome = (day: string, now: Date): void => {
  if (day > farmDayOf(now)) {
    throw refuse("That day has not come yet", "moved_in_the_future");
  }
};

/** Books one sum of Earnest Money and its own money: what came from the buyer, or what went back to him. */
const writeEarnest = async (
  tx: Tx,
  context: Keeping,
  {
    reservationId,
    kind,
    said,
    now,
  }: {
    reservationId: string;
    kind: "taken" | "returned";
    said: EarnestSaid;
    now: Date;
  }
): Promise<string> => {
  const farmId = context.farm.id;
  notToCome(said.movedOn, now);
  const its = await tx.query.reservation.findFirst({
    where: { id: reservationId, farmId },
    columns: { counterpartyId: true },
  });
  if (!its) {
    throw noSuchReservation();
  }
  if (kind === "returned") {
    const held = await heldOn(tx, farmId, reservationId);
    if (said.amountMoney > held) {
      throw refuse(
        "The farm does not hold that much of his",
        "earnest_not_held",
        { held }
      );
    }
  }
  const id = uuidv7(now);
  const row = {
    id,
    farmId,
    reservationId,
    kind,
    amountMoney: said.amountMoney,
    movedOn: said.movedOn,
    note: said.note ?? null,
    recordedBy: context.actor.id,
    recordedByRole: context.roleUsed,
    recordedAt: now,
  };
  await tx.insert(earnestMoney).values(row);
  const source = kind === "taken" ? "earnest_taken" : "earnest_returned";
  const heldBy =
    said.paymentMethod === "cash"
      ? await assertTheHand(
          tx,
          farmId,
          { id: context.actor.id, roles: context.roles },
          said.heldBy
        )
      : undefined;
  await bookMoney(
    tx,
    bookingOf(context, context.roleUsed, now, accountSaid([source], said)),
    {
      source,
      sourceId: id,
      amountMoney: said.amountMoney,
      occurredAt: enteredOn(said.movedOn, now),
      counterpartyId: its.counterpartyId,
      paymentMethod: said.paymentMethod,
      ...(heldBy === undefined ? {} : { heldBy }),
    }
  );
  await audited(context).recordEvent(tx, {
    entity: "earnest_money",
    entityId: id,
    action: "create",
    after: row,
  });
  return id;
};

/** Promises Animals on a Reservation: each still here, and promised to nobody. */
const promise = async (
  tx: Tx,
  farmId: string,
  reservationId: string,
  animals: readonly PromisedSaid[],
  now: Date
): Promise<void> => {
  for (const one of animals) {
    // oxlint-disable no-await-in-loop -- one connection inside a transaction, and each refused by its own tag
    const her = await loadLiveAnimal(
      tx,
      farmId,
      tagNumberAsWritten(one.tagNumber)
    );
    const promised = await promisedNow(tx, farmId, her.id);
    if (promised) {
      throw refuse("She is promised already", "promised_already", {
        tagNumber: one.tagNumber,
        buyer: promised.reservation.buyer.name,
      });
    }
    await tx.insert(reservedAnimal).values({
      id: uuidv7(now),
      farmId,
      reservationId,
      animalId: her.id,
      priceMoney: one.priceMoney,
      perKgMoney: one.perKgMoney,
    });
    // oxlint-enable no-await-in-loop
  }
};

/** Refused where they would be handed over before they were promised. */
const assertInOrder = ({
  reservedOn,
  handOverOn,
}: {
  reservedOn: string;
  handOverOn: string | null;
}): void => {
  if (handOverOn !== null && handOverOn < reservedOn) {
    throw refuse(
      "They are handed over before they were promised",
      "handed_over_before_promised"
    );
  }
};

/** Writes a Reservation, its Animals and the Earnest Money that came with it, once however often its form arrives. */
export const reserve = (
  context: Keeping,
  {
    key,
    ...input
  }: {
    key: string | undefined;
    buyer: { id?: string; name: string; address?: string; phone?: string };
    animals: readonly PromisedSaid[];
    reservedOn: string;
    handOverOn: string | null;
    note: string | null;
    earnest?: Omit<EarnestSaid, "movedOn"> | undefined;
  }
) => {
  const now = context.clock.now();
  const farmId = context.farm.id;
  const id = uuidv7(now);
  return saveOnce(
    context,
    { key, entity: "reservation", id, said: input },
    (claim) =>
      seenWhenDone(
        context.db.transaction(async (tx) => {
          await lockTheFarm(tx, farmId);
          await claim(tx);
          notToCome(input.reservedOn, now);
          assertInOrder(input);
          await tx.insert(reservation).values({
            id,
            farmId,
            counterpartyId: await counterpartyNamed(
              tx,
              farmId,
              input.buyer,
              now
            ),
            reservedOn: input.reservedOn,
            handOverOn: input.handOverOn,
            note: input.note,
            recordedBy: context.actor.id,
            recordedByRole: context.roleUsed,
            recordedAt: now,
          });
          await promise(tx, farmId, id, input.animals, now);
          await audited(context).recordEvent(tx, {
            entity: "reservation",
            entityId: id,
            action: "create",
            after: await readReservation(tx, farmId, id),
          });
          if (input.earnest) {
            await writeEarnest(tx, context, {
              reservationId: id,
              kind: "taken",
              said: { ...input.earnest, movedOn: input.reservedOn },
              now,
            });
          }
        })
      )
  );
};

/** One write to a Reservation there is, behind the farm's lock, with its trail. */
const changing = (
  context: Keeping,
  id: string,
  reason: string | undefined,
  write: (
    tx: Tx,
    its: NonNullable<Awaited<ReturnType<typeof readReservation>>>,
    now: Date
  ) => Promise<void>
) => {
  const now = context.clock.now();
  const farmId = context.farm.id;
  return seenWhenDone(
    context.db.transaction(async (tx) => {
      await lockTheFarm(tx, farmId);
      const before = await readReservation(tx, farmId, id);
      if (!before) {
        throw noSuchReservation();
      }
      await write(tx, before, now);
      await audited(context).recordEvent(tx, {
        entity: "reservation",
        entityId: id,
        action: "update",
        ...(reason ? { reason } : {}),
        before,
        after: await readReservation(tx, farmId, id),
      });
    })
  );
};

/** Lets Animals go from a promise, the day and why. */
const letThemGo = async (
  tx: Tx,
  farmId: string,
  ids: readonly string[],
  why: string,
  now: Date
): Promise<void> => {
  if (ids.length > 0) {
    await tx
      .update(reservedAnimal)
      .set({ letGoOn: farmDayOf(now), letGoWhy: why })
      .where(
        and(
          eq(reservedAnimal.farmId, farmId),
          inArray(reservedAnimal.id, [...ids]),
          isNull(reservedAnimal.saleId),
          isNull(reservedAnimal.letGoOn)
        )
      );
  }
};

const isPromised = (one: { saleId: string | null; letGoOn: string | null }) =>
  one.saleId === null && one.letGoOn === null;

/**
 * Puts a Reservation's day, note and Animals as the form now says them: one added is promised, one taken off is let go — the
 * buyer took another, or she is not well enough — and one kept has the price agreed now. Those sold by it stand.
 */
export const changeReservation = (
  context: Keeping,
  input: {
    id: string;
    handOverOn: string | null;
    note: string | null;
    animals: readonly PromisedSaid[];
  }
) =>
  changing(context, input.id, undefined, async (tx, its, now) => {
    const farmId = context.farm.id;
    assertInOrder({ reservedOn: its.reservedOn, handOverOn: input.handOverOn });
    await tx
      .update(reservation)
      .set({ handOverOn: input.handOverOn, note: input.note })
      .where(eq(reservation.id, input.id));
    const said = new Map(
      input.animals.map((one) => [tagNumberAsWritten(one.tagNumber), one])
    );
    const standing = its.animals.filter(isPromised);
    const kept = new Set<string>();
    const gone: string[] = [];
    for (const one of standing) {
      const agreed = said.get(one.animal.tagNumber);
      if (!agreed) {
        gone.push(one.id);
        continue;
      }
      kept.add(one.animal.tagNumber);
      // oxlint-disable-next-line no-await-in-loop -- the few animals of one form, one connection
      await tx
        .update(reservedAnimal)
        .set({ priceMoney: agreed.priceMoney, perKgMoney: agreed.perKgMoney })
        .where(eq(reservedAnimal.id, one.id));
    }
    await letThemGo(tx, farmId, gone, "changed", now);
    await promise(
      tx,
      farmId,
      input.id,
      [...said].flatMap(([tag, one]) => (kept.has(tag) ? [] : [one])),
      now
    );
  });

/** Calls a Reservation off: its Animals are the farm's to sell again, and what the buyer is given back of what he paid. */
export const callOffReservation = (
  context: Keeping,
  input: { id: string; reason: string; returned?: EarnestSaid | undefined }
) =>
  changing(context, input.id, input.reason, async (tx, its, now) => {
    const standing = its.animals.filter(isPromised);
    if (standing.length === 0) {
      throw refuse("Nobody is promised on it now", "nobody_promised");
    }
    await letThemGo(
      tx,
      context.farm.id,
      standing.map((one) => one.id),
      input.reason,
      now
    );
    if (input.returned) {
      await writeEarnest(tx, context, {
        reservationId: input.id,
        kind: "returned",
        said: input.returned,
        now,
      });
    }
  });

/** More Earnest Money taken on a Reservation, or some of it given back, once however often its form arrives. */
export const moveEarnest = (
  context: Keeping,
  {
    key,
    ...input
  }: EarnestSaid & {
    key: string | undefined;
    reservationId: string;
    kind: "taken" | "returned";
  }
) => {
  const now = context.clock.now();
  return saveOnce(
    context,
    { key, entity: "earnest_money", id: input.reservationId, said: input },
    (claim) =>
      seenWhenDone(
        context.db.transaction(async (tx) => {
          await lockTheFarm(tx, context.farm.id);
          await claim(tx);
          await writeEarnest(tx, context, {
            reservationId: input.reservationId,
            kind: input.kind,
            said: input,
            now,
          });
        })
      )
  );
};

/** How many finished Reservations the list reads beside those still standing. */
const FINISHED_SHOWN = 100;

/** Every Reservation with what it holds: those still standing first, the soonest to be handed over first. */
export const reservationsOf = async (
  db: Database,
  farmId: string,
  now: Date
) => {
  const rows = await db.query.reservation.findMany({
    where: { farmId },
    columns: { farmId: false, recordedBy: false, recordedByRole: false },
    with: {
      buyer: { columns: { id: true, name: true, phone: true, address: true } },
      animals: {
        columns: { farmId: false, reservationId: false },
        with: {
          animal: {
            columns: {
              tagNumber: true,
              state: true,
              ownerVentureId: true,
              meatWithdrawalUntil: true,
            },
            with: { pen: { columns: { name: true } } },
          },
          sale: { columns: { soldAt: true, priceMoney: true } },
        },
      },
      earnest: {
        columns: {
          id: true,
          kind: true,
          amountMoney: true,
          movedOn: true,
          note: true,
        },
        orderBy: { movedOn: "asc", id: "asc" },
      },
    },
    orderBy: { reservedOn: "desc", id: "desc" },
  });
  const weights = await lastWeighingsBefore(
    db,
    farmId,
    rows.flatMap((row) =>
      row.animals
        .filter(isPromised)
        .map((one) => ({ animalId: one.animalId, at: now }))
    )
  );
  const read = rows.map(({ animals, earnest, recordedAt: _at, ...row }) => {
    const its = animals
      .map(({ animal: her, sale: went, ...one }) => {
        const promised = isPromised(one);
        const latestKg = promised
          ? (weights.get(one.animalId)?.kg ?? null)
          : null;
        return {
          id: one.id,
          tagNumber: her.tagNumber,
          penName: her.pen.name,
          state: her.state,
          ready: her.state === "ready_for_sale",
          isAVentures: her.ownerVentureId !== null,
          priceMoney: one.priceMoney,
          perKgMoney: one.perKgMoney,
          latestKg,
          /** What she comes to as agreed, at her last weight; nothing where she goes by the kilo and was never weighed. */
          agreedMoney: agreedMoney(one, latestKg),
          promised,
          /** The day she may be sold for meat again, where a dose holds her past the day she is to be handed over — or
           *  past today, where no day was named. */
          heldUntil:
            promised &&
            her.meatWithdrawalUntil !== null &&
            her.meatWithdrawalUntil >
              (row.handOverOn && row.handOverOn > farmDayOf(now)
                ? startOfFarmDay(row.handOverOn)
                : now)
              ? farmDayOf(her.meatWithdrawalUntil)
              : null,
          soldOn: went ? farmDayOf(went.soldAt) : null,
          soldMoney: went?.priceMoney ?? null,
          letGoOn: one.letGoOn,
          letGoWhy: one.letGoWhy,
        };
      })
      .toSorted((a, b) => a.tagNumber.localeCompare(b.tagNumber));
    const heldMoney = earnestHeld(earnest);
    return {
      ...row,
      animals: its,
      earnest,
      heldMoney,
      /** What those still promised come to together, and whether one of them cannot be said yet. */
      agreedMoney: roundMoney(
        its
          .filter((one) => one.promised)
          .reduce((sum, one) => sum + (one.agreedMoney ?? 0), 0)
      ),
      notWeighed: its.some((one) => one.promised && one.agreedMoney === null),
      /** Still standing: an Animal of it promised, or money of his still held. */
      open: its.some((one) => one.promised) || heldMoney > 0,
    };
  });
  return [
    ...read
      .filter((one) => one.open)
      .toSorted(
        (a, b) =>
          (a.handOverOn ?? "9999").localeCompare(b.handOverOn ?? "9999") ||
          a.reservedOn.localeCompare(b.reservedOn) ||
          a.id.localeCompare(b.id)
      ),
    ...read.filter((one) => !one.open).slice(0, FINISHED_SHOWN),
  ];
};

/** Whom each Animal is promised to now, by the Animal's id: what a list beside a Sell button says. */
export const promisedTo = async (
  db: Pick<Database, "query">,
  farmId: string
): Promise<
  Map<
    string,
    { reservationId: string; buyerName: string; handOverOn: string | null }
  >
> => {
  const rows = await db.query.reservedAnimal.findMany({
    where: { farmId, saleId: { isNull: true }, letGoOn: { isNull: true } },
    columns: { animalId: true, reservationId: true },
    with: {
      reservation: {
        columns: { handOverOn: true },
        with: { buyer: { columns: { name: true } } },
      },
    },
  });
  return new Map(
    rows.map((one) => [
      one.animalId,
      {
        reservationId: one.reservationId,
        buyerName: one.reservation.buyer.name,
        handOverOn: one.reservation.handOverOn,
      },
    ])
  );
};
