import type { Database } from "@OpenFarm/db";
import {
  farmDayOf,
  headDaysOfVenture,
  keepAverages,
  monthRangeOf,
  roundMoney,
} from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import { farmCosts, owedByMonth } from "./cost-store";
import { monthsTheVentureRan } from "./venture-month-store";
import { ownedThenByOf, ownersOverTime } from "./venture-store";

const DAY_MS = 24 * 60 * 60 * 1000;

/** How a month of keep was paid for: by its own Reimbursement here, before the app (its Earlier Keep's tick), or not yet. */
export type KeepPaid = "reimbursed" | "before_the_app" | "not_yet";

/**
 * A Venture's keep month by month, the Owner's alone (the Owner, 2026-12-11): for every month it ran, what its Animals
 * were charged that the Farm is owed back — feed, medicine and the rest, the very figures its Reimbursements are worked
 * from (`owedByMonth`) — over how many head on average, and how the month was paid for; and beneath them what a month
 * comes to over its latest three whole months and over all of them, to judge a Prepayment by.
 */
export const keepByMonth = async (
  db: Database,
  farmId: string,
  ventureId: string,
  now: Date
) => {
  const today = farmDayOf(now);
  const run = await db.query.venture.findFirst({
    where: { id: ventureId, farmId },
    columns: { id: true, openedOn: true, state: true },
  });
  if (!run) {
    throw new ORPCError("NOT_FOUND", { message: "No such Venture" });
  }
  const [months, costs, ownedThenBy, changed, owned, repaid, earlier] =
    await Promise.all([
      monthsTheVentureRan(db, farmId, run, today),
      farmCosts(db, farmId),
      ownedThenByOf(db, farmId),
      ownersOverTime(db, farmId),
      db.query.animal.findMany({
        where: { farmId },
        columns: { id: true, ownerVentureId: true },
      }),
      db.query.ventureMovement.findMany({
        where: { farmId, ventureId, kind: "reimbursement" },
        columns: {
          forMonth: true,
          amountMoney: true,
          carried: true,
          paidBeforeTheBooks: true,
        },
      }),
      db.query.ventureEarlierKeep.findMany({
        where: { farmId, ventureId },
        columns: { forMonth: true },
      }),
    ]);
  const ownsNow = new Map(owned.map((one) => [one.id, one.ownerVentureId]));
  // Never sold between purses, she has had one owner throughout: her owner now.
  const ownersOf = (animalId: string) =>
    changed.get(animalId) ?? [
      { from: new Date(0), ventureId: ownsNow.get(animalId) ?? null },
    ];
  const beforeTheApp = new Set(earlier.map((one) => one.forMonth));
  const thisMonth = today.slice(0, 7);
  const rows = owedByMonth(costs, ownedThenBy, ventureId, months, repaid).map(
    (one) => {
      const span = monthRangeOf(one.month);
      const soFar = one.month === thisMonth;
      // This month over the days it has had: ten bulls here since the first are ten, not a third of ten.
      const until = soFar && now < span.until ? now : span.until;
      const days = (until.getTime() - span.from.getTime()) / DAY_MS;
      const headMonths =
        days > 0
          ? headDaysOfVenture(costs.history, ownersOf, ventureId, {
              from: span.from,
              until,
            }) / days
          : 0;
      const own = repaid.find((paid) => paid.forMonth === one.month);
      let paid: KeepPaid = "not_yet";
      if (own) {
        paid = own.paidBeforeTheBooks ? "before_the_app" : "reimbursed";
      }
      return {
        month: one.month,
        soFar,
        /** Written from the Owner's paper as an Earlier Keep, the month being from before the app. */
        beforeTheApp: beforeTheApp.has(one.month),
        feedMoney: one.feedMoney,
        medicineMoney: one.medicineMoney,
        otherMoney: one.otherMoney,
        totalMoney: one.comesToMoney,
        /** Its Animals' days over the month's days, as the averages weigh it. */
        headMonths,
        /** Its Animals on an average day of it, to a tenth. */
        averageHead: Math.round(headMonths * 10) / 10,
        // A month still running says nothing yet of what a head's month costs.
        perHeadMoney:
          !soFar && headMonths > 0
            ? roundMoney(one.comesToMoney / headMonths)
            : null,
        paid,
        stillOwedMoney: one.stillOwedMoney,
        /** Feed nothing has priced, or a dose nothing has costed, yet: the month's figure is short by them. */
        waitsForPrices: one.unpricedKg > 0 || one.uncostedDoses > 0,
      };
    }
  );
  return {
    months: rows,
    ...keepAverages(rows),
  };
};
