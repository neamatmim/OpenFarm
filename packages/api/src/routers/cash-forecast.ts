import { uuidv7 as newId } from "@OpenFarm/db/ids";
import { and, eq } from "@OpenFarm/db/operators";
import { MONEY_DIRECTIONS } from "@OpenFarm/db/schema/money";
import { plannedMoney } from "@OpenFarm/db/schema/planned-money";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import type { Tx } from "../audit";
import { audited } from "../audit";
import { cashForecast } from "../cash-forecast-store";
import { farmDay } from "../farm-clock";
import { protectedProcedure } from "../index";
import { amountInput } from "../money-inputs";
import { OWNER_ONLY, requireOnly, requirePersonalSession } from "../roles";

/** The farm's own money and what is coming of it: the Owner's alone, as the Cash Position is. */
const owners = protectedProcedure
  .use(requireOnly("owner", OWNER_ONLY))
  .use(requirePersonalSession());

const plannedInput = z.object({
  name: z.string().trim().min(1).max(120),
  direction: z.enum(MONEY_DIRECTIONS),
  amountMoney: amountInput.multipleOf(0.01),
  plannedOn: farmDay,
});

const readPlanned = async (tx: Tx, farmId: string, id: string) =>
  (await tx.query.plannedMoney.findFirst({ where: { id, farmId } })) ?? null;

const noSuchPlan = () =>
  new ORPCError("NOT_FOUND", { message: "Nothing planned by that" });

/** The farthest ahead it is worked out: a quarter. Past that a pace says nothing of a farm whose herd will have changed. */
const MOST_WEEKS = 13;

export const cashForecastRouter = {
  /** The Farm's own money over the weeks ahead, week by week, with what each is made of and what is not counted. */
  get: owners
    .input(z.object({ weeks: z.number().int().min(1).max(MOST_WEEKS) }))
    .handler(({ context, input }) =>
      cashForecast(context.db, context.farm, context.clock.now(), input.weeks)
    ),

  /** Something the Owner knows is coming or going, and no record says yet. */
  plan: owners.input(plannedInput).handler(async ({ context, input }) => {
    const now = context.clock.now();
    const id = newId(now);
    await audited(context).write(
      {
        entity: "planned_money",
        entityId: id,
        action: "create",
        after: (tx) => readPlanned(tx, context.farm.id, id),
      },
      async (tx) => {
        await tx.insert(plannedMoney).values({
          id,
          farmId: context.farm.id,
          ...input,
          recordedBy: context.actor.id,
          recordedAt: now,
        });
      }
    );
    return { id };
  }),

  /** Puts a plan right: another day, another sum. */
  change: owners
    .input(plannedInput.extend({ id: z.string() }))
    .handler(async ({ context, input: { id, ...said } }) => {
      const read = (tx: Tx) => readPlanned(tx, context.farm.id, id);
      await audited(context).write(
        {
          entity: "planned_money",
          entityId: id,
          action: "update",
          before: read,
          after: read,
        },
        async (tx) => {
          const changed = await tx
            .update(plannedMoney)
            .set(said)
            .where(
              and(
                eq(plannedMoney.id, id),
                eq(plannedMoney.farmId, context.farm.id)
              )
            )
            .returning({ id: plannedMoney.id });
          if (changed.length === 0) {
            throw noSuchPlan();
          }
        }
      );
      return { id };
    }),

  /** Takes a plan off: it happened, and is written as what it was, or it will not. */
  drop: owners
    .input(z.object({ id: z.string() }))
    .handler(async ({ context, input }) => {
      await audited(context).write(
        {
          entity: "planned_money",
          entityId: input.id,
          action: "update",
          before: (tx) => readPlanned(tx, context.farm.id, input.id),
          after: null,
        },
        async (tx) => {
          const gone = await tx
            .delete(plannedMoney)
            .where(
              and(
                eq(plannedMoney.id, input.id),
                eq(plannedMoney.farmId, context.farm.id)
              )
            )
            .returning({ id: plannedMoney.id });
          if (gone.length === 0) {
            throw noSuchPlan();
          }
        }
      );
      return { id: input.id };
    }),
};
