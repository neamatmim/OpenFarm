import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import {
  and,
  eq,
  gte,
  inArray,
  isNull,
  like,
  notInArray,
  sql,
} from "@OpenFarm/db/operators";
import { dryOff } from "@OpenFarm/db/schema/breeding";
import { animal, animalMove, tagSequence } from "@OpenFarm/db/schema/herd";
import type { CalledOffBy } from "@OpenFarm/db/schema/instance";
import { sopInstance } from "@OpenFarm/db/schema/instance";
import { missing } from "@OpenFarm/db/schema/missing";
import { reservedAnimal } from "@OpenFarm/db/schema/reservation";
import type {
  AnimalState,
  CalvingLead,
  ExitState,
  Side,
  TargetWindow,
} from "@OpenFarm/domain";
import {
  EXIT_STATES,
  MAY_CALVE_FROM,
  OPEN_INSTANCE_STATES,
  formatTagNumber,
  farmDayOf,
  isExitState,
  canTransition,
  parseTagNumber,
  prefixForOrigin,
  sideOfState,
  stateAfterSideChange,
  startOfFarmDay,
} from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx, Trail } from "./audit";
import { requireBreed } from "./breed-store";
import type { CalvingWorkFollowed } from "./calving-work";
import { followExpectedCalving } from "./calving-work";
import { joinTheFattening } from "./joining-store";
import { lateEntry } from "./late";
import {
  assertNoDoseOwed,
  callOffPutOffReleases,
  holdPutOffDoses,
  raiseHeldDoses,
} from "./put-off-store";
import { callOffWork } from "./work-transitions";

/** What every way of arriving has to say about the Animal it makes. */
interface NewAnimalRows {
  sex: (typeof animal.$inferInsert)["sex"];
  side: Side;
  state: (typeof animal.$inferInsert)["state"];
  penId: string;
  source: (typeof animal.$inferInsert)["source"];
  /** Her breed, from the farm's list. */
  breedId?: string;
  birthDate?: Date;
  officialTag?: string;
  aliases?: string[];
  /** The number already written on her Ear Tag, for an animal the farm had before OpenFarm. Left out, she is given
   *  the next one. */
  tagNumber?: string;
}

/** Takes the next Tag Number for a prefix. Row-locked inside the caller's transaction, so
 *  two concurrent registrations cannot take the same number, and numbers never rewind. */
const nextTagNumber = async (
  tx: Tx,
  farmId: string,
  origin: Side
): Promise<string> => {
  const prefix = prefixForOrigin(origin);
  const [row] = await tx
    .insert(tagSequence)
    .values({ farmId, prefix, next: 2 })
    .onConflictDoUpdate({
      target: [tagSequence.farmId, tagSequence.prefix],
      set: { next: sql`${tagSequence.next} + 1` },
    })
    .returning({ next: tagSequence.next });
  if (!row) {
    throw new ORPCError("INTERNAL_SERVER_ERROR", {
      message: "Could not allocate a tag number",
    });
  }
  return formatTagNumber(prefix, row.next - 1);
};

/**
 * Takes the number already on an Ear Tag. The Manager tags the herd first and writes the register as they go, so each
 * row has to keep its own number: were the numbers handed out in file order, one refused row would move every tag
 * after it onto the wrong animal. The sequence moves past the number, so nothing registered later is given it again.
 */
const claimTagNumber = async (
  tx: Tx,
  farmId: string,
  origin: Side,
  written: string
): Promise<string> => {
  const parsed = parseTagNumber(written);
  if (!parsed) {
    throw new ORPCError("BAD_REQUEST", {
      message: `"${written}" is not a Tag Number, which is written like D-0001`,
      data: { refusal: "not_a_tag_number" },
    });
  }
  const prefix = prefixForOrigin(origin);
  const tagNumber = formatTagNumber(parsed.prefix, parsed.sequence);
  if (parsed.prefix !== prefix) {
    throw new ORPCError("BAD_REQUEST", {
      message: `${tagNumber} cannot go on the ${origin} side, whose numbers start with ${prefix}-`,
      data: { refusal: "tag_of_the_other_side" },
    });
  }
  // One claim of a written number at a time: two at once each found it free, and the second fell on the database's
  // own index with no word for it. The second now waits, and finds it taken.
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext(${`${farmId}:tag:${tagNumber}`}))`
  );
  const holder = await tx.query.animal.findFirst({
    where: { farmId, tagNumber },
    columns: { id: true },
  });
  if (holder) {
    throw new ORPCError("CONFLICT", {
      message: `${tagNumber} is already another animal's number`,
      data: { refusal: "tag_taken" },
    });
  }
  await tx
    .insert(tagSequence)
    .values({ farmId, prefix, next: parsed.sequence + 1 })
    .onConflictDoUpdate({
      target: [tagSequence.farmId, tagSequence.prefix],
      set: {
        next: sql`greatest(${tagSequence.next}, ${parsed.sequence + 1})`,
      },
    });
  return tagNumber;
};

/** The records an Animal's money is booked from, each by its id: what she was bought for, sold for, or handed between purses for. */
export interface HerRecords {
  intakeIds?: readonly string[];
  saleIds?: readonly string[];
  internalSaleIds?: readonly string[];
}

/**
 * The tag of the Animal each record was for, keyed by the record's id — so a line of money from her
 * Intake, her Sale or an Internal Sale of her can name her and lead to her page. Three reads at most,
 * whatever the number of records, and none for a kind with no ids.
 */
export const tagsOfHerRecords = async (
  db: Pick<Database, "query">,
  farmId: string,
  { intakeIds = [], saleIds = [], internalSaleIds = [] }: HerRecords
): Promise<Map<string, string>> => {
  const [intakes, sales, internals] = await Promise.all([
    intakeIds.length === 0
      ? []
      : db.query.intake.findMany({
          where: { farmId, id: { in: [...intakeIds] } },
          columns: { id: true, animalId: true },
        }),
    saleIds.length === 0
      ? []
      : db.query.sale.findMany({
          where: { farmId, id: { in: [...saleIds] } },
          columns: { id: true, animalId: true },
        }),
    internalSaleIds.length === 0
      ? []
      : db.query.internalSale.findMany({
          where: { farmId, id: { in: [...internalSaleIds] } },
          columns: { id: true, animalId: true },
        }),
  ]);
  const records = [...intakes, ...sales, ...internals];
  if (records.length === 0) {
    return new Map();
  }
  const animals = await db.query.animal.findMany({
    where: {
      farmId,
      id: { in: [...new Set(records.map((one) => one.animalId))] },
    },
    columns: { id: true, tagNumber: true },
  });
  const tagOf = new Map(animals.map((one) => [one.id, one.tagNumber]));
  return new Map(
    records.flatMap((one) => {
      const tag = tagOf.get(one.animalId);
      return tag ? [[one.id, tag] as const] : [];
    })
  );
};

/** The Animal with this Tag Number, whatever State it is in. */
export const requireAnimal = async (
  db: Pick<Database, "query">,
  farmId: string,
  tagNumber: string
) => {
  const row = await db.query.animal.findFirst({ where: { farmId, tagNumber } });
  if (!row) {
    throw new ORPCError("NOT_FOUND", {
      message: `No animal with tag ${tagNumber}`,
    });
  }
  return row;
};

/** What the trail and the herd's lists say about an Animal. */
export const animalSummaryColumns = {
  id: true,
  tagNumber: true,
  officialTag: true,
  aliases: true,
  sex: true,
  side: true,
  state: true,
  penId: true,
  source: true,
  ownerVentureId: true,
  breedId: true,
  birthDate: true,
  photoUpdatedAt: true,
  lactationNumber: true,
  lactationStartedAt: true,
  expectedCalvingAt: true,
  milkWithdrawalUntil: true,
  meatWithdrawalUntil: true,
  milkWithdrawalFromDoses: true,
  meatWithdrawalFromDoses: true,
  withdrawalShortenedAt: true,
  withdrawalShortenedReason: true,
} as const;

/** The Animal as the audit trail records it. Every animal-scoped event is keyed on the
 *  Animal's id — the same key `register` used — so its history reads back whole. */
export const readAnimal = async (tx: Tx, animalId: string) => {
  const row = await tx.query.animal.findFirst({
    where: { id: animalId },
    columns: animalSummaryColumns,
  });
  return row ?? null;
};

/** Every Animal read for a write: refuses an unknown tag, or one that has already left —
 *  an exited Animal's history stays and nothing may change it further. */
export const loadLiveAnimal = async (
  tx: Tx,
  farmId: string,
  tagNumber: string
) => {
  const row = await requireAnimal(tx, farmId, tagNumber);
  if (isExitState(row.state)) {
    throw new ORPCError("BAD_REQUEST", {
      message: `Animal ${tagNumber} has left the farm (${row.state}) and cannot be changed`,
      // The same word an Internal Sale refuses her with: she is gone, and nothing more is written of her.
      data: { refusal: "she_is_gone" },
    });
  }
  return row;
};

export const requirePen = async (tx: Tx, farmId: string, penId: string) => {
  const row = await tx.query.pen.findFirst({ where: { id: penId, farmId } });
  if (!row) {
    throw new ORPCError("NOT_FOUND", {
      message: "No such pen",
      data: { refusal: "no_such_pen" },
    });
  }
  // Everything that asks for a Pen puts something into it — an animal, the day's work, a Ration — and a retired Pen
  // takes nothing.
  if (row.retiredAt) {
    throw new ORPCError("BAD_REQUEST", {
      message: "That pen is retired: bring it back first",
      data: { refusal: "pen_retired" },
    });
  }
  return row;
};

/**
 * That an animal coming into Quarantine comes into a quarantine pen — the one place a bought animal is kept apart from
 * the herd until she is released. A farm with none is told to mark one first, which is a different thing to do from
 * choosing another pen.
 */
export const assertAQuarantinePen = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  into: { quarantine: boolean }
): Promise<void> => {
  if (into.quarantine) {
    return;
  }
  const any = await tx.query.pen.findFirst({
    where: { farmId, quarantine: true },
    columns: { id: true },
  });
  throw new ORPCError("BAD_REQUEST", {
    message: any
      ? "A bought animal comes into Quarantine in a quarantine pen"
      : "Mark a quarantine pen first",
    data: { refusal: any ? "not_a_quarantine_pen" : "no_quarantine_pen" },
  });
};

/**
 * An animal in Quarantine is walked only into a quarantine pen, whichever way the Move comes: by hand, by a phone's late
 * Batch, or by a Step. The Release walks him out once he is Fattening, so it is never refused; nor is a bull standing
 * outside one from before pens were marked, walked in. And no dairy animal is walked into one: a herd cow would stand
 * among bulls just bought from the haat (the Owner, 2026-10-07). A Fattening bull may go back in — the isolation pen,
 * where a sick one is kept apart, is a quarantine pen too.
 */
export const assertQuarantineStaysIn = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  beast: { state: AnimalState; side: Side },
  toPenId: string
): Promise<void> => {
  const into = await tx.query.pen.findFirst({
    where: { id: toPenId, farmId },
    columns: { quarantine: true },
  });
  if (beast.state !== "quarantine") {
    if (into?.quarantine && beast.side === "dairy") {
      throw new ORPCError("BAD_REQUEST", {
        message: "A quarantine pen is no place for the dairy herd",
        data: { refusal: "quarantine_pen_not_for_herd" },
      });
    }
    return;
  }
  if (!into?.quarantine) {
    throw new ORPCError("BAD_REQUEST", {
      message:
        "An animal in Quarantine stays in a quarantine pen until she is released",
      data: { refusal: "stays_in_quarantine" },
    });
  }
};

/**
 * The rows that make an Animal: the Animal itself and the Move that put it in its Pen.
 *
 * Takes a transaction rather than opening one, because an arrival writes more than an Animal —
 * an Intake records what the farm paid on the same day — and an Animal without the record of how
 * it arrived is exactly the thing a half-written transaction would leave behind.
 */
export const insertAnimal = async (
  tx: Tx,
  {
    id,
    farmId,
    actorId,
    input,
    now,
    reason,
    extra = {},
    arrivedAt = now,
  }: {
    /** Made by the caller, because the Audit Event naming the new Animal is written around
     *  this and has to know what it is naming before the row exists. */
    id: string;
    farmId: string;
    actorId: string;
    input: NewAnimalRows;
    now: Date;
    reason: string;
    /** Columns only one kind of arrival sets, such as an opening register's Lactation. */
    extra?: Partial<typeof animal.$inferInsert>;
    /** When she came into the Pen, if not when she was written down: a calf is in it from the hour she was
     *  born, and the movement log dates her by it. */
    arrivedAt?: Date;
  }
): Promise<{ tagNumber: string }> => {
  const into = await requirePen(tx, farmId, input.penId);
  if (input.state === "quarantine") {
    await assertAQuarantinePen(tx, farmId, into);
  }
  if (input.breedId !== undefined) {
    await requireBreed(tx, farmId, input.breedId);
  }
  // Where she came from, not where she stands: born on the farm she is D- whichever Side she is on (CONTEXT: Tag
  // Number), and a bull born here and crossed to Fattening keeps the D- on his ear.
  const origin: Side = input.source === "born" ? "dairy" : input.side;
  const tagNumber =
    input.tagNumber === undefined
      ? await nextTagNumber(tx, farmId, origin)
      : await claimTagNumber(tx, farmId, origin, input.tagNumber);
  await tx.insert(animal).values({
    id,
    farmId,
    tagNumber,
    officialTag: input.officialTag ?? null,
    aliases: input.aliases ?? [],
    sex: input.sex,
    side: input.side,
    state: input.state,
    penId: input.penId,
    source: input.source,
    breedId: input.breedId ?? null,
    birthDate: input.birthDate ?? null,
    ...extra,
    // In her State since she came — her Quarantine counts from the lorry, not from when it was typed.
    stateChangedAt: arrivedAt,
    createdAt: now,
    updatedAt: now,
  });
  await tx.insert(animalMove).values({
    id: uuidv7(now),
    farmId,
    animalId: id,
    fromPenId: null,
    toPenId: input.penId,
    fromSide: null,
    toSide: input.side,
    reason,
    movedBy: actorId,
    movedAt: arrivedAt,
  });
  return { tagNumber };
};

/**
 * Has anything moved her since this entry was recorded? A Correction can put her back only
 * while the farm has learned nothing newer about where she is; once it has, the Correction
 * is a fact about the past and where she stands is a fact about now.
 */
const movedSince = async (
  tx: Tx,
  animalId: string,
  recordedAt: Date,
  /** The Step whose own Move this would be, when a Step walked her. */
  completionId?: string
): Promise<boolean> => {
  const later = await tx.query.animalMove.findMany({
    where: { animalId, movedAt: { gt: recordedAt } },
    columns: { completionId: true },
  });
  // Its own Move is not news. The comparison is made here rather than in the query because
  // a Move nobody recorded through a Step has no Completion at all, and "not this one" in
  // SQL quietly means "not null and not this one" — which is every manual Move on the farm.
  return later.some((move) => move.completionId !== completionId);
};

/** Open work raised about one animal moves with her. */
const moveOpenWorkWith = (
  tx: Tx,
  farmId: string,
  animalId: string,
  penId: string
) =>
  tx
    .update(sopInstance)
    .set({ penId })
    .where(
      and(
        eq(sopInstance.farmId, farmId),
        eq(sopInstance.animalId, animalId),
        inArray(sopInstance.state, [...OPEN_INSTANCE_STATES])
      )
    );

/** Nothing she has left may move her: a Move of her is the world having moved under it, so it is late (ADR 0004). */
const refuseOnceSheHasLeft = (her: { state: AnimalState }) => {
  if (isExitState(her.state)) {
    throw lateEntry(`This animal has left the farm (${her.state})`, {
      refusal: "she_is_gone",
    });
  }
};

/** No Expected Calving: what a calved, aborted, crossed or departed cow's row says about the calving that no longer
 *  applies. */
const NO_EXPECTED_CALVING = {
  expectedCalvingAt: null,
  expectedCalvingServiceId: null,
} as const;

/**
 * The calving the farm expected no longer applies to her — she calved, lost it, or is on a Side with no calving to
 * prepare for — so the date goes, and the calving work still owed goes with it. Whether she was carrying stays in her
 * Pregnancy Checks; working out a new date, when there is one, is breeding's.
 */
export const forgetExpectedCalving = async (
  tx: Tx,
  farmId: string,
  her: { id: string; lactationNumber: number },
  {
    now,
    calvingLeadDays,
    trail,
  }: {
    now: Date;
    /** How far before her Expected Calving each piece of calving work falls, for the work to close by. */
    calvingLeadDays: Record<CalvingLead, number>;
    /** The trail of the request that means she is no longer expected to calve: the work it calls off is written there. */
    trail: Trail;
  }
): Promise<CalvingWorkFollowed> => {
  await tx
    .update(animal)
    .set({ ...NO_EXPECTED_CALVING, updatedAt: now })
    .where(and(eq(animal.id, her.id), eq(animal.farmId, farmId)));
  return followExpectedCalving(
    tx,
    {
      id: her.id,
      farmId,
      lactationNumber: her.lactationNumber,
      expectedCalvingAt: null,
    },
    calvingLeadDays,
    { expectedAgain: false, trail }
  );
};

/** A crossing made before her State last changed was made of an animal she no longer is: taken, it dated her Fattening
 *  from before a pregnancy recorded since. Late, and a person decides. */
const refuseACrossingSinceChanged = (
  crossing: boolean,
  stateChangedAt: Date | undefined,
  movedAt: Date
) => {
  if (crossing && stateChangedAt && stateChangedAt > movedAt) {
    throw lateEntry("Her State has changed since this was made", {
      refusal: "state_changed_since",
    });
  }
};

/**
 * Walks an animal to a Pen and records the journey — the one place a Move is written, so a
 * Move the Playbook made and a Move somebody recorded by hand obey the same rules.
 *
 * Open work raised about her follows her. Without that, drying a cow off leaves the checks
 * raised about her standing in the milking pen: the Staff assigned where she now is never
 * see them, and the ones assigned where she was are sent to fetch a cow who is not there.
 *
 * A Pen belongs to a Shed, not to a Side, so the Move says which Side she lands on. Crossing is a
 * Move like any other (the glossary, and the Owner's lifecycle decision): she takes the State the
 * other Side gives her, reached when she was walked across, and a Dairy forecast she no longer has
 * any use for goes — her Expected Calving, and the calving work it had raised.
 */
export const walkTo = async (
  tx: Tx,
  entry: {
    farmId: string;
    beast: {
      id: string;
      penId: string;
      side: Side;
      state: AnimalState;
      lactationNumber: number;
      expectedCalvingAt: Date | null;
      /** Whose animal she is, where she is not the Farm's own. */
      ownerVentureId?: string | null;
      /** When she reached her State, for a crossing held on a phone. */
      stateChangedAt?: Date;
    };
    toPenId: string;
    /** The Side she lands on; her own, unless she is crossing. */
    toSide?: Side;
    /** The Target Window a crossing to Fattening puts her on: the next Eid where none is said. */
    targetWindow?: TargetWindow;
    reason?: string | null;
    /** The Step that walked her, when the Playbook was what moved her. */
    completionId?: string | null;
    movedBy: string | null;
    movedAt: Date;
    /** The client's own id for the Move, so an outbox replay is the same fact rather than a
     *  second journey. */
    id?: string;
    now: Date;
    /** How far before her Expected Calving each piece of calving work falls, for the work to close by. */
    calvingLeadDays: Record<CalvingLead, number>;
    /** The trail of the Move: calving work a crossing calls off is written there. */
    trail: Trail;
  }
): Promise<void> => {
  const { beast } = entry;
  refuseOnceSheHasLeft(beast);
  // Judged by the Side she lands on: a cow crossing to Fattening is no longer the dairy herd.
  await assertQuarantineStaysIn(
    tx,
    entry.farmId,
    { ...beast, side: entry.toSide ?? beast.side },
    entry.toPenId
  );
  // Somebody walked her somewhere after this Move was made — a phone held it out of signal, or the Step was recorded
  // late. Walking her now would put her back where she has since left, so it is late, and a person decides.
  if (
    await movedSince(
      tx,
      beast.id,
      entry.movedAt,
      entry.completionId ?? undefined
    )
  ) {
    throw lateEntry("This animal has been moved since", {
      refusal: "moved_since",
    });
  }
  const toSide = entry.toSide ?? beast.side;
  const crossing = toSide !== beast.side;
  refuseACrossingSinceChanged(crossing, beast.stateChangedAt, entry.movedAt);
  const state = crossing
    ? stateAfterSideChange(beast.state, toSide)
    : beast.state;
  if (!state) {
    throw new ORPCError("BAD_REQUEST", {
      message: `An animal in state ${beast.state} cannot move to the ${toSide} side`,
    });
  }
  if (crossing && toSide === "dairy" && beast.ownerVentureId) {
    // A Venture owns bought-in Fattening cattle and nothing else. Walking one of its animals across to
    // Dairy would make her a Dairy cow an Investor owns, which is not a thing the arrangement has —
    // and it would change whose she is without anybody selling her. She goes by Internal Sale or not
    // at all.
    throw new ORPCError("BAD_REQUEST", {
      message: "A Venture's animal cannot cross to the Dairy side",
      data: { refusal: "venture_owns_her" },
    });
  }
  // Expected Calving is a forecast of Dairy work, and Fattening has none for her to do.
  const forecastGoes =
    toSide === "fattening" && beast.expectedCalvingAt !== null;
  await tx
    .update(animal)
    .set({
      penId: entry.toPenId,
      side: toSide,
      state,
      ...(state === beast.state ? {} : { stateChangedAt: entry.movedAt }),
      updatedAt: entry.now,
    })
    .where(and(eq(animal.farmId, entry.farmId), eq(animal.id, beast.id)));
  const moveId = entry.id ?? uuidv7(entry.movedAt);
  await tx
    .insert(animalMove)
    .values({
      id: moveId,
      farmId: entry.farmId,
      animalId: beast.id,
      fromPenId: beast.penId,
      toPenId: entry.toPenId,
      fromSide: beast.side,
      toSide,
      reason: entry.reason ?? null,
      completionId: entry.completionId ?? null,
      movedBy: entry.movedBy,
      movedAt: entry.movedAt,
    })
    .onConflictDoNothing();
  await moveOpenWorkWith(tx, entry.farmId, beast.id, entry.toPenId);
  if (forecastGoes) {
    await forgetExpectedCalving(tx, entry.farmId, beast, entry);
  }
  // Walked across to Fattening, she joins a Season: the Move's own, so a replay of it joins her once.
  if (crossing && toSide === "fattening") {
    const already = await tx.query.fatteningJoining.findFirst({
      where: { moveId },
      columns: { id: true },
    });
    if (!already) {
      await joinTheFattening(tx, {
        farmId: entry.farmId,
        animalId: beast.id,
        joinedAt: entry.movedAt,
        how: "crossed",
        moveId,
        targetWindow: entry.targetWindow,
        recordedBy: entry.movedBy,
        now: entry.now,
      });
    }
  }
};

/**
 * Calls off the work a happening raised, when the farm no longer believes the happening.
 *
 * A Heat a Correction withdrew is the case: its AI work would still send somebody to serve a cow who was not in heat.
 * Only open work — anything already done was done.
 */
export const callOffWorkRaisedBy = (
  tx: Tx,
  farmId: string,
  happeningKey: string,
  trail: Trail,
  by: CalledOffBy = "heat_withdrawn"
) =>
  callOffWork(
    tx,
    farmId,
    // The cause is `<happening key>:+<days>`; the key alone is the happening.
    like(sopInstance.cause, `${happeningKey}:%`),
    { trail, by }
  );

/** Only from the State this was decided on: she has not left, and nothing has moved her on meanwhile. */
const stillIn = (farmId: string, her: { id: string; state: AnimalState }) =>
  and(
    eq(animal.id, her.id),
    eq(animal.farmId, farmId),
    eq(animal.state, her.state)
  );

/**
 * She reaches a State on her own Side because of something the farm recorded: she was found in calf, she was dried
 * off, she lost the calf, she was confirmed ready for sale. When she reached it is `at`, not when somebody wrote it
 * down — anything a State raises counts from there. Every date about a pregnancy is breeding's to work out. Dried off
 * from milk, the day is kept as her Lactation's Dry-off, which her next calving does not overwrite.
 *
 * Leaving Quarantine, by the Release's Step or by hand, he goes only when no arrival dose is owed him, and any Release
 * raised again for him is owed no more: said here so that no way out of Quarantine can forget either. Confirmed Ready
 * for Sale, the doses put off for her are held; back to Fattening, they are owed again from that day.
 *
 * Not calving, which is `calves`; not a way across to the other Side, which is a Move (`walkTo`); not out of the herd,
 * which is `leaves`. And nothing she has left may enter anything.
 */
export const entersState = async (
  tx: Tx,
  farmId: string,
  her: { id: string; side: Side; state: AnimalState },
  {
    state,
    at,
    now,
    trail,
    byWork = null,
  }: {
    state: AnimalState;
    at: Date;
    now: Date;
    /** Where what follows a change of State is written: the Release work called off. */
    trail: Trail;
    /** The work this change is recorded on, which is done rather than called off. */
    byWork?: string | null;
  }
): Promise<void> => {
  if (state === her.state) {
    return;
  }
  const leavingQuarantine = her.state === "quarantine";
  if (
    state === "milking" ||
    isExitState(state) ||
    sideOfState(state) !== her.side
  ) {
    throw new ORPCError("BAD_REQUEST", {
      message: `An animal reaches ${state} by a record of it — a calving, a Move, a sale or a death — not by a change of State`,
    });
  }
  if (!canTransition(her.state, state)) {
    throw new ORPCError("BAD_REQUEST", {
      message: `An animal cannot go from ${her.state} to ${state}`,
      data: { refusal: "no_such_change_of_state" },
    });
  }
  if (leavingQuarantine) {
    // By hand, the doses owed by now: let out on a day past, he would owe none of those that fell due since.
    await assertNoDoseOwed(tx, farmId, her.id, byWork ? at : now);
  }
  const [reached] = await tx
    .update(animal)
    .set({ state, stateChangedAt: at, updatedAt: now })
    .where(stillIn(farmId, her))
    .returning({
      id: animal.id,
      lactationNumber: animal.lactationNumber,
      lactationStartedAt: animal.lactationStartedAt,
    });
  if (!reached) {
    throw new ORPCError("BAD_REQUEST", {
      message: "This animal is no longer where this was decided on",
      data: { refusal: "moved_on_since" },
    });
  }
  // Out of milk: the day her Lactation ended, kept past the calving that will overwrite her State.
  if (state === "dry" && her.state === "milking") {
    await tx
      .insert(dryOff)
      .values({
        id: uuidv7(now),
        farmId,
        animalId: reached.id,
        lactationNumber: reached.lactationNumber,
        lactationStartedAt: reached.lactationStartedAt,
        driedAt: at,
        createdAt: now,
      })
      .onConflictDoNothing();
  }
  if (leavingQuarantine) {
    await callOffPutOffReleases(tx, farmId, reached.id, trail, byWork);
  }
  if (state === "ready_for_sale") {
    await holdPutOffDoses(tx, farmId, reached.id, trail, byWork);
  }
  if (her.state === "ready_for_sale") {
    await raiseHeldDoses(tx, farmId, reached.id, at, now, trail);
  }
};

/**
 * She calved: in milk from the hour she calved, her next Lactation begun, and the calving the farm expected behind
 * her — left standing, its date would read as her next calving and the work before it would come round again, so it
 * goes with the calving work still owed. A cow still in milk may calve again, and that begins a Lactation too.
 */
export const calves = async (
  tx: Tx,
  farmId: string,
  her: { id: string; side: Side; state: AnimalState; lactationNumber: number },
  {
    at,
    now,
    calvingLeadDays,
    trail,
  }: {
    at: Date;
    now: Date;
    /** How far before her Expected Calving each piece of calving work falls, for the work to close by. */
    calvingLeadDays: Record<CalvingLead, number>;
    /** The trail of the calving: the calving work it calls off is written there. */
    trail: Trail;
  }
): Promise<{ lactationNumber: number; calvingWork: CalvingWorkFollowed }> => {
  if (!(MAY_CALVE_FROM as readonly string[]).includes(her.state)) {
    throw new ORPCError("BAD_REQUEST", {
      message: `A ${her.state.replace("_", " ")} does not calve`,
      data: { refusal: "calving_of_a_cow_not_in_calf" },
    });
  }
  const lactationNumber = her.lactationNumber + 1;
  const [calved] = await tx
    .update(animal)
    .set({
      state: "milking",
      stateChangedAt: at,
      lactationNumber,
      lactationStartedAt: at,
      updatedAt: now,
    })
    .where(stillIn(farmId, her))
    .returning({ id: animal.id });
  if (!calved) {
    throw new ORPCError("BAD_REQUEST", {
      message: "This animal is no longer where this was decided on",
      data: { refusal: "moved_on_since" },
    });
  }
  const calvingWork = await forgetExpectedCalving(
    tx,
    farmId,
    { id: her.id, lactationNumber },
    { now, calvingLeadDays, trail }
  );
  return { lactationNumber, calvingWork };
};

/**
 * That she was here at a moment she is said to have left: no earlier than her last Move — the one that brought her, or
 * walked her where she stood. A Sale or a death dated before she came was taken: her Pen history ended before it began,
 * the money was dated before what she was bought for, and her death fell in a month she was not on the farm.
 */
const assertWasHereAt = async (tx: Tx, animalId: string, at: Date) => {
  const [last] = await tx.query.animalMove.findMany({
    where: { animalId },
    columns: { movedAt: true },
    orderBy: { movedAt: "desc", id: "desc" },
    limit: 1,
  });
  // Nor before the Internal Sale that made her whose she is: an Internal Sale writes no Move, and a Sale put before it
  // was read as the old owner's, her new owner's Holding of her never ending.
  const [handedOver] = await tx.query.internalSale.findMany({
    where: { animalId },
    columns: { soldOn: true },
    orderBy: { soldOn: "desc", id: "desc" },
    limit: 1,
  });
  const theirsFrom = handedOver ? startOfFarmDay(handedOver.soldOn) : null;
  if (theirsFrom && at < theirsFrom) {
    throw new ORPCError("BAD_REQUEST", {
      message:
        "She was sold on after that: she cannot leave before she was her new owner's",
      data: { refusal: "before_she_was_here", since: theirsFrom.toISOString() },
    });
  }
  if (last && at < last.movedAt) {
    throw new ORPCError("BAD_REQUEST", {
      message:
        "She was not there yet, or was moved after that: an animal cannot leave before her last Move",
      data: {
        refusal: "before_she_was_here",
        since: last.movedAt.toISOString(),
      },
    });
  }
};

/**
 * Takes an Animal out of the herd: the exit State, when she went, and the work about her shut.
 *
 * One place for every way out, because they are the same act with different paperwork — a
 * Mortality has a cause and a disposal, a Sale has a buyer and a lorry, and the herd should not
 * be able to tell the difference in how it lets go of her. Anything that only one of them does
 * belongs in its own procedure, not here.
 *
 * `at` is when she actually went, not when somebody wrote it down: a cow found dead at dawn and
 * recorded at noon reached that State at dawn, and a State-triggered SOP counts from there.
 *
 * She leaves once. And a forecast of Dairy work goes with her: her Expected Calving would
 * otherwise go on being re-timed, and raising calving work, for a cow who is not here.
 */
export const leaves = async (
  tx: Tx,
  farmId: string,
  her: { id: string },
  {
    state,
    at,
    now,
    trail,
  }: {
    state: ExitState;
    at: Date;
    now: Date;
    /** The trail of her leaving — the Sale, the death: the work it calls off is written there. */
    trail: Trail;
  }
): Promise<{ workClosed: number }> => {
  await assertWasHereAt(tx, her.id, at);
  const [left] = await tx
    .update(animal)
    .set({
      state,
      stateChangedAt: at,
      ...NO_EXPECTED_CALVING,
      updatedAt: now,
    })
    .where(
      and(
        eq(animal.id, her.id),
        eq(animal.farmId, farmId),
        notInArray(animal.state, [...EXIT_STATES])
      )
    )
    .returning({ id: animal.id });
  if (!left) {
    // Recording a second exit over the first would lose which one the farm stands behind.
    throw new ORPCError("BAD_REQUEST", {
      message: "This animal has already left the farm",
      data: { refusal: "she_is_gone" },
    });
  }
  // Missing no more: a Missing still open — not written off — when she is sold, dies or is culled is closed at her
  // leaving. Left open, her page went on saying she was missing, and a Found took her back.
  if (state !== "lost") {
    await tx
      .update(missing)
      .set({ foundAt: at })
      .where(
        and(
          eq(missing.animalId, her.id),
          isNull(missing.foundAt),
          isNull(missing.writtenOffAt)
        )
      );
  }
  // Promised to a buyer and gone another way: the farm cannot keep the promise, and what he paid ahead is still his. Why
  // is the State she left as.
  if (state !== "sold") {
    await tx
      .update(reservedAnimal)
      .set({ letGoOn: farmDayOf(at), letGoWhy: state })
      .where(
        and(
          eq(reservedAnimal.animalId, her.id),
          isNull(reservedAnimal.saleId),
          isNull(reservedAnimal.letGoOn)
        )
      );
  }
  // Work about her outlives her otherwise: a dose due tomorrow, a weigh-in raised last week,
  // both going late and sending somebody to fetch an animal who is not there. The calving work
  // her forecast raised is among it. Called Off, not Missed: nobody fell short, and her leaving
  // is named in each piece's trail.
  const settled = await callOffWork(
    tx,
    farmId,
    eq(sopInstance.animalId, her.id),
    {
      trail,
      by: "animal_left",
    }
  );
  return { workClosed: settled.length };
};

/** What walking her as a Step said did: where from and to, whether she went, and whether it could not be put right. */
export interface WalkedByStep {
  fromPenId: string | null;
  toPenId: string;
  moved: boolean;
  /** She has been walked on since, so she stays where the farm last saw her. */
  movedSince: boolean;
}

/**
 * Walks her as a Step says, keyed on its Step Completion — first time, again, or put right. One Move per Completion:
 * a replayed entry or a Correction changes where she went rather than sending her on a second journey, and a Step
 * corrected to a skip takes the journey back.
 *
 * What it will not do is rewrite where she is when anything has moved her since the Step was recorded — that is a fact
 * the farm has and this Step does not, so the Move says what the Step now says and she stays where she was last seen.
 * Asked of the Moves themselves, not of where she is standing: a cow walked away and back again is standing where the
 * Step left her, and is still a cow the farm has learned something newer about.
 */
export const walkByStep = async (
  tx: Tx,
  entry: {
    farmId: string;
    beast: Parameters<typeof walkTo>[1]["beast"];
    completionId: string;
    /** Where the Step says she went, or nothing for a Step now saying she was not walked. */
    toPenId: string | null;
    movedBy: string;
    movedAt: Date;
    now: Date;
    trail: Trail;
    calvingLeadDays: Record<CalvingLead, number>;
  }
): Promise<WalkedByStep | null> => {
  const { beast, completionId } = entry;
  refuseOnceSheHasLeft(beast);
  const already = await tx.query.animalMove.findFirst({
    where: { completionId },
    columns: { id: true, fromPenId: true, toPenId: true },
  });
  const somethingMovedHer = await movedSince(
    tx,
    beast.id,
    entry.movedAt,
    completionId
  );

  if (entry.toPenId === null) {
    if (!already) {
      return null;
    }
    if (somethingMovedHer) {
      return {
        fromPenId: already.fromPenId,
        toPenId: already.toPenId,
        moved: false,
        movedSince: true,
      };
    }
    await tx
      .delete(animalMove)
      .where(eq(animalMove.completionId, completionId));
    if (already.fromPenId) {
      await tx
        .update(animal)
        .set({ penId: already.fromPenId, updatedAt: entry.now })
        .where(eq(animal.id, beast.id));
      await moveOpenWorkWith(tx, entry.farmId, beast.id, already.fromPenId);
    }
    return null;
  }

  const { toPenId } = entry;
  await assertQuarantineStaysIn(tx, entry.farmId, beast, toPenId);
  const fromPenId = already?.fromPenId ?? beast.penId;
  if (already) {
    // What the Step now says, whatever becomes of her.
    await tx
      .update(animalMove)
      .set({ toPenId })
      .where(eq(animalMove.completionId, completionId));
  }
  if (somethingMovedHer) {
    return { fromPenId, toPenId, moved: false, movedSince: true };
  }
  if (already) {
    await tx
      .update(animal)
      .set({ penId: toPenId, updatedAt: entry.now })
      .where(eq(animal.id, beast.id));
    await moveOpenWorkWith(tx, entry.farmId, beast.id, toPenId);
  } else if (fromPenId !== toPenId) {
    await walkTo(tx, {
      farmId: entry.farmId,
      beast,
      toPenId,
      completionId,
      movedBy: entry.movedBy,
      movedAt: entry.movedAt,
      now: entry.now,
      calvingLeadDays: entry.calvingLeadDays,
      trail: entry.trail,
    });
  }
  return {
    fromPenId,
    toPenId,
    moved: fromPenId !== toPenId,
    movedSince: false,
  };
};

/**
 * Puts right the hour a calving happened, for what it dated in the herd: the Lactation it began and the moment she
 * reached Milking — while that is still the Lactation and the Milking it began — and each calf's birth and her arrival
 * in the Pen. A stillborn calf's death moves with her hour too, which is the mortality's to put right.
 */
export const redateCalving = async (
  tx: Tx,
  farmId: string,
  calving: {
    damId: string;
    lactationNumber: number;
    from: Date;
    to: Date;
    calfIds: string[];
  },
  now: Date
): Promise<void> => {
  // Not past anything her calves have done since: born after the Move that walked her out of the Pen she was born in,
  // her Pen history said she stood where she did not, and her feed was charged to the wrong Pen.
  if (calving.calfIds.length > 0) {
    const [walked] = await tx.query.animalMove.findMany({
      where: {
        animalId: { in: calving.calfIds },
        fromPenId: { isNotNull: true },
        movedAt: { lte: calving.to },
      },
      columns: { id: true },
      limit: 1,
    });
    if (walked) {
      throw new ORPCError("BAD_REQUEST", {
        message:
          "A calf was walked before that time: the calving cannot be put after it",
        data: { refusal: "calf_moved_before_that" },
      });
    }
  }
  const dam = await tx.query.animal.findFirst({
    where: { id: calving.damId, farmId },
    columns: { lactationNumber: true, state: true, stateChangedAt: true },
  });
  if (dam?.lactationNumber === calving.lactationNumber) {
    const stillFromThisCalving =
      dam.state === "milking" &&
      dam.stateChangedAt.getTime() === calving.from.getTime();
    await tx
      .update(animal)
      .set({
        lactationStartedAt: calving.to,
        ...(stillFromThisCalving ? { stateChangedAt: calving.to } : {}),
        updatedAt: now,
      })
      .where(and(eq(animal.id, calving.damId), eq(animal.farmId, farmId)));
  }
  for (const calfId of calving.calfIds) {
    // oxlint-disable-next-line no-await-in-loop
    await tx
      .update(animal)
      .set({ birthDate: calving.to, updatedAt: now })
      .where(and(eq(animal.id, calfId), eq(animal.farmId, farmId)));
    // She came into the Pen the hour she was born, so her arrival moves with it.
    // oxlint-disable-next-line no-await-in-loop
    await tx
      .update(animalMove)
      .set({ movedAt: calving.to })
      .where(
        and(eq(animalMove.animalId, calfId), isNull(animalMove.fromPenId))
      );
  }
};

/**
 * Brings back an animal whose Sale or death the Owner voided, written against the wrong animal: the State she left from,
 * from when she was in it. The work raised about her since she left — a carcass to dispose of — is called off; the
 * work her leaving called off stays called off, and the day raises what she is owed from here.
 */
export const comesBackFromAVoidedExit = async (
  tx: Tx,
  farmId: string,
  her: { id: string },
  {
    state,
    since,
    leftAt,
    now,
    trail,
    voided,
  }: {
    state: AnimalState;
    since: Date;
    leftAt: Date;
    now: Date;
    trail: Trail;
    /** What was voided: her death, or her Sale. */
    voided: "death" | "sale";
  }
): Promise<void> => {
  const gone = await tx.query.animal.findFirst({
    where: { id: her.id, farmId },
    columns: { state: true, tagNumber: true },
  });
  const [back] = await tx
    .update(animal)
    .set({ state, stateChangedAt: since, updatedAt: now })
    .where(
      and(
        eq(animal.id, her.id),
        eq(animal.farmId, farmId),
        inArray(animal.state, [...EXIT_STATES])
      )
    )
    .returning({ id: animal.id });
  if (!back) {
    throw new ORPCError("BAD_REQUEST", {
      message: "Only an animal who has left the farm can come back",
    });
  }
  // On her own trail, under whoever voided it: who wrote her gone is on the record that was voided, and who brought
  // her back is here, where her page reads.
  await trail(
    tx,
    { entity: "animal", entityId: her.id, action: "update" },
    {
      before: {
        tagNumber: gone?.tagNumber ?? null,
        state: gone?.state ?? null,
      },
      after: { tagNumber: gone?.tagNumber ?? null, state, backFrom: voided },
    }
  );
  await callOffWork(
    tx,
    farmId,
    and(eq(sopInstance.animalId, her.id), gte(sopInstance.createdAt, leftAt)) ??
      eq(sopInstance.animalId, her.id),
    { trail, by: "exit_voided" }
  );
};

/**
 * Puts right how she left: the way she went, or the moment. Only for an animal who has left — an animal still on the
 * farm has no leaving to correct — and never a way back into the herd: whichever State it says, it is an exit State.
 * Whether it may be put right, and why, is the Correction's to settle before it gets here.
 */
export const correctHowSheLeft = async (
  tx: Tx,
  farmId: string,
  her: { id: string },
  { state, at, now }: { state?: ExitState; at?: Date; now: Date }
): Promise<void> => {
  if (!(state || at)) {
    return;
  }
  if (at) {
    await assertWasHereAt(tx, her.id, at);
  }
  const [corrected] = await tx
    .update(animal)
    .set({
      ...(state ? { state } : {}),
      ...(at ? { stateChangedAt: at } : {}),
      updatedAt: now,
    })
    .where(
      and(
        eq(animal.id, her.id),
        eq(animal.farmId, farmId),
        inArray(animal.state, [...EXIT_STATES])
      )
    )
    .returning({ id: animal.id });
  if (!corrected) {
    throw new ORPCError("BAD_REQUEST", {
      message: "Only how an animal left the farm can be put right here",
    });
  }
};

/**
 * Brings an animal written off as Lost back into the herd, found after all: the State she was in when she was written
 * off, from when she was in it. Only an animal who left as Lost — a death or a Sale is never undone by a Found. The work
 * her leaving called off stays called off; what she is owed from here the day raises again.
 */
export const comesBack = async (
  tx: Tx,
  farmId: string,
  her: { id: string },
  {
    state,
    since,
    now,
    expectedCalving,
  }: {
    state: AnimalState;
    since: Date;
    now: Date;
    /** The calving she was expected to make when written off, and its Service: she comes back carrying it. */
    expectedCalving: { at: Date | null; serviceId: string | null };
  }
): Promise<void> => {
  const [back] = await tx
    .update(animal)
    .set({
      state,
      stateChangedAt: since,
      expectedCalvingAt: expectedCalving.at,
      expectedCalvingServiceId: expectedCalving.serviceId,
      updatedAt: now,
    })
    .where(
      and(
        eq(animal.id, her.id),
        eq(animal.farmId, farmId),
        eq(animal.state, "lost")
      )
    )
    .returning({ id: animal.id });
  if (!back) {
    throw new ORPCError("BAD_REQUEST", {
      message: "Only an animal written off as Lost can come back",
    });
  }
};
