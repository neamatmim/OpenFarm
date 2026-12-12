import type { Database } from "@OpenFarm/db";
import { uuidv7 as newId } from "@OpenFarm/db/ids";
import { eq } from "@OpenFarm/db/operators";
import { ANIMAL_SOURCES, SEXES, animal, retag } from "@OpenFarm/db/schema/herd";
import type { AnimalState, Disposal, MortalityKind } from "@OpenFarm/domain";
import {
  DISPOSALS,
  HEAT,
  ENTRY_STATES,
  EXIT_STATES,
  MORTALITY_KINDS,
  LIVE_STATES,
  SIDES,
  STATES,
  failedAttempts,
  farmDayOf,
  lactationView,
  sideOfState,
  tagNumberAsWritten,
} from "@OpenFarm/domain";
import type { MessageKey } from "@OpenFarm/i18n";
import { LANGUAGES, translate } from "@OpenFarm/i18n";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { clearNoticesAbout } from "../alerts-store";
import { herRecord } from "../animal-record";
import { asACheck } from "../as-a-check";
import type { Trail, Tx } from "../audit";
import { audited } from "../audit";
import {
  BODY_CONDITION_SHOWN,
  bodyConditionsOf,
  latestBodyConditions,
} from "../body-condition-store";
import { breedNamed } from "../breed-store";
import {
  expectedCalvingWithinReach,
  pregnancyTimesOf,
} from "../breeding-store";
import { calfLossesOf } from "../calf-losses-store";
import { followExpectedCalving } from "../calving-work";
import { changeByOf } from "../closed-month-store";
import type { Context } from "../context";
import {
  animalFactsCorrection,
  animalFactsCorrectionInput,
} from "../corrections/animal-facts";
import { correct, reasonInput } from "../corrections/correction";
import {
  expectedCalvingCorrection,
  expectedCalvingCorrectionInput,
} from "../corrections/expected-calving";
import {
  mortalityCorrection,
  mortalityCorrectionInput,
} from "../corrections/mortality";
import {
  registrationCorrection,
  registrationCorrectionInput,
} from "../corrections/registration";
import {
  weighInByHandCorrection,
  weighInByHandCorrectionInput,
} from "../corrections/weigh-in-by-hand";
import { csvLineAsWritten, parseCsvTable, toCsv } from "../csv";
import { tellOfTheDeath } from "../death-notice";
import { adultDeathsOf, herdHealthOf } from "../deaths-store";
import { earnestMetOn } from "../earnest-store";
import { animalPhotoEntry, animalPhotoInput } from "../entries/animal-photo";
import { recordNow, recordNowOnce } from "../entries/entry";
import { moveEntry, moveInput } from "../entries/move";
import { entryIdInput } from "../entries/taken-once";
import type { GainReadingFarm } from "../expected-gain-store";
import { farmDay, momentOnDay } from "../farm-clock";
import { fatteningOf, startOfFattening } from "../fattening-store";
import { herFirstDay } from "../first-day";
import {
  theConclusionAndWhatFollowed,
  withPrescriptions,
} from "../health-store";
import {
  animalSummaryColumns,
  calves,
  comesBack,
  entersState,
  forgetExpectedCalving,
  insertAnimal,
  leaves,
  loadLiveAnimal,
  readAnimal,
  requireAnimal,
} from "../herd-store";
import { protectedProcedure } from "../index";
import { isOnTheFarm } from "../instances-store";
import {
  costToDateOf,
  makeGood,
  takeBackMadeGood,
  takenOnByTheFarm,
} from "../made-good-store";
import {
  markFound,
  markWrittenOff,
  missingOf,
  openMissing,
  readMissing,
} from "../missing-store";
import { receiptInput } from "../money-inputs";
import {
  deathNeedsAPhoto,
  keepDeathPhoto,
  mortalityOf,
  readMortality,
  recordMortality,
  writeDisposal,
} from "../mortality-store";
import { moveToPutRight, putMoveOnDay } from "../move-correction";
import type { Raised } from "../notice";
import { inPenSinceOf } from "../pen-since-store";
import { pushRaised } from "../push-send";
import { arrivalDosesOwed } from "../put-off-store";
import { languageOf } from "../reader-language";
import { owingOnHerSale } from "../receivable-store";
import type { RegisterPurchase } from "../register-purchase";
import { boughtAt, writeRegisterPurchase } from "../register-purchase";
import { forbidden, requirePersonalSession, requireRole } from "../roles";
import {
  animalsInScopeWhere,
  readsTheClinicalRecord,
  readsWhatSheCost,
  requireAnimalInScope,
  requireLookUp,
} from "../scope";
import { aimedAs, theirVenturesWindowsOn } from "../venture-store";
import { takeWeighSheet, weighedOnPaper } from "../weigh-sheet-store";
import { causeOf, heatKeyOf } from "../work-cause";
import { giveStandardBreeds } from "./breeds";

/** The opening register runs one transaction per row inside one request; a 100–500 head farm
 *  fits comfortably, and a larger register should be pasted in batches. */
const IMPORT_MAX_ROWS = 600;

const tagInput = z.string().trim().min(1).max(32);

const animalFields = {
  sex: z.enum(SEXES),
  side: z.enum(SIDES),
  penId: z.string(),
  source: z.enum(ANIMAL_SOURCES),
  /** Her breed, from the farm's list. */
  breedId: z.string().optional(),
  birthDate: z.coerce.date().optional(),
  officialTag: z.string().trim().max(60).optional(),
  aliases: z.array(z.string().trim().min(1).max(60)).default([]),
  /** When she last calved, for a cow already in milk when the register opens. Her Lactation
   *  number and days-in-milk are derived from it — until breeding arrives (increment 5) and
   *  Calving writes it, this seed is the only way the farm's history gets in. */
  calvedAt: z.coerce.date().optional(),
  /** Her Expected Calving, for a cow bought in carrying or on the opening register already in
   *  calf: the one screen where somebody knows (Owner, 2026-09-13). A farm day, not an instant —
   *  nobody knows the hour a cow will calve. */
  expectedCalvingOn: farmDay.optional(),
} as const;

/** A newly arriving Animal: only the States an animal can arrive in. */
const registerInput = z.object({
  ...animalFields,
  state: z.enum(ENTRY_STATES),
});

/** The opening register records a herd that already exists, so any live State is allowed. */
const importRowInput = z.object({
  ...animalFields,
  state: z.enum(LIVE_STATES),
  /** The number already on her Ear Tag. Blank, she is given the next one. */
  tagNumber: tagInput.optional(),
  /** The Lactation a cow in milk or Dry is in, where somebody knows it. Blank, she is in her first recorded one. */
  lactationNumber: z.coerce.number().int().min(0).optional(),
  /** What the farm paid for a fattening animal before the app, where it says: the three together. */
  boughtOn: farmDay.optional(),
  priceMoney: z.coerce.number().min(0).max(100_000_000).optional(),
  buyingWeightKg: z.coerce.number().positive().max(2000).optional(),
  seller: z.string().trim().min(1).max(120).optional(),
});
type NewAnimal = z.infer<typeof importRowInput>;

/** What a register row says she was bought for, or nothing where it says none of it. */
const purchaseOf = (row: NewAnimal): RegisterPurchase | null =>
  row.boughtOn === undefined ||
  row.priceMoney === undefined ||
  row.buyingWeightKg === undefined
    ? null
    : {
        boughtOn: row.boughtOn,
        priceMoney: row.priceMoney,
        weightKg: row.buyingWeightKg,
        seller: row.seller,
      };

/** A screenful of her Moves: her page answers "where is she now, and where has she been lately". */
const MOVES_SHOWN = 20;

/** How much of her treatment history a page shows. Longer than her Moves or her Observations,
 *  because a course of six doses twice a year is what this list is made of, and the question it
 *  answers — what has she been given — looks back further than the others. */
const DOSES_SHOWN = 40;

/** Two years of fortnights. Long enough to see a whole fattening cycle and the one before it. */
const WEIGH_INS_SHOWN = 52;

/** How she left, for a page that has to say where a cow went. Money in numeric columns comes
 *  back as strings, and is converted here at the edge like the liters. */
const saleView = (
  row:
    | {
        id: string;
        priceMoney: number;
        receivableMoney: number;
        brokerMoney: number;
        laborMoney: number;
        promisedBy: string | null;
        weightKg: string;
        destination: string;
        vehicle: string;
        driver: string;
        note: string | null;
        soldAt: Date;
        buyer: { name: string };
      }
    | null
    | undefined
) =>
  row
    ? {
        id: row.id,
        priceMoney: row.priceMoney,
        // What her buyer still owed as she left, and the day he promised to pay it by: her Receivable at the gate.
        receivableMoney: row.receivableMoney,
        promisedBy: row.promisedBy,
        /** What the broker at the livestock market took for this sale; nothing where none was used. */
        brokerMoney: row.brokerMoney,
        /** What the hands hired to catch and load her were paid; nothing where none were. */
        laborMoney: row.laborMoney,
        weightKg: Number(row.weightKg),
        destination: row.destination,
        vehicle: row.vehicle,
        driver: row.driver,
        note: row.note,
        soldAt: row.soldAt,
        buyerName: row.buyer.name,
      }
    : null;

/** Her Sale as her page shows it, with what her buyer still owes on her today, as his payments have left it. */
const saleShown = async (
  db: Database,
  farmId: string,
  row: Parameters<typeof saleView>[0]
) => {
  const shown = saleView(row);
  if (!shown) {
    return null;
  }
  const earnest = await earnestMetOn(db, farmId, [shown.id]);
  return {
    ...shown,
    owingMoney: await owingOnHerSale(db, farmId, row),
    // What he had paid ahead on her, which is no part of what he paid on the day.
    earnestMoney: earnest.get(shown.id) ?? 0,
  };
};

/** More calvings than any cow has in her working life. */
const CALVINGS_SHOWN = 20;

/** Every service a breeding cow is likely to have had in her working life, and then some. */
const SERVICES_SHOWN = 60;

/**
 * Every time she has been served, newest first — the ones that did not take included, because a
 * run of failed services is what a Repeat Breeder is counted from.
 *
 * The sire by his Tag Number for a natural service, so her page names a bull rather than an id.
 */
const servicesOf = async (db: Database, animalId: string) => {
  const rows = await db.query.service.findMany({
    where: { animalId },
    orderBy: { servedAt: "desc", id: "desc" },
    limit: SERVICES_SHOWN,
    columns: {
      id: true,
      method: true,
      sireStraw: true,
      servedBy: true,
      heatId: true,
      servedAt: true,
    },
    with: { sire: { columns: { tagNumber: true } } },
  });
  return rows.map(({ sire, ...one }) => ({
    ...one,
    sireTagNumber: sire?.tagNumber ?? null,
  }));
};

/**
 * Her Pregnancy Checks, newest first, each with the first service of the attempt it checked — and how
 * many of her attempts did not take, which is what the Repeat Breeder flag will count. Counted by
 * attempt, so a heat served twice and found empty is one failure, and a cow served again before her
 * check came is one too.
 */
const pregnancyChecksOf = async (db: Database, animalId: string) => {
  const checks = await db.query.pregnancyCheck.findMany({
    where: { animalId },
    orderBy: { checkedAt: "desc", id: "desc" },
    columns: { id: true, result: true, checkedAt: true, serviceId: true },
    with: { service: { columns: { servedAt: true } } },
  });
  const services = await db.query.service.findMany({
    where: { animalId },
    columns: { id: true, animalId: true, servedAt: true },
  });
  return {
    pregnancyChecks: checks.map(({ service, ...check }) => ({
      ...check,
      firstServedAt: service.servedAt,
    })),
    failedAttempts: failedAttempts(services, checks),
  };
};

/** Three years of three-weekly heats, which is more than a breeding cow's history needs. */
const HEATS_SHOWN = 60;

/**
 * Her Heats, newest first, each with the AI work it raised.
 *
 * Read on their own rather than picked out of her recent Observations: a twice-daily heat-watch
 * round writes one for every cow, so her last twenty Observations are about a week — and the heat
 * that matters after a failed service is three weeks old. Read off the round's own record rather
 * than kept twice, because a Heat *is* an Observation of estrus.
 */
const heatsOf = async (db: Database, animalId: string) => {
  const sightings = await db.query.observation.findMany({
    where: { animalId, saw: HEAT, withdrawnAt: { isNull: true } },
    orderBy: { seenAt: "desc", id: "desc" },
    limit: HEATS_SHOWN,
    columns: { id: true, seenAt: true },
  });
  if (sightings.length === 0) {
    return [];
  }
  // A sighting of a heat already begun raised nothing, so it has no work to point to — and that
  // is the page telling the truth rather than a link going missing.
  const work = await db.query.sopInstance.findMany({
    where: {
      animalId,
      cause: { in: sightings.map((seen) => causeOf(heatKeyOf(seen.id), 0)) },
    },
    columns: { id: true, cause: true, state: true },
  });
  const byCause = new Map(work.map((one) => [one.cause, one]));
  return sightings.map((seen) => {
    const raised = byCause.get(causeOf(heatKeyOf(seen.id), 0));
    return {
      id: seen.id,
      seenAt: seen.seenAt,
      workId: raised?.id ?? null,
      workState: raised?.state ?? null,
    };
  });
};

/**
 * Her arrival as her page reads it. The money and the weights live in numeric columns and come
 * back as strings; they are converted here at the edge rather than left to drift as floats.
 */
const intakeView = (
  row:
    | {
        id: string;
        purchasePriceMoney: number;
        marketTollMoney: number;
        buyingTrip: { id: string; wentTo: string } | null;
        weightKg: string;
        targetWeightKg: string;
        estimatedAgeMonths: number;
        targetWindowStart: string;
        targetWindowEnd: string;
        arrivedAt: Date;
        seller: { name: string; address: string | null } | null;
      }
    | null
    | undefined
) =>
  row
    ? {
        id: row.id,
        purchasePriceMoney: row.purchasePriceMoney,
        marketTollMoney: row.marketTollMoney,
        buyingTrip: row.buyingTrip
          ? { id: row.buyingTrip.id, wentTo: row.buyingTrip.wentTo }
          : null,
        weightKg: Number(row.weightKg),
        targetWeightKg: Number(row.targetWeightKg),
        estimatedAgeMonths: row.estimatedAgeMonths,
        targetWindow: {
          start: row.targetWindowStart,
          end: row.targetWindowEnd,
        },
        arrivedAt: row.arrivedAt,
        sellerName: row.seller?.name ?? null,
        sellerAddress: row.seller?.address ?? null,
      }
    : null;

/** Her Intake as her page shows it, with how she was paid for and from which Farm Account: what putting a slip at the
 *  livestock market right starts from. */
const withHowSheWasPaid = async (
  db: Database,
  farmId: string,
  shown: ReturnType<typeof intakeView>
) => {
  if (!shown) {
    return null;
  }
  const paid = await db.query.moneyEvent.findFirst({
    where: { farmId, source: "intake", sourceId: shown.id },
    columns: { paymentMethod: true, farmAccountId: true, reference: true },
  });
  return {
    ...shown,
    paymentMethod: paid?.paymentMethod ?? null,
    farmAccountId: paid?.farmAccountId ?? null,
    reference: paid?.reference ?? null,
  };
};

/** A birth on a day still to come is refused: a calf born next June is a typo, not a calf. */
const assertBornInThePast = (birthDate: Date | undefined, now: Date) => {
  if (birthDate && birthDate.getTime() > now.getTime()) {
    throw new ORPCError("BAD_REQUEST", {
      message: "A birth date cannot be in the future",
      data: { refusal: "born_in_the_future" },
    });
  }
};

/** The moment a State written up later by its day was reached: not a day still to come, nor before the State she is in. */
const reachedOn = (on: string, stateChangedAt: Date, now: Date): Date => {
  if (on > farmDayOf(now)) {
    throw new ORPCError("BAD_REQUEST", {
      message: "She cannot have reached it on a day still to come",
      data: { refusal: "moved_in_the_future" },
    });
  }
  const at = momentOnDay(on, now, stateChangedAt);
  if (at < stateChangedAt) {
    throw new ORPCError("BAD_REQUEST", {
      message: "She reached the State she is in after that",
      data: { refusal: "state_since_then" },
    });
  }
  return at;
};

/** A calving date is the one thing about a Lactation anyone gives us, so it is the one thing
 *  worth refusing when it is impossible. */
const assertCalvedInThePast = (calvedAt: Date | undefined, now: Date) => {
  if (calvedAt && calvedAt.getTime() > now.getTime()) {
    throw new ORPCError("BAD_REQUEST", {
      message: "A calving date cannot be in the future",
      data: { refusal: "calved_in_the_future" },
    });
  }
};

/** The States of a cow who has calved: in milk, or Dry between two Lactations. */
const CALVED_STATES = new Set<AnimalState>(["milking", "dry"]);

/** The Lactation a newly recorded Animal is already in. An Animal registered straight into
 *  Milking or Dry — the opening register's dairy cows — has calved, so she is in her first
 *  recorded Lactation unless the register says which; nobody has to type the number, and her
 *  next calving is not read as her first. Without a seeded calving date the start stays unknown:
 *  registering her is not a calving, and dating it today would say she is on day 0 of a Lactation
 *  she may be two hundred days into. A Dry cow's last Lactation has ended, so it has no start. */
const openingLactation = (
  state: AnimalState,
  calvedAt: Date | undefined,
  given: number | undefined
) => {
  if (!CALVED_STATES.has(state)) {
    return { lactationNumber: 0, lactationStartedAt: null };
  }
  return {
    lactationNumber: given ?? 1,
    lactationStartedAt: state === "milking" ? (calvedAt ?? null) : null,
  };
};

/** The States a cow can be carrying in. */
const CARRYING_STATES = new Set<AnimalState>([
  "pregnant_heifer",
  "milking",
  "dry",
]);

/**
 * The Expected Calving somebody gave for a cow already in calf when she reached this farm, as the
 * day it begins on the farm's clock — or nothing, for a cow nobody said was carrying.
 *
 * A Pregnant Heifer has to have one: registered carrying, she has no service on this farm to work a
 * date out from, and without one nothing would ever fall due for her — she would calve without
 * anybody having walked her to the calving pen. A cow in milk or Dry may be in calf or not, so hers is
 * given when somebody knows it.
 */
const enteredCalving = (
  state: AnimalState,
  day: string | undefined,
  now: Date,
  gestationDays: number
): { expectedCalvingAt: Date; expectedCalvingServiceId: null } | null => {
  if (!day) {
    if (state === "pregnant_heifer") {
      throw new ORPCError("BAD_REQUEST", {
        message: "A Pregnant Heifer needs the day she is expected to calve",
        data: { refusal: "expected_calving_needed" },
      });
    }
    return null;
  }
  if (!CARRYING_STATES.has(state)) {
    throw new ORPCError("BAD_REQUEST", {
      message: `An animal in state ${state} is not carrying a calf`,
      data: { refusal: "expected_calving_without_pregnancy" },
    });
  }
  return {
    expectedCalvingAt: expectedCalvingWithinReach(day, now, gestationDays),
    expectedCalvingServiceId: null,
  };
};

/** The Animal an entry State implies must belong to the Side it is registered on. */
const assertStateFitsSide = (side: string, state: AnimalState) => {
  if (sideOfState(state) !== side) {
    throw new ORPCError("BAD_REQUEST", {
      message: `An animal in state ${state} cannot be registered on the ${side} side`,
      data: { refusal: "state_not_of_side" },
    });
  }
};

/**
 * She comes back into the herd as she was the morning she was written off, and her calving work with her calving: what a
 * Found does for one Lost, and what taking the write-off back does.
 */
const backAsSheWas = async (
  tx: Tx,
  her: Parameters<typeof followExpectedCalving>[1],
  open: NonNullable<Awaited<ReturnType<typeof missingOf>>>,
  {
    now,
    leadDays,
    trail,
  }: {
    now: Date;
    leadDays: Parameters<typeof followExpectedCalving>[2];
    trail: Trail;
  }
) => {
  if (!(open.stateBefore && open.stateChangedBefore)) {
    return;
  }
  const expectedCalving = {
    at: open.expectedCalvingBefore,
    serviceId: open.expectedCalvingServiceBefore,
  };
  await comesBack(tx, her.farmId, her, {
    state: open.stateBefore,
    since: open.stateChangedBefore,
    now,
    expectedCalving,
  });
  // Her calving work, called off when she was written off, comes back with her calving.
  if (expectedCalving.at) {
    await followExpectedCalving(
      tx,
      { ...her, expectedCalvingAt: expectedCalving.at },
      leadDays,
      { expectedAgain: true, trail }
    );
  }
};

type FarmContext = Context & {
  farm: GainReadingFarm & {
    name: string;
    gestationDays: number;
    fatteningTargetWeightKg: number;
  };
  actor: { id: string; name: string };
};

/** Creates one Animal and its arrival Move as a single audited write. */
const createAnimal = async (
  context: FarmContext,
  input: NewAnimal,
  now: Date,
  reason: string
): Promise<{ id: string; tagNumber: string }> => {
  assertCalvedInThePast(input.calvedAt, now);
  assertBornInThePast(input.birthDate, now);
  const calving = enteredCalving(
    input.state,
    input.expectedCalvingOn,
    now,
    context.farm.gestationDays
  );
  const id = newId(now);
  const purchase = purchaseOf(input);
  let tagNumber = "";
  await audited(context).write(
    {
      entity: "animal",
      entityId: id,
      action: "create",
      after: (tx) => readAnimal(tx, id),
    },
    async (tx) => {
      const made = await insertAnimal(tx, {
        id,
        farmId: context.farm.id,
        actorId: context.actor.id,
        input,
        now,
        reason,
        // Bought before the app, she has stood here since the day she was bought, not the day she was typed.
        ...(purchase ? { arrivedAt: boughtAt(purchase.boughtOn, now) } : {}),
        extra: {
          ...openingLactation(
            input.state,
            input.calvedAt,
            input.lactationNumber
          ),
          ...calving,
        },
      });
      ({ tagNumber } = made);
      if (purchase && input.birthDate) {
        await writeRegisterPurchase(tx, {
          farm: context.farm,
          her: {
            id,
            sex: input.sex,
            breedId: input.breedId,
            birthDate: input.birthDate,
          },
          purchase,
          recordedBy: context.actor.id,
          now,
        });
      }
    }
  );
  return { id, tagNumber };
};

/** Each field a register row is read into, by the template's column it came from: what a refusal names. */
const COLUMN_OF: Record<string, string> = {
  sex: "sex",
  side: "side",
  state: "state",
  penId: "pen",
  source: "source",
  breedId: "breed",
  birthDate: "birth_date",
  calvedAt: "calved_at",
  expectedCalvingOn: "expected_calving",
  officialTag: "official_tag",
  tagNumber: "tag",
  aliases: "alias",
  lactationNumber: "lactation",
  boughtOn: "bought_on",
  priceMoney: "price",
  buyingWeightKg: "buying_weight",
  seller: "seller",
};

/** The template's columns that hold a day. */
const DATE_COLUMNS = new Set([
  "birth_date",
  "calved_at",
  "expected_calving",
  "bought_on",
]);

/** The register's columns, in the template's order: what the runbook's template and the one the screen hands out
 *  head their columns with. */
export const REGISTER_COLUMNS = [
  "tag",
  "sex",
  "side",
  "state",
  "pen",
  "source",
  "breed",
  "birth_date",
  "calved_at",
  "expected_calving",
  "official_tag",
  "alias",
  "lactation",
  "bought_on",
  "price",
  "buying_weight",
  "seller",
] as const;

/** A word as a register may write it, in any case and with spaces or underscores alike. */
const asWritten = (word: string) =>
  word
    .trim()
    .toLowerCase()
    .replaceAll(/[\s_]+/gu, "_");

/** Each coded column's values by every way a register may write one: the code itself, and the words the screens show
 *  for it in English and in Bangla — a register written from the screens, or on paper in Bangla, reads as written. */
const codedWords = (
  values: readonly string[],
  keyOf: (value: string) => MessageKey
): ReadonlyMap<string, string> =>
  new Map(
    values.flatMap((value) => [
      [asWritten(value), value],
      ...LANGUAGES.map(
        (language) =>
          [asWritten(translate(language, keyOf(value))), value] as const
      ),
    ])
  );

const CODED_COLUMNS: Record<string, ReadonlyMap<string, string>> = {
  sex: codedWords(SEXES, (value) => `animals.sex.${value}` as MessageKey),
  side: codedWords(SIDES, (value) => `animals.side.${value}` as MessageKey),
  state: codedWords(LIVE_STATES, (value) => `state.${value}` as MessageKey),
  source: codedWords(
    ANIMAL_SOURCES,
    (value) => `animals.source.${value}` as MessageKey
  ),
};

/** A coded column's value as its code, however the register wrote it; one it does not know is left as written, for the
 *  row to be refused naming it. */
const codeOf = (column: string, written: string | undefined) =>
  written === undefined
    ? undefined
    : (CODED_COLUMNS[column]?.get(asWritten(written)) ?? written);

/** A register row refused: the server's English, and the refusal, column and what was written there, for the screen to
 *  say in the Manager's own language. */
export interface RowRefused {
  reason: string;
  refusal: string;
  column: string;
  value: string;
}

/** The column each of the farm's own refusals of an Animal is about. */
const COLUMN_OF_REFUSAL: Record<string, string> = {
  expected_calving_needed: "expected_calving",
  tag_taken: "tag",
  tag_of_the_other_side: "tag",
  not_a_tag_number: "tag",
  arrived_in_the_future: "bought_on",
};

/** A row the farm would not take when it came to make her: its own refusal, or that it could not. */
const refusedByTheFarm = (
  error: unknown,
  values: Record<string, string>
): RowRefused => {
  if (!(error instanceof ORPCError)) {
    return {
      reason: "could not import",
      refusal: "register_not_taken",
      column: "",
      value: "",
    };
  }
  const refusal =
    (error.data as { refusal?: string } | undefined)?.refusal ??
    "register_not_taken";
  const column = COLUMN_OF_REFUSAL[refusal] ?? "";
  return {
    reason: error.message,
    refusal,
    column,
    value: values[column] ?? "",
  };
};

/** A row with a value that cannot be read: the first, named by its column, and what was written there. */
const unreadIn = (
  issues: readonly { path: PropertyKey[]; message: string }[],
  values: Record<string, string>
): RowRefused => {
  const [first] = issues;
  const column = COLUMN_OF[String(first?.path[0] ?? "")] ?? "";
  return {
    reason: issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; "),
    refusal: DATE_COLUMNS.has(column)
      ? "register_date_unread"
      : "register_value_unread",
    column,
    value: values[column] ?? "",
  };
};

/** A row read, but naming what the farm does not have: a pen or a breed, or a state of the other side. */
const refusedOnTheFarm = (
  data: NewAnimal,
  values: Record<string, string>
): RowRefused | null => {
  if (!data.penId) {
    return {
      reason: `unknown pen "${values.pen ?? ""}"`,
      refusal: "register_unknown_pen",
      column: "pen",
      value: values.pen ?? "",
    };
  }
  if (data.breedId === "") {
    return {
      reason: `unknown breed "${values.breed ?? ""}" — add it to the farm's list of breeds first`,
      refusal: "register_unknown_breed",
      column: "breed",
      value: values.breed ?? "",
    };
  }
  if (sideOfState(data.state) !== data.side) {
    return {
      reason: `state ${data.state} does not belong to the ${data.side} side`,
      refusal: "register_state_not_of_side",
      column: "state",
      value: values.state ?? "",
    };
  }
  if (
    data.lactationNumber !== undefined &&
    (CALVED_STATES.has(data.state)
      ? data.lactationNumber < 1
      : data.lactationNumber !== 0)
  ) {
    return {
      reason: `no animal in state ${data.state} is in Lactation ${data.lactationNumber}`,
      refusal: "register_lactation_not_of_state",
      column: "lactation",
      value: values.lactation ?? "",
    };
  }
  return null;
};

/**
 * A purchase half said, or said of an animal nobody bought to fatten: the day, the price and the weight go together, with
 * the birth date her age is worked from, and only for one bought and on the Fattening side.
 */
const refusedPurchase = (
  data: NewAnimal,
  values: Record<string, string>
): RowRefused | null => {
  const said = ["bought_on", "price", "buying_weight"].filter(
    (column) => (values[column] ?? "") !== ""
  );
  if (said.length === 0) {
    return null;
  }
  if (data.source !== "bought" || data.side !== "fattening") {
    return {
      reason: "Only a bought fattening animal's price is kept here",
      refusal: "register_price_not_of_row",
      column: said[0] ?? "",
      value: values[said[0] ?? ""] ?? "",
    };
  }
  const missing = ["bought_on", "price", "buying_weight", "birth_date"].find(
    (column) => (values[column] ?? "") === ""
  );
  if (missing) {
    return {
      reason: `${missing} is needed beside her price`,
      refusal: "register_purchase_incomplete",
      column: missing,
      value: "",
    };
  }
  return data.birthDate && (values.bought_on ?? "") < farmDayOf(data.birthDate)
    ? {
        reason: "She cannot have been bought before she was born",
        refusal: "register_bought_before_born",
        column: "bought_on",
        value: values.bought_on ?? "",
      }
    : null;
};

/** Her old marks as one comparable set: the same marks in any order or case are the same animal's. */
const marksKey = (aliases: readonly string[]) =>
  aliases
    .map((alias) => alias.toLowerCase())
    .toSorted()
    .join("\u0000");

/** The animals already on the farm by what a row with no tag can be known by: her official tag, and her old marks with
 *  her sex and Side. */
interface AlreadyHere {
  officialTags: ReadonlySet<string>;
  marks: ReadonlySet<string>;
}

const marksOf = (one: { sex: string; side: string; aliases: string[] }) =>
  `${one.sex}:${one.side}:${marksKey(one.aliases)}`;

/** What the farm's live animals can be known by, read before the register's first row. */
const alreadyHere = async (
  db: Database,
  farmId: string
): Promise<AlreadyHere> => {
  const herd = await db.query.animal.findMany({
    where: { farmId, state: { in: [...LIVE_STATES] } },
    columns: { officialTag: true, aliases: true, sex: true, side: true },
  });
  return {
    officialTags: new Set(
      herd.flatMap((one) =>
        one.officialTag ? [one.officialTag.toLowerCase()] : []
      )
    ),
    marks: new Set(
      herd.filter((one) => one.aliases.length > 0).map((one) => marksOf(one))
    ),
  };
};

/**
 * A row with no tag describing an animal the farm already has: her official tag, or her very marks with her sex and
 * Side. Pasting the whole register again after putting a few rows right would otherwise give every such animal a second
 * number. A different cow who shares an old mark comes in by the number written on her ear.
 */
const refusedAsAlreadyHere = (
  data: NewAnimal,
  values: Record<string, string>,
  here: AlreadyHere
): RowRefused | null => {
  if (data.tagNumber !== undefined) {
    return null;
  }
  if (
    data.officialTag &&
    here.officialTags.has(data.officialTag.toLowerCase())
  ) {
    return {
      reason: `an animal with the official tag ${data.officialTag} is already on the farm`,
      refusal: "register_already_on_the_farm",
      column: "official_tag",
      value: values.official_tag ?? "",
    };
  }
  if (data.aliases.length > 0 && here.marks.has(marksOf(data))) {
    return {
      reason: `an animal marked ${data.aliases.join(";")} is already on the farm`,
      refusal: "register_already_on_the_farm",
      column: "alias",
      value: values.alias ?? values.old_mark ?? "",
    };
  }
  return null;
};

/** A Pen named on its own that more than one Shed has: which one is meant only "Shed/Pen" can say. */
const PEN_IN_TWO_SHEDS = "pen_in_two_sheds";

/** The farm's Pens by the names a register may give them: "Shed/Pen" always, and the Pen's own name where only one
 *  Shed has a Pen called that — two Sheds each with a "Pen 1" is ordinary, and a bare "Pen 1" is then refused rather
 *  than put in whichever was read last. */
const pensByName = (
  pens: readonly { id: string; name: string; shed: { name: string } }[]
): Map<string, string> => {
  const byName = new Map<string, string>();
  for (const one of pens) {
    const bare = one.name.toLowerCase();
    byName.set(
      bare,
      byName.has(bare) && byName.get(bare) !== one.id
        ? PEN_IN_TWO_SHEDS
        : one.id
    );
  }
  for (const one of pens) {
    byName.set(`${one.shed.name}/${one.name}`.toLowerCase(), one.id);
  }
  return byName;
};

/**
 * One row of the opening register as the Animal it describes, or why it cannot be one: a value the row cannot hold, a
 * Pen or a breed the farm does not have, a State on the other Side's, or an animal the farm already has.
 */
const readRegisterRow = (
  values: Record<string, string>,
  penByName: ReadonlyMap<string, string>,
  breeds: Parameters<typeof breedNamed>[0],
  here: AlreadyHere
): { data: NewAnimal } | RowRefused => {
  // The screens write a Pen "Shed / Pen", spaced; a name copied from one is the same Pen as "Shed/Pen".
  const penNamed = (values.pen ?? "")
    .toLowerCase()
    .replaceAll(/\s*\/\s*/gu, "/");
  if (penByName.get(penNamed) === PEN_IN_TWO_SHEDS) {
    return {
      reason: "Two Sheds have a Pen by this name: write it as Shed/Pen",
      refusal: "pen_in_two_sheds",
      column: "pen",
      value: values.pen ?? "",
    };
  }
  /** What a column says; an empty cell says nothing. */
  const given = (column: string) => values[column] || undefined;
  const parsed = importRowInput.safeParse({
    sex: codeOf("sex", values.sex),
    side: codeOf("side", values.side),
    state: codeOf("state", values.state),
    penId: penByName.get(penNamed) ?? "",
    source: codeOf("source", values.source),
    lactationNumber: given("lactation"),
    boughtOn: given("bought_on"),
    priceMoney: given("price"),
    buyingWeightKg: given("buying_weight"),
    seller: given("seller"),
    breedId: values.breed
      ? (breedNamed(breeds, values.breed) ?? "")
      : undefined,
    birthDate: given("birth_date"),
    calvedAt: given("calved_at"),
    expectedCalvingOn: given("expected_calving"),
    officialTag: given("official_tag"),
    tagNumber: given("tag"),
    aliases: (values.alias ?? values.old_mark ?? "")
      .split(/[;|]/u)
      .map((value) => value.trim())
      .filter(Boolean),
  });
  if (!parsed.success) {
    return unreadIn(parsed.error.issues, values);
  }
  return (
    refusedOnTheFarm(parsed.data, values) ??
    refusedPurchase(parsed.data, values) ??
    refusedAsAlreadyHere(parsed.data, values, here) ?? { data: parsed.data }
  );
};

/** What one go at the opening register came to: who went in under which number, who went in short of something the
 *  farm needs, every row refused with its line — and those rows again under the header, to be put right and sent. */
interface RegisterTaken {
  imported: { line: number; tagNumber: string }[];
  failed: ({ line: number } & RowRefused)[];
  /** Taken, but missing what the farm cannot do without. */
  warned: { line: number; tagNumber: string; warning: string }[];
  total: number;
  /** The refused rows as they were written, under the header; nothing when every row went in. */
  leftOver: string;
}

/** Takes the opening register's rows, each its own audited write, in the file's order. */
const takeRegister = async (
  context: FarmContext,
  csv: string
): Promise<RegisterTaken> => {
  const { header, records } = parseCsvTable(csv, { comments: true });
  if (records.length > IMPORT_MAX_ROWS) {
    throw new ORPCError("BAD_REQUEST", {
      message: `At most ${IMPORT_MAX_ROWS} rows at a time`,
      data: { refusal: "too_many_rows" },
    });
  }
  const pens = await context.db.query.pen.findMany({
    // A register row names a Pen standing in use, not one retired.
    where: { farmId: context.farm.id, retiredAt: { isNull: true } },
    columns: { id: true, name: true },
    with: { shed: { columns: { name: true } } },
  });
  // A breed is named as the list names it, in either language; the standard ones are on the list before the
  // first row is read, so a register written on paper from the standard names needs nothing added first.
  await giveStandardBreeds(context);
  const breeds = await context.db.query.breed.findMany({
    where: { farmId: context.farm.id },
    columns: { id: true, nameBn: true, nameEn: true, retiredAt: true },
  });
  const penByName = pensByName(pens);
  // The herd as it stood before this register: rows of the same file do not refuse each other.
  const here = await alreadyHere(context.db, context.farm.id);

  const taken: RegisterTaken = {
    imported: [],
    failed: [],
    warned: [],
    total: records.length,
    leftOver: "",
  };
  const refusedRows: string[] = [];
  const now = context.clock.now();

  for (const record of records) {
    const { line, values } = record;
    const row = readRegisterRow(values, penByName, breeds, here);
    if ("reason" in row) {
      taken.failed.push({ line, ...row });
      refusedRows.push(csvLineAsWritten(record.cells));
      continue;
    }
    try {
      // Deliberately sequential: each row is its own audited transaction (one bad row
      // cannot undo the good ones) and tag numbers must be taken in file order.
      // oxlint-disable-next-line no-await-in-loop
      const created = await createAnimal(
        context,
        row.data,
        now,
        "opening register"
      );
      taken.imported.push({ line, tagNumber: created.tagNumber });
      // A cow in milk with no calving day: nobody can say how long she has been in milk.
      if (row.data.state === "milking" && !row.data.calvedAt) {
        taken.warned.push({
          line,
          tagNumber: created.tagNumber,
          warning: "register_no_calving_date",
        });
      }
    } catch (error) {
      // The farm's own refusal says why in its words; anything else — the database, the network — is not for the
      // screen, which says only that the row could not be taken.
      taken.failed.push({ line, ...refusedByTheFarm(error, values) });
      refusedRows.push(csvLineAsWritten(record.cells));
    }
  }
  if (refusedRows.length > 0) {
    taken.leftOver = [csvLineAsWritten(header), ...refusedRows].join("\n");
  }
  return taken;
};

/** The Missing not yet found, as her page says it: where the round looked, and since when — and, once the Owner has
 *  written her off as Lost, when and why. */
const missingShown = async (db: Database, animalId: string) => {
  const open = await missingOf(db, animalId);
  if (!open) {
    return null;
  }
  return {
    since: open.since,
    penName: open.pen.name,
    writtenOff: open.writtenOffAt
      ? {
          at: open.writtenOffAt,
          cause: open.lostCause ?? "",
          stolen: open.stolen,
          gdNumber: open.gdNumber,
        }
      : null,
  };
};

/**
 * Her death as her page shows it. What she died of by the Vet's Diagnosis, the office's reference for it and which of
 * her Diagnoses it is linked to are the clinical record's: read by whoever reads the rest of it — the cause the farm
 * wrote down is not.
 */
const deathShown = (
  mortality: {
    kind: MortalityKind;
    happenedAt: Date;
    cause: string;
    disposal: Disposal | null;
    disposalNote: string | null;
    recorder: { name: string } | null;
    diagnosis: {
      id: string;
      disease: string;
      report: { reference: string | null } | null;
    } | null;
  },
  clinical: boolean
) => {
  const diagnosis = clinical ? mortality.diagnosis : null;
  return {
    kind: mortality.kind,
    happenedAt: mortality.happenedAt,
    cause: mortality.cause,
    disposal: mortality.disposal,
    disposalNote: mortality.disposalNote,
    recordedByName: mortality.recorder?.name ?? null,
    disease: diagnosis?.disease ?? null,
    /** Which of her Diagnoses it is linked to, for the Correction that links another. */
    diagnosisId: diagnosis?.id ?? null,
    reportReference: diagnosis?.report?.reference ?? null,
  };
};

export const animalsRouter = {
  /**
   * What the farm lost in grown animals over the last year: deaths and culls by Side, what the dead died of, and deaths
   * for every hundred head kept a year. The Owner's and the Manager's, as the calf losses are.
   */
  deaths: protectedProcedure
    .use(requireRole("owner", "manager"))
    .handler(({ context }) =>
      adultDeathsOf(context.db, context.farm.id, context.clock.now())
    ),

  /**
   * How the dairy herd turned over and how often the farm's animals fell sick, over the last year: every way a cow left
   * the milking herd and the heifers that joined it, over the cows kept; Diagnoses over the head kept, and mastitis over
   * the cows. The Owner's and the Manager's, as the deaths are; the Vet's too, whose cases they count.
   */
  herdHealth: protectedProcedure
    .use(requireRole("owner", "manager", "vet"))
    .handler(({ context }) =>
      herdHealthOf(context.db, context.farm.id, context.clock.now())
    ),

  /**
   * What the farm lost in calves over the last year: born alive, born dead, and lost before weaning, with what they
   * died of — the figure that says whether its calf care works. The Owner's and the Manager's: it is care, not money.
   */
  calfLosses: protectedProcedure
    .use(requireRole("owner", "manager"))
    .handler(({ context }) =>
      calfLossesOf(context.db, context.farm.id, context.clock.now())
    ),

  /** Staff see their assigned Pens; everyone who runs the farm sees the whole herd. */
  list: protectedProcedure
    .use(requireRole("owner", "manager", "staff", "vet", { visitingVet: true }))
    .input(
      z
        .object({
          penId: z.string().optional(),
          side: z.enum(SIDES).optional(),
          includeExited: z.boolean().default(false),
        })
        .default({ includeExited: false })
    )
    .handler(async ({ context, input }) => {
      const rows = await context.db.query.animal.findMany({
        where: {
          farmId: context.farm.id,
          // Their Scope: the herd for those who run the farm and a Vet, their Pens for Barn Staff, their Cases for a
          // visit, and Pens or Cases for Barn Staff who are also visiting.
          ...animalsInScopeWhere(context.scope, input.penId),
          ...(input.side ? { side: input.side } : {}),
          ...(input.includeExited
            ? {}
            : { state: { notIn: [...EXIT_STATES] } }),
        },
        columns: animalSummaryColumns,
        // The seller's word for her age and the day it was given, so a bought animal with no birth date still has
        // one — and nothing else of her Intake, whose money is not every reader's.
        with: {
          intake: { columns: { estimatedAgeMonths: true, arrivedAt: true } },
          breed: { columns: { nameBn: true, nameEn: true } },
        },
        orderBy: { tagNumber: "asc" },
      });
      // Each one's latest Body Condition, read once for the list.
      const judged = await latestBodyConditions(
        context.db,
        context.farm.id,
        rows.map((row) => row.id)
      );
      // When each came into the Pen she stands in, for moving several at once.
      const since = await inPenSinceOf(context.db, context.farm.id);
      return rows.map(({ intake, ...her }) => ({
        ...her,
        ageAtIntake: intake ?? null,
        bodyCondition: judged.get(her.id) ?? null,
        inPenSince: since.get(her.id) ?? null,
      }));
    }),

  /**
   * The arrival doses she still owes — skipped, or closed Missed, and not given since — with when each was first due and
   * when it comes round next. Read on her page under her doses.
   */
  dosesOwed: protectedProcedure
    .use(requireRole("owner", "manager", "staff", "vet"))
    .input(z.object({ tagNumber: tagInput }))
    .handler(async ({ context, input }) => {
      const her = await context.db.query.animal.findFirst({
        where: {
          farmId: context.farm.id,
          tagNumber: tagNumberAsWritten(input.tagNumber),
        },
        columns: { id: true },
      });
      return her
        ? await arrivalDosesOwed(
            context.db,
            context.farm.id,
            her.id,
            context.clock.now()
          )
        : [];
    }),

  /** Any signed-in person may look up any animal by Tag Number, read-only. */
  get: protectedProcedure
    .use(requireRole("owner", "manager", "staff", "vet", { visitingVet: true }))
    .input(z.object({ tagNumber: tagInput }))
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const tagNumber = tagNumberAsWritten(input.tagNumber);
      // Her record, as her papers and the registers read it — what she is, where she has stood, what she has
      // had and weighed, how she arrived and how she left — and, asked for at the same time, what is her
      // page's alone: the chain from what somebody saw on the round to what the Vet made of it, her breeding,
      // and the Pen she is standing in now.
      const [her, herPage] = await Promise.all([
        herRecord(context.db, context.farm.id, tagNumber, now, {
          moves: MOVES_SHOWN,
          doses: DOSES_SHOWN,
          weighIns: WEIGH_INS_SHOWN,
        }),
        context.db.query.animal.findFirst({
          where: { farmId: context.farm.id, tagNumber },
          columns: { id: true, expectedCalvingServiceId: true },
          with: {
            pen: {
              columns: { id: true, name: true },
              with: { shed: { columns: { name: true } } },
            },
            /** The Venture whose animal she is, where she is not the Farm's own. */
            owner: { columns: { id: true, name: true } },
            retags: { orderBy: { retaggedAt: "desc", id: "desc" }, limit: 20 },
            // Every pregnancy she lost before calving, as the Vet recorded it.
            abortions: {
              orderBy: { abortedAt: "desc", id: "desc" },
              columns: {
                id: true,
                abortedAt: true,
                stageMonths: true,
                note: true,
                expectedCalvingAt: true,
              },
            },
            // Her mother, for a calf born here: a calf's page names who she came from.
            dam: { columns: { tagNumber: true } },
            // Every time she has calved, newest first, with what was born — a stillborn calf
            // included, because a calving history with a gap in it is not one.
            calvings: {
              orderBy: { calvedAt: "desc", id: "desc" },
              limit: CALVINGS_SHOWN,
              columns: {
                id: true,
                calvedAt: true,
                ease: true,
                lactationNumber: true,
              },
              with: {
                calves: {
                  columns: {
                    tagNumber: true,
                    sex: true,
                    state: true,
                    calfOutcome: true,
                  },
                  orderBy: { calfPosition: "asc", id: "asc" },
                },
              },
            },
            // What people have seen of her lately, withdrawn ones included: an Observation
            // that was corrected is still something somebody said on the round.
            observations: {
              // A Correction's Observation keeps the time the first was seen: the id, time-ordered, puts the one
              // that stands before the one it replaced rather than leaving the two to chance.
              orderBy: { seenAt: "desc", id: "desc" },
              limit: 20,
              with: {
                completion: { columns: { instanceId: true } },
                observer: { columns: { name: true } },
                // What the Vet made of it, so her page reads as one chain — what the round
                // saw, and the conclusion drawn from it — rather than as two lists the reader
                // has to line up by date themselves.
                diagnoses: {
                  orderBy: { diagnosedAt: "asc" },
                  with: {
                    vet: { columns: { name: true } },
                    ...withPrescriptions,
                  },
                },
              },
            },
            /** The Vet came for something else and found this: a Diagnosis answering no
             *  Observation still belongs to her history. */
            diagnoses: {
              where: { observationId: { isNull: true } },
              orderBy: { diagnosedAt: "desc" },
              limit: 20,
              with: { vet: { columns: { name: true } }, ...withPrescriptions },
            },
          },
        }),
      ]);
      if (!herPage) {
        throw new ORPCError("NOT_FOUND", {
          message: `No animal with tag ${input.tagNumber}`,
        });
      }
      requireLookUp(context.scope, her);
      const clinical = readsTheClinicalRecord(context, her.id);
      // A separate question from the clinical one, and a separate row of the matrix: money is
      // the Owner's and the Manager's whoever else may read her history.
      const theCost = readsWhatSheCost(context);
      // Her record answers more than her page asks: what it works out for a paper — where she stood as spells
      // rather than Moves, how she arrived and how she left, how long she has been on feed, whether there was
      // more than it showed — is not on this screen.
      const {
        moves,
        doses,
        weighIns,
        withdrawal,
        intake: kept,
        sale,
        mortality,
        arrival: _arrival,
        exit: _exit,
        penSpells: _penSpells,
        daysOnFeed: _daysOnFeed,
        moreThanShown: _moreThanShown,
        stateChangedAt: _stateChangedAt,
        ...whatSheIs
      } = her;
      // A Venture's animal is aimed at her Venture's window as it stands today, not at what her Intake kept.
      const ownerVentureId = herPage.owner?.id ?? null;
      const windows = await theirVenturesWindowsOn(
        context.db,
        context.farm.id,
        [ownerVentureId],
        farmDayOf(now)
      );
      const intake = kept && aimedAs(kept, ownerVentureId, windows);
      const startedOn = startOfFattening(kept, her.joinings);
      // What she fetched is the money row: the Owner's and the Manager's, and asked of the farm only for them.
      const herSale = theCost
        ? await saleShown(context.db, context.farm.id, sale)
        : null;
      const intakeShown = theCost
        ? await withHowSheWasPaid(
            context.db,
            context.farm.id,
            intakeView(intake)
          )
        : null;
      const [heats, services, checks, judged, since] = await Promise.all([
        heatsOf(context.db, her.id),
        servicesOf(context.db, her.id),
        pregnancyChecksOf(context.db, her.id),
        bodyConditionsOf(
          context.db,
          context.farm.id,
          [her.id],
          BODY_CONDITION_SHOWN
        ),
        inPenSinceOf(context.db, context.farm.id, [her.id]),
      ]);
      return {
        ...whatSheIs,
        // Whose animal she is, to the people whose business that is: the same reading as what she cost,
        // because it is the same question. Barn Staff work the shed and are not told whose money is
        // standing in it; the Vet treats whoever is in front of them.
        owner: theCost ? (herPage.owner ?? null) : null,
        // Worked out from the service she is carrying from, never typed: the Correction is for a date given when she
        // came, and her page offers it only for one.
        expectedCalvingWorkedOut: herPage.expectedCalvingServiceId !== null,
        pen: herPage.pen,
        /** When she came into that Pen: said where she is about to be moved. */
        inPenSince: since.get(her.id) ?? null,
        retags: herPage.retags,
        abortions: herPage.abortions,
        dam: herPage.dam,
        calvings: herPage.calvings,
        moves: moves.map(({ completion, fromPen, toPen, ...move }) => ({
          ...move,
          fromPenName: fromPen?.name ?? null,
          toPenName: toPen.name,
          instanceId: completion?.instanceId ?? null,
        })),
        observations: herPage.observations.map(
          ({ completion, observer, diagnoses, ...seen }) => ({
            ...seen,
            instanceId: completion?.instanceId ?? null,
            seenByName: observer?.name ?? null,
            withdrawn: seen.withdrawnAt !== null,
            diagnoses: clinical
              ? diagnoses.map(theConclusionAndWhatFollowed)
              : [],
          })
        ),
        diagnoses: clinical
          ? herPage.diagnoses.map(theConclusionAndWhatFollowed)
          : [],
        mortality: mortality ? deathShown(mortality, clinical) : null,
        /** Barn Staff give the doses, so they may read what has been given (roles matrix:
         *  treatment instances). What the Vet concluded stays the clinical record's own. */
        treatments: doses.map(({ product, giver, ...dose }) => ({
          id: dose.id,
          givenAt: dose.givenAt,
          number: dose.number,
          fromPrescription: dose.prescriptionId !== null,
          /** Given on somebody's advice with no course and no Campaign: voided from her page, not on a Step. */
          notPrescribed:
            dose.prescriptionId === null && dose.instanceId === null,
          productNameBn: product.nameBn,
          productNameEn: product.nameEn,
          givenByName: giver?.name ?? null,
        })),
        /** What the farm paid and who it bought her from is the Intake row of the roles
         *  matrix — `R` to the Owner, `C R U` to the Manager, and nothing to anybody else.
         *  A milker weighs her and a Vet treats her without being told what she cost. */
        intake: intakeShown,
        /** The seller's word for her age and the day it was given, which is not the money row: anybody who
         *  may see her may be told how old she is thought to be. */
        ageAtIntake: intake
          ? {
              estimatedAgeMonths: intake.estimatedAgeMonths,
              arrivedAt: intake.arrivedAt,
            }
          : null,
        /** What she fetched is the money row too: the Owner's and the Manager's. */
        sale: herSale,
        /** For a calf born here: her first colostrum, her navel, her weight — every Step done to her in her first day. */
        firstDay: await herFirstDay(context.db, context.farm.id, her),
        /** Her Body Condition as the farm judged it at her Weigh-ins, her Dry-off and her Calving, the latest first. */
        bodyCondition: judged.get(her.id) ?? [],
        /** The round could not find her, and nobody has marked her Found: where it looked, and since when. */
        missing: await missingShown(context.db, her.id),
        heats,
        services,
        ...checks,
        /** What the scale means, which anybody who may see her may see. Null for an animal
         *  who is not on the Fattening side: "days on feed" about a milking cow is a number
         *  about nothing. */
        fattening:
          her.side === "fattening"
            ? fatteningOf(
                startedOn && aimedAs(startedOn, ownerVentureId, windows),
                weighIns,
                now,
                context.farm.gainReadDays
              )
            : null,
        /** Kilogrammes live in a numeric column and come back as strings; converted here at
         *  the edge, like the liters, rather than left to drift as floats. */
        weighIns: weighIns.map(({ weigher, ...reading }) => ({
          id: reading.id,
          weightKg: Number(reading.weightKg),
          method: reading.method,
          weighedAt: reading.weighedAt,
          /** What the farm found doubtful about it, and null for one it did not doubt. */
          flagged: reading.flaggedNote !== null,
          flaggedNote: reading.flaggedNote,
          weighedByName: weigher?.name ?? null,
          /** Typed on her page with its day, not read on a round: put right from her page. */
          byHand: reading.completionId === null,
        })),
        ...lactationView(her, now),
        ...withdrawal,
      };
    }),

  /** Registers an Animal and assigns the next Tag Number for the Side it came from. */
  register: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(registerInput)
    .handler(({ context, input }) => {
      assertStateFitsSide(input.side, input.state);
      return createAnimal(context, input, context.clock.now(), "registered");
    }),

  /** The only way an Animal's location changes: to another Pen, or across to the other Side into one. The Tag Number
   *  never changes either way. */
  move: protectedProcedure
    .use(requireRole(...moveEntry.roles))
    .input(moveInput.extend({ entryId: entryIdInput }))
    .handler(async ({ context, input: { entryId, ...input } }) => {
      const tagNumber = tagNumberAsWritten(input.tagNumber);
      await recordNowOnce(context, moveEntry, input, entryId);
      const moved = await requireAnimal(context.db, context.farm.id, tagNumber);
      return { tagNumber, side: moved.side, state: moved.state };
    }),

  /**
   * A Weigh-in typed on her page with the day it was taken: what the farm's paper says an animal weighed before she
   * was in the app, so an animal brought in months into her fattening has her gain read from her real readings. The
   * Owner's and the Manager's, from her page — a round's reading is still the scale Step's, and a Shed Phone has no
   * day to choose. Refused on a day that has not come, and on one before she came off the lorry; a reading no animal
   * could have put on is taken and flagged, never refused, as a Step's is (ADR 0002).
   */
  weighIn: protectedProcedure
    .use(requireRole("owner", "manager"))
    .use(requirePersonalSession())
    .input(
      z.object({
        tagNumber: tagInput,
        weightKg: z.number().positive().max(2000),
        /** The moment she was on the scale, which is the reading's place among the others. */
        weighedAt: z.coerce.date(),
      })
    )
    .handler(({ context, input }) =>
      weighedOnPaper(context, input, context.clock.now())
    ),

  /**
   * The farm's paper weigh-ins, many at once: pasted from a spreadsheet, a reading to a row or a day over each column
   * (`weigh-sheet.ts`). Each is written as one typed on her page is, oldest first, so every one is judged against those
   * before it. One she already has for that day at that weight is passed over, so the same sheet may be sent again; every
   * one not taken is named, and its row handed back. A check says what it would come to, with nothing kept.
   */
  importWeighIns: protectedProcedure
    .use(requireRole("owner", "manager"))
    .use(requirePersonalSession())
    .input(
      z.object({
        sheet: z.string().min(1).max(200_000),
        check: z.boolean().default(false),
      })
    )
    .handler(async ({ context, input }) => {
      const taken = input.check
        ? await asACheck(context, (checking) =>
            takeWeighSheet(checking, input.sheet)
          )
        : await takeWeighSheet(context, input.sheet);
      return { ...taken, checked: input.check };
    }),

  /** The day of a Move put right, with why: the Owner's and the Manager's (`move-correction.ts`). */
  correctMove: protectedProcedure
    .use(requireRole("owner", "manager"))
    .use(requirePersonalSession())
    .input(
      z.object({
        id: z.string(),
        reason: reasonInput,
        changes: z.object({
          movedOn: z.object({ from: farmDay, to: farmDay }),
        }),
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const { movedOn } = input.changes;
      const move = await moveToPutRight(context.db, context.farm.id, input.id);
      await audited(context).write(
        {
          entity: "animal",
          entityId: move.animalId,
          action: "update",
          reason: input.reason,
          before: { movedOn: movedOn.from },
          after: { movedOn: movedOn.to },
        },
        (tx) => putMoveOnDay(tx, context.farm.id, input.id, movedOn, now)
      );
      return { id: input.id };
    }),

  /** A Weigh-in typed on her page put right, or taken off her record (`weighInByHandCorrection`). A round's reading is
   *  put right on its Step. */
  correctWeighIn: protectedProcedure
    .use(requireRole(...weighInByHandCorrection.roles))
    .use(requirePersonalSession())
    .input(weighInByHandCorrectionInput)
    .handler(async ({ context, input }) => {
      await correct(context, weighInByHandCorrection, input);
      return { id: input.id };
    }),

  /**
   * Records that an Animal died or was culled: when, the cause as far as the farm knows it, and
   * what was done with the carcass.
   *
   * The Owner's and the Manager's act, and nobody else's (roles matrix). It is one act, so it
   * is one transaction: she reaches her exit State and the mortality is written together, and
   * from that moment she is off the pen boards, out of the day's work and out of the
   * headcounts — everywhere at once, because everywhere reads the same State.
   *
   * Nothing of hers is removed. Her liters, her Treatments, her Moves and her Observations stay
   * exactly where they are: the farm's mortality register is read from this row, and the
   * six-month disease history an inspector asks for is read from the ones beside it.
   */
  recordMortality: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z.object({
        tagNumber: tagInput,
        kind: z.enum(MORTALITY_KINDS),
        /** What the farm knows, not a diagnosis: a Vet's conclusion is a Diagnosis. */
        cause: z.string().trim().min(1).max(300),
        /** The Vet's conclusion the farm attributes it to, when there is one: this is how the
         *  mortality register reaches the DLS report reference for a notifiable death. */
        diagnosisId: z.string().optional(),
        disposal: z.enum(DISPOSALS),
        disposalNote: z.string().trim().max(300).optional(),
        /** When she went, if it was not now — the morning round finds her, the record is
         *  written at noon. */
        happenedAt: z.coerce.date().optional(),
        /** A photograph of her showing her tag: refused without one, by its own word, so the screen says why. */
        photo: receiptInput.optional(),
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const tagNumber = tagNumberAsWritten(input.tagNumber);
      const happenedAt = input.happenedAt ?? now;
      const { photo } = input;
      if (!photo) {
        throw deathNeedsAPhoto();
      }
      if (happenedAt > now) {
        throw new ORPCError("BAD_REQUEST", {
          message: "An animal cannot have died in the future",
          data: { refusal: "died_in_the_future" },
        });
      }
      const id = newId(now);
      let closed = 0;
      let raised: Raised[] = [];
      await audited(context).write(
        {
          // Keyed on the Mortality, not on the animal, so that putting it right later is a
          // Correction pointing at this event rather than an edit nothing links back to. What
          // it says about her is in the snapshot, where the trail can read it.
          entity: "mortality",
          entityId: id,
          action: "create",
          after: (tx) => readMortality(tx, id),
        },
        async (tx) => {
          // Live, because an animal who has already left cannot leave again — and recording a
          // second exit over the first would lose which one the farm stands behind.
          const her = await loadLiveAnimal(tx, context.farm.id, tagNumber);
          ({ workClosed: closed } = await recordMortality(
            tx,
            {
              farmId: context.farm.id,
              recordedBy: context.actor.id,
              recordedByRole: context.roleUsed,
              now,
              trail: audited(context).recordEvent,
            },
            her,
            {
              id,
              kind: input.kind,
              happenedAt,
              cause: input.cause,
              diagnosisId: input.diagnosisId,
              disposal: input.disposal,
              disposalNote: input.disposalNote,
            }
          ));
          await keepDeathPhoto(
            tx,
            context.farm.id,
            id,
            photo,
            context.actor.id,
            now
          );
          // The Owner hears at once, unless she wrote it herself.
          raised = await tellOfTheDeath(
            tx,
            context.farm.id,
            { id, animalId: her.id, writtenBy: context.actor.id },
            now
          );
        }
      );
      // Pushed once the death is written, never from inside its transaction.
      await pushRaised(context, raised, now);
      return { tagNumber, state: input.kind, workClosed: closed };
    }),

  /**
   * What was done with a carcass whose death was written before anybody could say: a stillborn calf, whose calving
   * recorded her death and left the disposal for the Manager (the Owner's decision, 2026-09-13). Written once; a
   * disposal already written is put right by a Correction, with its reason.
   */
  recordDisposal: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z.object({
        tagNumber: tagInput,
        disposal: z.enum(DISPOSALS),
        disposalNote: z.string().trim().max(300).optional(),
        /** A photograph of her showing her tag — or beside her dam's, a newborn wearing none yet. */
        photo: receiptInput.optional(),
      })
    )
    .handler(async ({ context, input }) => {
      const tagNumber = tagNumberAsWritten(input.tagNumber);
      const { photo } = input;
      if (!photo) {
        throw deathNeedsAPhoto();
      }
      const { her, existing } = await mortalityOf(
        context.db,
        context.farm.id,
        tagNumber
      );
      const now = context.clock.now();
      let raised: Raised[] = [];
      await audited(context).write(
        {
          entity: "mortality",
          entityId: existing.id,
          action: "update",
          before: (tx) => readMortality(tx, existing.id),
          after: (tx) => readMortality(tx, existing.id),
        },
        async (tx) => {
          await writeDisposal(tx, existing.id, {
            disposal: input.disposal,
            disposalNote: input.disposalNote,
          });
          await keepDeathPhoto(
            tx,
            context.farm.id,
            existing.id,
            photo,
            context.actor.id,
            now
          );
          // A stillborn calf's death was written by her Calving, which told nobody: the Owner hears now.
          raised = await tellOfTheDeath(
            tx,
            context.farm.id,
            {
              id: existing.id,
              animalId: her.id,
              writtenBy: context.actor.id,
            },
            now
          );
        }
      );
      await pushRaised(context, raised, now);
      return { tagNumber, disposal: input.disposal };
    }),

  /**
   * Puts a mortality right: the cause the farm learned afterwards, the disposal written down
   * wrong, the morning it actually happened.
   *
   * A Correction like any other — it carries a reason, it is bounded by the Role's Correction
   * Window, and the trail holds what the record said before.
   *
   * Whether she died or was culled can be put right too: it is her exit State as well as this
   * row, so both move together, and a death written up as a cull by somebody in a hurry is a
   * mistake the farm can correct rather than live with.
   */
  correctMortality: protectedProcedure
    .use(requireRole(...mortalityCorrection.roles))
    .input(mortalityCorrectionInput)
    .handler(async ({ context, input: { tagNumber, ...input } }) => {
      const her = tagNumberAsWritten(tagNumber);
      const { existing } = await mortalityOf(context.db, context.farm.id, her);
      await correct(context, mortalityCorrection, {
        ...input,
        id: existing.id,
      });
      return { tagNumber: her };
    }),

  /** Advances an Animal's State. Illegal transitions are refused by name. */
  setState: protectedProcedure
    .use(requireRole("owner", "manager", "vet"))
    .input(
      z.object({
        tagNumber: tagInput,
        state: z.enum(STATES),
        reason: reasonInput.optional(),
        /** When she calved, for a cow entering Milking. Defaults to now. */
        calvedAt: z.coerce.date().optional(),
        /** The day she is expected to calve, for one set Pregnant Heifer by hand: refused without it, as she is
         *  registered, or nothing would ever fall due for her. */
        expectedCalvingOn: farmDay.optional(),
        /** The day she reached it, where it is written up later: a bull let out of Quarantine months before he was in the
         *  app. Left out, now. */
        on: farmDay.optional(),
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const tagNumber = tagNumberAsWritten(input.tagNumber);
      const target = await requireAnimal(
        context.db,
        context.farm.id,
        tagNumber
      );
      await audited(context).write(
        {
          entity: "animal",
          entityId: target.id,
          action: "update",
          before: (tx) => readAnimal(tx, target.id),
          after: (tx) => readAnimal(tx, target.id),
          reason: input.reason,
        },
        async (tx) => {
          const current = await loadLiveAnimal(tx, context.farm.id, tagNumber);
          // Every way out of the herd is an act with a record behind it — a death or a cull
          // has a cause and a disposal, a sale has a buyer, a price and a lorry — so none of
          // them is a State somebody sets, which would leave the farm saying a cow is gone and
          // nothing saying where. Sold was the exception until the Sale arrived; it is not any
          // more, and a gate on one door and not the others is no gate.
          if ((EXIT_STATES as readonly string[]).includes(input.state)) {
            throw new ORPCError("BAD_REQUEST", {
              message:
                "An animal leaves the herd by the record of how she went, not by a change of state",
              data: { refusal: "exit_needs_a_record", state: input.state },
            });
          }
          // A day gone by is the opening register's business, which is the Owner's and the Manager's: a Vet says how she is
          // now.
          if (input.on && context.roleUsed === "vet") {
            throw new ORPCError("FORBIDDEN", {
              message: "Only the Owner or the Manager says a day gone by",
              data: { refusal: "manager_only" },
            });
          }
          // Readiness is a judgment with a gate behind it: an animal inside her meat
          // Withdrawal may not be made ready at all. A gate on one door and not the other is
          // no gate, so this door sends the caller to the one that checks.
          if (input.state === "ready_for_sale") {
            throw new ORPCError("BAD_REQUEST", {
              message:
                "Readiness for sale is confirmed against the withdrawal record, not set as a state",
              data: { refusal: "ready_needs_confirming" },
            });
          }
          // She reaches it when this is recorded — or, for a cow reaching Milking, when she calved, which begins her
          // next Lactation and puts the calving the farm expected behind her.
          // Already there is nothing to do: a cow in milk set to Milking again has not calved again.
          if (input.state === current.state) {
            return;
          }
          if (input.state === "milking") {
            assertCalvedInThePast(input.calvedAt, now);
            await calves(tx, context.farm.id, current, {
              at: input.calvedAt ?? now,
              now,
              calvingLeadDays: pregnancyTimesOf(context.farm).calvingLeadDays,
              trail: audited(context).recordEvent,
            });
            return;
          }
          // Carrying set by hand says when she is expected to calve, as she would be registered; not carrying, the
          // calving she was expected to make — and its work — goes. Once neither was asked, and a heifer set carrying had
          // nothing ever fall due, or one set back kept her calving work open.
          const calving =
            input.state === "pregnant_heifer"
              ? enteredCalving(
                  input.state,
                  input.expectedCalvingOn,
                  now,
                  context.farm.gestationDays
                )
              : null;
          // Let out of Quarantine by hand, as by the Release: not while an arrival dose is owed, and any Release
          // raised again for him called off (`entersState`).
          await entersState(tx, context.farm.id, current, {
            state: input.state,
            at: input.on
              ? reachedOn(input.on, current.stateChangedAt, now)
              : now,
            now,
            trail: audited(context).recordEvent,
          });
          if (calving) {
            await tx
              .update(animal)
              .set({ ...calving, updatedAt: now })
              .where(eq(animal.id, current.id));
          } else if (
            current.state === "pregnant_heifer" &&
            input.state === "heifer"
          ) {
            await forgetExpectedCalving(tx, context.farm.id, current, {
              now,
              calvingLeadDays: pregnancyTimesOf(context.farm).calvingLeadDays,
              trail: audited(context).recordEvent,
            });
          }
        }
      );
      return { tagNumber, state: input.state };
    }),

  /** What an animal is, put right: her sex, breed, birth date, dam (`animalFactsCorrection`). */
  correctFacts: protectedProcedure
    .use(requireRole(...animalFactsCorrection.roles))
    .input(animalFactsCorrectionInput)
    .handler(async ({ context, input: { tagNumber, ...input } }) => {
      const her = await requireAnimal(
        context.db,
        context.farm.id,
        tagNumberAsWritten(tagNumber)
      );
      await correct(context, animalFactsCorrection, { ...input, id: her.id });
      return { tagNumber: her.tagNumber };
    }),
  /** A registration taken back: an animal registered twice, or a calf never born (`registrationCorrection`). */
  correctRegistration: protectedProcedure
    .use(requireRole(...registrationCorrection.roles))
    .input(registrationCorrectionInput)
    .handler(async ({ context, input: { tagNumber, ...input } }) => {
      const her = await requireAnimal(
        context.db,
        context.farm.id,
        tagNumberAsWritten(tagNumber)
      );
      await correct(context, registrationCorrection, {
        ...input,
        id: her.id,
      });
      return { tagNumber: her.tagNumber };
    }),

  /**
   * Puts right the Expected Calving somebody gave for a cow bought in carrying, and takes her open calving
   * work to the new day. Only a day that was entered: one worked out from a Pregnancy Check is put
   * right by correcting the service or the check it came from, never typed over.
   */
  correctExpectedCalving: protectedProcedure
    .use(requireRole(...expectedCalvingCorrection.roles))
    .input(expectedCalvingCorrectionInput)
    .handler(async ({ context, input: { tagNumber, ...input } }) => {
      const her = await requireAnimal(
        context.db,
        context.farm.id,
        tagNumberAsWritten(tagNumber)
      );
      await correct(context, expectedCalvingCorrection, {
        ...input,
        id: her.id,
      });
      return { tagNumber: her.tagNumber };
    }),

  /** A replacement Ear Tag carrying the same Tag Number. */
  retag: protectedProcedure
    .use(requireRole("owner", "manager", "staff"))
    .input(
      z.object({
        tagNumber: tagInput,
        reason: reasonInput,
        officialTag: z.string().trim().max(60).optional(),
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const tagNumber = tagNumberAsWritten(input.tagNumber);
      const target = await requireAnimal(
        context.db,
        context.farm.id,
        tagNumber
      );
      requireAnimalInScope(context.scope, target);
      await audited(context).write(
        {
          entity: "animal",
          entityId: target.id,
          action: "update",
          before: (tx) => readAnimal(tx, target.id),
          after: (tx) => readAnimal(tx, target.id),
          reason: input.reason,
        },
        async (tx) => {
          const current = await loadLiveAnimal(tx, context.farm.id, tagNumber);
          await tx.insert(retag).values({
            id: newId(now),
            farmId: context.farm.id,
            animalId: current.id,
            reason: input.reason,
            retaggedBy: context.actor.id,
            retaggedAt: now,
          });
          if (input.officialTag !== undefined) {
            await tx
              .update(animal)
              .set({ officialTag: input.officialTag, updatedAt: now })
              .where(eq(animal.id, current.id));
          }
        }
      );
      return { tagNumber };
    }),

  /**
   * A Lost write-off taken back — the Owner's, with a reason: written against the wrong tag, she was never lost. She
   * comes back into the herd as she was, as a Found brings her; but a Venture's animal stays the Venture's, and the
   * money the Farm made her good with comes back to the Farm (the Owner's default, 2026-10-07), until the Venture is
   * settled.
   */
  voidWriteOff: protectedProcedure
    .use(requireRole("owner"))
    .use(requirePersonalSession())
    .input(
      z.object({
        tagNumber: tagInput,
        reason: z.string().trim().min(1).max(400),
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const tagNumber = tagNumberAsWritten(input.tagNumber);
      const target = await requireAnimal(
        context.db,
        context.farm.id,
        tagNumber
      );
      await audited(context).write(
        {
          entity: "missing",
          reachesMoney: true,
          entityId: target.id,
          action: "correct",
          reason: input.reason,
          before: (tx) => readMissing(tx, target.id),
          after: (tx) => readMissing(tx, target.id),
        },
        async (tx) => {
          const open = await missingOf(tx, target.id);
          if (target.state !== "lost" || !open?.writtenOffAt) {
            throw new ORPCError("BAD_REQUEST", {
              message: "That animal is not written off as Lost",
              data: { refusal: "not_written_off" },
            });
          }
          if (target.ownerVentureId) {
            await takeBackMadeGood(tx, changeByOf(context, now), {
              animalId: target.id,
              ventureId: target.ownerVentureId,
            });
          }
          await markFound(tx, {
            farmId: context.farm.id,
            animalId: target.id,
            by: context.actor.id,
            now,
            writtenOff: true,
          });
          await backAsSheWas(tx, target, open, {
            now,
            leadDays: pregnancyTimesOf(context.farm).calvingLeadDays,
            trail: audited(context).recordEvent,
          });
          await clearNoticesAbout(tx, context.farm.id, [target.id], now);
        }
      );
      return { tagNumber };
    }),

  /**
   * Found: an animal the round could not find is where she should be after all. The Manager's while she is only
   * missing; once the Owner has written her off as Lost, the Owner's alone — and she comes back into the herd as she
   * was when she was written off.
   */
  found: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(z.object({ tagNumber: tagInput }))
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const tagNumber = tagNumberAsWritten(input.tagNumber);
      const target = await requireAnimal(
        context.db,
        context.farm.id,
        tagNumber
      );
      await audited(context).write(
        {
          entity: "missing",
          entityId: target.id,
          action: "update",
          before: (tx) => readMissing(tx, target.id),
          after: (tx) => readMissing(tx, target.id),
        },
        async (tx) => {
          // Found is for one still here, or one written off as Lost: a death or a Sale is never undone by a Found.
          if (!isOnTheFarm(target) && target.state !== "lost") {
            throw new ORPCError("BAD_REQUEST", {
              message: "This animal has left the farm",
              data: { refusal: "she_is_gone" },
            });
          }
          const open = await missingOf(tx, target.id);
          const writtenOff = open?.writtenOffAt ?? null;
          if (writtenOff && context.roleUsed !== "owner") {
            throw forbidden({
              message: "An animal written off as Lost is the Owner's to find",
              reason: "owner_only",
            });
          }
          await markFound(tx, {
            farmId: context.farm.id,
            animalId: target.id,
            by: context.actor.id,
            now,
            writtenOff: writtenOff !== null,
          });
          if (writtenOff && open) {
            await backAsSheWas(tx, target, open, {
              now,
              leadDays: pregnancyTimesOf(context.farm).calvingLeadDays,
              trail: audited(context).recordEvent,
            });
          }
          // A Venture's animal the Farm made good is the Farm's once found: it paid the Venture for her.
          if (writtenOff && target.ownerVentureId) {
            await takenOnByTheFarm(tx, context, {
              animalId: target.id,
              ventureId: target.ownerVentureId,
              now,
            });
          }
        }
      );
      return { tagNumber };
    }),

  /**
   * Not found: the Manager has walked a Pen that did not count right, and knows which animal is not in it. Opens a
   * Missing for her as the round's "Animal not found" does — told to the Owner and the Manager at once — or leaves the one
   * already open alone.
   */
  notFound: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(z.object({ tagNumber: tagInput }))
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const tagNumber = tagNumberAsWritten(input.tagNumber);
      const target = await requireAnimal(
        context.db,
        context.farm.id,
        tagNumber
      );
      let opened = false;
      await audited(context).write(
        {
          entity: "missing",
          entityId: target.id,
          action: "create",
          after: (tx) => readMissing(tx, target.id),
        },
        async (tx) => {
          const her = await loadLiveAnimal(tx, context.farm.id, tagNumber);
          ({ opened } = await openMissing(tx, {
            farmId: context.farm.id,
            animalId: her.id,
            completionId: null,
            since: now,
            now,
          }));
        }
      );
      return { tagNumber, opened };
    }),

  /**
   * What the Farm will make a Venture's animal good at if the Owner writes her off now — her cost to the Venture to
   * date, the figure the write-off books — so the transfer is made for that amount. Nothing for the Farm's own animal.
   * The Owner's alone, as writing her off is.
   */
  madeGoodAmount: protectedProcedure
    .use(requireRole("owner"))
    .input(z.object({ tagNumber: tagInput }))
    .handler(async ({ context, input }) => {
      const target = await requireAnimal(
        context.db,
        context.farm.id,
        tagNumberAsWritten(input.tagNumber)
      );
      if (!target.ownerVentureId) {
        return null;
      }
      return {
        amountMoney: await costToDateOf(
          context.db,
          context.farm.id,
          target.id,
          target.ownerVentureId
        ),
      };
    }),

  /**
   * The Owner writes a missing animal off as **Lost**: she leaves the herd from the morning she was last looked for —
   * off the boards, the rounds and the head counts, her work called off — and everything recorded about her stays.
   * Stolen asks for the thana's GD number. A Venture's animal is made good by the Farm in the same act, at what she had
   * cost the Venture to date: the Farm's own money, by bank into the Venture Account, with the transfer's reference —
   * so a theft or a stray costs its Investors nothing (lose-less A-04).
   */
  writeOff: protectedProcedure
    .use(requireRole("owner"))
    .input(
      z.object({
        tagNumber: tagInput,
        /** What the farm believes became of her, in the Owner's words. */
        cause: z.string().trim().min(1).max(300),
        stolen: z.boolean().default(false),
        gdNumber: z.string().trim().min(1).max(60).optional(),
        /** For a Venture's animal: the transfer that makes her good, from the Farm into the Venture Account. */
        madeGood: z
          .object({
            reference: z.string().trim().min(1).max(120),
            /** The Farm Account it left, where the farm lists its accounts. */
            farmAccountId: z.string().optional(),
          })
          .optional(),
      })
    )
    .handler(async ({ context, input }) => {
      if (input.stolen && !input.gdNumber) {
        throw new ORPCError("BAD_REQUEST", {
          message: "A theft needs the thana's GD number",
          data: { refusal: "gd_number_needed" },
        });
      }
      const now = context.clock.now();
      const tagNumber = tagNumberAsWritten(input.tagNumber);
      const target = await requireAnimal(
        context.db,
        context.farm.id,
        tagNumber
      );
      let closed = 0;
      await audited(context).write(
        {
          entity: "missing",
          entityId: target.id,
          action: "update",
          before: (tx) => readMissing(tx, target.id),
          after: (tx) => readMissing(tx, target.id),
        },
        async (tx) => {
          const her = await loadLiveAnimal(tx, context.farm.id, tagNumber);
          if (her.ownerVentureId && !input.madeGood) {
            throw new ORPCError("BAD_REQUEST", {
              message:
                "A Venture's lost animal is made good by the Farm: give the transfer's reference",
              data: { refusal: "made_good_needs_reference" },
            });
          }
          if (her.ownerVentureId && input.madeGood) {
            await makeGood(tx, context, {
              animalId: her.id,
              ventureId: her.ownerVentureId,
              now,
              ...input.madeGood,
            });
          }
          const carrying = await tx.query.animal.findFirst({
            where: { id: her.id },
            columns: { expectedCalvingServiceId: true },
          });
          const written = await markWrittenOff(tx, {
            farmId: context.farm.id,
            animalId: her.id,
            by: context.actor.id,
            now,
            was: {
              state: her.state,
              stateChangedAt: her.stateChangedAt,
              expectedCalvingAt: her.expectedCalvingAt,
              expectedCalvingServiceId:
                carrying?.expectedCalvingServiceId ?? null,
            },
            why: {
              cause: input.cause,
              stolen: input.stolen,
              gdNumber: input.gdNumber ?? null,
            },
          });
          ({ workClosed: closed } = await leaves(tx, context.farm.id, her, {
            state: "lost",
            at: written.since,
            now,
            trail: audited(context).recordEvent,
          }));
        }
      );
      return { tagNumber, state: "lost" as const, workClosed: closed };
    }),

  /** Her photo, taken with signal: the same Entry a phone's Outbox sends one taken in a shed without it (ADR 0004). */
  setPhoto: protectedProcedure
    .use(
      requireRole(...animalPhotoEntry.roles, {
        visitingVet: animalPhotoEntry.visitingVet,
      })
    )
    .input(animalPhotoInput)
    .handler(async ({ context, input }) => {
      const { tagNumber, photoUpdatedAt } = await recordNow(
        context,
        animalPhotoEntry,
        input
      );
      return { tagNumber, photoUpdatedAt };
    }),

  /**
   * The photographs kept with her death, oldest first, each saying when a newer one replaced it. Read by whoever may read
   * her photo; nothing for a death written before photographs were asked for.
   */
  deathPhotos: protectedProcedure
    .use(requireRole("owner", "manager", "staff", "vet", { visitingVet: true }))
    .input(z.object({ tagNumber: tagInput }))
    .handler(async ({ context, input }) => {
      const target = await requireAnimal(
        context.db,
        context.farm.id,
        tagNumberAsWritten(input.tagNumber)
      );
      requireLookUp(context.scope, target);
      const death = await context.db.query.mortality.findFirst({
        where: { farmId: context.farm.id, animalId: target.id },
        columns: { id: true },
      });
      if (!death) {
        return [];
      }
      return await context.db.query.mortalityPhoto.findMany({
        where: { farmId: context.farm.id, mortalityId: death.id },
        columns: {
          id: true,
          contentType: true,
          data: true,
          takenAt: true,
          replacedAt: true,
        },
        orderBy: { takenAt: "asc", id: "asc" },
      });
    }),

  /**
   * The photographs kept from a record of hers the Owner voided — a death written against the wrong animal shows the
   * tag of the one that really died, and a Sale's receipt the money that moved — oldest first, with who voided it and
   * when. The Owner's and the Manager's: a receipt is money, and a voided record is theirs to put right.
   */
  voidedPhotos: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(z.object({ tagNumber: tagInput }))
    .handler(async ({ context, input }) => {
      const target = await requireAnimal(
        context.db,
        context.farm.id,
        tagNumberAsWritten(input.tagNumber)
      );
      const kept = await context.db.query.voidedPhoto.findMany({
        where: { farmId: context.farm.id, animalId: target.id },
        columns: {
          id: true,
          from: true,
          contentType: true,
          data: true,
          takenAt: true,
          voidedAt: true,
        },
        with: { voider: { columns: { name: true } } },
        orderBy: { takenAt: "asc", id: "asc" },
      });
      return kept.map(({ voider, ...one }) => ({
        ...one,
        voidedByName: voider?.name ?? null,
      }));
    }),

  /** An Animal's photo, whole or as its thumbnail. A list asks for the thumbnail; a photo taken before thumbnails were
   *  made has none and is sent whole either way. */
  photo: protectedProcedure
    .use(requireRole("owner", "manager", "staff", "vet", { visitingVet: true }))
    .input(
      z.object({
        tagNumber: tagInput,
        size: z.enum(["thumb", "full"]).default("full"),
      })
    )
    .handler(async ({ context, input }) => {
      const target = await requireAnimal(
        context.db,
        context.farm.id,
        tagNumberAsWritten(input.tagNumber)
      );
      requireLookUp(context.scope, target);
      // The thumbnail alone where it is asked for and there is one: a herd page asks for one an animal, and reading
      // each photo whole beside it is a page's worth of photographs out of the database to send none of them.
      if (input.size === "thumb") {
        const small = await context.db.query.animalPhoto.findFirst({
          where: { animalId: target.id },
          columns: { thumb: true },
        });
        if (!small) {
          return null;
        }
        if (small.thumb) {
          return { contentType: "image/jpeg", data: small.thumb };
        }
      }
      const photo = await context.db.query.animalPhoto.findFirst({
        where: { animalId: target.id },
        columns: { contentType: true, data: true },
      });
      return photo
        ? { contentType: photo.contentType, data: photo.data }
        : null;
    }),

  /** The opening register: one row per Animal, each keeping the number on her Ear Tag if it has one, old marks kept
   *  as aliases. Rows that cannot be imported are reported with their source line and reason; the rest are still
   *  created. Asked only to check, every row is taken exactly as it would be and then nothing is kept: what would go in,
   *  under which number, and what would be refused, with nothing written and no number moved. */
  importRegister: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z.object({ csv: z.string().min(1), check: z.boolean().default(false) })
    )
    .handler(async ({ context, input }) => {
      if (!input.check) {
        return { ...(await takeRegister(context, input.csv)), checked: false };
      }
      const checked = await asACheck(context, (checking) =>
        takeRegister(checking, input.csv)
      );
      return { ...checked, checked: true };
    }),

  /** A blank opening register to fill in: the template's columns, and under them an example row and the farm's own Pens
   *  and breeds, each a row beginning `#` that the register passes over — imported as it comes, it takes in nobody. */
  registerTemplate: protectedProcedure
    .use(requireRole("owner", "manager"))
    .handler(async ({ context }) => {
      const language = await languageOf(context.db, context.actor.id);
      const pens = await context.db.query.pen.findMany({
        where: { farmId: context.farm.id, retiredAt: { isNull: true } },
        columns: { name: true },
        with: { shed: { columns: { name: true } } },
        orderBy: { name: "asc", id: "asc" },
      });
      await giveStandardBreeds(context);
      const breeds = await context.db.query.breed.findMany({
        where: { farmId: context.farm.id, retiredAt: { isNull: true } },
        columns: { nameBn: true, nameEn: true },
        orderBy: { nameEn: "asc", id: "asc" },
      });
      const penNames = pens.map((one) => `${one.shed.name}/${one.name}`);
      const breedNames = breeds.map((one) =>
        language === "bn" ? one.nameBn : one.nameEn
      );
      const word = (key: MessageKey) => translate(language, key);
      const example = [
        "# D-0001",
        word("animals.sex.female"),
        word("animals.side.dairy"),
        word("state.milking"),
        penNames[0] ?? "",
        word("animals.source.bought"),
        breedNames[0] ?? "",
        "2021-03-01",
        "2026-06-10",
        "",
        "",
        word("herd.template.exampleMark"),
        "2",
        "",
        "",
        "",
        "",
      ];
      return {
        fileName: "opening-register.csv",
        csv: toCsv(REGISTER_COLUMNS, [
          example,
          [`# ${word("herd.template.howTo")}`],
          [
            `# ${translate(language, "herd.template.pens", { pens: penNames.join("; ") })}`,
          ],
          [
            `# ${translate(language, "herd.template.breeds", { breeds: breedNames.join("; ") })}`,
          ],
        ]),
      };
    }),
};
