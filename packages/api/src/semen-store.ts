import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import type { PaymentMethod } from "@OpenFarm/db/schema/money";
import { strawMovement } from "@OpenFarm/db/schema/semen";
import type { CalendarDays, CalendarKind } from "@OpenFarm/domain";
import {
  calendarOf,
  farmDayOf,
  semenResults,
  strawNamed,
  strawsLeft,
} from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import { audited } from "./audit";
import type { Context } from "./context";
import { counterpartyNamed } from "./counterparty-store";
import { lockTheFarm } from "./farm-lock";
import { isOnTheFarm } from "./instances-store";
import {
  bookEnteredByHand,
  enteredOn,
  readEntered,
} from "./money-by-hand-store";
import { categoryFor } from "./money-store";
import { saveOnce } from "./saved-once";
import { seenWhenDone } from "./writes-seen";

// **Semen** and the **Breeding Calendar** (the Owner, 2026-12-04; ADR 0049): the straws the farm keeps, what came of each, and
// each cow's next days.

type Db = Pick<Database, "query">;

type Keeping = Context & {
  farm: NonNullable<Context["farm"]>;
  actor: NonNullable<Context["actor"]>;
  roles: readonly string[];
  roleUsed: NonNullable<Context["roleUsed"]>;
};

/** Every Semen on the list with the straws left of it, what came of it, and its own history, those retired last. */
export const semenOf = async (db: Db, farmId: string) => {
  const rows = await db.query.semen.findMany({
    where: { farmId },
    columns: {
      id: true,
      code: true,
      codeKey: true,
      about: true,
      keepAtLeast: true,
      retiredAt: true,
    },
    with: {
      movements: {
        columns: {
          id: true,
          kind: true,
          straws: true,
          movedOn: true,
          priceMoney: true,
          note: true,
          recordedAt: true,
        },
        orderBy: { movedOn: "desc", id: "desc" },
      },
    },
  });
  const cows = await db.query.animal.findMany({
    where: { farmId, sex: "female", services: { method: "ai" } },
    columns: { id: true },
    with: {
      services: {
        columns: {
          id: true,
          animalId: true,
          servedAt: true,
          method: true,
          sireStraw: true,
        },
      },
      pregnancyChecks: {
        columns: { id: true, serviceId: true, result: true, checkedAt: true },
      },
      calvings: {
        columns: { calvedAt: true, serviceId: true, lactationNumber: true },
      },
    },
  });
  const keys = rows.map((one) => one.codeKey);
  const herd = cows.map((cow) => ({
    id: cow.id,
    services: cow.services.map((one) => ({
      id: one.id,
      animalId: one.animalId,
      servedAt: one.servedAt,
      strawKey: one.sireStraw ? strawNamed(one.sireStraw, keys) : null,
    })),
    checks: cow.pregnancyChecks,
    calvings: cow.calvings,
  }));
  const results = semenResults(herd);
  const given = new Map<string, Date[]>();
  for (const one of herd.flatMap((cow) => cow.services)) {
    if (one.strawKey !== null) {
      given.set(one.strawKey, [
        ...(given.get(one.strawKey) ?? []),
        one.servedAt,
      ]);
    }
  }
  return rows
    .map(({ codeKey, movements, ...one }) => {
      const left = strawsLeft(movements, given.get(codeKey) ?? []);
      return {
        ...one,
        left,
        low:
          one.retiredAt === null &&
          one.keepAtLeast !== null &&
          left < one.keepAtLeast,
        results: results.get(codeKey) ?? { attempts: 0, answered: 0, took: 0 },
        movements: movements.map(({ recordedAt: _at, ...each }) => each),
      };
    })
    .toSorted(
      (a, b) =>
        Number(a.retiredAt !== null) - Number(b.retiredAt !== null) ||
        a.code.localeCompare(b.code)
    );
};

/** The straws to be given from: what a Service's straw box offers. */
export const strawsToGive = async (db: Db, farmId: string) => {
  const all = await semenOf(db, farmId);
  return all
    .filter((one) => one.retiredAt === null && one.left > 0)
    .map(({ code, about, left }) => ({ code, about, left }));
};

/** Straws bought, lost or counted, as the form says it. */
export interface StrawsSaid {
  semenId: string;
  kind: "bought" | "lost" | "counted";
  straws: number;
  movedOn: string;
  note?: string | undefined;
  /** For straws bought and paid for there and then: from whom, how much and how. */
  paid?:
    | {
        seller: { name: string };
        priceMoney: number;
        paymentMethod: PaymentMethod;
        farmAccountId?: string | undefined;
        reference?: string | undefined;
        heldBy?: string | undefined;
      }
    | undefined;
}

/** Writes straws bought, lost or counted, with the money they were paid by, once however often the form arrives. */
export const moveStraws = (
  context: Keeping,
  { key, ...input }: StrawsSaid & { key: string | undefined }
) => {
  const now = context.clock.now();
  const farmId = context.farm.id;
  const id = uuidv7(now);
  return saveOnce(
    context,
    { key, entity: "straw_movement", id, said: input },
    (claim) =>
      seenWhenDone(
        context.db.transaction(async (tx) => {
          await lockTheFarm(tx, farmId);
          await claim(tx);
          const its = await tx.query.semen.findFirst({
            where: { id: input.semenId, farmId },
            columns: { code: true },
          });
          if (!its) {
            throw new ORPCError("NOT_FOUND", { message: "No such semen" });
          }
          if (input.movedOn > farmDayOf(now)) {
            throw new ORPCError("BAD_REQUEST", {
              message: "That day has not come yet",
              data: { refusal: "moved_in_the_future" },
            });
          }
          let moneyEventId: string | null = null;
          if (input.paid) {
            const { seller, priceMoney, ...how } = input.paid;
            moneyEventId = uuidv7(now);
            await bookEnteredByHand(
              tx,
              { ...context, role: context.roleUsed },
              {
                id: moneyEventId,
                category: {
                  id: await categoryFor(tx, farmId, "breeding_costs", now),
                  direction: "out",
                },
                occurredAt: enteredOn(input.movedOn, now),
                counterpartyId: await counterpartyNamed(
                  tx,
                  farmId,
                  seller,
                  now
                ),
                amountMoney: priceMoney,
                paymentMethod: how.paymentMethod,
                ...(how.farmAccountId
                  ? { farmAccountId: how.farmAccountId }
                  : {}),
                ...(how.reference ? { reference: how.reference } : {}),
                ...(how.heldBy ? { heldBy: how.heldBy } : {}),
                note: `${its.code} × ${input.straws}`,
                wageMonth: null,
                side: "dairy",
                now,
              }
            );
            await audited(context).recordEvent(tx, {
              entity: "money_event",
              entityId: moneyEventId,
              action: "create",
              after: await readEntered(tx, farmId, moneyEventId),
            });
          }
          const row = {
            id,
            farmId,
            semenId: input.semenId,
            kind: input.kind,
            straws: input.straws,
            movedOn: input.movedOn,
            priceMoney: input.paid?.priceMoney ?? null,
            moneyEventId,
            note: input.note ?? null,
            recordedBy: context.actor.id,
            recordedByRole: context.roleUsed,
            recordedAt: now,
          };
          await tx.insert(strawMovement).values(row);
          await audited(context).recordEvent(tx, {
            entity: "straw_movement",
            entityId: id,
            action: "create",
            after: row,
          });
        })
      )
  );
};

/** Everything that falls between two farm days for the cows and heifers on the farm, the day first and then by tag. */
export const breedingCalendar = async (
  db: Db,
  farm: CalendarDays & { id: string },
  stretch: { from: string; to: string }
): Promise<
  { day: string; kind: CalendarKind; tagNumber: string; penName: string }[]
> => {
  const rows = await db.query.animal.findMany({
    where: { farmId: farm.id, sex: "female", side: "dairy" },
    columns: {
      id: true,
      tagNumber: true,
      state: true,
      birthDate: true,
      expectedCalvingAt: true,
      lactationStartedAt: true,
    },
    with: {
      pen: { columns: { name: true } },
      breed: { columns: { deshi: true } },
      services: { columns: { id: true, servedAt: true } },
      pregnancyChecks: {
        columns: { serviceId: true, result: true, checkedAt: true },
      },
      calvings: { columns: { calvedAt: true } },
      observations: {
        where: { saw: "heat", withdrawnAt: { isNull: true } },
        columns: { seenAt: true },
      },
    },
  });
  return rows
    .filter(isOnTheFarm)
    .flatMap((her) =>
      calendarOf(
        {
          id: her.id,
          state: her.state,
          bornAt: her.birthDate,
          deshi: her.breed?.deshi ?? false,
          expectedCalvingAt: her.expectedCalvingAt,
          lastCalvedAt: her.lactationStartedAt,
          calvedAt: her.calvings.map((one) => one.calvedAt),
          heats: her.observations.map((one) => one.seenAt),
          services: her.services,
          checks: her.pregnancyChecks,
        },
        farm,
        stretch
      ).map((one) => ({
        ...one,
        tagNumber: her.tagNumber,
        penName: her.pen.name,
      }))
    )
    .toSorted(
      (a, b) =>
        a.day.localeCompare(b.day) || a.tagNumber.localeCompare(b.tagNumber)
    );
};
