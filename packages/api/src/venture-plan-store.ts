import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import {
  venturePlan,
  venturePlanLine,
  venturePlanPriceBand,
} from "@OpenFarm/db/schema/venture";
import type { PlanLine, PriceBand } from "@OpenFarm/domain";
import {
  baselineOf,
  buyingAgainstPlan,
  planTotals,
  plannedHeadKg,
  farmDayOf,
  farmDaysApart,
  plannedResult,
} from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import { requireBreed, requireBreedOfTheFarm } from "./breed-store";
import { theirSpend } from "./investor-statement-store";
import { projectionOf } from "./projection-store";
import { boughtFor } from "./venture-bought";
import { theirProgress } from "./venture-herd-store";
import { plansOf, salePriceOf } from "./venture-plan-read";
import type { VentureRow } from "./venture-store";
import { windowInForceOn } from "./venture-store";

/**
 * A Venture's **Venture Plan**, read and written: every version the Owner saved, oldest first, the one in force (the
 * latest) and the one it is measured against (its baseline), each with what it comes to. Never a term of any
 * Agreement, and nobody's but the Owner's.
 */

/** The days a plan's animals are fed: from buying, once it stops gathering capital, to the first day of the window in
 *  force — as its latest Amendment left it, since that is the window the herd is sold in. */
const daysOnFeedOf = (run: { decideBy: string; targetWindowStart: string }) =>
  farmDaysApart(run.decideBy, run.targetWindowStart);

/** A Venture's plan as the Owner reads it: every version, the latest in force, and the baseline, with their totals. */
export const planOf = async (
  db: Pick<Tx, "query">,
  farmId: string,
  run: Pick<
    VentureRow,
    | "id"
    | "decideBy"
    | "targetWindowStart"
    | "targetWindowEnd"
    | "cattleBudgetMoney"
  >,
  /** The day it is read on, which decides the window in force. */
  on: string
) => {
  const [versions, window] = await Promise.all([
    plansOf(db, farmId, run.id),
    windowInForceOn(db, farmId, run, on),
  ]);
  const daysOnFeed = daysOnFeedOf({ ...run, ...window });
  const withTotals = (one: (typeof versions)[number] | undefined) =>
    one
      ? {
          ...one,
          totals: planTotals({
            lines: one.lines,
            cattleBudgetMoney: run.cattleBudgetMoney,
            daysOnFeed,
          }),
        }
      : null;
  const baseline = baselineOf(versions);
  return {
    daysOnFeed,
    versions: versions.map(({ version, madeWhile, madeAt, reason }) => ({
      version,
      madeWhile,
      madeAt,
      reason,
    })),
    latest: withTotals(versions.at(-1)),
    baseline: withTotals(versions.find((one) => one.version === baseline)),
  };
};

/** What a new version of a plan says. */
export interface PlanSaid {
  lines: PlanLine[];
  saleLowMoneyPerKg: number;
  saleHighMoneyPerKg: number;
  /** The weights at sale from which it expects another price a kilo. */
  saleBands: readonly PriceBand[];
  /** The share of its animals it expects not to live to be sold, in per cent. */
  deathsPercent: number;
  reason: string | null;
}

/**
 * Saves a new version of a Venture's plan: while it is Open, as often as the Owner likes; once buying has begun, only
 * with a reason — it is a revision, and the baseline stays the plan made before. Refused once it is settled or called
 * off, when there is nothing left to plan.
 */
export const savePlan = async (
  tx: Tx,
  farmId: string,
  run: Pick<VentureRow, "id" | "state">,
  said: PlanSaid,
  by: { userId: string | null; at: Date }
) => {
  if (run.state === "settled" || run.state === "canceled") {
    throw new ORPCError("BAD_REQUEST", {
      message: "A Venture that has ended has nothing left to plan",
      data: { refusal: "plan_after_the_end" },
    });
  }
  if (run.state !== "open" && !said.reason) {
    throw new ORPCError("BAD_REQUEST", {
      message: "A plan changed after buying began says why",
      data: { refusal: "plan_revision_needs_reason" },
    });
  }
  const last = await tx.query.venturePlan.findFirst({
    where: { farmId, ventureId: run.id },
    orderBy: { version: "desc" },
    columns: { version: true },
    with: { lines: { columns: { breedId: true } } },
  });
  // A line's Breed is one of the farm's; a retired one only where the version before already named it, so a revision
  // keeps the lines it does not change.
  const kept = new Set(last?.lines.map((line) => line.breedId));
  const named = new Set(
    said.lines.flatMap((line) => (line.breedId ? [line.breedId] : []))
  );
  for (const breedId of named) {
    // oxlint-disable-next-line no-await-in-loop -- a handful of Breeds, one plan
    await (kept.has(breedId)
      ? requireBreedOfTheFarm(tx, farmId, breedId)
      : requireBreed(tx, farmId, breedId));
  }
  const planId = uuidv7();
  const version = (last?.version ?? 0) + 1;
  await tx.insert(venturePlan).values({
    id: planId,
    farmId,
    ventureId: run.id,
    version,
    madeWhile: run.state,
    saleLowMoneyPerKg: said.saleLowMoneyPerKg,
    saleHighMoneyPerKg: said.saleHighMoneyPerKg,
    deathsPercent: said.deathsPercent.toFixed(2),
    reason: run.state === "open" ? null : said.reason,
    madeAt: by.at,
    madeBy: by.userId,
  });
  await tx.insert(venturePlanLine).values(
    said.lines.map((line, position) => ({
      id: uuidv7(),
      farmId,
      planId,
      position,
      animals: line.animals,
      fromKg: line.fromKg.toFixed(2),
      toKg: line.toKg.toFixed(2),
      buyMoneyPerKg: line.buyMoneyPerKg,
      dailyGainKg: line.dailyGainKg.toFixed(2),
      breedId: line.breedId,
    }))
  );
  if (said.saleBands.length > 0) {
    await tx.insert(venturePlanPriceBand).values(
      said.saleBands.map((band) => ({
        id: uuidv7(),
        farmId,
        planId,
        fromKg: band.fromKg.toFixed(2),
        lowMoneyPerKg: band.lowMoneyPerKg,
        highMoneyPerKg: band.highMoneyPerKg,
      }))
    );
  }
  return { version };
};

/**
 * A Venture measured against the plan it opened on — its baseline, not the latest revision: what it bought in each
 * band beside what the plan meant to buy there, and anything bought outside every band; what a head weighs today
 * beside what the plan said it would by now; and the money — the cattle the plan costed against what the animals
 * cost, the running budget against what has been spent, and what the plan said it would make against what it is now
 * projected to. Nothing while it has no plan. The Owner's alone.
 */
export const planAgainstActual = async (
  db: Database,
  farmId: string,
  /** The Venture as its row holds it, with when it was opened, which its Settlement is read from. */
  run: VentureRow & { createdAt: Date },
  offeredPercent: number,
  now: Date
) => {
  const plan = await planOf(db, farmId, run, farmDayOf(now));
  const { baseline } = plan;
  if (!baseline) {
    return null;
  }
  const bought = await boughtFor(db, farmId, run.id);
  const buying = buyingAgainstPlan(baseline.lines, bought);
  const [progress, spend, projected] = await Promise.all([
    theirProgress(db, farmId, run, now),
    theirSpend(db, farmId, run),
    projectionOf(db, farmId, run, offeredPercent, now),
  ]);
  const daysSinceBuying = Math.min(
    plan.daysOnFeed,
    farmDaysApart(run.decideBy, farmDayOf(now))
  );
  const plannedRunningMoney = run.targetCapitalMoney - run.cattleBudgetMoney;
  return {
    baselineVersion: baseline.version,
    buying,
    growth: {
      daysSinceBuying: Math.max(0, daysSinceBuying),
      plannedKgToday: plannedHeadKg(baseline.lines, daysSinceBuying),
      /** The average of the standing animals weighed since they came; nothing while none has been. */
      actualKgToday: progress.averageLatestKg,
      weighed: progress.weighedCount,
      plannedKgAtWindow: plannedHeadKg(baseline.lines, plan.daysOnFeed),
    },
    money: {
      plannedCattleMoney: baseline.totals.costMoney,
      boughtMoney: buying.total.costMoney,
      plannedRunningMoney,
      runningSpentMoney: spend.runningSpentMoney,
      planned: plannedResult({
        herd: baseline.lines.map((line, at) => ({
          animals: line.animals,
          kgEach: baseline.totals.lines[at]?.saleKgEach ?? 0,
        })),
        cattleMoney: baseline.totals.costMoney,
        runningBudgetMoney: plannedRunningMoney,
        sale: salePriceOf(baseline),
        deathsPercent: baseline.deathsPercent,
      }),
      /** What it is projected to make now, worked from its plan in force; nothing once it has ended. */
      projected: projected
        ? {
            lowMoney: projected.low.profitMoney,
            highMoney: projected.high.profitMoney,
          }
        : null,
    },
  };
};
