import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import { eq } from "@OpenFarm/db/operators";
import { farmEarlierKeep } from "@OpenFarm/db/schema/feed";
import {
  earlierKeepShares,
  farmDayOf,
  monthRangeOf,
  monthsFromTo,
  roundMoney,
} from "@OpenFarm/domain";

import type { Tx } from "./audit";
import { EARLIER_FEED, farmCosts } from "./cost-store";
import { refuse } from "./refuse";
import { ownedThenByOf, ownersOverTime } from "./venture-store";

// The Farm's own **Earlier Keep** (the Owner, 2026-12-06): what its own fattening animals were kept on in the months
// before the farm's books here, the feed and the medicine a sum each, as a Venture's months are. Charged to the Farm's
// own fattening animals by the days each stood here that month, so a bull's Margin counts the months he ate before the
// app; never money, since these books neither bought that feed nor paid for it.

/** One month as the Owner's paper says it. */
export interface FarmEarlierMonth {
  month: string;
  feedMoney: number;
  medicineMoney: number;
}

type Db = Pick<Database, "query"> | Tx;

/** What a month is asked about: whom its cost would fall on, and whether the app already fed them that month. */
const theFarmsMonths = async (db: Database | Tx, farmId: string) => {
  const costs = await farmCosts(db, farmId);
  const owners = await ownersOverTime(db, farmId);
  const ownedThenBy = await ownedThenByOf(db, farmId);
  const anyStood = (month: string): boolean =>
    earlierKeepShares({
      keep: { ventureId: null, month, amount: 1 },
      history: costs.history,
      owners,
      ownedThenBy,
    }).length > 0;
  // Feed given in the app to the Farm's own fattening animals: a month with any is one the Owner writes only the days
  // before the app of, or it is counted twice.
  const fedAt = costs.charges
    .filter(
      (one) =>
        one.kind === "feed" &&
        one.fromId !== EARLIER_FEED &&
        one.side === "fattening" &&
        ownedThenBy(one.animalId, one.at) === null
    )
    .map((one) => one.at.getTime());
  const fedIn = (month: string): boolean => {
    const { from, until } = monthRangeOf(month);
    return fedAt.some((at) => at >= from.getTime() && at < until.getTime());
  };
  let firstStood: Date | null = null;
  for (const line of costs.history) {
    if (
      line.side === "fattening" &&
      (firstStood === null || line.from < firstStood)
    ) {
      firstStood = line.from;
    }
  }
  return { anyStood, fedIn, firstStood };
};

const writtenOf = (db: Db, farmId: string) =>
  db.query.farmEarlierKeep.findMany({
    where: { farmId },
    columns: {
      id: true,
      forMonth: true,
      feedMoney: true,
      medicineMoney: true,
    },
  });

/**
 * Every month from the first the farm's fattening side had anybody in it to this one, with what was written of the Farm's
 * own keep before the app, whether any of its own fattening animals stood here then, and whether the app fed them.
 */
export const farmEarlierKeepOf = async (
  db: Database,
  farmId: string,
  today: string
) => {
  const written = await writtenOf(db, farmId);
  const { anyStood, fedIn, firstStood } = await theFarmsMonths(db, farmId);
  const thisMonth = today.slice(0, 7);
  const starts = [
    ...(firstStood ? [farmDayOf(firstStood).slice(0, 7)] : []),
    ...written.map((one) => one.forMonth),
  ].toSorted();
  const [first] = starts;
  if (first === undefined) {
    return [];
  }
  const byMonth = new Map(written.map((one) => [one.forMonth, one]));
  return monthsFromTo(first, thisMonth).map((month) => {
    const keep = byMonth.get(month);
    return {
      month,
      feedMoney: keep?.feedMoney ?? 0,
      medicineMoney: keep?.medicineMoney ?? 0,
      /** Whether any of the Farm's own fattening animals stood here that month: where none did, nobody would carry it. */
      anyStood: anyStood(month),
      /** Whether the app has feed given them that month: only the days before it are to be written. */
      fedHere: fedIn(month),
    };
  });
};

/** Writes each month given as it now says: in place, or taken out where the month comes to nothing. */
export const writeFarmEarlierKeep = async (
  tx: Tx,
  {
    farmId,
    months,
    recordedBy,
    now,
  }: {
    farmId: string;
    months: readonly FarmEarlierMonth[];
    recordedBy: string;
    now: Date;
  }
): Promise<void> => {
  const thisMonth = farmDayOf(now).slice(0, 7);
  const written = await writtenOf(tx, farmId);
  const { anyStood } = await theFarmsMonths(tx, farmId);
  for (const one of months) {
    const before = written.find((row) => row.forMonth === one.month);
    const amountMoney = roundMoney(one.feedMoney + one.medicineMoney);
    if (amountMoney === 0) {
      if (before) {
        // oxlint-disable-next-line no-await-in-loop -- one month after another, in one transaction
        await tx
          .delete(farmEarlierKeep)
          .where(eq(farmEarlierKeep.id, before.id));
      }
      continue;
    }
    if (one.month > thisMonth) {
      throw refuse("month_not_come_yet", "That month has not come yet", {
        month: one.month,
      });
    }
    if (!anyStood(one.month)) {
      // Charged to nobody, it would stand in nothing's cost.
      throw refuse(
        "farm_none_stood_that_month",
        "None of the Farm's own fattening animals stood here that month",
        { month: one.month }
      );
    }
    const says = { feedMoney: one.feedMoney, medicineMoney: one.medicineMoney };
    // oxlint-disable-next-line no-await-in-loop -- as above
    await (before
      ? tx
          .update(farmEarlierKeep)
          .set(says)
          .where(eq(farmEarlierKeep.id, before.id))
      : tx.insert(farmEarlierKeep).values({
          id: uuidv7(now),
          farmId,
          forMonth: one.month,
          ...says,
          recordedBy,
          createdAt: now,
        }));
  }
};
