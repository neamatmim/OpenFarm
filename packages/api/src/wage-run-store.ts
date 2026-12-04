import type { Database } from "@OpenFarm/db";
import { uuidv7 as newId } from "@OpenFarm/db/ids";
import type { RoleName } from "@OpenFarm/db/schema/farm";
import { ACTIVE_ROLE } from "@OpenFarm/db/schema/farm";
import type { SIDES } from "@OpenFarm/db/schema/herd";
import {
  farmDayOf,
  monthBefore,
  monthsEndingIn,
  wageRunOf,
} from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import { attendanceInMonth } from "./attendance-store";
import { audited } from "./audit";
import type { Context } from "./context";
import { lockTheFarm } from "./farm-lock";
import {
  bookEnteredByHand,
  categoryForEntered,
  enteredOn,
  readEntered,
} from "./money-by-hand-store";
import { wagesCategoryOf } from "./money-store";
import { openDrawsOf, wholeWagesOf } from "./wage-draw-store";
import { seenWhenDone } from "./writes-seen";

type Db = Pick<Database, "query">;

/** Who pays a month's wages, on which farm. */
type Paying = Context & {
  farm: NonNullable<Context["farm"]>;
  actor: NonNullable<Context["actor"]>;
};

/** How far back the people a wage may name are looked for: a year — somebody unpaid for longer has left. */
const PEOPLE_LOOKED_BACK = 13;

/**
 * A month's wages as the farm would pay them (`wageRunOf`): every Wage Earner at what the month's Attendance comes to, and
 * everybody else paid a wage for the month before, at that wage whole — what they were paid and the draws it took — with what payday takes off their draws still owed, and whether
 * this month's is entered already.
 */
export const wageRunFor = async (
  db: Db,
  farmId: string,
  month: string,
  now: Date
) => {
  const before = monthBefore(month);
  const wages = await db.query.moneyEvent.findMany({
    where: {
      farmId,
      wageMonth: { in: [before, month] },
      counterpartyId: { isNotNull: true },
    },
    columns: {
      id: true,
      amountMoney: true,
      wageMonth: true,
      counterpartyId: true,
      side: true,
    },
    with: { counterparty: { columns: { name: true } } },
  });
  const lastMonth = wages.filter((one) => one.wageMonth === before);
  const [whole, open, earners, listed] = await Promise.all([
    wholeWagesOf(db, lastMonth),
    openDrawsOf(db, farmId),
    attendanceInMonth(db, farmId, month, now),
    db.query.wageEarner.findMany({
      where: { farmId },
      columns: { counterpartyId: true },
    }),
  ]);
  // Somebody on the list is offered by it alone: one who left before the month is offered nothing.
  const isListed = new Set(listed.map((one) => one.counterpartyId));
  const sideBefore = new Map(
    lastMonth.map((one) => [one.counterpartyId, one.side])
  );
  return {
    month,
    rows: wageRunOf({
      lastMonth: [
        ...earners.map((one) => ({
          personId: one.counterpartyId,
          name: one.name,
          wageMoney: one.wageMoney,
          side: one.side ?? sideBefore.get(one.counterpartyId) ?? null,
          attendance: {
            paidBy: one.paidBy,
            daysWorked: one.daysWorked,
            daysNotWorked: one.daysNotWorked,
            cutMoney: one.cutMoney,
            unmarked: one.unmarked,
          },
        })),
        ...lastMonth.flatMap((one) =>
          one.counterpartyId &&
          one.counterparty &&
          !isListed.has(one.counterpartyId)
            ? [
                {
                  personId: one.counterpartyId,
                  name: one.counterparty.name,
                  wageMoney: whole.get(one.id) ?? one.amountMoney,
                  side: one.side,
                },
              ]
            : []
        ),
      ],
      openDraws: open.map((one) => ({
        personId: one.counterpartyId,
        openMoney: one.openMoney,
      })),
      paidThisMonth: wages.flatMap((one) =>
        one.wageMonth === month && one.counterpartyId
          ? [one.counterpartyId]
          : []
      ),
    }),
  };
};

/**
 * A month's wages, ticked and saved together, in one transaction: all of them or none. Each is a wage of its own —
 * its own Money Event and Audit Event, one a person a month, taking the person's draws, waiting for the Owner over the
 * Approval Threshold — exactly as a wage entered alone (`bookEnteredByHand`). Paid in cash, out of the writer's hand
 * or the one the Owner names.
 */
export const payWages = (
  context: Paying,
  role: RoleName,
  input: {
    month: string;
    occurredOn: string;
    paymentMethod: "cash";
    heldBy?: string;
    wages: readonly {
      personId: string;
      amountMoney: number;
      side?: (typeof SIDES)[number];
    }[];
  },
  now: Date
): Promise<{ ids: string[] }> =>
  seenWhenDone(
    context.db.transaction(async (tx) => {
      const farmId = context.farm.id;
      // The Farm first, as every write of its money takes it (`lockTheFarm`).
      await lockTheFarm(tx, farmId);
      const occurredAt = enteredOn(input.occurredOn, now);
      const wagesId = await wagesCategoryOf(tx, farmId);
      if (!wagesId) {
        throw new ORPCError("NOT_FOUND", { message: "The farm has no Wages" });
      }
      const category = await categoryForEntered(tx, farmId, wagesId, {
        wageMonth: input.month,
        alreadyUnderIt: false,
      });
      const ids: string[] = [];
      for (const wage of input.wages) {
        // One wage after another: each takes its own person's draws behind the Farm's lock, a handful a month.
        // oxlint-disable-next-line no-await-in-loop
        const person = await tx.query.counterparty.findFirst({
          where: { id: wage.personId, farmId },
          columns: { id: true },
        });
        if (!person) {
          throw new ORPCError("NOT_FOUND", { message: "No such person" });
        }
        const id = newId(now);
        // oxlint-disable-next-line no-await-in-loop
        await bookEnteredByHand(
          tx,
          { ...context, role },
          {
            id,
            category,
            occurredAt,
            counterpartyId: person.id,
            amountMoney: wage.amountMoney,
            paymentMethod: input.paymentMethod,
            ...(input.heldBy === undefined ? {} : { heldBy: input.heldBy }),
            note: null,
            wageMonth: input.month,
            side: wage.side ?? null,
            now,
          }
        );
        // oxlint-disable-next-line no-await-in-loop
        await audited(context).recordEvent(tx, {
          entity: "money_event",
          entityId: id,
          action: "create",
          after: (read) => readEntered(read, farmId, id),
        });
        ids.push(id);
      }
      return { ids };
    })
  );

/**
 * Whom a wage may name: everybody the farm has paid a wage in the last year, and its own people — the Manager and the
 * Barn Staff by their names — so the person is chosen, and a new spelling of somebody already paid is a choice rather
 * than an accident. Each name once, in the reader's alphabet order.
 */
export const wagePeople = async (
  db: Db,
  farmId: string,
  now: Date
): Promise<string[]> => {
  const [since = ""] = monthsEndingIn(farmDayOf(now), PEOPLE_LOOKED_BACK);
  const [paid, people] = await Promise.all([
    db.query.moneyEvent.findMany({
      where: {
        farmId,
        wageMonth: { gte: since },
        counterpartyId: { isNotNull: true },
      },
      columns: { counterpartyId: true },
      with: { counterparty: { columns: { name: true } } },
    }),
    db.query.roleAssignment.findMany({
      where: { farmId, role: { in: ["manager", "staff"] }, ...ACTIVE_ROLE },
      columns: { userId: true },
      with: { user: { columns: { name: true } } },
    }),
  ]);
  const names = new Set<string>();
  for (const one of paid) {
    if (one.counterparty) {
      names.add(one.counterparty.name);
    }
  }
  for (const one of people) {
    const name = one.user?.name.trim() ?? "";
    if (name !== "") {
      names.add(name);
    }
  }
  return [...names].toSorted((a, b) => a.localeCompare(b));
};
