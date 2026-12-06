import type { DirectCount, SopContent } from "@OpenFarm/domain";
import {
  OPEN_INSTANCE_STATES,
  atFarmTime,
  startOfFarmDay,
} from "@OpenFarm/domain";

import type { Tx } from "./audit";
import type { DirectWriter } from "./direct-entry-store";
import { assertMayWriteThen, raiseAndWrite } from "./direct-entry-store";
import { requirePen } from "./herd-store";
import { refuse } from "./refuse";
import { contentOf } from "./sop-content";
import type { LateAnswer } from "./written-up-late-store";

// Direct Entry (the Owner, 2026-12-06): the farm's counts written without the Playbook — the feed store, the medicine,
// each Pen's head and a hand's cash — each at the moment it was counted, as one piece of the farm's Direct Procedure for
// it, so the count is set beside what the farm thought it held then, and wins from then on, as the Playbook's count does.

type Db = Pick<Tx, "query">;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The effect each count writes, as the Playbook's own count of it does. */
const EFFECT_OF: Record<DirectCount, string> = {
  stockCount: "stock_count",
  medicineCount: "medicine_count",
  headCount: "head_count",
  cashCount: "cash_count",
};

/** Whether a procedure counts what this count counts. */
const countsThe = (kind: DirectCount, content: SopContent) =>
  content.steps.some((step) => step.effect?.kind === EFFECT_OF[kind]);

/**
 * The Playbook's count of a kind open on a farm day: whether the farm's is, and which Pens' are, for the head. A count
 * open there is written there, so the day is never counted twice by the one and the other.
 */
const countWorkOpen = async (
  db: Db,
  farmId: string,
  kind: DirectCount,
  day: string
): Promise<{ farm: boolean; penIds: Set<string> }> => {
  const start = startOfFarmDay(day);
  const open = await db.query.sopInstance.findMany({
    where: {
      farmId,
      dueAt: { gte: start, lt: new Date(start.getTime() + DAY_MS) },
      state: { in: [...OPEN_INSTANCE_STATES] },
    },
    columns: { id: true, penId: true },
    with: { version: { columns: { content: true } } },
  });
  const counting = open.filter((one) =>
    countsThe(kind, contentOf(one.version))
  );
  return {
    farm: counting.length > 0,
    penIds: new Set(
      counting.flatMap((one) => (one.penId === null ? [] : [one.penId]))
    ),
  };
};

/** What a count of the store or the medicine counts: every Feed Item or every product the farm keeps, blind. */
const itemsOf = async (db: Db, farmId: string, kind: DirectCount) => {
  if (kind === "stockCount") {
    const items = await db.query.feedItem.findMany({
      where: { farmId, retiredAt: { isNull: true } },
      columns: { id: true, nameBn: true, nameEn: true, unit: true },
      orderBy: { nameBn: "asc", id: "asc" },
    });
    return items;
  }
  if (kind === "medicineCount") {
    const products = await db.query.drugProduct.findMany({
      where: { farmId, retiredAt: { isNull: true } },
      columns: { id: true, nameBn: true, nameEn: true },
      orderBy: { nameBn: "asc", id: "asc" },
    });
    return products.map((one) => ({ ...one, unit: "dose" }));
  }
  return [];
};

/**
 * A count as it may be written directly: when it was counted, whether that has come and is within reach, whether the
 * Playbook's count is open that day — the farm's, or which Pens' — and what is counted. Nothing of what the farm
 * thinks it holds: a count that can see the answer copies it.
 */
export const countLookOf = async (
  db: Db,
  farmId: string,
  {
    kind,
    day,
    time,
    now,
    reachFrom,
  }: {
    kind: DirectCount;
    day: string;
    time: string;
    now: Date;
    reachFrom: Date | null;
  }
) => {
  const countedAt = atFarmTime(day, time);
  const open = await countWorkOpen(db, farmId, kind, day);
  return {
    countedAt,
    notCome: countedAt > now,
    beyondReach: reachFrom !== null && countedAt < reachFrom,
    workOpen: kind !== "headCount" && open.farm,
    openPenIds: [...open.penIds],
    items: await itemsOf(db, farmId, kind),
  };
};

/** One count as it was made: its moment, and what it found. */
export type DirectCountMade = { day: string; time: string } & (
  | {
      kind: "stockCount";
      counts: { feedItemId: string; counted: number; reason?: string }[];
    }
  | {
      kind: "medicineCount";
      medicineCounts: {
        drugProductId: string;
        counted: number;
        reason?: string;
      }[];
    }
  | { kind: "headCount"; penId: string; counted: number }
  | { kind: "cashCount"; counted: number; note?: string }
);

/** What the count's one Step says. */
const answerOf = (made: DirectCountMade): LateAnswer => {
  switch (made.kind) {
    case "stockCount": {
      return { stepId: "count", evidence: [true], counts: made.counts };
    }
    case "medicineCount": {
      return {
        stepId: "count",
        evidence: [true],
        medicineCounts: made.medicineCounts,
      };
    }
    case "headCount": {
      return { stepId: "count", evidence: [made.counted] };
    }
    default: {
      const note = made.note?.trim();
      return {
        stepId: "count",
        evidence: note ? [made.counted, note] : [made.counted],
      };
    }
  }
};

/**
 * Writes one count directly, all of it or none, at the moment it was counted: the store's or the medicine's, every
 * item; a Pen's head; or the cash in the writer's own hand. Refused for a moment not come yet, one older than the
 * Manager's window, a day the Playbook's count of it is open — written there, so the day is never counted twice — and
 * a count made at that moment already.
 */
export const writeCountDirect = async (
  context: DirectWriter,
  made: DirectCountMade,
  now: Date
): Promise<void> => {
  const countedAt = atFarmTime(made.day, made.time);
  if (countedAt > now) {
    throw refuse("count_time_not_come", "That time has not come yet");
  }
  assertMayWriteThen(context, countedAt, now);
  const penId = made.kind === "headCount" ? made.penId : null;
  // Two hands counted at one moment are two counts: the cash's is kept apart by whose hand it is.
  const whose =
    made.kind === "cashCount" ? context.actor.id : (penId ?? "farm");
  await context.db.transaction(async (tx) => {
    if (penId) {
      await requirePen(tx, context.farm.id, penId);
    }
    const open = await countWorkOpen(tx, context.farm.id, made.kind, made.day);
    if (penId ? open.penIds.has(penId) : open.farm) {
      throw refuse(
        "count_work_open",
        "The Playbook's count is open that day: write it there"
      );
    }
    await raiseAndWrite(
      tx,
      context,
      made.kind,
      {
        penId,
        dueAt: countedAt,
        cause: `direct:${made.kind}:${whose}:${countedAt.toISOString()}`,
        writtenAlready: refuse(
          "counted_then_already",
          "This count at that time is written already"
        ),
      },
      [answerOf(made)],
      now
    );
  });
};
