import { uuidv7 } from "@OpenFarm/db/ids";
import { eq } from "@OpenFarm/db/operators";
import { sale } from "@OpenFarm/db/schema/fattening";
import type { PaymentMethod } from "@OpenFarm/db/schema/money";
import type { ReceivableAtTheGate } from "@OpenFarm/domain";
import {
  farmDayOf,
  metTogether,
  receivableAtTheGate,
  tagNumberAsWritten,
  underMeatWithdrawal,
} from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import { tellIfShrankTooMuch, tellIfSoldUnderCost } from "./animal-price-store";
import type { Tx } from "./audit";
import { audited } from "./audit";
import { assertTheHand } from "./cash-store";
import { changeByOf } from "./closed-month-store";
import type { Context } from "./context";
import { counterpartyNamed } from "./counterparty-store";
import type { PassedOn } from "./earnest-store";
import { goesAsPromised, promisedNow } from "./earnest-store";
import { lockTheFarm } from "./farm-lock";
import { leaves, loadLiveAnimal } from "./herd-store";
import { tellTheOwnerAPaperIsDue } from "./investor-statement-notice";
import { accountSaid, bookingOf } from "./money-store";
import { closePayInNotes } from "./pay-in-notes";
import {
  answerForCredit,
  receivableOrRefuse,
  tellIfLentAfterWriteOff,
} from "./receivable-store";
import { bookSaleMoney, readSale } from "./sale-store";
import { saveOnce } from "./saved-once";
import { reachesSellingOnASale } from "./venture-store";
import { seenWhenDone } from "./writes-seen";

// An Animal sold, however many go with her: the one Sale is written the same whether the sheet sold one or a lorry of them
// (ADR 0046).

type Selling = Context & {
  farm: NonNullable<Context["farm"]>;
  actor: NonNullable<Context["actor"]>;
  roles: readonly string[];
  roleUsed: NonNullable<Context["roleUsed"]>;
};

const refuse = (message: string, refusal: string, figures: object = {}) =>
  new ORPCError("BAD_REQUEST", { message, data: { refusal, ...figures } });

/** Who took her, how he paid and what carried her. */
interface Gone {
  buyer: { id?: string; name: string; address?: string; phone?: string };
  destination: string;
  vehicle: string;
  driver: string;
  note?: string | undefined;
  paymentMethod: PaymentMethod;
  farmAccountId?: string | undefined;
  reference?: string | undefined;
  heldBy?: string | undefined;
}

/** Refused for a Sale on a day that has not come. */
export const assertSoldByNow = (soldAt: Date, now: Date): void => {
  if (soldAt.getTime() > now.getTime()) {
    throw refuse(
      "An animal cannot have been sold tomorrow",
      "sold_in_the_future"
    );
  }
};

/** A Venture keeps up with its own animals rather than waiting to be told: the Manager at the livestock market is not asked
 *  whose animal this is, and the Owner is not asked to remember. */
const herVentureSells = async (
  tx: Tx,
  context: Selling,
  { saleId, ventureId, now }: { saleId: string; ventureId: string; now: Date }
): Promise<void> => {
  const farmId = context.farm.id;
  const started = await reachesSellingOnASale(
    tx,
    farmId,
    ventureId,
    audited(context).recordEvent
  );
  if (!started) {
    return;
  }
  // Kept on the Sale that moved it, so a void of it puts the Venture back where it stood.
  await tx
    .update(sale)
    .set({ ventureStateBefore: started })
    .where(eq(sale.id, saleId));
  // Selling, a Venture paid by the month takes no more Monthly Sums: a note of one sent is waiting for nothing the farm
  // can still record (ADR 0018), as when any Venture stops taking capital.
  await closePayInNotes(
    tx,
    audited(context).recordEvent,
    farmId,
    { ventureId },
    "venture_takes_no_capital",
    now
  );
  // The first Sale: one of the four moments an Investor hears at.
  const its = await tx.query.venture.findFirst({
    where: { id: ventureId, farmId },
    columns: { id: true, name: true, state: true },
  });
  if (its) {
    await tellTheOwnerAPaperIsDue(tx, farmId, its, { kind: "first_sale" }, now);
  }
};

/** Her as she stands to be sold, read live: refused where she has gone, or is inside her meat Withdrawal the day she went. */
const herToSell = async (
  tx: Tx,
  farmId: string,
  tagNumber: string,
  soldAt: Date
) => {
  // Live, because an animal who has already left cannot leave again — and a second exit written over the first would lose
  // which one the farm stands behind.
  const her = await loadLiveAnimal(tx, farmId, tagNumber);
  // Belt as well as braces: the unique index is the guarantee, and this is the message somebody reads when two phones
  // sell one beast in the same minute.
  const already = await tx.query.sale.findFirst({
    where: { animalId: her.id },
    columns: { id: true },
  });
  if (already) {
    throw refuse("She has already been sold", "already_sold");
  }
  if (underMeatWithdrawal(her, soldAt)) {
    throw refuse("She is still inside her meat withdrawal", "meat_withdrawal", {
      fitOn: her.meatWithdrawalUntil?.toISOString() ?? null,
      tagNumber,
    });
  }
  return her;
};

/**
 * Writes one Animal's Sale behind the farm's lock: the record, its money, what her buyer left owing, what was paid ahead on
 * her, her leaving, and her Venture's keeping up with it. The trail is the caller's, whose write it is.
 */
export const sellHer = async (
  tx: Tx,
  context: Selling,
  one: {
    id: string;
    tagNumber: string;
    soldAt: Date;
    receivable: ReceivableAtTheGate;
    said: Gone & {
      priceMoney: number;
      weightKg: number;
      brokerMoney?: number;
      laborMoney?: number;
    };
    now: Date;
    /** What was paid ahead on her that meets her price, and how it was handed on where she is a Venture's. */
    earnestMoney?: number;
    passed?: PassedOn | undefined;
  }
): Promise<{ workClosed: number }> => {
  const { id, soldAt, said, receivable, now } = one;
  const farmId = context.farm.id;
  const her = await herToSell(tx, farmId, one.tagNumber, soldAt);
  const buyerId = await counterpartyNamed(tx, farmId, said.buyer, now);
  await tx.insert(sale).values({
    id,
    farmId,
    animalId: her.id,
    counterpartyId: buyerId,
    priceMoney: said.priceMoney,
    ...receivable,
    brokerMoney: said.brokerMoney ?? 0,
    laborMoney: said.laborMoney ?? 0,
    weightKg: said.weightKg.toFixed(2),
    destination: said.destination,
    vehicle: said.vehicle,
    driver: said.driver,
    note: said.note ?? null,
    soldAt,
    // What she comes back as, should the Owner void this Sale written against the wrong animal.
    stateBefore: her.state,
    stateChangedBefore: her.stateChangedAt,
    recordedBy: context.actor.id,
    recordedByRole: context.roleUsed,
    createdAt: now,
  });
  await goesAsPromised(
    tx,
    {
      id,
      farmId,
      animalId: her.id,
      counterpartyId: buyerId,
      soldAt,
      earnestMoney: one.earnestMoney ?? 0,
    },
    { actorId: context.actor.id, role: context.roleUsed, now }
  );
  await bookSaleMoney(
    tx,
    bookingOf(context, context.roleUsed, now, accountSaid(["sale"], said)),
    id,
    said.paymentMethod,
    await assertTheHand(
      tx,
      farmId,
      { id: context.actor.id, roles: context.roles },
      said.heldBy
    ),
    one.passed
  );
  // What he left owing is the month's too: into a closed month, the Owner's alone (ADR 0028 addendum).
  await answerForCredit(tx, changeByOf(context, now), "sale", id, null);
  // Told, never refused: the livestock market is the Manager's call, and what she cost is the Owner's to read.
  await tellIfSoldUnderCost(tx, farmId, id, now);
  await tellIfLentAfterWriteOff(
    tx,
    farmId,
    {
      id,
      counterpartyId: buyerId,
      receivableMoney: receivable.receivableMoney,
    },
    now
  );
  await tellIfShrankTooMuch(tx, farmId, id, now);
  const left = await leaves(tx, farmId, her, {
    state: "sold",
    at: soldAt,
    now,
    trail: audited(context).recordEvent,
  });
  if (her.ownerVentureId) {
    await herVentureSells(tx, context, {
      saleId: id,
      ventureId: her.ownerVentureId,
      now,
    });
  }
  return left;
};

/** Several Animals gone to one buyer together, as the form says them. */
export interface SoldTogether extends Gone {
  animals: { tagNumber: string; priceMoney: number; weightKg: number }[];
  soldAt?: Date | undefined;
  /** What of his Earnest Money meets their price, and how it was handed on where any is a Venture's. */
  earnestMoney?: number | undefined;
  earnestPassedOn?: PassedOn | undefined;
  /** What he paid there and then, beside it; left out, all the rest. */
  paidNowMoney?: number | undefined;
  promisedBy?: string | undefined;
}

/** Refused where one transfer would have gone into two purses: a Venture's animal is paid for into its own account. */
const assertOnePurseATransfer = (
  method: PaymentMethod,
  purses: readonly (string | null)[]
): void => {
  if (method !== "cash" && new Set(purses).size > 1) {
    throw refuse(
      "One transfer goes into one account: sell the farm's and each venture's apart",
      "one_purse_a_transfer"
    );
  }
};

/**
 * Sells several Animals to one buyer in one go, all of them or none: each her own Sale, so a Margin, a Correction and a
 * Settlement read her as they always did, with what he paid shared out over them.
 */
export const sellTogether = (
  context: Selling,
  { key, ...input }: { key: string | undefined } & SoldTogether
) => {
  const now = context.clock.now();
  const farmId = context.farm.id;
  const soldAt = input.soldAt ?? now;
  assertSoldByNow(soldAt, now);
  const going = input.animals.map((one) => ({
    ...one,
    tagNumber: tagNumberAsWritten(one.tagNumber),
    id: uuidv7(now),
  }));
  const id = going[0]?.id ?? uuidv7(now);
  return saveOnce(context, { key, entity: "sale", id, said: input }, (claim) =>
    seenWhenDone(
      context.db.transaction(async (tx) => {
        await lockTheFarm(tx, farmId);
        await claim(tx);
        const standing: {
          ventureId: string | null;
          isReserved: boolean;
        }[] = [];
        for (const one of going) {
          // oxlint-disable no-await-in-loop -- one connection inside a transaction
          const her = await herToSell(tx, farmId, one.tagNumber, soldAt);
          const promised = await promisedNow(tx, farmId, her.id);
          // oxlint-enable no-await-in-loop
          standing.push({
            ventureId: her.ownerVentureId,
            isReserved: promised !== undefined,
          });
        }
        const met = metTogether(
          going.map((one, index) => ({
            priceMoney: one.priceMoney,
            isAVentures: Boolean(standing[index]?.ventureId),
            isReserved: standing[index]?.isReserved ?? false,
          })),
          {
            earnestMoney: input.earnestMoney ?? 0,
            ...(input.paidNowMoney === undefined
              ? {}
              : { paidMoney: input.paidNowMoney }),
          }
        );
        if ("refusal" in met) {
          throw refuse("He paid more than they came to", met.refusal);
        }
        assertOnePurseATransfer(
          input.paymentMethod,
          met.flatMap((one, index) =>
            one.paidMoney > 0 ? [standing[index]?.ventureId ?? null] : []
          )
        );
        for (const [index, one] of going.entries()) {
          const how = met[index];
          if (!how) {
            throw new Error("Expected every animal's price met");
          }
          // One transfer is one reference on an account: the first animal carries it, and each after it her tag beside it.
          const reference =
            input.reference && index > 0
              ? `${input.reference} · ${one.tagNumber}`
              : input.reference;
          // oxlint-disable-next-line no-await-in-loop -- one after another, each read as the one before left the farm
          await sellHer(tx, context, {
            id: one.id,
            tagNumber: one.tagNumber,
            soldAt,
            receivable: receivableOrRefuse(
              receivableAtTheGate({
                worthMoney: one.priceMoney,
                paidNowMoney: one.priceMoney - how.owedMoney,
                promisedBy: input.promisedBy,
                leftOn: farmDayOf(soldAt),
                promiseRequired: true,
              })
            ),
            said: {
              ...input,
              ...(reference ? { reference } : {}),
              priceMoney: one.priceMoney,
              weightKg: one.weightKg,
            },
            now,
            earnestMoney: how.earnestMoney,
            passed: input.earnestPassedOn,
          });
          // Her own event, so a Correction to one points at her alone.
          // oxlint-disable-next-line no-await-in-loop -- read as it was just written
          const after = await readSale(tx, one.id);
          // oxlint-disable-next-line no-await-in-loop -- in the order they went
          await audited(context).recordEvent(tx, {
            entity: "sale",
            entityId: one.id,
            action: "create",
            after,
          });
        }
      })
    )
  );
};
