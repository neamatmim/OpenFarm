import { and, eq } from "@OpenFarm/db/operators";
import { moneyEvent } from "@OpenFarm/db/schema/money";
import { strawMovement } from "@OpenFarm/db/schema/semen";
import type { HerdCostToSplit, Side } from "@OpenFarm/domain";
import { farmDayOf, herdShares, startOfFarmDay } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { clearNoticesAbout } from "../alerts-store";
import type { Tx } from "../audit";
import { changeByOf } from "../closed-month-store";
import { herdCostOf } from "../cost-store";
import { counterpartyNamed } from "../counterparty-store";
import { assertStillACrops } from "../crop-store";
import { farmDay } from "../farm-clock";
import {
  assertWageNotYetEntered,
  categoryForEntered,
  chargesTheAnimals,
  enteredOn,
  keepReceipt,
  readEntered,
  refusedByHand,
} from "../money-by-hand-store";
import {
  amountInput,
  counterpartyInput,
  farmAccountChange,
  monthInput,
  noteInput,
  paymentMethodChange,
  receiptInput,
  sideInput,
} from "../money-inputs";
import {
  accountSaid,
  bookingOf,
  bookMoney,
  takeOffTheBooks,
} from "../money-store";
import { drawsTakenBy, giveDrawsBack } from "../wage-draw-store";
import type { CorrectionKind } from "./correction";
import { changeOf, correctionInput, venturesCharged } from "./correction";

/** Money entered by hand, and only that: a record's own money is put right on the record. */
const loadEntered = async (tx: Tx, farmId: string, id: string) => {
  const row = await tx.query.moneyEvent.findFirst({
    where: { id, farmId },
    with: {
      counterparty: { columns: { name: true } },
      // Whether it is charged to the animals, which is what decides whether it reaches a Venture at all.
      category: { columns: { chargedToAnimals: true } },
    },
  });
  if (row && row.source !== "by_hand") {
    throw refusedByHand(
      "That money comes from a record; put the record right",
      "correct_the_record"
    );
  }
  return row;
};

/**
 * What putting right money entered by hand may change — the amount, the day, the Category, who with, how it was paid,
 * the note, the wage's month, the Side — and a photo of the receipt that came later. A note, a month or a Side set to
 * nothing is cleared.
 */
export const moneyByHandCorrectionInput = correctionInput({
  categoryId: changeOf(z.string(), z.string()),
  amountMoney: changeOf(amountInput, z.number()),
  occurredOn: changeOf(farmDay, z.string()),
  counterparty: changeOf(counterpartyInput, z.string().nullable()),
  paymentMethod: paymentMethodChange,
  /** Which Farm Account mobile money or bank money names, and its transaction ID. */
  farmAccount: farmAccountChange,
  note: changeOf(noteInput.nullable(), z.string().nullable()),
  wageMonth: changeOf(monthInput.nullable(), z.string().nullable()),
  side: changeOf(sideInput.nullable(), z.string().nullable()),
  /** Entered twice — the Owner and the Manager both wrote up the bill, a Save tapped again on a weak signal — or never
   *  spent: taken off the books with its receipt, by whoever may correct it in their window, the Owner at any time (the
   *  Owner, 2026-10-07). */
  voided: changeOf(z.literal(true), z.boolean()),
}).extend({ receipt: receiptInput.optional() });

type Input = z.infer<typeof moneyByHandCorrectionInput>;

type Entered = NonNullable<Awaited<ReturnType<typeof loadEntered>>>;

/** Where money entered by hand sits, as a Herd Cost is split: under which Category, across which Side, and
 *  on the day whose month the animals' days are counted in. */
interface Spot {
  categoryId: string;
  side: Side | null;
  at: Date;
}

const sameSpot = (a: Spot, b: Spot) =>
  a.categoryId === b.categoryId &&
  a.side === b.side &&
  a.at.getTime() === b.at.getTime();

/** The Ventures whose animals these Herd Costs are split over. */
export const venturesSplitOver = async (
  tx: Tx,
  farmId: string,
  costs: readonly HerdCostToSplit[]
): Promise<readonly string[]> =>
  costs.length === 0
    ? []
    : await venturesCharged(
        tx,
        farmId,
        ({ history }) => herdShares({ costs, history }).shares
      );

/**
 * The Ventures a Herd Cost put right would move — as the money sits, and as the Correction would leave it.
 *
 * Both, because this Correction can carry money into a settled Venture's reach as easily as out of it: a
 * month, a Side or a Category moved is money taken off one set of animals and put onto another, and asking
 * only about where it sits would see the first half of that and let the second through.
 */
const venturesOfEntered = async (
  tx: Tx,
  row: Entered,
  changes: Input["changes"]
): Promise<readonly string[]> => {
  // The Farm's purse alone is split across the herd; a Venture's own hand-entered cost is not a Herd Cost.
  if (row.purseVentureId !== null) {
    return [];
  }
  const sits: Spot = {
    categoryId: row.categoryId,
    side: row.side,
    at: row.occurredAt,
  };
  const lands: Spot = {
    categoryId: changes.categoryId?.to ?? sits.categoryId,
    side: changes.side === undefined ? sits.side : changes.side.to,
    at: changes.occurredOn ? startOfFarmDay(changes.occurredOn.to) : sits.at,
  };
  const spots = sameSpot(sits, lands) ? [sits] : [sits, lands];
  // Its own Category came back with the record; only the one it is being moved to has to be asked about.
  const charges = new Map([
    [sits.categoryId, row.category?.chargedToAnimals ?? false],
  ]);
  if (!charges.has(lands.categoryId)) {
    charges.set(
      lands.categoryId,
      await chargesTheAnimals(tx, row.farmId, lands.categoryId)
    );
  }
  const costs = spots.flatMap((spot) => {
    const cost = herdCostOf({
      ...spot,
      chargedToAnimals: charges.get(spot.categoryId) ?? false,
      // The amount decides nothing here: the question is which animals it is split across, not how much
      // each carries. A share of nothing still names the mouth it was charged to.
      amount: 0,
    });
    return cost ? [cost] : [];
  });
  return venturesSplitOver(tx, row.farmId, costs);
};

/**
 * Money entered by hand, put right. The Manager's alone, as entering it is: the Owner approves what the Manager enters,
 * and putting right their own approval would step round it.
 */
export const moneyByHandCorrection: CorrectionKind<
  NonNullable<Awaited<ReturnType<typeof loadEntered>>>,
  Input["changes"],
  unknown,
  Pick<Input, "receipt">
> = {
  entity: "money_event",
  table: moneyEvent,
  money: true,
  roles: ["owner", "manager"],
  missing: "No such money entry",
  venturesOf: venturesOfEntered,
  load: loadEntered,
  entry: (row) => ({ enteredAt: row.recordedAt, enteredBy: row.recordedBy }),
  shown: (_tx, row) =>
    Promise.resolve({
      categoryId: row.categoryId,
      amountMoney: row.amountMoney,
      occurredOn: farmDayOf(row.occurredAt),
      counterparty: row.counterparty?.name ?? null,
      paymentMethod: row.paymentMethod,
      farmAccount: {
        farmAccountId: row.farmAccountId,
        reference: row.reference,
      },
      note: row.note,
      wageMonth: row.wageMonth,
      side: row.side,
      voided: false,
    }),
  shownAs: { counterparty: (to) => to.name },
  changesBeyondValues: ({ receipt }) => receipt !== undefined,
  trail: (tx, row) => readEntered(tx, row.farmId, row.id),
  apply: async (tx, row, to, { context, now, extra }) => {
    // A wage that took Wage Draws booked only what was paid on the day: its amount, the person or the month put right
    // alone would leave the draws taken against the wrong figure. Taken off the books whole, it gives them back.
    const touchesTheWage =
      to.amountMoney !== undefined ||
      to.counterparty !== undefined ||
      to.wageMonth !== undefined;
    if (
      touchesTheWage &&
      to.voided !== true &&
      (await drawsTakenBy(tx, row.id)) > 0
    ) {
      throw new ORPCError("BAD_REQUEST", {
        message:
          "This wage took the person's draws; its amount, person and month stand as they were",
        data: { refusal: "wage_took_draws" },
      });
    }
    if (to.voided) {
      await giveDrawsBack(tx, row.farmId, row.id);
      await takeOffTheBooks(tx, changeByOf(context, now), [row.id]);
      // Awaiting the Owner's approval, entered twice: said of money that is no longer on the books.
      await clearNoticesAbout(tx, row.farmId, [row.id], now);
      return;
    }
    const wageMonth = to.wageMonth === undefined ? row.wageMonth : to.wageMonth;
    const categoryId = to.categoryId ?? row.categoryId;
    const category = await categoryForEntered(tx, row.farmId, categoryId, {
      wageMonth,
      alreadyUnderIt: categoryId === row.categoryId,
    });
    const counterpartyId =
      to.counterparty === undefined
        ? row.counterpartyId
        : await counterpartyNamed(tx, row.farmId, to.counterparty, now);
    if (counterpartyId !== null) {
      await assertWageNotYetEntered(tx, row.farmId, {
        counterpartyId,
        wageMonth,
        id: row.id,
      });
    }
    await bookMoney(
      tx,
      bookingOf(
        context,
        context.roleUsed,
        now,
        to.farmAccount ? accountSaid(["by_hand"], to.farmAccount) : undefined
      ),
      {
        source: "by_hand",
        sourceId: row.id,
        amountMoney: to.amountMoney ?? row.amountMoney,
        occurredAt:
          to.occurredOn === undefined
            ? row.occurredAt
            : enteredOn(to.occurredOn, now),
        counterpartyId,
        paymentMethod: to.paymentMethod,
      },
      {
        id: row.id,
        category,
        note: to.note === undefined ? row.note : to.note,
        wageMonth,
        side: to.side === undefined ? row.side : to.side,
      }
    );
    if (to.amountMoney !== undefined) {
      // Straws bought by it came to what was paid: their line in the semen's book says so too.
      await tx
        .update(strawMovement)
        .set({ priceMoney: to.amountMoney })
        .where(
          and(
            eq(strawMovement.farmId, row.farmId),
            eq(strawMovement.moneyEventId, row.id)
          )
        );
    }
    if (to.side !== undefined || to.categoryId !== undefined) {
      await assertStillACrops(tx, row.farmId, row.id);
    }
    if (extra.receipt) {
      await keepReceipt(tx, row.farmId, row.id, extra.receipt, now);
    }
  },
};
