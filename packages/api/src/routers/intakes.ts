import { uuidv7 as newId } from "@OpenFarm/db/ids";
import { intake } from "@OpenFarm/db/schema/fattening";
import { SEXES } from "@OpenFarm/db/schema/herd";
import { LAST_BUYS_DAYS, farmDayOf, lastBuysPerKg } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import type { Tx } from "../audit";
import { audited } from "../audit";
import { assertTheHand } from "../cash-store";
import type { Context } from "../context";
import { correct } from "../corrections/correction";
import { intakeCorrection, intakeCorrectionInput } from "../corrections/intake";
import { counterpartyNamed } from "../counterparty-store";
import { boughtFromOf, earlyLossesOf } from "../early-losses-store";
import { farmsNextEid } from "../eid-store";
import { suggestedTargetOf } from "../expected-gain-store";
import { farmDay } from "../farm-clock";
import { lockTheFarm } from "../farm-lock";
import { insertAnimal } from "../herd-store";
import { protectedProcedure } from "../index";
import {
  assertSheBelongsWithTheFloat,
  assertTheFloatCovers,
  assertTripIsOurs,
  assertVentureIsBuying,
  bookBoughtByBank,
  bookIntakeMoney,
  marketTollInput,
  purchasePriceInput,
  readIntake,
  sellerInput,
} from "../intake-store";
import { farmAccountIdInput, paymentMethodInput } from "../money-inputs";
import { accountSaid, bookingOf } from "../money-store";
import { regularsOf } from "../regulars-store";
import { OWNER_ONLY, requireOnly, requireRole } from "../roles";
import { bookTripMoney } from "../trip-store";
import { ventureWindowOf } from "../venture-store";

/** Enough that the Manager recognizes the man; not so many that a shed phone fetches a ledger. */
const SELLERS_SHOWN = 100;

/** Kilogrammes, to the hundred grammes: what a crush scale reads. */
const weight = z.number().positive().max(2000);

/** What is written for one arrival. */
const arrivalFields = z.object({
  penId: z.string(),
  sex: z.enum(SEXES),
  /** Who the farm bought it from. A name is enough; the rest is what anyone remembers. */
  seller: sellerInput,
  purchasePriceMoney: purchasePriceInput,
  /** The toll the livestock market took on her, as its slip gives it. None at a farm-gate sale. */
  marketTollMoney: marketTollInput.optional(),
  /** The outing she came home on, when the farm wrote one. */
  buyingTripId: z.string().optional(),
  /** Whose animal she is: the Venture whose money bought her, or left out for the Farm's own. */
  ventureId: z.string().optional(),
  weightKg: weight,
  /** Months, as the seller says and the Manager judges. Asked for, not optional: a bull with
   *  no age is a bull whose gain nobody can read. */
  estimatedAgeMonths: z.number().int().min(0).max(360),
  /** Her breed, from the farm's list. */
  breedId: z.string().optional(),
  officialTag: z.string().trim().max(60).optional(),
  /** What it is being fed towards, when the Manager has a figure of her own for this one. */
  targetWeightKg: weight.optional(),
  /** When the farm means to sell it. Both days or neither: half a window is not a window. */
  targetWindowStart: farmDay.optional(),
  targetWindowEnd: farmDay.optional(),
  /** When it came off the lorry, for an arrival written up the next morning. */
  arrivedAt: z.coerce.date().optional(),
  /** How the seller was paid. */
  paymentMethod: paymentMethodInput,
  /** Which Farm Account mobile money or bank money went into or came out of. */
  farmAccountId: farmAccountIdInput,
  /** Whose hand paid the cash, where it was not the writer's: the Owner writing up the Manager's lorry. */
  heldBy: z.string().optional(),
  /** A Venture's bull with no outing is paid from its account by bank: the transfer or check, and what it is
   *  numbered. */
  reference: z.string().trim().min(1).max(120).optional(),
  /** The day the bank moved it; left out, the day she came. */
  paidOn: farmDay.optional(),
});

/** Both days of a Target Window or neither, and never ending before it begins. */
const withAWholeWindow = <
  T extends z.ZodType<{ targetWindowStart?: string; targetWindowEnd?: string }>,
>(
  schema: T
) =>
  schema
    .refine(
      (value) =>
        (value.targetWindowStart === undefined) ===
        (value.targetWindowEnd === undefined),
      { message: "A Target Window needs both its days" }
    )
    .refine(
      (value) =>
        value.targetWindowStart === undefined ||
        value.targetWindowEnd === undefined ||
        value.targetWindowStart <= value.targetWindowEnd,
      { message: "A Target Window cannot end before it begins" }
    );

const recordInput = withAWholeWindow(arrivalFields);

/** What each animal off one lorry has of her own, when several are written up together. */
const oneOffTheLorry = arrivalFields.pick({
  sex: true,
  purchasePriceMoney: true,
  marketTollMoney: true,
  weightKg: true,
  estimatedAgeMonths: true,
  breedId: true,
  officialTag: true,
  targetWeightKg: true,
  reference: true,
});

/** The most animals one write-up takes: a lorry's load, not a season's. */
const MOST_OFF_ONE_LORRY = 60;

const recordManyInput = withAWholeWindow(
  arrivalFields
    .omit({
      sex: true,
      purchasePriceMoney: true,
      marketTollMoney: true,
      weightKg: true,
      estimatedAgeMonths: true,
      breedId: true,
      officialTag: true,
      targetWeightKg: true,
      reference: true,
    })
    .extend({
      animals: z.array(oneOffTheLorry).min(1).max(MOST_OFF_ONE_LORRY),
    })
);

const DAY_MS = 24 * 60 * 60 * 1000;

/** Who is taking animals in: the farm, the person and the Role they act under. */
type Taking = Context & {
  farm: NonNullable<Context["farm"]>;
  actor: NonNullable<Context["actor"]>;
  roleUsed: NonNullable<Context["roleUsed"]>;
};

type RecordInput = z.infer<typeof recordInput>;

/** That a Venture's bull with no outing is the Owner's to take in: it is paid from the Venture Account. */
const assertTheOwnersWhereNoOuting = (
  context: Taking,
  input: Pick<RecordInput, "ventureId" | "buyingTripId">
) => {
  if (input.ventureId && !input.buyingTripId && context.roleUsed !== "owner") {
    throw new ORPCError("FORBIDDEN", {
      message:
        "A Venture's bull bought with no outing is the Owner's to take in: it is paid from the Venture Account",
      data: { refusal: "owner_only" },
    });
  }
};

/**
 * What is worked out for one arrival before anything is written: when she came, the window she is sold in, and what
 * she is fed towards. Read outside the write, as the single sheet always has.
 */
const preparedArrival = async (
  context: Taking,
  input: RecordInput,
  now: Date
) => {
  const arrivedAt = input.arrivedAt ?? now;
  if (arrivedAt.getTime() > now.getTime()) {
    throw new ORPCError("BAD_REQUEST", {
      message: "An animal cannot have arrived tomorrow",
      data: { refusal: "arrived_in_the_future" },
    });
  }
  // A Venture's animal inherits its window, as an Amendment leaves it today: what she is bought for is the
  // Investors' business, not the sheet's. Otherwise the next Eid-ul-Adha — the day announced, where the farm has
  // written one in — which is what a fattening animal is bought for unless the Manager is selling into some
  // other market.
  const theVentures = await ventureWindowOf(
    context.db,
    context.farm.id,
    input.ventureId,
    farmDayOf(now)
  );
  const typed =
    input.targetWindowStart && input.targetWindowEnd
      ? { start: input.targetWindowStart, end: input.targetWindowEnd }
      : null;
  if (
    theVentures &&
    typed &&
    (typed.start !== theVentures.start || typed.end !== theVentures.end)
  ) {
    throw new ORPCError("BAD_REQUEST", {
      message:
        "A Venture's animal is sold in the Venture's Target Window; an Amendment moves it, not the Intake",
      data: { refusal: "window_is_the_ventures" },
    });
  }
  const window =
    theVentures ??
    typed ??
    (await farmsNextEid(context.db, context.farm.id, farmDayOf(now)));
  if (!window) {
    throw new ORPCError("BAD_REQUEST", {
      message:
        "The farm has no Eid date that far ahead; name the Target Window yourself",
      data: { refusal: "no_eid_ahead" },
    });
  }
  // What she is fed towards: the Manager's own figure, else what the farm's Rations say she should weigh when her
  // window opens — the low end — else, where no Ration says what a bull her weight should gain, the farm's own.
  const suggested =
    input.targetWeightKg === undefined
      ? await suggestedTargetOf(context.db, context.farm, {
          weightKg: input.weightKg,
          arrivedAt,
          sex: input.sex,
          breedId: input.breedId,
          windowStart: window.start,
        })
      : null;
  const targetWeightKg =
    input.targetWeightKg ??
    suggested?.lowKg ??
    context.farm.fatteningTargetWeightKg;
  return { arrivedAt, window, targetWeightKg };
};

type Prepared = Awaited<ReturnType<typeof preparedArrival>>;

/**
 * One arrival written down, inside the write it is part of: refused in the farm's own words before anything is
 * written, then the animal, her Intake and her money, her outing's shares, and the Float that paid for her held to
 * what it was given. Its tag number back.
 */
const writeArrival = async (
  tx: Tx,
  context: Taking,
  input: RecordInput,
  { arrivedAt, window, targetWeightKg }: Prepared,
  { id, intakeId, now }: { id: string; intakeId: string; now: Date }
): Promise<string> => {
  let tagNumber = "";
  // A Venture's bull may move its money, so the Farm is locked first, as every writer of a Venture's money
  // locks it: the Venture's state and its Cattle Budget are only true until a Float drawn or a Venture moved on
  // at the same moment commits. A bull on an outing too, whoever's: its Float may be being counted home, or
  // drawn, at the same moment, and either reads the outing's animals behind this lock. Before her tag number, so
  // the two locks are always taken in that order.
  if (input.ventureId || input.buyingTripId) {
    await lockTheFarm(tx, context.farm.id);
  }
  // Asked before she is written down: what may refuse her should refuse her in the farm's own
  // words, not by a foreign key after the row exists and a tag number has been spent.
  await assertTripIsOurs(tx, context.farm.id, input.buyingTripId, arrivedAt);
  await assertVentureIsBuying(tx, context.farm.id, input.ventureId);
  await assertSheBelongsWithTheFloat(tx, context.farm.id, {
    buyingTripId: input.buyingTripId,
    ventureId: input.ventureId,
  });
  const made = await insertAnimal(tx, {
    id,
    farmId: context.farm.id,
    actorId: context.actor.id,
    input: {
      sex: input.sex,
      side: "fattening",
      state: "quarantine",
      penId: input.penId,
      source: "bought",
      breedId: input.breedId,
      officialTag: input.officialTag,
    },
    extra: { ownerVentureId: input.ventureId ?? null },
    now,
    // On the books from when he came, not when he was typed: his arrival Move, his Quarantine and his first
    // night's feed all count from it.
    arrivedAt,
    reason: "intake",
  });
  ({ tagNumber } = made);
  const sellerId = await counterpartyNamed(
    tx,
    context.farm.id,
    input.seller,
    now
  );
  await tx.insert(intake).values({
    id: intakeId,
    farmId: context.farm.id,
    animalId: id,
    counterpartyId: sellerId,
    purchasePriceMoney: input.purchasePriceMoney,
    marketTollMoney: input.marketTollMoney ?? 0,
    buyingTripId: input.buyingTripId ?? null,
    weightKg: input.weightKg.toFixed(2),
    estimatedAgeMonths: input.estimatedAgeMonths,
    targetWindowStart: window.start,
    targetWindowEnd: window.end,
    targetWeightKg: targetWeightKg.toFixed(2),
    arrivedAt,
    recordedBy: context.actor.id,
    createdAt: now,
  });
  await bookIntakeMoney(
    tx,
    bookingOf(context, context.roleUsed, now, accountSaid(["intake"], input)),
    intakeId,
    input.paymentMethod,
    await assertTheHand(
      tx,
      context.farm.id,
      { id: context.actor.id, roles: context.roles },
      input.heldBy
    )
  );
  await bookBoughtByBank(tx, intakeId, {
    reference: input.reference,
    movedOn: input.paidOn,
    mayWrite: context.roleUsed === "owner",
    withinTheCattleBudget: true,
    recordedBy: context.actor.id,
    now,
  });
  // One more head on her outing: its cost is shared again by head between its purses (ADR 0038).
  if (input.buyingTripId) {
    await bookTripMoney(
      tx,
      bookingOf(context, context.roleUsed, now),
      input.buyingTripId
    );
  }
  // A Venture's Float on the outing still covering her, with its share of the lorry (ADR 0039).
  if (input.buyingTripId && input.ventureId) {
    await assertTheFloatCovers(tx, context.farm.id, {
      buyingTripId: input.buyingTripId,
      ventureId: input.ventureId,
    });
  }
  return tagNumber;
};

/**
 * One row of several written up together, refused: the farm's own refusal, with the row it was (counted from one), so
 * the sheet can say which animal to put right. Anything else is let through as it came.
 */
const saidOfTheRow = async <T>(
  index: number,
  work: () => Promise<T>
): Promise<T> => {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ORPCError) {
      throw new ORPCError(error.code, {
        message: error.message,
        data: {
          ...(typeof error.data === "object" && error.data !== null
            ? error.data
            : {}),
          row: index + 1,
        },
      });
    }
    throw error;
  }
};

export const intakesRouter = {
  /**
   * What the farm's own buys of the last two months near this weight cost a kilo, beside the price being typed — the
   * Manager's check against paying over the odds at the livestock market. The Owner's and the Manager's: they buy, and know the
   * prices already. Nothing where the farm bought none near her weight.
   */
  lastBuys: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(z.object({ weightKg: z.number().positive().max(2000) }))
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const since = new Date(now.getTime() - LAST_BUYS_DAYS * DAY_MS);
      const buys = await context.db.query.intake.findMany({
        where: { farmId: context.farm.id, arrivedAt: { gte: since } },
        columns: { purchasePriceMoney: true, weightKg: true, arrivedAt: true },
      });
      return lastBuysPerKg(
        buys.map((one) => ({
          priceMoney: one.purchasePriceMoney,
          weightKg: Number(one.weightKg),
          arrivedAt: one.arrivedAt,
        })),
        { weightKg: input.weightKg, now }
      );
    }),

  /**
   * The sellers and livestock markets the farm buys from most, for the Intake and outing sheets to offer as they are
   * typed, with a seller's place and phone to fill in. The Owner's and the Manager's: they buy.
   */
  regulars: protectedProcedure
    .use(requireRole("owner", "manager"))
    .handler(({ context }) =>
      regularsOf(context.db, context.farm.id, context.clock.now())
    ),

  /**
   * Every seller and livestock market the farm bought from over the last year, compared: how many, what they cost a
   * kilo, how they have grown since, and what was lost in the first thirty days. The Owner's alone, as the early losses
   * are: a pattern to weigh, never written on an animal.
   */
  boughtFrom: protectedProcedure
    .use(requireOnly("owner", OWNER_ONLY))
    .handler(({ context }) =>
      boughtFromOf(context.db, context.farm, context.clock.now())
    ),

  /**
   * The animals bought over the last year that died, were culled or were diagnosed within their first thirty days, by
   * seller and by livestock market, the most lost first. The Owner's alone: a pattern to ask a trader about, never an accusation
   * written on the animal.
   */
  earlyLosses: protectedProcedure
    .use(requireOnly("owner", OWNER_ONLY))
    .handler(({ context }) =>
      earlyLossesOf(context.db, context.farm, context.clock.now())
    ),

  /**
   * The traders the farm deals with, most recent first.
   *
   * Read by the Owner as well as the Manager: the roles matrix gives the Owner `R` on Intake,
   * and who the farm buys from is exactly the sort of thing an Owner reads without doing.
   */
  sellers: protectedProcedure
    .use(requireRole("owner", "manager"))
    .handler(({ context }) =>
      context.db.query.counterparty.findMany({
        where: { farmId: context.farm.id },
        orderBy: { createdAt: "desc" },
        columns: { id: true, name: true, address: true, phone: true },
        limit: SELLERS_SHOWN,
      })
    ),

  /**
   * What a bull being taken in should weigh when his Target Window opens, low and high, from the farm's Rations'
   * Expected Gains for his weight, breed and sex — for the intake form to show before it is sent, and what is saved
   * when nobody types a target of their own. The window is the one intake would give him: his Venture's, else the next
   * Eid-ul-Adha unless one is named. Nothing when no Ration says what a bull his weight should gain, or the farm has no Eid that far ahead.
   */
  suggestTarget: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z.object({
        weightKg: weight,
        sex: z.enum(SEXES),
        breedId: z.string().optional(),
        targetWindowStart: farmDay.optional(),
        /** The Venture he is bought for, whose window is his whatever the sheet says. */
        ventureId: z.string().optional(),
        arrivedAt: z.coerce.date().optional(),
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const theVentures = await ventureWindowOf(
        context.db,
        context.farm.id,
        input.ventureId,
        farmDayOf(now)
      );
      const nextEid =
        theVentures || input.targetWindowStart
          ? null
          : await farmsNextEid(context.db, context.farm.id, farmDayOf(now));
      const windowStart =
        theVentures?.start ?? input.targetWindowStart ?? nextEid?.start;
      if (!windowStart) {
        return null;
      }
      const suggested = await suggestedTargetOf(context.db, context.farm, {
        weightKg: input.weightKg,
        arrivedAt: input.arrivedAt ?? now,
        sex: input.sex,
        breedId: input.breedId,
        windowStart,
      });
      return suggested ? { ...suggested, windowStart } : null;
    }),

  /**
   * Takes a bought-in animal in on the Fattening side.
   *
   * The Manager's or the Owner's: the Owner may do anything the Manager does (the Owner,
   * 2026-09-17), and money the Owner books needs no approval of theirs.
   *
   * The animal and the record of how it arrived are written in one transaction: an animal with
   * no account of where it came from is the thing a half-finished arrival would leave behind.
   */
  record: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(recordInput)
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      assertTheOwnersWhereNoOuting(context, input);
      const prepared = await preparedArrival(context, input, now);
      const id = newId(now);
      const intakeId = newId(now);
      let tagNumber = "";
      await audited(context).write(
        {
          entity: "animal",
          reachesMoney: true,
          entityId: id,
          action: "create",
          after: (tx) => readIntake(tx, id),
        },
        async (tx) => {
          tagNumber = await writeArrival(tx, context, input, prepared, {
            id,
            intakeId,
            now,
          });
        }
      );
      return {
        id,
        intakeId,
        tagNumber,
        state: "quarantine" as const,
        targetWindow: prepared.window,
      };
    }),

  /**
   * Several animals off one lorry written up together (the Owner, 2026-12-02): where they came from, who sold them,
   * the outing, whose they are and how they were paid, said once; each one's sex, price, toll, weight, age and breed of
   * her own. Each is taken in exactly as `record` takes one, in one write: all of them, or — refused for any one, in the
   * farm's own words with the row it was — none, so a lorry is never left half written up. Each animal is her own
   * Audit Event, as she would be taken in alone. Their tag numbers back, in the order they were written.
   */
  recordMany: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(recordManyInput)
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const { animals, ...lorry } = input;
      assertTheOwnersWhereNoOuting(context, lorry);
      const arrivals: {
        input: RecordInput;
        prepared: Prepared;
        id: string;
        intakeId: string;
      }[] = [];
      for (const [index, own] of animals.entries()) {
        const one = { ...lorry, ...own };
        // oxlint-disable-next-line no-await-in-loop -- each animal's window and target, one at a time
        const prepared = await saidOfTheRow(index, () =>
          preparedArrival(context, one, now)
        );
        arrivals.push({
          input: one,
          prepared,
          id: newId(now),
          intakeId: newId(now),
        });
      }
      const tagNumbers: string[] = [];
      const auditing = audited(context);
      const [first] = arrivals;
      await auditing.write(
        {
          entity: "animal",
          reachesMoney: true,
          entityId: first?.id ?? "",
          action: "create",
          after: (tx) => readIntake(tx, first?.id ?? ""),
        },
        async (tx) => {
          for (const [index, one] of arrivals.entries()) {
            // oxlint-disable-next-line no-await-in-loop -- one animal after another, in the order they came off
            const tagNumber = await saidOfTheRow(index, () =>
              writeArrival(tx, context, one.input, one.prepared, {
                id: one.id,
                intakeId: one.intakeId,
                now,
              })
            );
            tagNumbers.push(tagNumber);
            if (index > 0) {
              // oxlint-disable-next-line no-await-in-loop -- as above
              const after = await readIntake(tx, one.id);
              // oxlint-disable-next-line no-await-in-loop -- as above
              await auditing.recordEvent(
                tx,
                { entity: "animal", entityId: one.id, action: "create" },
                { after }
              );
            }
          }
        }
      );
      return { tagNumbers };
    }),

  /**
   * Puts right what an Intake says the farm paid, who sold the animal, or how he was paid — and with it
   * the Money Event, rather than a second one. A Correction like any other: a reason, the Role's
   * Correction Window, and the trail holding what it said before.
   *
   * The Manager's, as recording is (roles matrix: Intake / Sale — Manager C R U, Owner R).
   */
  correct: protectedProcedure
    .use(requireRole(...intakeCorrection.roles))
    .input(intakeCorrectionInput)
    .handler(({ context, input }) => correct(context, intakeCorrection, input)),
};
