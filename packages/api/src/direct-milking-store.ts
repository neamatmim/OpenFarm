import type { DirectMilking, SopContent } from "@OpenFarm/domain";
import {
  DIRECT_MILKINGS,
  NOT_IN_THE_PAPER,
  OPEN_INSTANCE_STATES,
  atFarmTime,
  directContent,
} from "@OpenFarm/domain";

import type { Tx } from "./audit";
import type { DirectWhen, DirectWriter } from "./direct-entry-store";
import { assertMayWriteAtBoth, raiseAndWrite } from "./direct-entry-store";
import { requirePen } from "./herd-store";
import { refuse } from "./refuse";
import { contentOf } from "./sop-content";
import type { LateAnswer } from "./written-up-late-store";
import { owedThen } from "./written-up-late-store";

// Direct Entry (the Owner, 2026-12-06): a Pen's milking written without the Playbook — the morning's or the evening's,
// each cow that stood there in milk then, and the tank — as one Milking Session of the farm's Direct Procedure.

type Db = Pick<Tx, "query">;

const DAY_MS = 24 * 60 * 60 * 1000;

/** When a Milking Session written directly is said to have been milked: the standard's own time that day. */
export const milkingDueAt = (day: string, session: DirectMilking): Date =>
  atFarmTime(day, DIRECT_MILKINGS[session]);

/** The half of the farm day a session falls in: the morning's before noon, the evening's after. */
const halfOf = (day: string, session: DirectMilking) => {
  const noon = atFarmTime(day, "12:00");
  return session === "morning"
    ? { gte: atFarmTime(day, "00:00"), lt: noon }
    : { gte: noon, lt: new Date(atFarmTime(day, "00:00").getTime() + DAY_MS) };
};

/** Whether a procedure records a cow's milk. */
const milks = (content: SopContent) =>
  content.steps.some((step) => step.effect?.kind === "milk_record");

/** What stands in the way of a Pen's session written directly: the Playbook's milking open then, or milked already. */
const milkingHeld = async (
  db: Db,
  farmId: string,
  penId: string,
  day: string,
  session: DirectMilking
): Promise<"milking_work_open" | "milked_that_session_already" | null> => {
  const dueAt = halfOf(day, session);
  const open = await db.query.sopInstance.findMany({
    where: {
      farmId,
      penId,
      dueAt,
      state: { in: [...OPEN_INSTANCE_STATES] },
    },
    columns: { id: true },
    with: { version: { columns: { content: true } } },
  });
  if (open.some((one) => milks(contentOf(one.version)))) {
    return "milking_work_open";
  }
  const milked = await db.query.milkingSession.findFirst({
    where: { farmId, penId, dueAt },
    columns: { id: true },
  });
  return milked ? "milked_that_session_already" : null;
};

/** The cows a Pen's session owed its milking: those that stood there in milk then. */
const cowsThen = (db: Db, farmId: string, penId: string, dueAt: Date) =>
  owedThen(
    db,
    farmId,
    { penId, animalId: null, dueAt },
    directContent("milking")
  );

/**
 * A Pen's session as it may be written directly: when it is said to have been milked, whether it may be, the cows in
 * milk that stood there then, and why a cow may be passed.
 */
export const milkingSessionOf = async (
  db: Db,
  farmId: string,
  {
    penId,
    day,
    session,
    now,
    reachFrom,
  }: {
    penId: string;
    day: string;
    session: DirectMilking;
    now: Date;
    reachFrom: Date | null;
  }
) => {
  const dueAt = milkingDueAt(day, session);
  const [milk] = directContent("milking").steps;
  return {
    dueAt,
    held: await milkingHeld(db, farmId, penId, day, session),
    notCome: dueAt > now,
    beyondReach: reachFrom !== null && dueAt < reachFrom,
    cows: await cowsThen(db, farmId, penId, dueAt),
    skipReasons: [NOT_IN_THE_PAPER, ...(milk?.skipReasons ?? [])],
  };
};

/** One session as it was milked: each cow's liters, or why she was passed, and what the tank held. */
export interface DirectMilkingSession {
  day: string;
  session: DirectMilking;
  cows: { animalId: string; liters: number | null; skipReason?: string }[];
  tankLiters: number;
}

/** Each cow's answer: her liters, or why she was passed — not in the paper where nothing is said of her. */
const cowAnswers = (
  owed: readonly { id: string; tagNumber: string }[],
  given: DirectMilkingSession["cows"]
): LateAnswer[] => {
  const said = new Map(given.map((one) => [one.animalId, one]));
  const there = new Set(owed.map((cow) => cow.id));
  const stranger = given.find((one) => !there.has(one.animalId));
  if (stranger) {
    throw refuse(
      "cow_not_milked_there",
      "A cow given was not in milk in this Pen then"
    );
  }
  return owed.map((cow) => {
    const hers = said.get(cow.id);
    return hers?.liters === null || hers?.liters === undefined
      ? {
          stepId: "milk",
          animalTag: cow.tagNumber,
          evidence: [],
          skipReason: hers?.skipReason ?? NOT_IN_THE_PAPER.bn,
        }
      : { stepId: "milk", animalTag: cow.tagNumber, evidence: [hers.liters] };
  });
};

/**
 * Writes one of a Pen's sessions directly, all of it or none, on the transaction it is given: each cow that stood there
 * in milk then, by her liters or why she was passed, and the tank, dated at the standard's own time that day. Refused for
 * a session not come yet, one older than the writer may reach, one milked already, one the Playbook's milking is open
 * on — written there, so the milk is never written twice — and one with no cow in milk to write. Its work, written.
 */
export const writeMilkingDirectOn = async (
  tx: Tx,
  context: DirectWriter,
  penId: string,
  { day, session, cows, tankLiters }: DirectMilkingSession,
  { now, doneAt = now, doneAtByTheFarm }: DirectWhen
): Promise<string> => {
  const dueAt = milkingDueAt(day, session);
  assertMayWriteAtBoth(context, dueAt, { doneAt, doneAtByTheFarm });
  await requirePen(tx, context.farm.id, penId);
  const held = await milkingHeld(tx, context.farm.id, penId, day, session);
  if (held === "milking_work_open") {
    throw refuse(held, "The Playbook's milking is open then: write it there");
  }
  const writtenAlready = refuse(
    "milked_that_session_already",
    "This Pen's milking then is written already"
  );
  if (held) {
    throw writtenAlready;
  }
  const owed = await cowsThen(tx, context.farm.id, penId, dueAt);
  if (owed.length === 0) {
    throw refuse(
      "no_cow_in_milk_then",
      "No cow in milk stood in this Pen then"
    );
  }
  return await raiseAndWrite(
    tx,
    context,
    "milking",
    {
      penId,
      dueAt,
      cause: `direct:${penId}:${day}:${session}`,
      writtenAlready,
    },
    [...cowAnswers(owed, cows), { stepId: "tank", evidence: [tankLiters] }],
    now
  );
};
