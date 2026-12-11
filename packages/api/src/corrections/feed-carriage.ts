import { eq } from "@OpenFarm/db/operators";
import { feedCarriage } from "@OpenFarm/db/schema/feed";
import { farmDayOf, startOfFarmDay } from "@OpenFarm/domain";
import { z } from "zod";

import type { Tx } from "../audit";
import { changeByOf } from "../closed-month-store";
import { farmDay } from "../farm-clock";
import {
  readCarriage,
  shareCarriage,
  takeCarriageAway,
} from "../feed-carriage-store";
import { venturesFedThrough } from "../feed-making-store";
import { amountInput } from "../money-inputs";
import { putMoneyRight } from "../money-store";
import { refuse } from "../refuse";
import type { CorrectionKind } from "./correction";
import { changeOf, correctionInput, somethingChanged } from "./correction";

const loadCarriage = (tx: Tx, farmId: string, id: string) =>
  tx.query.feedCarriage.findFirst({
    where: { id, farmId },
    with: {
      lots: {
        columns: { feedInId: true },
        with: { lot: { columns: { feedItemId: true, receivedOn: true } } },
      },
    },
  });

/** What putting a Feed Carriage right may change: how much, the day it was paid, what it was for — or, written twice
 *  or never paid, taking it away. Which lots it brought stay: one brought another lot is a carriage of its own. */
export const feedCarriageCorrectionInput = correctionInput({
  amountMoney: changeOf(amountInput, z.number()),
  paidOn: changeOf(farmDay, z.string()),
  note: changeOf(
    z.string().trim().min(1).max(200).nullable(),
    z.string().nullable()
  ),
  voided: changeOf(z.literal(true), z.boolean()),
});

/**
 * A Feed Carriage put right, and with it its money and the price its lots carry in the store. The Manager's within
 * the Manager's window, the Owner's at any time; refused, as anything that prices feed is, once a settled Venture's
 * figures rest on what its lots were fed at.
 */
export const feedCarriageCorrection: CorrectionKind<
  NonNullable<Awaited<ReturnType<typeof loadCarriage>>>,
  z.infer<typeof feedCarriageCorrectionInput>["changes"]
> = {
  entity: "feed_carriage",
  table: feedCarriage,
  money: true,
  roles: ["owner", "manager"],
  missing: "No such carriage",
  load: loadCarriage,
  entry: (row) => ({ enteredAt: row.recordedAt, enteredBy: row.recordedBy }),
  // It prices its lots' feed from the day the first came: every feeding of them since is a Venture's charge.
  venturesOf: (tx, row) => {
    const lots = row.lots.map((one) => one.lot);
    let from: Date | null = null;
    for (const one of lots) {
      if (from === null || one.receivedOn < from) {
        from = one.receivedOn;
      }
    }
    return from
      ? venturesFedThrough(
          tx,
          row.farmId,
          new Set(lots.map((one) => one.feedItemId)),
          from
        )
      : Promise.resolve([]);
  },
  shown: (_tx, row) =>
    Promise.resolve({
      amountMoney: row.amountMoney,
      paidOn: farmDayOf(row.paidOn),
      note: row.note,
      voided: false,
    }),
  trail: (tx, row) => readCarriage(tx, row.id),
  apply: async (tx, row, to, { context, now }) => {
    const by = changeByOf(context, now);
    if (to.voided) {
      await takeCarriageAway(tx, by, row.id);
      return;
    }
    const paidOn = to.paidOn ? startOfFarmDay(to.paidOn) : row.paidOn;
    if (paidOn > now) {
      throw refuse(
        "paid_in_the_future",
        "Money cannot have been paid on a day that has not come yet"
      );
    }
    const putRight = {
      ...(to.amountMoney === undefined ? {} : { amountMoney: to.amountMoney }),
      ...(to.paidOn === undefined ? {} : { paidOn }),
      ...(to.note === undefined ? {} : { note: to.note }),
    };
    if (somethingChanged(putRight)) {
      await tx
        .update(feedCarriage)
        .set(putRight)
        .where(eq(feedCarriage.id, row.id));
    }
    if (to.amountMoney !== undefined) {
      await shareCarriage(
        tx,
        row.farmId,
        row.id,
        to.amountMoney,
        row.lots.map((one) => one.feedInId)
      );
    }
    const money = {
      ...(to.amountMoney === undefined ? {} : { amountMoney: to.amountMoney }),
      ...(to.paidOn === undefined ? {} : { occurredAt: paidOn }),
    };
    if (somethingChanged(money)) {
      await putMoneyRight(
        tx,
        by,
        { source: "feed_carriage", sourceId: row.id },
        money
      );
    }
  },
};
