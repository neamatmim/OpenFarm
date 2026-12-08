import { isDeepStrictEqual } from "node:util";

import { uuidv7 } from "@OpenFarm/db/ids";
import { eq } from "@OpenFarm/db/operators";
import { sopDefinition, sopVersion } from "@OpenFarm/db/schema/sop";
import type { DirectKind, SopContent } from "@OpenFarm/domain";
import {
  OPEN_INSTANCE_STATES,
  addDays,
  directContent,
  farmDayOf,
  startOfFarmDay,
} from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import { audited } from "./audit";
import type { Recorder } from "./completion-store";
import { feedingTargetForPen } from "./feed-store";
import { requirePen } from "./herd-store";
import { raiseDueInstances } from "./instances-store";
import { refuse } from "./refuse";
import { contentOf } from "./sop-content";
import type { LateAnswer } from "./written-up-late-store";
import { writeItThrough } from "./written-up-late-store";

// Direct Entry (the Owner, 2026-12-06): what the farm fed, written without the Playbook. Each piece is raised of the
// farm's Direct Procedure for it and written through at once, as work written up late is, so the store, the costs, the
// corrections and the trail meet it as any other work.

const DAY_MS = 24 * 60 * 60 * 1000;
const HALF_DAY_MS = 12 * 60 * 60 * 1000;

/** How many days one look or one send covers: a month and a little, as work written up late. */
export const DIRECT_DAYS_AT_ONCE = 62;

type Db = Pick<Tx, "query">;

/** Who writes directly: one who may record on this farm, and how far back they may. */
export type DirectWriter = Recorder & {
  farm: { id: string; managerCorrectionDays: number };
  roles: string[];
  actor: { id: string };
};

/** The farm days from the first to the last, each once. */
export const daysFrom = (from: string, to: string): string[] => {
  const days: string[] = [];
  for (
    let at = startOfFarmDay(from).getTime();
    at <= startOfFarmDay(to).getTime();
    at += DAY_MS
  ) {
    days.push(farmDayOf(new Date(at + HALF_DAY_MS)));
  }
  return days;
};

/** When a day's direct entry is said to have been done: its noon, or now on a morning not yet past it. */
export const directDueAt = (day: string, now: Date): Date =>
  new Date(
    Math.min(startOfFarmDay(day).getTime() + HALF_DAY_MS, now.getTime())
  );

/**
 * The farm's Direct Procedure of a kind, made the first time it is needed, and published afresh where what it says has
 * moved on since: one of each kind on a farm, two forms at once making it once.
 */
export const directProcedureOf = async (
  tx: Tx,
  context: DirectWriter,
  kind: DirectKind,
  now: Date,
  /** What it says where the farm's own Pens shape it — a weaned calf walked into any of them; the standard's otherwise. */
  content: SopContent = directContent(kind)
): Promise<{
  definitionId: string;
  versionId: string;
  content: SopContent;
}> => {
  const find = () =>
    tx.query.sopDefinition.findFirst({
      where: { farmId: context.farm.id, directKind: kind },
      columns: { id: true },
      with: {
        currentVersion: { columns: { id: true, number: true, content: true } },
      },
    });
  let found = await find();
  if (!found) {
    const made = await tx
      .insert(sopDefinition)
      .values({
        id: uuidv7(now),
        farmId: context.farm.id,
        directKind: kind,
        createdBy: context.actor.id,
        createdAt: now,
      })
      .onConflictDoNothing()
      .returning({ id: sopDefinition.id });
    found = await find();
    if (made.length > 0 && found) {
      await audited(context).recordEvent(tx, {
        entity: "sop",
        entityId: found.id,
        action: "create",
        after: { directKind: kind, name: content.name },
        reason: "direct entry",
      });
    }
  }
  if (!found) {
    throw new Error(`The farm's ${kind} Direct Procedure was not made`);
  }
  const current = found.currentVersion;
  // Compared as what it says, not as text: the database keeps a Version's keys in an order of its own.
  if (current && isDeepStrictEqual(contentOf(current), content)) {
    return { definitionId: found.id, versionId: current.id, content };
  }
  const versionId = uuidv7(now);
  await tx.insert(sopVersion).values({
    id: versionId,
    farmId: context.farm.id,
    definitionId: found.id,
    number: (current?.number ?? 0) + 1,
    content,
    note: "direct entry",
    publishedBy: context.actor.id,
    publishedByRole: context.roleUsed,
    publishedAt: now,
  });
  await tx
    .update(sopDefinition)
    .set({ currentVersionId: versionId })
    .where(eq(sopDefinition.id, found.id));
  return { definitionId: found.id, versionId, content };
};

/**
 * The earliest one may write directly: any day for the Owner; the Manager as far back as their Correction Window; Barn
 * Staff today and yesterday — what they fed or milked in their own Pens, the paper still in their pocket (the Owner,
 * 2026-12-07).
 */
export const directReachOf = (
  context: {
    roles: readonly string[];
    farm: { managerCorrectionDays: number };
  },
  now: Date
): Date | null => {
  if (context.roles.includes("owner")) {
    return null;
  }
  if (context.roles.includes("manager")) {
    return new Date(
      now.getTime() - context.farm.managerCorrectionDays * DAY_MS
    );
  }
  return startOfFarmDay(addDays(farmDayOf(now), -1));
};

/**
 * Refuses work written directly for a moment not come yet, or older than the writer may reach — the Manager's
 * Correction Window, Barn Staff's yesterday; the Owner's any day.
 */
export const assertMayWriteThen = (
  context: DirectWriter,
  dueAt: Date,
  now: Date
): void => {
  if (dueAt > now) {
    throw refuse("direct_day_not_come", "That day has not come yet");
  }
  const reach = directReachOf(context, now);
  if (reach === null || dueAt >= reach) {
    return;
  }
  if (context.roles.includes("manager")) {
    throw refuse(
      "late_beyond_reach",
      "Work this old is the Owner's to write up",
      { days: context.farm.managerCorrectionDays }
    );
  }
  throw refuse(
    "direct_beyond_staff_reach",
    "Barn Staff write today's and yesterday's; older is the Manager's"
  );
};

/**
 * Raises one piece of work of the farm's Direct Procedure of a kind, when it was done and as of then — so what it is
 * owed is what the farm said then — and writes it through at once. Refused as written already where its cause has
 * raised one before.
 */
export const raiseAndWrite = async (
  tx: Tx,
  context: DirectWriter,
  kind: DirectKind,
  {
    penId,
    dueAt,
    cause,
    writtenAlready,
  }: {
    /** Nothing for work about the whole farm: a count of the store, the medicine, or a hand's cash. */
    penId: string | null;
    dueAt: Date;
    cause: string;
    writtenAlready: Error;
  },
  answers: LateAnswer[],
  now: Date
): Promise<string> => {
  const procedure = await directProcedureOf(tx, context, kind, now);
  const [raised] = await raiseDueInstances(
    tx,
    context.farm.id,
    [
      {
        definitionId: procedure.definitionId,
        versionId: procedure.versionId,
        penId,
        dueAt,
        cause,
        graceMinutes: procedure.content.graceMinutes,
        assignedRole: procedure.content.assignedRole,
        checkerRole: procedure.content.checkerRole,
      },
    ],
    // Raised as of when it was done: the Ration owed is the one the Pen was on then.
    dueAt
  );
  if (!raised) {
    throw writtenAlready;
  }
  const work = await tx.query.sopInstance.findFirst({
    where: { id: raised.id },
    with: { version: { columns: { content: true } } },
  });
  if (!work) {
    throw new ORPCError("NOT_FOUND");
  }
  await writeItThrough(tx, context, work, answers, now, "written directly");
  return work.id;
};

/** Whether a procedure feeds a Pen. */
const feeds = (content: SopContent) =>
  content.steps.some((step) => step.effect?.kind === "feeding");

/** What stands in the way of feeding a Pen written directly on a day: fed already, or the Playbook's feeding open. */
const feedingDayHeld = async (
  db: Db,
  farmId: string,
  penId: string,
  day: string
): Promise<"fed_that_day_already" | "feeding_work_open" | null> => {
  const start = startOfFarmDay(day);
  const end = new Date(start.getTime() + DAY_MS);
  const fed = await db.query.feeding.findFirst({
    where: { farmId, penId, fedAt: { gte: start, lt: end } },
    columns: { id: true },
  });
  if (fed) {
    return "fed_that_day_already";
  }
  const open = await db.query.sopInstance.findMany({
    where: {
      farmId,
      penId,
      dueAt: { gte: start, lt: end },
      state: { in: [...OPEN_INSTANCE_STATES] },
    },
    columns: { id: true },
    with: { version: { columns: { content: true } } },
  });
  return open.some((one) => feeds(contentOf(one.version)))
    ? "feeding_work_open"
    : null;
};

/** What a Pen's Ration owed it on a day, all day: per Feed Item, for the animals that stood there then. */
const owedThatDay = async (db: Db, farmId: string, penId: string, at: Date) => {
  const owed = await feedingTargetForPen(db, farmId, penId, at, 1, at);
  return owed
    ? {
        animals: owed.animals,
        lines: owed.items.map((line) => ({
          feedItemId: line.feedItemId,
          nameBn: line.nameBn,
          nameEn: line.nameEn,
          unit: line.unit,
          targetKg: line.quantity ?? 0,
        })),
      }
    : null;
};

/**
 * A Pen's days, each with what its Ration owed it all day and whether it may be written: fed already, the Playbook's
 * feeding open to be written there, beyond the Manager's reach, or free.
 */
export const feedingDaysOf = async (
  db: Db,
  farmId: string,
  {
    penId,
    from,
    to,
    now,
    reachFrom,
  }: {
    penId: string;
    from: string;
    to: string;
    now: Date;
    reachFrom: Date | null;
  }
) => {
  const days = [];
  for (const day of daysFrom(from, to)) {
    const at = directDueAt(day, now);
    // One day after another: a Pen's history is read as it stood that day.
    // oxlint-disable-next-line no-await-in-loop -- each day asks the Pen as it stood then
    const held = await feedingDayHeld(db, farmId, penId, day);
    // oxlint-disable-next-line no-await-in-loop -- each day asks the Ration in force then
    const owed = await owedThatDay(db, farmId, penId, at);
    days.push({
      day,
      held,
      beyondReach: reachFrom !== null && at < reachFrom,
      animals: owed?.animals ?? 0,
      lines: owed?.lines ?? [],
      onRation: owed !== null,
    });
  }
  return days;
};

/** One day's feed as it was given, per Feed Item. */
export interface DirectFeedingDay {
  day: string;
  lines: { feedItemId: string; givenKg: number }[];
}

/** When one writes: now, with signal; for what a phone held, when it was written there and when the farm heard of it. */
export interface DirectWhen {
  /** When the farm heard of it: what the records are stamped with. */
  now: Date;
  /** When it was written: what how far back it may go is asked of. Now, but for a phone's held entry. */
  doneAt?: Date;
  /** When it was written by the farm's clock, where the phone that held it was found behind: how far back it may go
   *  is asked at both, as every held gate is (`EntryTimes.doneAtByTheFarm`). */
  doneAtByTheFarm?: Date;
}

/** How far back work written directly may go, asked at when it was written and, for a phone found behind, at the farm's
 *  time for it too: a phone's clock is no way past the writer's reach. */
export const assertMayWriteAtBoth = (
  context: DirectWriter,
  dueAt: Date,
  { doneAt, doneAtByTheFarm }: { doneAt: Date; doneAtByTheFarm?: Date }
): void => {
  assertMayWriteThen(context, dueAt, doneAt);
  if (doneAtByTheFarm) {
    assertMayWriteThen(context, dueAt, doneAtByTheFarm);
  }
};

/**
 * Writes what a Pen was fed on one day, all of it or none, without the Playbook, on the transaction it is given: one
 * piece of work raised of the farm's Direct Procedure for feeding, dated at the day's noon, and written through at once.
 * Refused for a day not come yet, one older than the writer may reach, one the Pen was fed already, and one the
 * Playbook's feeding is open on — written there, so the feed is never written twice. Its work, written.
 */
export const writeFeedingDirectOn = async (
  tx: Tx,
  context: DirectWriter,
  penId: string,
  { day, lines }: DirectFeedingDay,
  { now, doneAt = now, doneAtByTheFarm }: DirectWhen
): Promise<string> => {
  // Asked of the day, not its noon: a day still to come is said as now.
  if (day > farmDayOf(doneAt)) {
    throw refuse("direct_day_not_come", "That day has not come yet");
  }
  const dueAt = directDueAt(day, doneAt);
  assertMayWriteAtBoth(context, dueAt, { doneAt, doneAtByTheFarm });
  await requirePen(tx, context.farm.id, penId);
  const held = await feedingDayHeld(tx, context.farm.id, penId, day);
  if (held === "fed_that_day_already") {
    throw refuse(held, "This Pen's feed that day is written already");
  }
  if (held === "feeding_work_open") {
    throw refuse(
      held,
      "The Playbook's feeding is open that day: write it there"
    );
  }
  return await raiseAndWrite(
    tx,
    context,
    "feeding",
    {
      penId,
      dueAt,
      cause: `direct:${penId}:${day}`,
      writtenAlready: refuse(
        "fed_that_day_already",
        "This Pen's feed that day is written already"
      ),
    },
    [{ stepId: "feed", evidence: [true], feeding: lines }],
    now
  );
};
