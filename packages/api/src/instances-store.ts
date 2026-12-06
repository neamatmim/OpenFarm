import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import { and, eq, inArray, sql } from "@OpenFarm/db/operators";
import type { RoleName } from "@OpenFarm/db/schema/farm";
import { sopInstance, stepCompletion } from "@OpenFarm/db/schema/instance";
import type {
  AnimalState,
  CalfSex,
  CalvingLead,
  FarmEvent,
  QuietHours,
  Side,
  SopChange,
  SopContent,
} from "@OpenFarm/domain";
import {
  AWAITING_SIGN_OFF,
  CALVED,
  EXIT_STATES,
  HEAT,
  MAX_GRACE_MINUTES,
  OPEN_INSTANCE_STATES,
  SAME_HEAT_WITHIN_HOURS,
  SERVICE,
  addDays,
  aiWindow,
  appliesToAnimal,
  atFarmTime,
  attemptsThatBegin,
  calvingWorkDue,
  carryingMoments,
  checkSummaryOf,
  describeChanges,
  eventOfObservation,
  farmDayOf,
  farmDaysBetween,
  farmTimeOf,
  goodUntilOf,
  heatsThatBegin,
  isEscalated,
  isOpen,
  isOverdue,
  isRenewalTrigger,
  lastCarryingMoment,
  minutesOverdue,
  raisesItsOwnWork,
  renewalOpensAt,
  scheduleFallsOn,
} from "@OpenFarm/domain";

import type { Tx } from "./audit";
import type { Raised } from "./notice";
import { rememberingPeople, tell } from "./notice";
import { contentOf } from "./sop-content";
import {
  attemptKeyOf,
  calvingCauseOf,
  calvingKeyOf,
  causeOf,
  heatKeyOf,
  unwellKeyOf,
  wholeFarmCauseOf,
} from "./work-cause";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/** An animal that has left the farm keeps its Pen, so every selection must exclude exits —
 *  otherwise a sold or dead cow appears on the pen board and blocks the Instance. */
export const isOnTheFarm = (row: { state: string }): boolean =>
  !(EXIT_STATES as readonly string[]).includes(row.state);

/** The instant a "HH:MM" schedule time falls on, on the farm's day containing `now`. */
export const dueAtFor = (now: Date, time: string): Date =>
  atFarmTime(farmDayOf(now), time);

/** The farm-local day containing `now`, as a half-open range. */
export const farmDayRange = (now: Date): { from: Date; to: Date } => {
  const day = farmDayOf(now);
  const { from, until } = farmDaysBetween(day, day);
  return { from, to: until };
};

export interface DueSlot {
  definitionId: string;
  versionId: string;
  /** Null for work about the whole farm. */
  penId: string | null;
  dueAt: Date;
  graceMinutes: number;
  assignedRole: SopContent["assignedRole"];
  checkerRole: SopContent["checkerRole"];
  /** What raised it, for work the clock did not. Null for scheduled work. */
  cause?: string;
  /** The animal it is about, for work something that happened to her raised. */
  animalId?: string;
}

/**
 * Something that happened to one animal, flattened to what raising work needs to know. The
 * store reads Moves, registrations, deaths and the sightings that began a Heat; the animal's own
 * State change is one of these too, because "she reached Dry" is a thing that happened at an
 * instant just as much as a Move is.
 */

export interface Happening {
  /** What happened — or, for `calving_expected`, what the farm expects to: her Expected Calving. */
  kind: FarmEvent | "state" | "calving_expected";
  /** "move:<move id>", "arrival:<animal id>", "heat:<observation id>",
   *  "service:<first service id>:<instant>", "calving:<animal id>:<lactation>",
   *  "state:<animal id>:dry:<instant>" — what the cause is built from, and what makes one
   *  happening distinguishable from the next. */
  key: string;
  at: Date;
  animalId: string;
  penId: string;
  side: Side;
  state: AnimalState;
  /** Hers, for a procedure for one sex only. */
  sex?: CalfSex;
}

/** A paper the farm renews — its DLS Registration, or one of its Licenses — as the work that renews it is raised. */
export interface PaperComingDue {
  /** The Trigger whose procedures renew it. */
  trigger: "registration_renewal" | "license_renewal";
  expiresOn: Date | null;
  renewalLeadDays: number;
  /** The cause its work is raised under, for the certificate running out then. */
  causeOf: (expiresOn: Date) => string;
  /** The SOPs whose work renewing this paper is still open: given none more until it is done. */
  stillOpen?: ReadonlySet<string>;
}

/**
 * The renewal of a paper the farm holds — its DLS Registration, or one of its Licenses (ADR 0032) — once it has come
 * within the farm's renewal lead of running out: one piece of work for the whole farm, in no Pen, for each SOP that
 * renews it. Raised when the lead begins and due when the paper runs out, so it is on the Owner's list for the whole of
 * the lead and late only once the paper has lapsed. Keyed on the expiry, so it is raised once for each certificate
 * however often the farm is opened — and again, a year on, for the renewed one.
 */
export const renewalSlotsFor = (
  now: Date,
  sops: { definitionId: string; versionId: string; content: SopContent }[],
  paper: PaperComingDue
): DueSlot[] => {
  const { expiresOn, stillOpen = new Set<string>() } = paper;
  if (
    expiresOn === null ||
    now < renewalOpensAt(expiresOn, paper.renewalLeadDays)
  ) {
    return [];
  }
  return sops
    .filter(
      (sop) =>
        !stillOpen.has(sop.definitionId) &&
        sop.content.triggers.some((trigger) => trigger.kind === paper.trigger)
    )
    .map((sop) => ({
      definitionId: sop.definitionId,
      versionId: sop.versionId,
      penId: null,
      // When it runs out: the end of its last good day, so it is late only once the farm is unregistered.
      dueAt: goodUntilOf(expiresOn),
      graceMinutes: sop.content.graceMinutes,
      assignedRole: sop.content.assignedRole,
      checkerRole: sop.content.checkerRole,
      cause: paper.causeOf(expiresOn),
    }));
};

/**
 * Every Instance a schedule-triggered SOP should have for the farm's day containing `now`:
 * one per Pen holding at least one animal the SOP concerns — or, for work about the whole farm,
 * one in no Pen while any Pen does. Pure — the caller decides which of these already exist.
 */
export const dueSlotsFor = (
  now: Date,
  sops: {
    definitionId: string;
    versionId: string;
    content: SopContent;
    /** When the Version in force was published. */
    triggersInForceSince?: Date;
    /** Its first Version, which nothing came before. */
    catchesUp?: boolean;
  }[],
  animals: { penId: string; side: string; state: string; sex?: string }[]
): DueSlot[] => {
  const slots: DueSlot[] = [];
  for (const sop of sops) {
    const schedules = sop.content.triggers.filter(
      (trigger) => trigger.kind === "schedule"
    );
    if (schedules.length === 0) {
      continue;
    }
    const pens = new Set(
      animals
        .filter(
          (row) =>
            isOnTheFarm(row) &&
            appliesToAnimal(sop.content.appliesTo, {
              side: row.side as never,
              state: row.state as never,
              sex: row.sex as never,
            })
        )
        .map((row) => row.penId)
    );
    // Work about the whole farm is raised once, in no Pen, while any Pen holds an animal it concerns: one footbath
    // and one visitor book, however many Pens stand full.
    const wholeFarm = sop.content.wholeFarm === true;
    for (const schedule of schedules) {
      if (schedule.kind !== "schedule") {
        continue;
      }
      if (!scheduleFallsOn(schedule, now)) {
        continue;
      }
      for (const time of schedule.times) {
        const dueAt = dueAtFor(now, time);
        // A later Version's time — or one brought back from being retired — already late when it came into force is
        // not raised that day: the Version before it raised the day's work. A first Version raises the whole of its first
        // day, late or not: it is new to the farm, and the Manager is told of what is already late rather than never
        // asked (`sign-off.test.ts`).
        const lateBeforeItsVersion =
          sop.catchesUp === false &&
          sop.triggersInForceSince !== undefined &&
          dueAt.getTime() + sop.content.graceMinutes * MINUTE_MS <=
            sop.triggersInForceSince.getTime();
        if (lateBeforeItsVersion) {
          continue;
        }
        if (wholeFarm) {
          if (pens.size > 0) {
            slots.push({
              definitionId: sop.definitionId,
              versionId: sop.versionId,
              penId: null,
              dueAt,
              graceMinutes: sop.content.graceMinutes,
              assignedRole: sop.content.assignedRole,
              checkerRole: sop.content.checkerRole,
              cause: wholeFarmCauseOf(dueAt),
            });
          }
          continue;
        }
        for (const penId of pens) {
          slots.push({
            definitionId: sop.definitionId,
            versionId: sop.versionId,
            penId,
            dueAt,
            graceMinutes: sop.content.graceMinutes,
            assignedRole: sop.content.assignedRole,
            checkerRole: sop.content.checkerRole,
          });
        }
      }
    }
  }
  return slots;
};

/** Anything written out with its keys in order, at every depth, so two equal triggers write out the same. */
const inOrder = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(inOrder);
  }
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .toSorted(([a], [b]) => a.localeCompare(b))
        .map(([key, one]) => [key, inOrder(one)])
    );
  }
  return value;
};

/** A trigger as two Versions are compared by: what it is, written out. */
export const triggerKey = (trigger: SopContent["triggers"][number]): string =>
  JSON.stringify(inOrder(trigger));

/** How far back the farm looks for things that should have raised work. Long enough to
 *  cover a phone left in a drawer over a weekend, short enough that publishing an SOP does
 *  not bring a fortnight of backlog with it. */
export const TRIGGER_LOOKBACK_DAYS = 14;

const DAY_MS = 24 * 60 * MINUTE_MS;

/**
 * When work hung on something that happened falls due. Days later means *that day* — the
 * farm's day, from its start — because "three days after she was moved" is a day's work, not
 * an appointment for twenty to midnight because that is when somebody happened to move her.
 * No days later means now: an arrival check is work for the person still standing there.
 */
const dueAfter = (at: Date, offsetDays: number): Date =>
  offsetDays === 0
    ? at
    : dueAtFor(new Date(at.getTime() + offsetDays * DAY_MS), "00:00");

export interface BreedingTimes {
  aiWindow: { startHours: number; endHours: number };
  pregnancyCheckAfterDays: number;
  /** Days before Expected Calving, by the lead a procedure keeps. */
  calvingLeadDays: Record<CalvingLead, number>;
}

/**
 * When a happening's work falls due and how long it has. A Heat's is timed by the hours a service
 * takes, an attempt's by the days until a vet can tell, and calving work by the lead it keeps before
 * her Expected Calving — all the farm's, not the Version's.
 */
const timingOf = (
  happening: Happening,
  trigger: HappeningTrigger,
  content: SopContent,
  breeding: BreedingTimes
): { dueAt: Date; graceMinutes: number } => {
  if (happening.kind === HEAT) {
    return aiWindow(happening.at, breeding.aiWindow);
  }
  if (trigger.kind === "before_calving") {
    return {
      dueAt: calvingWorkDue(
        happening.at,
        breeding.calvingLeadDays[trigger.lead]
      ),
      graceMinutes: content.graceMinutes,
    };
  }
  const days =
    happening.kind === SERVICE
      ? breeding.pregnancyCheckAfterDays
      : (trigger.offsetDays ?? 0);
  return {
    dueAt: dueAfter(happening.at, days),
    graceMinutes: content.graceMinutes,
  };
};

/** A Trigger that waits for something about an animal, rather than the clock or an act. */
type HappeningTrigger = Extract<
  SopContent["triggers"][number],
  { kind: "event" | "state" | "before_calving" }
>;

/** A Trigger whose work is raised somewhere other than by what happens to an animal: the clock's, the Registration's
 *  and the Licenses', and a Campaign's coming round. */
const raisedElsewhere = (
  trigger: SopContent["triggers"][number]
): trigger is Extract<
  SopContent["triggers"][number],
  {
    kind:
      | "schedule"
      | "registration_renewal"
      | "license_renewal"
      | "every_months";
  }
> =>
  trigger.kind === "schedule" ||
  isRenewalTrigger(trigger) ||
  trigger.kind === "every_months";

/** Whether a happening is what this Trigger waits for. */
const triggerMatches = (
  trigger: HappeningTrigger,
  happening: Happening
): boolean => {
  if (trigger.kind === "event") {
    return happening.kind === trigger.event;
  }
  if (trigger.kind === "state") {
    return happening.kind === "state" && happening.state === trigger.state;
  }
  return happening.kind === "calving_expected";
};

/**
 * Every Instance that things which have happened call for: a Move, an arrival, a death, a Heat,
 * an attempt at a Service, or an animal reaching a State. One per happening per SOP, about the
 * animal it happened to. Due however many days later the Trigger says — except a Heat's, which falls
 * due in the farm's AI window, in hours, and is late at its end; and an attempt's, which falls due
 * the farm's days to a Pregnancy Check after her first service. And one thing that has not
 * happened yet: a calving the farm expects, whose work falls the farm's lead of days before it. Pure — the caller decides which of
 * these already exist, and the cause is what lets it decide.
 *
 * Looked back for by when the work falls due, not by when its happening was: a Pregnancy Check is
 * due six weeks after the service that raised it, and the farm's fortnight of looking back is about
 * work that should have been on somebody's list, not about how long ago its cause was.
 */
export const happeningSlotsFor = (
  now: Date,
  sops: {
    definitionId: string;
    versionId: string;
    content: SopContent;
    /** When this Version — the one carrying these Triggers — was published. Nothing that
     *  happened before it raises work under it: adding a Trigger to the Playbook is not a
     *  way to give the farm a fortnight of overdue work it never knew about (ADR 0001) —
     *  unless it catches up, below. */
    triggersInForceSince: Date;
    /**
     * A procedure published for the first time catches up with the animals already on their way: a bull ten days
     * into Quarantine when the release is published is released twenty days on, as one bought today is in thirty.
     * Only work still ahead of the publishing is raised — never work that would already be overdue — and only for
     * the first Version: a later one does not raise again what the earlier one raised.
     */
    catchesUp?: boolean;
    /** When each trigger came into force without a break, across the Versions that carried it (`triggerKey`). */
    triggerInForceSince?: Map<string, Date>;
  }[],
  happenings: Happening[],
  /** The Farm Parameters Breeding's work is timed by rather than the Version: the AI window a
   *  Heat opens, and the days from a service to its Pregnancy Check. */
  breeding: BreedingTimes
): DueSlot[] => {
  const slots: DueSlot[] = [];
  const earliest = new Date(now.getTime() - TRIGGER_LOOKBACK_DAYS * DAY_MS);
  for (const sop of sops) {
    for (const trigger of sop.content.triggers) {
      // The clock's work, the farm's own Registration's and a Campaign coming round are raised elsewhere.
      if (raisedElsewhere(trigger)) {
        continue;
      }
      // Raised by the act itself, inside the transaction that records it. Nothing that happens
      // on the farm raises these, and nothing here should go looking.
      if (raisesItsOwnWork(trigger)) {
        continue;
      }
      for (const happening of happenings) {
        if (
          !(
            triggerMatches(trigger, happening) &&
            // Work about a cow who has left is exactly what a death raises, and nothing else
            // may be raised about her.
            (happening.kind === "death" || isOnTheFarm(happening)) &&
            appliesToAnimal(sop.content.appliesTo, happening)
          )
        ) {
          continue;
        }
        const timing = timingOf(happening, trigger, sop.content, breeding);
        const since =
          sop.triggerInForceSince?.get(triggerKey(trigger)) ??
          sop.triggersInForceSince;
        const inForce =
          happening.at >= since ||
          (sop.catchesUp === true && timing.dueAt >= since);
        if (!inForce) {
          continue;
        }
        // Calving work is looked back for by the calving, not by its own day. A cow who reaches the
        // farm three weeks from calving is still to be dried off — late, and on the Overdue list
        // saying so — because she is still in milk and still carrying.
        const lookedBackBy =
          trigger.kind === "before_calving" ? happening.at : timing.dueAt;
        if (lookedBackBy < earliest) {
          continue;
        }
        slots.push({
          definitionId: sop.definitionId,
          versionId: sop.versionId,
          penId: happening.penId,
          animalId: happening.animalId,
          cause:
            trigger.kind === "before_calving"
              ? calvingCauseOf(happening.key, trigger.lead)
              : causeOf(happening.key, trigger.offsetDays ?? 0),
          ...timing,
          assignedRole: sop.content.assignedRole,
          checkerRole: sop.content.checkerRole,
        });
      }
    }
  }
  return slots;
};

/** An animal as a happening about her carries her. */
interface Beast {
  id: string;
  penId: string;
  side: Side;
  state: AnimalState;
  sex: CalfSex;
}

const happeningAbout = (beast: Beast) => ({
  animalId: beast.id,
  penId: beast.penId,
  side: beast.side,
  state: beast.state,
  sex: beast.sex,
});

/**
 * Everything else the round saw that still stands and the Vet has not yet answered: work for the Manager — an hour's
 * for the urgent words, a day's for the rest. One the Vet has concluded about is answered already, and raises nothing.
 */
const unwellHappenings = async (
  db: Pick<Database, "query">,
  farmId: string,
  earliest: Date,
  animalsById: ReadonlyMap<string, Beast>
): Promise<Happening[]> => {
  const unwell = await db.query.observation.findMany({
    where: {
      farmId,
      saw: { ne: HEAT },
      seenAt: { gte: earliest },
      withdrawnAt: { isNull: true },
    },
    columns: { id: true, animalId: true, seenAt: true, saw: true },
  });
  const diagnosed =
    unwell.length === 0
      ? []
      : await db.query.diagnosis.findMany({
          where: {
            farmId,
            observationId: { in: unwell.map((one) => one.id) },
          },
          columns: { observationId: true },
        });
  const answered = new Set(diagnosed.map((one) => one.observationId));
  return unwell.flatMap((seen) => {
    const beast = animalsById.get(seen.animalId);
    const kind = eventOfObservation(seen.saw);
    return beast && kind && !answered.has(seen.id)
      ? [
          {
            kind,
            key: unwellKeyOf(seen.id),
            at: seen.seenAt,
            ...happeningAbout(beast),
          },
        ]
      : [];
  });
};

/** Calvings: the cow herself calved, and the days after it are hers to be looked at. */
const calvingHappenings = async (
  db: Pick<Database, "query">,
  farmId: string,
  reach: Date,
  animalsById: ReadonlyMap<string, Beast>
): Promise<Happening[]> => {
  const calved = await db.query.calving.findMany({
    where: { farmId, calvedAt: { gte: reach } },
    columns: { id: true, damId: true, calvedAt: true },
  });
  return calved.flatMap((one) => {
    const dam = animalsById.get(one.damId);
    return dam
      ? [
          {
            kind: CALVED,
            key: `calved:${one.id}`,
            at: one.calvedAt,
            ...happeningAbout(dam),
          },
        ]
      : [];
  });
};

/** The longest after her birth a calf born here may be written down and still have her care count from the birth: her
 *  calving written up the next morning, or a few days late. One put on the farm's books later than that — a calf on
 *  the opening register — is counted from the day she was written down, or every job of a calf's first days would be
 *  raised long overdue. */
const BORN_WRITTEN_UP_WITHIN_DAYS = 7;

/**
 * When an animal arrived, for the work her arrival raises: for a calf born here, her birth (the Owner, 2026-10-06) — a
 * calf born at ten at night and written up on the morning round is due her colostrum from ten, and late at midnight,
 * which is the truth the farm needs to see. Anything else from the moment she was written down.
 */
const arrivedOf = (beast: {
  source: string;
  birthDate: Date | null;
  createdAt: Date;
}): Date => {
  const writtenUpSoon =
    beast.source === "born" &&
    beast.birthDate !== null &&
    beast.createdAt.getTime() - beast.birthDate.getTime() <=
      BORN_WRITTEN_UP_WITHIN_DAYS * DAY_MS;
  return writtenUpSoon && beast.birthDate ? beast.birthDate : beast.createdAt;
};

/**
 * Everything that has happened lately and might call for work: Moves, arrivals, and the
 * State each animal is in with the moment she reached it. Read in one go, because the sweep
 * runs on every app-open and a farm has one of these tables per question.
 */
export const recentHappenings = async (
  db: Pick<Database, "query">,
  farmId: string,
  now: Date,
  /** How long after a service its check falls due, and so how far back a service that has yet to
   *  be checked can lie. */
  { pregnancyCheckAfterDays }: Pick<BreedingTimes, "pregnancyCheckAfterDays">,
  /** How far back an arrival or a State reached may still call for work: the look-back, and the longest a
   *  procedure hangs work after one, so a procedure published today finds the bull ninety days into his run. */
  reachDays = TRIGGER_LOOKBACK_DAYS
): Promise<Happening[]> => {
  const earliest = new Date(now.getTime() - TRIGGER_LOOKBACK_DAYS * DAY_MS);
  const reach = new Date(
    now.getTime() - Math.max(reachDays, TRIGGER_LOOKBACK_DAYS) * DAY_MS
  );
  const animals = await db.query.animal.findMany({
    where: { farmId },
    columns: {
      id: true,
      penId: true,
      side: true,
      state: true,
      sex: true,
      stateChangedAt: true,
      createdAt: true,
      source: true,
      birthDate: true,
      lactationNumber: true,
      expectedCalvingAt: true,
      expectedCalvingServiceId: true,
    },
  });
  const animalsById = new Map(animals.map((beast) => [beast.id, beast]));
  // Registering an animal writes her arrival as a Move from nowhere. That is an arrival, and
  // arrival is its own happening: a post-move check has no business firing on a cow who has
  // never been moved anywhere.
  const moves = await db.query.animalMove.findMany({
    where: {
      farmId,
      movedAt: { gte: earliest },
      fromPenId: { isNotNull: true },
    },
    columns: { id: true, animalId: true, movedAt: true },
  });

  // Heats: the sightings of estrus that still stand, and only those that *began* a heat. One a
  // Correction withdrew is not a heat the farm believes in. Read from a little before the lookback,
  // so a sighting near its edge can tell whether an earlier one had already begun that heat.
  const sightings = await db.query.observation.findMany({
    where: {
      farmId,
      saw: HEAT,
      seenAt: {
        gte: new Date(earliest.getTime() - SAME_HEAT_WITHIN_HOURS * HOUR_MS),
      },
      withdrawnAt: { isNull: true },
    },
    columns: { id: true, animalId: true, seenAt: true },
  });
  const heats = heatsThatBegin(sightings).filter(
    (heat) => heat.seenAt >= earliest
  );

  // Attempts: the first service of the latest heat she was served in. Read far enough back that one
  // whose check falls due today is still found, and a heat further, so its first service can be told
  // from a second. Only her latest: a cow served again has come back into heat, and the attempt before
  // has answered its own question.
  const served = await db.query.service.findMany({
    where: {
      farmId,
      servedAt: {
        gte: new Date(
          earliest.getTime() -
            pregnancyCheckAfterDays * DAY_MS -
            SAME_HEAT_WITHIN_HOURS * HOUR_MS
        ),
      },
    },
    columns: { id: true, animalId: true, servedAt: true },
  });

  const latestAttempts = new Map(
    attemptsThatBegin(served).map((attempt) => [attempt.animalId, attempt])
  );

  const happenings: Happening[] = [];
  for (const attempt of latestAttempts.values()) {
    const beast = animalsById.get(attempt.animalId);
    if (beast) {
      happenings.push({
        kind: SERVICE,
        key: attemptKeyOf(attempt),
        at: attempt.servedAt,
        animalId: beast.id,
        penId: beast.penId,
        side: beast.side,
        state: beast.state,
        sex: beast.sex,
      });
    }
  }
  for (const heat of heats) {
    const beast = animalsById.get(heat.animalId);
    if (beast) {
      happenings.push({
        kind: HEAT,
        key: heatKeyOf(heat.id),
        at: heat.seenAt,
        animalId: beast.id,
        penId: beast.penId,
        side: beast.side,
        state: beast.state,
        sex: beast.sex,
      });
    }
  }
  happenings.push(
    ...(await unwellHappenings(db, farmId, earliest, animalsById)),
    ...(await calvingHappenings(db, farmId, reach, animalsById))
  );
  for (const move of moves) {
    const beast = animalsById.get(move.animalId);
    if (beast) {
      happenings.push({
        kind: "move",
        key: `move:${move.id}`,
        at: move.movedAt,
        animalId: beast.id,
        // Where she is now, not where that Move put her: she may have been moved twice, and
        // the work has to be raised in the Pen somebody will find her in.
        penId: beast.penId,
        side: beast.side,
        state: beast.state,
        sex: beast.sex,
      });
    }
  }
  for (const beast of animals) {
    // A calving the farm expects: what dry-off and calving prep count backwards from. Read every
    // time, not from a window — the date is ahead of her, and the work falls due long before it.
    if (beast.expectedCalvingAt) {
      happenings.push({
        kind: "calving_expected",
        key: calvingKeyOf(beast),
        at: beast.expectedCalvingAt,
        animalId: beast.id,
        penId: beast.penId,
        side: beast.side,
        state: beast.state,
        sex: beast.sex,
      });
    }
    if (beast.createdAt >= reach) {
      happenings.push({
        kind: "arrival",
        key: `arrival:${beast.id}`,
        at: arrivedOf(beast),
        animalId: beast.id,
        penId: beast.penId,
        side: beast.side,
        state: beast.state,
        sex: beast.sex,
      });
    }
    // A death or a cull is its own happening, not a State an animal reached: the Playbook's
    // mortality handling — bury her, report her — is work about a cow who has left, and every
    // other State trigger is about one who has not. Only a death or a cull: a bull sold walked
    // off the farm, and there is no carcass to bury.
    if (
      (beast.state === "died" || beast.state === "culled") &&
      beast.stateChangedAt >= earliest
    ) {
      happenings.push({
        kind: "death",
        key: `death:${beast.id}:${beast.stateChangedAt.toISOString()}`,
        at: beast.stateChangedAt,
        animalId: beast.id,
        penId: beast.penId,
        side: beast.side,
        state: beast.state,
        sex: beast.sex,
      });
    }
    if (beast.stateChangedAt >= reach) {
      happenings.push({
        kind: "state",
        key: `state:${beast.id}:${beast.state}:${beast.stateChangedAt.toISOString()}`,
        at: beast.stateChangedAt,
        animalId: beast.id,
        penId: beast.penId,
        side: beast.side,
        state: beast.state,
        sex: beast.sex,
      });
    }
  }
  return happenings;
};

/** A called-off slot taken back up: due again, under the Version raising it now and as that Version says it. */
const TAKEN_BACK_UP = {
  state: "due" as const,
  versionId: sql`excluded.version_id`,
  graceMinutes: sql`excluded.grace_minutes`,
  assignedRole: sql`excluded.assigned_role`,
  checkerRole: sql`excluded.checker_role`,
  calledOffBy: null,
  assignedTo: null,
  assignedBy: null,
  claimedBy: null,
  claimedAt: null,
};

/** Called off by a new Version or a retiring, not by somebody deciding the work was not owed. */
const CALLED_OFF_BY_A_CHANGE = sql`${sopInstance.state} = 'called_off' and ${sopInstance.calledOffBy} in ('version_published', 'sop_retired')`;

/** Raises the Instances the farm's day needs. Idempotent: the unique index on
 *  (definition, pen, due time) means running it twice changes nothing. */
export const raiseDueInstances = async (
  tx: Tx,
  farmId: string,
  slots: DueSlot[],
  now: Date
): Promise<{ id: string; cause: string | null }[]> => {
  if (slots.length === 0) {
    return [];
  }
  // Scheduled work is kept unique by its Pen and its time, and a Pen that is null is unique from every other
  // null: work about the whole farm has only its cause to stop it being raised twice.
  if (slots.some((slot) => slot.penId === null && !slot.cause)) {
    throw new Error("Work about the whole farm is raised by a cause");
  }
  const rows = (of: DueSlot[]) =>
    of.map((slot) => ({
      id: uuidv7(now),
      farmId,
      definitionId: slot.definitionId,
      versionId: slot.versionId,
      penId: slot.penId,
      state: "due" as const,
      cause: slot.cause ?? null,
      animalId: slot.animalId ?? null,
      dueAt: slot.dueAt,
      graceMinutes: slot.graceMinutes,
      assignedRole: slot.assignedRole,
      checkerRole: slot.checkerRole,
      createdAt: now,
    }));
  const inPens = slots.filter((slot) => !slot.cause);
  const byCause = slots.filter((slot) => slot.cause);
  // The cause as well as the id: work already raised is quietly skipped, so a caller that has something to hang on each
  // new Instance has to know which slot it came from rather than counting on the rows lining up. A slot a new Version
  // or a retiring called off is taken back up under the Version raising it now — left called off, it held its time
  // against the new Version, and a word put right at ten lost the afternoon's milking in every Pen.
  const returned = { id: sopInstance.id, cause: sopInstance.cause };
  const created = [
    ...(inPens.length === 0
      ? []
      : await tx
          .insert(sopInstance)
          .values(rows(inPens))
          .onConflictDoUpdate({
            target: [
              sopInstance.definitionId,
              sopInstance.penId,
              sopInstance.dueAt,
            ],
            targetWhere: sql`${sopInstance.cause} is null`,
            set: TAKEN_BACK_UP,
            setWhere: CALLED_OFF_BY_A_CHANGE,
          })
          .returning(returned)),
    ...(byCause.length === 0
      ? []
      : await tx
          .insert(sopInstance)
          .values(rows(byCause))
          .onConflictDoUpdate({
            target: [sopInstance.definitionId, sopInstance.cause],
            targetWhere: sql`${sopInstance.cause} is not null`,
            set: TAKEN_BACK_UP,
            // Work something happened to raise stays called off, as the glossary says: only the whole farm's scheduled
            // work, which carries its time as its cause, is taken back up.
            setWhere: sql`${CALLED_OFF_BY_A_CHANGE} and ${sopInstance.cause} like 'whole-farm:%'`,
          })
          .returning(returned)),
  ];
  return created;
};

/** A slot as work already raised for it is known: by its cause where it has one, by its Pen and its time where not — the
 *  two keys `raiseDueInstances` holds it to. */
const slotKey = (slot: {
  definitionId: string;
  cause?: string | null;
  penId: string | null;
  dueAt: Date;
}) =>
  slot.cause
    ? `${slot.definitionId}|cause|${slot.cause}`
    : `${slot.definitionId}|${slot.penId}|${slot.dueAt.getTime()}`;

/** Work raising takes back up, as `CALLED_OFF_BY_A_CHANGE` and its whole-farm rule say it to the database. */
const isTakenBackUp = (work: {
  state: string;
  calledOffBy: string | null;
  cause: string | null;
}) =>
  work.state === "called_off" &&
  (work.calledOffBy === "version_published" ||
    work.calledOffBy === "sop_retired") &&
  (work.cause === null || work.cause.startsWith("whole-farm:"));

/**
 * The slots with no work raised for them yet, or with work a new Version or a retiring called off, which raising takes
 * back up. Read before anything is written: the farm turns its day every time anybody opens the app, and offering the
 * whole day again locked every piece of today's work and counted as a write, throwing away figures that had not moved.
 * Only a reading — `raiseDueInstances` still decides, so two turns at once raise nothing twice.
 */
export const slotsNotYetRaised = async (
  db: Pick<Database, "query">,
  farmId: string,
  slots: DueSlot[]
): Promise<DueSlot[]> => {
  const times = new Set(
    slots.flatMap((slot) => (slot.cause ? [] : [slot.dueAt.getTime()]))
  );
  const causes = new Set(
    slots.flatMap((slot) => (slot.cause ? [slot.cause] : []))
  );
  // Named with the procedure, as the two unique keys lead with it.
  const definitionId = {
    in: [...new Set(slots.map((slot) => slot.definitionId))],
  };
  const columns = {
    definitionId: true,
    cause: true,
    penId: true,
    dueAt: true,
    state: true,
    calledOffBy: true,
  } as const;
  const [scheduled, caused] = await Promise.all([
    times.size === 0
      ? []
      : db.query.sopInstance.findMany({
          where: {
            farmId,
            definitionId,
            cause: { isNull: true },
            dueAt: { in: [...times].map((time) => new Date(time)) },
          },
          columns,
        }),
    causes.size === 0
      ? []
      : db.query.sopInstance.findMany({
          where: { farmId, definitionId, cause: { in: [...causes] } },
          columns,
        }),
  ]);
  const standing = new Set(
    [...scheduled, ...caused]
      .filter((work) => !isTakenBackUp(work))
      .map(slotKey)
  );
  return slots.filter((slot) => !standing.has(slotKey(slot)));
};

/** The animals in a piece of work's Pen, or none for work in no Pen. */
const penOfWork = (penId: string | null) => (penId === null ? null : { penId });

/** The animals a per-animal Step covers in this Instance's Pen, right now. */
export const animalsForInstance = async (
  db: Pick<Database, "query">,
  farmId: string,
  /** Null for work about the whole farm: only the animal it was raised about, if any. */
  penId: string | null,
  content: SopContent,
  /** Work raised by something that happened to one animal is about her, not about everything
   *  standing in the Pen she happens to be in. */
  animalId?: string | null
) => {
  const standingIn = animalId ? { id: animalId } : penOfWork(penId);
  // Work about the whole farm stands in no Pen: it is about the animal it was raised about, or about none.
  if (standingIn === null) {
    return [];
  }
  const rows = await db.query.animal.findMany({
    where: { farmId, ...standingIn },
    columns: {
      id: true,
      tagNumber: true,
      // Heifer calf or bull calf: a weaning says where each goes by it.
      sex: true,
      side: true,
      state: true,
      photoUpdatedAt: true,
      milkWithdrawalUntil: true,
    },
    orderBy: { tagNumber: "asc" },
  });
  return rows.filter(
    (row) =>
      // Work about her is about her even once she has left: what her death raised — the carcass looked at, her
      // report — is work precisely because she has gone.
      (isOnTheFarm(row) || row.id === animalId) &&
      // Work raised about one animal stays about her even if she has moved on since — a cow
      // dried off between the Move and the check is still the cow to look at.
      (Boolean(animalId) || appliesToAnimal(content.appliesTo, row))
  );
};

/** Where a piece of work is, as a notice or a list says it: the shed and the Pen, or nothing for work
 *  about the whole farm. */
export const penLabel = (
  pen: { name: string; shed: { name: string } } | null
): string | null => (pen ? `${pen.shed.name} / ${pen.name}` : null);

/** What an Alert about a piece of work carries, snapshotted at the moment it is raised so it
 *  still reads the same after the SOP is renamed or the Pen is moved. */
export const alertParams = (instance: {
  version: { content: unknown };
  pen: { name: string; shed: { name: string } } | null;
  dueAt: Date;
}) => {
  const content = instance.version.content as SopContent;
  return {
    sopBn: content.name.bn,
    sopEn: content.name.en ?? content.name.bn,
    pen: penLabel(instance.pen),
    dueAt: instance.dueAt.toISOString(),
  };
};

/**
 * Work that has gone late: open Instances past their due time and their grace. A read, so
 * both the sweep and the day's list can ask, and so a sweep with nothing to say writes
 * nothing at all.
 */
export const findLate = async (
  db: Pick<Database, "query"> | Tx,
  farmId: string,
  now: Date,
  /** Only work due at or after this instant. The Overdue list wants everything still open;
   *  the sweep wants only the window it has not already spoken about. */
  since?: Date,
  /** …or raised since this one, whatever it was due for. */
  orRaisedSince?: Date
) => {
  const open = await db.query.sopInstance.findMany({
    where: {
      farmId,
      state: { in: [...OPEN_INSTANCE_STATES] },
      ...(since
        ? {
            OR: [
              { dueAt: { gte: since } },
              ...(orRaisedSince ? [{ createdAt: { gte: orRaisedSince } }] : []),
            ],
          }
        : {}),
    },
    orderBy: { dueAt: "desc" },
    with: {
      version: { columns: { content: true } },
      pen: {
        columns: { name: true },
        with: { shed: { columns: { name: true } } },
      },
    },
  });
  return open.filter((instance) => isOverdue(instance, now));
};

export type LateInstance = Awaited<ReturnType<typeof findLate>>[number];

/**
 * The work that is this person's to do now and has not gone late: open, fallen due, and on them — given or taken up by
 * them, or left to a Role they hold with nobody named on it. Soonest to go late first, so an hour's urgent work stands
 * above a day's. Late work is the Overdue list's, and leaves this one the moment it goes late.
 */
export const yoursToDo = async (
  db: Pick<Database, "query">,
  farmId: string,
  person: string,
  roles: readonly RoleName[],
  now: Date,
  limit: number
) => {
  const open = await db.query.sopInstance.findMany({
    where: {
      farmId,
      state: { in: [...OPEN_INSTANCE_STATES] },
      dueAt: { lte: now },
      OR: [
        { assignedTo: person },
        { claimedBy: person },
        {
          assignedTo: { isNull: true },
          claimedBy: { isNull: true },
          assignedRole: { in: [...roles] },
        },
      ],
    },
    with: {
      version: { columns: { content: true } },
      pen: {
        columns: { name: true },
        with: { shed: { columns: { name: true } } },
      },
    },
  });
  const lateAt = (instance: { dueAt: Date; graceMinutes: number }) =>
    instance.dueAt.getTime() + instance.graceMinutes * MINUTE_MS;
  return open
    .filter((instance) => !isOverdue(instance, now))
    .toSorted((a, b) => lateAt(a) - lateAt(b) || a.id.localeCompare(b.id))
    .slice(0, limit);
};

/** A backstop on one sweep's writes, so a farm opening the app after a long silence catches
 *  up over a few sweeps rather than holding one write transaction open against all of it. */
const SWEEP_BATCH = 200;

const ALERTED_KINDS = ["instance_overdue", "instance_escalated"] as const;

export interface PendingNotices {
  overdue: LateInstance[];
  escalated: LateInstance[];
  /** Work that went late long before this sweep, while the farm's day was not turning: counted, not told one by one —
   *  it is on the Overdue list. Null when the sweep is not catching up. */
  missed: { count: number; since: Date; firstId: string } | null;
  /** How far back this sweep has now told people about: everything that went late at or
   *  after this is said. Older work is on the Overdue list, not in anyone's notifications. */
  sweptFrom: Date;
}

/** A sweep whose window reaches back further than this is catching up after a silence — a server down, a farm nobody
 *  turned — and tells one by one only what went late within it. */
export const CATCHING_UP_AFTER_MS = 60 * MINUTE_MS;

/** The instant an Instance stopped being merely due. */
const wentLateAt = (instance: LateInstance): number =>
  instance.dueAt.getTime() + instance.graceMinutes * MINUTE_MS;

/** The instant it became the Owner's business as well. */
const escalatedAt = (
  instance: LateInstance,
  escalationMinutes: number
): number => wentLateAt(instance) + escalationMinutes * MINUTE_MS;

/** Is this Instance inside the sweep's window — by when it went late, or by being new to
 *  the farm since the last sweep looked? The day's Instances are raised when someone opens
 *  the app, so an SOP published at eleven raises one that was due at five and is already
 *  late: new to the farm, however old its due time. */
const inside = (instance: LateInstance, from: Date): boolean =>
  wentLateAt(instance) >= from.getTime() ||
  instance.createdAt.getTime() >= from.getTime();

/**
 * The untold ones, most recent moment first, capped at what one transaction should carry.
 * Also says whether anything was left over, because a window that closed over work it did
 * not get to would be a window that lost it: the watermark may only move past a window the
 * sweep finished.
 */
const takeUntold = (
  candidates: LateInstance[],
  momentOf: (instance: LateInstance) => number
): { taken: LateInstance[]; leftOver: boolean } => {
  const ordered = candidates.toSorted((a, b) => momentOf(b) - momentOf(a));
  return {
    taken: ordered.slice(0, SWEEP_BATCH),
    leftOver: ordered.length > SWEEP_BATCH,
  };
};

/**
 * Late work nobody has been told about yet, and how far back this sweep reaches.
 *
 * The window runs from wherever the last sweep got to, so a farm that nobody opened for a
 * week comes back to the week it missed rather than to silence — and a farm opened twice in
 * a minute reads almost nothing. Before the first sweep the window is the farm's own day:
 * the system starts noticing when it is installed, not by announcing every Instance in the
 * farm's history.
 *
 * Each kind is measured at its own moment. An Instance goes Overdue at one instant and
 * becomes the Owner's business at a later one, so a window that only asked when work went
 * late would tell the Manager and then never reach the Owner.
 *
 * "Nobody has been told" is per Instance and kind rather than per person, so someone who
 * joins the farm afterwards is not handed a backlog of other people's old alerts.
 */
export const findPendingNotices = async (
  db: Pick<Database, "query">,
  farm: {
    id: string;
    escalationMinutes: number;
    alertsSweptFrom: Date | null;
  },
  now: Date
): Promise<PendingNotices> => {
  const from = farm.alertsSweptFrom ?? farmDayRange(now).from;
  // Widened by the longest Grace an SOP may declare and by the escalation window, because
  // an Instance due well before the window can still reach either moment inside it; the
  // exact test follows in memory. Instances raised since the last sweep come in on their
  // own account, whatever they were due.
  const due = new Date(
    from.getTime() - (MAX_GRACE_MINUTES + farm.escalationMinutes) * MINUTE_MS
  );
  const inWindow = await findLate(db, farm.id, now, due, from);
  if (inWindow.length === 0) {
    return { overdue: [], escalated: [], missed: null, sweptFrom: now };
  }
  const told = await db.query.alert.findMany({
    where: {
      farmId: farm.id,
      kind: { in: [...ALERTED_KINDS] },
      entityId: { in: inWindow.map((instance) => instance.id) },
    },
    columns: { entityId: true, kind: true },
  });
  const toldOf = (kind: string) =>
    new Set(told.filter((row) => row.kind === kind).map((row) => row.entityId));
  const toldOverdue = toldOf("instance_overdue");
  const toldEscalated = toldOf("instance_escalated");

  // Back after days down, every late milking pushed at once stacked on the phones and pushed the urgent notices off the
  // list: when catching up, what went late long ago is counted into one notice and left to the Overdue list.
  // Not the first sweep a farm ever makes, whose window is its own day so far: that is the farm starting to notice,
  // not coming back from a silence.
  const catchingUp =
    farm.alertsSweptFrom !== null &&
    now.getTime() - from.getTime() > CATCHING_UP_AFTER_MS;
  const toldNow = (moment: number) =>
    !catchingUp || moment >= now.getTime() - CATCHING_UP_AFTER_MS;
  const lateUntold = inWindow.filter(
    (instance) => inside(instance, from) && !toldOverdue.has(instance.id)
  );
  const escalatedAtOf = (instance: LateInstance) =>
    escalatedAt(instance, farm.escalationMinutes);
  // Every piece of work still late past the Owner's line that the Owner has not been told of, wherever its moment falls:
  // measured against the window, a line lowered while work was late put its moment behind the last sweep, and the
  // Owner was never told of the work they lowered it to hear of sooner. The told-filter keeps it to once.
  const ownersUntold = inWindow.filter(
    (instance) =>
      isEscalated(instance, farm.escalationMinutes, now) &&
      !toldEscalated.has(instance.id)
  );
  const late = takeUntold(
    lateUntold.filter((instance) => toldNow(wentLateAt(instance))),
    wentLateAt
  );
  const owners = takeUntold(
    ownersUntold.filter((instance) => toldNow(escalatedAtOf(instance))),
    escalatedAtOf
  );
  const missedIds = [
    ...new Set(
      [
        ...lateUntold.filter((instance) => !toldNow(wentLateAt(instance))),
        ...ownersUntold.filter((instance) => !toldNow(escalatedAtOf(instance))),
      ].map((instance) => instance.id)
    ),
  ];
  const [firstMissed] = missedIds;
  return {
    overdue: late.taken,
    escalated: owners.taken,
    missed: firstMissed
      ? { count: missedIds.length, since: from, firstId: firstMissed }
      : null,
    // The window stays open over anything this sweep did not reach. The told-filter means
    // the next sweep carries on rather than saying it all again.
    sweptFrom: late.leftOver || owners.leftOver ? from : now,
  };
};

/** A Notice as it was raised. Named here as well because this is where the sweep that raises most of them lives. */
export type RaisedAlert = Raised;

/**
 * Tells the farm about work that has gone late. Overdue reaches the Manager and whoever the
 * work is on; still open after the escalation window, it reaches the Owner too — one rung,
 * because there is nobody above the Owner. Nothing about the Instance changes, because being
 * late is a fact about the clock and not a state to be put into.
 */
export const raiseLateAlerts = async (
  tx: Tx,
  farmId: string,
  pending: PendingNotices,
  now: Date
): Promise<{
  overdue: number;
  escalated: number;
  raised: RaisedAlert[];
}> => {
  let overdue = 0;
  let escalated = 0;
  const raised: RaisedAlert[] = [];
  // Asked once for the whole sweep: who the Managers and the Owner are is the same answer for every late piece of work.
  const remembering = rememberingPeople();
  for (const instance of pending.overdue) {
    // Deliberately sequential: a hundred concurrent upserts against one unique index buys
    // nothing but lock contention.
    // oxlint-disable-next-line no-await-in-loop
    const rows = await tell(
      tx,
      farmId,
      {
        kind: "instance_overdue",
        about: { id: instance.id, work: instance },
        facts: alertParams(instance),
      },
      now,
      remembering
    );
    overdue += rows.length;
    raised.push(...rows);
  }
  for (const instance of pending.escalated) {
    // oxlint-disable-next-line no-await-in-loop
    const rows = await tell(
      tx,
      farmId,
      {
        kind: "instance_escalated",
        about: { id: instance.id, work: instance },
        facts: {
          ...alertParams(instance),
          minutesOverdue: minutesOverdue(instance, now),
        },
      },
      now,
      remembering
    );
    escalated += rows.length;
    raised.push(...rows);
  }
  if (pending.missed) {
    raised.push(
      ...(await tell(
        tx,
        farmId,
        {
          kind: "work_missed",
          about: { id: `missed:${pending.missed.since.toISOString()}` },
          facts: {
            count: pending.missed.count,
            since: pending.missed.since.toISOString(),
          },
        },
        now,
        remembering
      ))
    );
  }
  return { overdue, escalated, raised };
};

/**
 * What changed in the Version a piece of work runs on, for the person opening it — and
 * nothing at all once they have done that work once on that Version.
 *
 * The comparison is against the Version they last worked to, not simply the one before this:
 * somebody who was away for two publications should see everything that changed while they
 * were away, not only the last of it.
 *
 * There is no acknowledgment step in Release 1: a button to press would be one more thing
 * between somebody and the job. Having recorded something on the new Version is the farm's
 * evidence that they saw what it says, and it is evidence that cannot be clicked away by
 * accident.
 */
export const whatChangedFor = async (
  db: Pick<Database, "query" | "selectDistinct">,
  farmId: string,
  actorId: string,
  instance: { versionId: string; definitionId: string }
): Promise<{ from: number; to: number; changes: SopChange[] } | null> => {
  // Asked first, because it is the cheap question and the common answer: somebody who has
  // already worked on this Version is told nothing, and nothing else needs reading.
  const doneOnIt = await db.query.stepCompletion.findFirst({
    where: {
      farmId,
      recordedBy: actorId,
      instance: { versionId: instance.versionId },
    },
    columns: { id: true },
  });
  if (doneOnIt) {
    return null;
  }
  const version = await db.query.sopVersion.findFirst({
    where: { id: instance.versionId },
    columns: { number: true, content: true },
  });
  if (!version || version.number < 2) {
    // The first Version of an SOP changed nothing; it is the procedure.
    return null;
  }
  // The newest Version of this SOP they have actually worked to. Absent — they are new, or
  // were away — the Version before this one is the honest baseline.
  // Each Version once, rather than every Completion they ever made under it: a milker's year of one SOP is tens of
  // thousands of rows.
  const theirs = await db
    .selectDistinct({ versionId: sopInstance.versionId })
    .from(stepCompletion)
    .innerJoin(sopInstance, eq(sopInstance.id, stepCompletion.instanceId))
    .where(
      and(
        eq(stepCompletion.farmId, farmId),
        eq(stepCompletion.recordedBy, actorId),
        eq(sopInstance.definitionId, instance.definitionId)
      )
    );
  const workedVersionIds = new Set(theirs.map((one) => one.versionId));
  const earlier = await db.query.sopVersion.findMany({
    where: {
      definitionId: instance.definitionId,
      number: { lt: version.number },
    },
    orderBy: { number: "desc" },
    columns: { id: true, number: true, content: true },
  });
  const baseline =
    earlier.find((candidate) => workedVersionIds.has(candidate.id)) ??
    earlier[0];
  if (!baseline) {
    return null;
  }
  const changes = describeChanges(
    baseline.content as SopContent,
    version.content as SopContent
  );
  // Two Versions can differ in ways nobody doing the work would notice — a note, an English
  // translation. Announcing a change with nothing under it teaches people to ignore the
  // banner that matters.
  if (changes.length === 0) {
    return null;
  }
  return { from: baseline.number, to: version.number, changes };
};

/** How far into the farm's own day an instant falls, in minutes. The farm's clock is the
 *  one everything about times of day is measured on — a shed in Dhaka, not UTC. */
export const minuteOfFarmDay = (at: Date): number => {
  const [hour = 0, minute = 0] = farmTimeOf(at).split(":").map(Number);
  return hour * 60 + minute;
};

/** A minute of the farm's day as its clock writes it, "HH:MM". */
const clockAt = (minuteOfDay: number): string =>
  `${String(Math.floor(minuteOfDay / 60)).padStart(2, "0")}:${String(minuteOfDay % 60).padStart(2, "0")}`;

/**
 * When the farm's post was last due to be carried, as an instant — today's most recent
 * carrying moment, or yesterday's last one if the day has not reached its first.
 *
 * Everything raised before it goes in this digest; everything since waits for the next. Not
 * to be confused with an Alert's own `carriedAt`, which is when it actually went.
 */
export const postDueAt = (
  now: Date,
  times: readonly string[],
  quiet: QuietHours
): Date | null => {
  const day = farmDayOf(now);
  const today = lastCarryingMoment(minuteOfFarmDay(now), times, quiet);
  if (today !== null) {
    return atFarmTime(day, clockAt(today));
  }
  // Before today's first moment: yesterday's last one is the one that has passed.
  const yesterday = carryingMoments(times, quiet).at(-1);
  return yesterday === undefined
    ? null
    : atFarmTime(addDays(day, -1), clockAt(yesterday));
};

/** Entries the system could not settle on its own, oldest first. Asked the same way by
 *  every screen that shows them, so "needing a decision" cannot mean two things. */
export const openReviews = (
  db: Pick<Database, "query"> | Tx,
  farmId: string,
  limit: number
) =>
  db.query.needsReview.findMany({
    where: { farmId, resolvedAt: { isNull: true } },
    columns: { id: true, entity: true, entityId: true, reason: true },
    orderBy: { raisedAt: "asc" },
    limit,
  });

/** Every cow the farm is holding back — her milk from the tank, her carcass from the lorry,
 *  or both. Each screen sorts and counts by the hold it is actually about. */
export const heldByWithdrawal = async (
  db: Pick<Database, "query"> | Tx,
  farmId: string,
  now: Date
) => {
  const held = await db.query.animal.findMany({
    where: {
      farmId,
      // Either hold counts: her milk out of the tank, or her carcass off the lorry.
      OR: [
        { milkWithdrawalUntil: { gt: now } },
        { meatWithdrawalUntil: { gt: now } },
      ],
    },
    columns: {
      id: true,
      tagNumber: true,
      state: true,
      penId: true,
      milkWithdrawalUntil: true,
      meatWithdrawalUntil: true,
    },
  });
  return held.filter((beast) => isOnTheFarm(beast));
};

/** A numeric column's figure, or nothing. */
const figure = (value: string | null) =>
  value === null ? null : Number(value);

/** How much work waits on a checker's word for these Roles, by the same rule as the queue: a count, for a badge read on
 *  every page, where the queue itself — every piece with its Steps and its figures — would be far too much to ask. */
export const workAwaitingSignOffCount = async (
  db: Pick<Database, "select">,
  farmId: string,
  roles: readonly RoleName[]
): Promise<number> => {
  if (roles.length === 0) {
    return 0;
  }
  const [row] = await db
    .select({ waiting: sql<number>`count(*)::int` })
    .from(sopInstance)
    .where(
      and(
        eq(sopInstance.farmId, farmId),
        eq(sopInstance.state, AWAITING_SIGN_OFF),
        inArray(sopInstance.checkerRole, [...roles])
      )
    );
  return row?.waiting ?? 0;
};

/**
 * The work waiting on a checker's word, oldest done first: done, with a checker Role, and that Role one this person
 * holds. The one query every sign-off queue asks, so the Manager's home, the Owner's and the queue itself cannot
 * disagree about what waits.
 */
export const workAwaitingSignOff = async (
  db: Pick<Database, "query">,
  farmId: string,
  roles: readonly RoleName[],
  limit: number
) => {
  const rows = await db.query.sopInstance.findMany({
    where: {
      farmId,
      state: AWAITING_SIGN_OFF,
      checkerRole: { in: [...roles] },
    },
    with: {
      version: { columns: { content: true, number: true } },
      pen: {
        columns: { name: true },
        with: { shed: { columns: { name: true } } },
      },
      completions: {
        columns: {
          stepId: true,
          status: true,
          skipReason: true,
          outOfRange: true,
        },
      },
    },
    orderBy: { completedAt: "asc", id: "asc" },
    limit,
  });
  // What each came to, for a line on the checker's phone: the tank and the feed it wrote, read once for all of them.
  const ids = rows.map((row) => row.id);
  const [sessions, feedings] =
    ids.length === 0
      ? [[], []]
      : await Promise.all([
          db.query.milkingSession.findMany({
            where: { farmId, instanceId: { in: ids } },
            columns: {
              instanceId: true,
              bulkLiters: true,
              differenceLiters: true,
              flaggedAt: true,
            },
          }),
          db.query.feeding.findMany({
            where: { instanceId: { in: ids } },
            columns: {
              instanceId: true,
              shortfallPercent: true,
              flaggedAt: true,
            },
          }),
        ]);
  const milkOf = new Map(sessions.map((one) => [one.instanceId, one]));
  const fedOf = new Map(feedings.map((one) => [one.instanceId, one]));
  return rows.map(({ completions, ...row }) => {
    const milk = milkOf.get(row.id);
    const fed = fedOf.get(row.id);
    return {
      ...row,
      /** What it came to: done and skipped, the tank and the feed, late or flagged, and whether it is clean. */
      check: checkSummaryOf({
        dueAt: row.dueAt,
        graceMinutes: row.graceMinutes,
        completedAt: row.completedAt,
        steps: contentOf(row.version).steps,
        completions,
        milk: milk
          ? {
              bulkLiters: figure(milk.bulkLiters),
              differenceLiters: figure(milk.differenceLiters),
              flagged: milk.flaggedAt !== null,
            }
          : null,
        fed: fed
          ? {
              shortfallPercent: fed.shortfallPercent,
              flagged: fed.flaggedAt !== null,
            }
          : null,
      }),
    };
  });
};

/** Every piece of work the farm's day holds, done or not — but not work Called Off, which it no longer owes. */
export const daysWork = (
  db: Pick<Database, "query"> | Tx,
  farmId: string,
  now: Date
) => {
  const { from, to } = farmDayRange(now);
  return db.query.sopInstance.findMany({
    where: {
      farmId,
      dueAt: { gte: from, lt: to },
      state: { ne: "called_off" },
    },
    columns: { id: true, penId: true, state: true },
  });
};

/** The cause on a Pregnancy Check a service raised: the attempt — its service and the instant she was served. */
const ATTEMPT_CAUSE = /^service:(?<id>[^:]+):(?<servedAt>.+):\+(?<days>\d+)$/u;

/**
 * Moves every Pregnancy Check still open to the farm's new days after a service, as calving work moves when its
 * Parameters change: set from 45 days to 35, the Vet still came on the old day for every cow served before the change,
 * and the herd ran on two timings for six weeks. Done or closed checks stay as they were. Returned, so the trail says
 * which work went where.
 */
export const retimePregnancyChecks = async (
  tx: Tx,
  farmId: string,
  pregnancyCheckAfterDays: number
): Promise<{ instanceId: string; from: Date; to: Date }[]> => {
  const checks = await tx.query.sopInstance.findMany({
    where: { farmId, cause: { like: "service:%" } },
    columns: { id: true, cause: true, dueAt: true, state: true },
    orderBy: { dueAt: "asc", id: "asc" },
  });
  const moved: { instanceId: string; from: Date; to: Date }[] = [];
  for (const check of checks) {
    const servedAt = ATTEMPT_CAUSE.exec(check.cause ?? "")?.groups?.servedAt;
    if (!(servedAt && isOpen(check.state))) {
      continue;
    }
    const to = dueAfter(new Date(servedAt), pregnancyCheckAfterDays);
    if (to.getTime() === check.dueAt.getTime()) {
      continue;
    }
    moved.push({ instanceId: check.id, from: check.dueAt, to });
    // Sequential: one row each, a few dozen at most.
    // oxlint-disable-next-line no-await-in-loop
    await tx
      .update(sopInstance)
      .set({ dueAt: to })
      .where(eq(sopInstance.id, check.id));
  }
  return moved;
};
