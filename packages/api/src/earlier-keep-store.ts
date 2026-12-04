import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import { eq } from "@OpenFarm/db/operators";
import {
  ventureEarlierKeep,
  ventureMovement,
} from "@OpenFarm/db/schema/venture-account";
import {
  earlierKeepShares,
  farmDayOf,
  monthsFromTo,
  roundMoney,
} from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import { farmCosts } from "./cost-store";
import { ownedThenByOf, ownersOverTime } from "./venture-store";

// A Venture's **Earlier Keep** (the Owner, 2026-12-04): what its animals were kept on in the months before the farm's books
// here, the feed and the medicine a sum each, and whether the Venture had paid the Farm for it by then. Counted in what
// its animals cost and in what it owes the Farm as any month is; a month already paid for before the app leaves the
// Venture Account on its own day and books nothing of the Farm's, since these books neither bought that feed nor were
// paid for it.

/** One month as the Owner's paper says it. */
export interface EarlierMonth {
  month: string;
  feedMoney: number;
  medicineMoney: number;
  /** The transfer the Venture had already made for it; none where the Farm is still owed. */
  paid: { movedOn: string; reference: string } | null;
}

/** A Venture as its Earlier Keep is asked about it. */
interface Run {
  id: string;
  openedOn: string;
}

const refuse = (message: string, refusal: string, month: string) =>
  new ORPCError("BAD_REQUEST", { message, data: { refusal, month } });

// One read after another here and below: inside a transaction there is one connection to ask on.

/** What was written of a Venture's months before the books, and every month it has reimbursed, here or before. */
const kept = async (
  db: Pick<Database, "query"> | Tx,
  farmId: string,
  run: Run
) => {
  const written = await db.query.ventureEarlierKeep.findMany({
    where: { farmId, ventureId: run.id },
    columns: {
      id: true,
      forMonth: true,
      feedMoney: true,
      medicineMoney: true,
    },
  });
  const repaid = await db.query.ventureMovement.findMany({
    where: { farmId, ventureId: run.id, kind: "reimbursement" },
    columns: {
      id: true,
      forMonth: true,
      movedOn: true,
      reference: true,
      paidBeforeTheBooks: true,
    },
  });
  return [written, repaid] as const;
};

/** Whether any of a Venture's own animals stood here in a month, and so whether what that month cost falls on anybody. */
export const whetherAnyStood = async (db: Database | Tx, farmId: string) => {
  const { history } = await farmCosts(db, farmId);
  const owners = await ownersOverTime(db, farmId);
  const ownedThenBy = await ownedThenByOf(db, farmId);
  return (ventureId: string, month: string): boolean =>
    earlierKeepShares({
      keep: { ventureId, month, amount: 1 },
      history,
      owners,
      ownedThenBy,
    }).length > 0;
};

/** Every month the Venture has run, with what was written of its keep before the books, and how it was paid for. */
export const earlierKeepOf = async (
  db: Pick<Database, "query"> | Tx,
  farmId: string,
  run: Run,
  today: string
) => {
  const [months, repaid] = await kept(db, farmId, run);
  const written = new Map(months.map((one) => [one.forMonth, one]));
  const paidFor = new Map(repaid.map((one) => [one.forMonth, one]));
  return monthsFromTo(run.openedOn.slice(0, 7), today.slice(0, 7)).map(
    (month) => {
      const keep = written.get(month);
      const paid = paidFor.get(month);
      return {
        month,
        feedMoney: keep?.feedMoney ?? 0,
        medicineMoney: keep?.medicineMoney ?? 0,
        paid: paid?.paidBeforeTheBooks
          ? { movedOn: paid.movedOn, reference: paid.reference }
          : null,
        /** Reimbursed in the app: what is added to it now rides on the next month's transfer. */
        reimbursedHere: paid !== undefined && !paid.paidBeforeTheBooks,
      };
    }
  );
};

/** What may be written of a month: one it ran, with animals of its own standing in it, and paid for once it was over. */
const assertMayBe = (
  one: EarlierMonth,
  ran: ReadonlySet<string>,
  today: string,
  reimbursedHere: boolean
) => {
  if (!ran.has(one.month)) {
    throw refuse(
      "The Venture did not run that month",
      "month_before_the_venture",
      one.month
    );
  }
  if (!one.paid) {
    return;
  }
  if (reimbursedHere) {
    throw refuse(
      "That month has been reimbursed already",
      "month_already_reimbursed",
      one.month
    );
  }
  if (one.paid.movedOn > today) {
    throw refuse(
      "That transfer's day has not come",
      "moved_in_the_future",
      one.month
    );
  }
};

/** Writes each month given as it now says, and the transfer that paid for it: both in place, or taken out where the month
 *  comes to nothing. */
export const writeEarlierKeep = async (
  tx: Tx,
  {
    farmId,
    run,
    months,
    recordedBy,
    now,
  }: {
    farmId: string;
    run: Run;
    months: readonly EarlierMonth[];
    recordedBy: string;
    now: Date;
  }
): Promise<void> => {
  const today = farmDayOf(now);
  const ran = new Set(
    monthsFromTo(run.openedOn.slice(0, 7), today.slice(0, 7))
  );
  const [written, repaid] = await kept(tx, farmId, run);
  const anyStood = await whetherAnyStood(tx, farmId);
  for (const one of months) {
    const before = written.find((row) => row.forMonth === one.month);
    const transfer = repaid.find((row) => row.forMonth === one.month);
    const wroteIt = transfer?.paidBeforeTheBooks === true;
    const amountMoney = roundMoney(one.feedMoney + one.medicineMoney);
    if (amountMoney > 0 || one.paid) {
      assertMayBe(one, ran, today, transfer !== undefined && !wroteIt);
    }
    if (amountMoney === 0) {
      if (one.paid) {
        throw refuse(
          "A month paid for came to something",
          "earlier_keep_paid_for_nothing",
          one.month
        );
      }
      if (before) {
        // oxlint-disable-next-line no-await-in-loop -- one month after another, in one transaction
        await tx
          .delete(ventureEarlierKeep)
          .where(eq(ventureEarlierKeep.id, before.id));
      }
    } else {
      if (!anyStood(run.id, one.month)) {
        // Charged to nobody, it would leave the account and stand in nothing's cost.
        throw refuse(
          "None of the Venture's animals stood here that month",
          "no_animal_stood_that_month",
          one.month
        );
      }
      const says = {
        feedMoney: one.feedMoney,
        medicineMoney: one.medicineMoney,
      };
      // oxlint-disable-next-line no-await-in-loop -- as above
      await (before
        ? tx
            .update(ventureEarlierKeep)
            .set(says)
            .where(eq(ventureEarlierKeep.id, before.id))
        : tx.insert(ventureEarlierKeep).values({
            id: uuidv7(now),
            farmId,
            ventureId: run.id,
            forMonth: one.month,
            ...says,
            recordedBy,
            createdAt: now,
          }));
    }
    if (one.paid) {
      const moved = { ...one.paid, amountMoney };
      // oxlint-disable-next-line no-await-in-loop -- as above
      await (transfer
        ? tx
            .update(ventureMovement)
            .set(moved)
            .where(eq(ventureMovement.id, transfer.id))
        : tx.insert(ventureMovement).values({
            id: uuidv7(now),
            farmId,
            ventureId: run.id,
            kind: "reimbursement",
            forMonth: one.month,
            carried: [],
            paidBeforeTheBooks: true,
            ...moved,
            recordedBy,
            createdAt: now,
          }));
    } else if (transfer && wroteIt) {
      // oxlint-disable-next-line no-await-in-loop -- as above
      await tx
        .delete(ventureMovement)
        .where(eq(ventureMovement.id, transfer.id));
    }
  }
};
