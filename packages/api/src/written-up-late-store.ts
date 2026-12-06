import { uuidv7 } from "@OpenFarm/db/ids";
import type { SopContent } from "@OpenFarm/domain";
import {
  appliesToAnimal,
  maySignOff,
  OPEN_INSTANCE_STATES,
  sessionsPerDayOf,
  startOfFarmDay,
} from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import { audited } from "./audit";
import type { Recorder } from "./completion-store";
import { recordHeld } from "./entries/entry";
import type { StepCompletionInput } from "./entries/step-completion";
import { stepCompletionEntry } from "./entries/step-completion";
import { feedingTargetForPen } from "./feed-store";
import { isOnTheFarm } from "./instances-store";
import { refuse } from "./refuse";
import { contentOf } from "./sop-content";
import { readWork, requireTransition } from "./work-transitions";

// Work written up late (the Owner, 2026-12-06): what the paper says was done on days nobody wrote it in the app — a Pen's
// feeds for a week, a month's milkings, a Campaign's doses — written by the Owner or the Manager in one sitting, each
// piece dated when it fell due, so its feed is charged to the animals that stood there then, its month is the month it
// was done in, and the store's Friday count meets it as feed given rather than lost.

/** The effects work written up late may carry: the feed, the milk, the doses, and what goes with them. */
const LATE_EFFECTS: ReadonlySet<string> = new Set([
  "feeding",
  "milk_record",
  "bulk_total",
  "treatment",
  "lot_number",
]);

/** What a Step may ask and still be answered from the paper: a photo or a moment cannot. */
const LATE_EVIDENCE: ReadonlySet<string> = new Set([
  "tick",
  "number",
  "choice",
  "note",
]);

/** How many days of work one look covers: a month and a little, the most anybody writes up at once. */
export const LATE_DAYS_AT_ONCE = 62;

/** Why work of this procedure cannot be written up late, or nothing where it can. */
export const whyNotLate = (
  content: SopContent
): "late_needs_a_photo" | "late_not_for_this_work" | null => {
  for (const step of content.steps) {
    if (step.effect && !LATE_EFFECTS.has(step.effect.kind)) {
      return "late_not_for_this_work";
    }
    for (const evidence of step.evidence) {
      if (evidence.required && !LATE_EVIDENCE.has(evidence.type)) {
        return evidence.type === "photo"
          ? "late_needs_a_photo"
          : "late_not_for_this_work";
      }
    }
  }
  return null;
};

type Db = Pick<Tx, "query">;

/**
 * The animals a piece of work owed its per-animal Steps when it fell due: the one it is about, or those that stood in its
 * Pen then and had not left the farm — wherever they are now — of the side it is for, and of its states where nothing
 * about them has changed since. One whose state has changed since is offered, and the paper says.
 */
export const owedThen = async (
  db: Db,
  farmId: string,
  work: { penId: string | null; animalId: string | null; dueAt: Date },
  content: SopContent
): Promise<{ id: string; tagNumber: string }[]> => {
  if (!content.steps.some((step) => step.repeatPerAnimal)) {
    return [];
  }
  if (work.animalId) {
    const her = await db.query.animal.findFirst({
      where: { farmId, id: work.animalId },
      columns: { id: true, tagNumber: true },
    });
    return her ? [her] : [];
  }
  if (!work.penId) {
    return [];
  }
  const into = await db.query.animalMove.findMany({
    where: { farmId, toPenId: work.penId, movedAt: { lte: work.dueAt } },
    columns: { animalId: true },
  });
  const ids = [...new Set(into.map((one) => one.animalId))];
  if (ids.length === 0) {
    return [];
  }
  const rows = await db.query.animal.findMany({
    where: { farmId, id: { in: ids } },
    columns: {
      id: true,
      tagNumber: true,
      side: true,
      state: true,
      sex: true,
      stateChangedAt: true,
    },
    with: {
      moves: {
        where: { movedAt: { lte: work.dueAt } },
        columns: { toPenId: true },
        orderBy: { movedAt: "desc", id: "desc" },
        limit: 1,
      },
    },
    orderBy: { tagNumber: "asc" },
  });
  const due = work.dueAt.getTime();
  return rows
    .filter((row) => {
      const stoodThere = row.moves[0]?.toPenId === work.penId;
      const stillHere = isOnTheFarm(row) || row.stateChangedAt.getTime() > due;
      const unchanged = row.stateChangedAt.getTime() <= due;
      const applies = unchanged
        ? appliesToAnimal(content.appliesTo, row)
        : appliesToAnimal(
            content.appliesTo && { ...content.appliesTo, states: undefined },
            row
          );
      return stoodThere && stillHere && applies;
    })
    .map((row) => ({ id: row.id, tagNumber: row.tagNumber }));
};

/** The feed a Pen's work owed it when it fell due, per Feed Item, on the Ration it was raised on. */
const feedOwed = async (
  db: Db,
  farmId: string,
  work: { penId: string | null; createdAt: Date; dueAt: Date },
  content: SopContent
) => {
  if (
    !work.penId ||
    !content.steps.some((step) => step.effect?.kind === "feeding")
  ) {
    return null;
  }
  const owed = await feedingTargetForPen(
    db,
    farmId,
    work.penId,
    work.createdAt,
    sessionsPerDayOf(content),
    work.dueAt
  );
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
    : { animals: 0, lines: [] };
};

/** One look at the work still open in a Pen, or on the whole farm, over some days: by procedure, with what each owed. */
export const lateWorkOf = async (
  db: Db,
  farmId: string,
  {
    penId,
    from,
    to,
    now,
    reachFrom,
  }: {
    penId: string | null;
    /** Farm days, the first and the last. */
    from: string;
    to: string;
    now: Date;
    /** The earliest it may be written up by whoever asks: the Manager's window; nothing for the Owner. */
    reachFrom: Date | null;
  }
) => {
  const start = startOfFarmDay(from);
  const end = new Date(
    Math.min(
      startOfFarmDay(to).getTime() + 24 * 60 * 60 * 1000,
      now.getTime() + 1
    )
  );
  const inRange = {
    farmId,
    dueAt: { gte: start, lt: end },
    ...(penId ? { penId } : {}),
  };
  const open = await db.query.sopInstance.findMany({
    where: { ...inRange, state: { in: [...OPEN_INSTANCE_STATES] } },
    columns: {
      id: true,
      versionId: true,
      penId: true,
      animalId: true,
      dueAt: true,
      createdAt: true,
    },
    with: {
      version: { columns: { id: true, content: true } },
      completions: { columns: { stepId: true, animalId: true } },
      animal: { columns: { tagNumber: true } },
      pen: {
        columns: { name: true },
        with: { shed: { columns: { name: true } } },
      },
    },
    orderBy: { dueAt: "asc", id: "asc" },
  });
  const closed = await db.query.sopInstance.findMany({
    where: {
      ...inRange,
      state: { in: ["completed", "approved", "missed", "called_off"] },
    },
    columns: { state: true },
  });
  const groups = new Map<
    string,
    {
      versionId: string;
      content: SopContent;
      whyNot: ReturnType<typeof whyNotLate>;
      work: typeof open;
    }
  >();
  for (const one of open) {
    const content = contentOf(one.version);
    const group = groups.get(one.versionId) ?? {
      versionId: one.versionId,
      content,
      whyNot: whyNotLate(content),
      work: [],
    };
    group.work.push(one);
    groups.set(one.versionId, group);
  }
  const said = [];
  for (const group of groups.values()) {
    const work = [];
    const owedOf = async (one: (typeof group.work)[number]) =>
      group.whyNot
        ? { owed: [], feed: null }
        : {
            owed: await owedThen(db, farmId, one, group.content),
            feed: await feedOwed(db, farmId, one, group.content),
          };
    for (const one of group.work) {
      // One after another: a look is a few dozen pieces of work, and a Pen's history is read for each.
      // oxlint-disable-next-line no-await-in-loop -- each asks the Pen as it stood when that piece fell due
      const { owed, feed } = await owedOf(one);
      work.push({
        id: one.id,
        dueAt: one.dueAt,
        animalTag: one.animal?.tagNumber ?? null,
        pen: one.pen
          ? { name: one.pen.name, shed: one.pen.shed?.name ?? null }
          : null,
        /** Steps already written of it, by whoever began it. */
        done: one.completions,
        owed,
        feed,
        /** Older than whoever asks may write up: the Manager's window. */
        beyondReach: reachFrom !== null && one.dueAt < reachFrom,
      });
    }
    said.push({
      versionId: group.versionId,
      name: group.content.name,
      steps: group.content.steps.map((step) => ({
        id: step.id,
        text: step.text,
        repeatPerAnimal: step.repeatPerAnimal,
        evidence: step.evidence,
        skipReasons: step.skipReasons,
        effect: step.effect?.kind ?? null,
      })),
      whyNot: group.whyNot,
      work,
    });
  }
  return {
    groups: said,
    finished: closed.filter(
      (one) => one.state === "completed" || one.state === "approved"
    ).length,
    missed: closed.filter(
      (one) => one.state === "missed" || one.state === "called_off"
    ).length,
  };
};

/** One piece of work as the paper says it: each Step's answer, and each animal's on a per-animal Step. */
export type LateAnswer = Omit<StepCompletionInput, "instanceId" | "photoSlots">;

/** Who writes work through: one who may record it, on this farm, with their roles. */
type Writer = Recorder & {
  farm: { id: string };
  roles: string[];
  actor: { id: string };
};

/** One open piece of work as it is written through. */
interface OpenWork {
  id: string;
  penId: string | null;
  animalId: string | null;
  dueAt: Date;
  checkerRole: string | null;
  claimedBy: string | null;
  assignedTo: string | null;
  version: { content: unknown };
}

/**
 * Writes one open piece of work through on the transaction it is given: each Step dated when the work fell due,
 * everything it owed answered — each Step once, and each per-animal Step for every animal that stood there then — then
 * finished then, and signed off by whoever wrote it where they may sign it off. Work written up late and work written
 * directly are both written so.
 */
export const writeItThrough = async (
  tx: Tx,
  context: Writer,
  work: OpenWork,
  answers: LateAnswer[],
  now: Date,
  reason: string
): Promise<void> => {
  const content = contentOf(work.version);
  for (const answer of answers) {
    // oxlint-disable-next-line no-await-in-loop -- one Step after another, on the work's own transaction
    await recordHeld(
      tx,
      context,
      stepCompletionEntry,
      { ...answer, instanceId: work.id },
      {
        recordedAt: work.dueAt,
        receivedAt: now,
        id: uuidv7(now),
        eventId: uuidv7(now),
        writtenUpLate: true,
      }
    );
  }
  // Everything it owed, answered: each Step once, and each per-animal Step for every animal that stood there then.
  const owed = await owedThen(tx, context.farm.id, work, content);
  const written = await tx.query.stepCompletion.findMany({
    where: { farmId: context.farm.id, instanceId: work.id },
    columns: { stepId: true, animalId: true },
  });
  const outstanding = content.steps.flatMap((step) => {
    const mine = written.filter((one) => one.stepId === step.id);
    if (!step.repeatPerAnimal) {
      return mine.length === 0 ? [step.id] : [];
    }
    const covered = new Set(mine.map((one) => one.animalId));
    return owed
      .filter((beast) => !covered.has(beast.id))
      .map((beast) => `${step.id}: ${beast.tagNumber}`);
  });
  if (outstanding.length > 0) {
    throw refuse("late_work_incomplete", "Not all of it is answered", {
      outstanding,
    });
  }
  const trail = audited(context);
  const asItStands = await readWork(tx, work.id);
  const started = await tx.query.sopInstance.findFirst({
    where: { id: work.id },
    columns: { id: true, state: true },
  });
  if (!started) {
    throw new ORPCError("NOT_FOUND");
  }
  await requireTransition(tx, started, "finish", {
    set: { completedAt: work.dueAt },
  });
  const mayCheck =
    work.checkerRole !== null &&
    (context.roles.includes(work.checkerRole) ||
      context.roles.includes("owner")) &&
    maySignOff(work, { id: context.actor.id, roles: context.roles });
  if (mayCheck) {
    await requireTransition(tx, { id: work.id, state: "completed" }, "approve");
  }
  await trail.recordEvent(
    tx,
    {
      entity: "sop_instance",
      entityId: work.id,
      action: "update",
      reason,
      recordedAt: work.dueAt,
    },
    {
      before: asItStands,
      after: await readWork(tx, work.id),
      receivedAt: now,
    }
  );
};

/**
 * Writes one piece of work up late, all of it or none: each Step dated when the work fell due, then the work finished
 * then, and signed off by whoever wrote it up where they may sign it off — they have the paper in front of them. Refused
 * for work no longer open, work not yet due, work older than the Manager's window, and work the paper cannot answer.
 */
export const writeUpLate = async (
  context: Recorder & {
    farm: { id: string; managerCorrectionDays: number };
    roles: string[];
    actor: { id: string };
  },
  { instanceId, answers }: { instanceId: string; answers: LateAnswer[] },
  now: Date
): Promise<void> => {
  await context.db.transaction(async (tx) => {
    const work = await tx.query.sopInstance.findFirst({
      where: { id: instanceId, farmId: context.farm.id },
      with: {
        version: { columns: { content: true } },
      },
    });
    if (!work) {
      throw new ORPCError("NOT_FOUND");
    }
    if (!(OPEN_INSTANCE_STATES as readonly string[]).includes(work.state)) {
      throw refuse("work_closed", "This work is no longer open");
    }
    if (work.dueAt > now) {
      throw refuse("late_not_due_yet", "This work has not fallen due");
    }
    if (!context.roles.includes("owner")) {
      const reach =
        now.getTime() -
        context.farm.managerCorrectionDays * 24 * 60 * 60 * 1000;
      if (work.dueAt.getTime() < reach) {
        throw refuse(
          "late_beyond_reach",
          "Work this old is the Owner's to write up",
          { days: context.farm.managerCorrectionDays }
        );
      }
    }
    const content = contentOf(work.version);
    const whyNot = whyNotLate(content);
    if (whyNot) {
      throw refuse(whyNot, "This work cannot be written up from the paper");
    }
    await writeItThrough(tx, context, work, answers, now, "written up late");
  });
};
