import { uuidv7 } from "@OpenFarm/db/ids";
import { buyingTrip } from "@OpenFarm/db/schema/trip";
import { FLOAT_ESTIMATE_DAYS, floatEstimateOf } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { audited } from "../audit";
import { assertTheHand } from "../cash-store";
import { changeByOf } from "../closed-month-store";
import {
  buyingTripCorrection,
  buyingTripCorrectionInput,
} from "../corrections/buying-trip";
import { correct } from "../corrections/correction";
import { farmDay } from "../farm-clock";
import { protectedProcedure } from "../index";
import {
  farmAccountIdInput,
  paymentMethodInput,
  referenceInput,
} from "../money-inputs";
import { accountSaid, bookingOf } from "../money-store";
import { floatsOnTheOuting, countOutingHome } from "../outing-count";
import {
  OWNER_ONLY,
  requireOnly,
  requirePersonalSession,
  requireRole,
} from "../roles";
import {
  bookTripMoney,
  readTrip,
  tripCostInput,
  tripCostOf,
} from "../trip-store";
import {
  floatGivenMoney,
  readMovement,
  whatTheFloatBought,
} from "../venture-store";

/** How many outings the form offers to put an arrival on. Newest first; a livestock market is written up the same week. */
const OFFERED = 20;

const recordInput = z.object({
  /** Where it went, as the farm says it: a livestock market's name, or a village's. */
  wentTo: z.string().trim().min(1).max(120),
  brokerMoney: tripCostInput.optional(),
  transportMoney: tripCostInput.optional(),
  /** Keeping the men who went: their food, and a night's lodging when the livestock market runs late. */
  keepMoney: tripCostInput.optional(),
  /** The hands hired for the day: catching, loading and unloading the animals. */
  laborMoney: tripCostInput.optional(),
  /** When the lorry went, for an outing written up the next morning. */
  wentOn: z.coerce.date().optional(),
  paymentMethod: paymentMethodInput,
  /** Which Farm Account mobile money or bank money went into or came out of. */
  farmAccountId: farmAccountIdInput,
  /** Whose hand paid the cash, where it was not the writer's: the Owner writing up the Manager's lorry. */
  heldBy: z.string().optional(),
  /** Its transaction ID, or the check's or slip's number. */
  reference: referenceInput,
});

const DAY_MS = 24 * 60 * 60 * 1000;

const countHomeInput = z.object({
  tripId: z.string(),
  /** All the cash brought home from the outing, in taka: every Float's notes together, nothing where all was spent. */
  cashBackMoney: z.number().min(0).max(100_000_000),
  /** The day and deposit slip each Venture's part went back into its account by, where it brought any back. */
  slips: z
    .array(
      z.object({
        ventureId: z.string(),
        movedOn: farmDay,
        reference: z.string().trim().min(1).max(120),
      })
    )
    .max(50)
    .default([]),
});

export const buyingTripsRouter = {
  /**
   * How much to send with an outing, worked out before the lorry goes (`floatEstimateOf`): so many animals at what the
   * farm's own buys of the last two months at that livestock market cost a kilo and weighed, their toll, what the
   * outing will cost, and a tenth more for a dearer day, rounded up to a thousand. A suggestion for the Float sheets,
   * which the Owner may type over. The Owner's and the Manager's, as the Intake sheet's price check is.
   */
  floatEstimate: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z.object({
        /** The outing it is for, where one is chosen: its livestock market, and its own costs once written. */
        tripId: z.string().optional(),
        heads: z.number().int().min(1).max(500),
        /** The weight each is meant to be, where the Owner has one in mind. */
        weightKg: z.number().positive().max(2000).optional(),
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const farmId = context.farm.id;
      const since = new Date(now.getTime() - FLOAT_ESTIMATE_DAYS * DAY_MS);
      const [trip, buys, outings] = await Promise.all([
        input.tripId
          ? context.db.query.buyingTrip.findFirst({
              where: { id: input.tripId, farmId },
            })
          : undefined,
        context.db.query.intake.findMany({
          where: { farmId, arrivedAt: { gte: since } },
          columns: {
            arrivedAt: true,
            weightKg: true,
            purchasePriceMoney: true,
            marketTollMoney: true,
          },
          with: { buyingTrip: { columns: { wentTo: true } } },
        }),
        context.db.query.buyingTrip.findMany({
          where: { farmId, wentOn: { gte: since } },
        }),
      ]);
      return floatEstimateOf(
        {
          heads: input.heads,
          ...(input.weightKg === undefined ? {} : { weightKg: input.weightKg }),
          market: trip?.wentTo ?? null,
          outingCostMoney: trip ? tripCostOf(trip) : 0,
          now,
        },
        buys.map((one) => ({
          arrivedAt: one.arrivedAt,
          livestockMarket: one.buyingTrip?.wentTo ?? null,
          weightKg: Number(one.weightKg),
          priceMoney: one.purchasePriceMoney,
          marketTollMoney: one.marketTollMoney,
        })),
        outings
          .filter((one) => one.id !== trip?.id)
          .map((one) => ({
            wentOn: one.wentOn,
            livestockMarket: one.wentTo,
            costMoney: tripCostOf(one),
          }))
      );
    }),

  /**
   * Every Float on an outing still to be counted home — the Farm's and each Venture's — with what each bought there and
   * so should bring back (ADR 0038). The Owner's, as counting it home is.
   */
  floatsToCount: protectedProcedure
    .use(requireOnly("owner", OWNER_ONLY))
    .use(requirePersonalSession())
    .input(z.object({ tripId: z.string() }))
    .handler(
      async ({ context, input }) =>
        await floatsOnTheOuting(context.db, context.farm.id, input.tripId)
    ),

  /**
   * The Owner counts an outing home once, for every purse whose Float went on it (ADR 0038): the cash counted must be
   * every Float's part together, to the paisa, and no Float may have bought more than it was given. Each Venture's
   * part goes back into its account by its deposit slip, the Farm's to the Owner's hand, and every Float on the
   * outing closes at once. Refused short, over, or overspent, with the figure.
   */
  countHome: protectedProcedure
    .use(requireOnly("owner", OWNER_ONLY))
    .use(requirePersonalSession())
    .input(countHomeInput)
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const role = context.roleUsed;
      if (!role) {
        throw new ORPCError("FORBIDDEN");
      }
      const auditing = audited(context);
      let counted: Awaited<ReturnType<typeof countOutingHome>> = {
        parts: [],
        venturesBack: [],
      };
      await auditing.write(
        {
          entity: "buying_trip",
          reachesMoney: true,
          entityId: input.tripId,
          action: "update",
          // What every Float was counted against, kept with the act: an auditor years later asks what the Owner
          // signed, not what she was shown.
          before: async (tx) => ({
            floats: await floatsOnTheOuting(tx, context.farm.id, input.tripId),
          }),
          after: async () =>
            await Promise.resolve({ countedHome: counted.parts }),
        },
        async (tx) => {
          counted = await countOutingHome(tx, {
            farmId: context.farm.id,
            tripId: input.tripId,
            cashBackMoney: input.cashBackMoney,
            slips: input.slips,
            ownerId: context.actor.id,
            role,
            now,
            by: changeByOf(context, now),
          });
          for (const id of counted.venturesBack) {
            // oxlint-disable-next-line no-await-in-loop -- one transaction, one Audit Event per Venture's homecoming
            const after = await readMovement(tx, context.farm.id, id);
            // oxlint-disable-next-line no-await-in-loop -- as above
            await auditing.recordEvent(
              tx,
              { entity: "venture_movement", entityId: id, action: "create" },
              { after }
            );
          }
        }
      );
      return { parts: counted.parts };
    }),

  /**
   * The outings the farm has made lately, newest first, so an arrival can be put on the one it came home
   * on. Each says what it cost and how many animals name it.
   *
   * The Owner's and the Manager's, as buying is.
   */
  list: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z
        .object({
          /** Instead of the latest outings, every one still holding this Venture's Float, however old — the
           *  ones it has to count home before it can finish buying or settle. */
          openFloatsOf: z.string().min(1).optional(),
        })
        .optional()
    )
    .handler(async ({ context, input }) => {
      const stillOut = input?.openFloatsOf
        ? await context.db.query.ventureMovement.findMany({
            where: {
              farmId: context.farm.id,
              ventureId: input.openFloatsOf,
              kind: "float_out",
              reconciledAt: { isNull: true },
            },
            columns: { buyingTripId: true },
          })
        : null;
      if (stillOut?.length === 0) {
        return [];
      }
      const rows = await context.db.query.buyingTrip.findMany({
        where: stillOut
          ? {
              farmId: context.farm.id,
              id: {
                in: stillOut.flatMap((one) =>
                  one.buyingTripId ? [one.buyingTripId] : []
                ),
              },
            }
          : { farmId: context.farm.id },
        orderBy: { wentOn: "desc", id: "desc" },
        limit: stillOut ? undefined : OFFERED,
        with: { intakes: { columns: { id: true } } },
      });
      // What each outing was given, and by whom. The Manager reads it because she is the one taking it
      // to the livestock market; she may see what is in her hand without being able to draw it.
      const floats = await context.db.query.ventureMovement.findMany({
        where: {
          farmId: context.farm.id,
          kind: "float_out",
          buyingTripId: { in: rows.map((one) => one.id) },
        },
        with: { venture: { columns: { name: true } } },
      });
      // Several Floats may go on one outing — the Farm's and any number of Ventures' (ADR 0038) — each counted against
      // what it bought there, by the one function that also refuses a count that does not balance, so the sheet and
      // the refusal can never disagree.
      const given = await Promise.all(
        floats.map(async (one) => {
          const sum = one.buyingTripId
            ? await whatTheFloatBought(context.db, context.farm.id, {
                buyingTripId: one.buyingTripId,
                ventureId: one.ventureId,
              })
            : { animalsMoney: 0, tripMoney: 0 };
          return {
            tripId: one.buyingTripId,
            // The Float and every sum sent after it on this outing (ADR 0039).
            amountMoney: one.buyingTripId
              ? await floatGivenMoney(context.db, context.farm.id, {
                  buyingTripId: one.buyingTripId,
                  ventureId: one.ventureId,
                })
              : one.amountMoney,
            ventureId: one.ventureId,
            ventureName: one.venture?.name ?? "",
            /** When it was reconciled, or null while it is still out at the livestock market. */
            reconciledAt: one.reconciledAt,
            boughtMoney: sum.animalsMoney + sum.tripMoney,
          };
        })
      );
      // The outings the Owner handed the Farm's own Float for: every animal on one is the Farm's.
      const farmFloats = await context.db.query.handover.findMany({
        where: {
          farmId: context.farm.id,
          float: "out",
          buyingTripId: { in: rows.map((one) => one.id) },
        },
        columns: { buyingTripId: true },
      });
      const farmFloated = new Set(
        farmFloats.flatMap((one) =>
          one.buyingTripId ? [one.buyingTripId] : []
        )
      );
      return rows.map((one) => {
        const theirs = given
          .filter((float) => float.tripId === one.id)
          .map(({ tripId: _trip, ...float }) => float)
          .toSorted((a, b) => a.ventureName.localeCompare(b.ventureName));
        return {
          id: one.id,
          wentTo: one.wentTo,
          wentOn: one.wentOn,
          costMoney: tripCostOf(one),
          /** What each part of it cost, which a Correction puts right one by one. */
          parts: {
            brokerMoney: one.brokerMoney,
            transportMoney: one.transportMoney,
            keepMoney: one.keepMoney,
            laborMoney: one.laborMoney,
          },
          animals: one.intakes.length,
          /** Whether any of its Floats — a Venture's, or the Farm's own — has been counted home: it then takes no
           *  animal and no change to what it cost. */
          countedHome:
            one.floatReconciledAt !== null ||
            theirs.some((float) => float.reconciledAt !== null),
          /** Whether the Owner handed the Farm's own Float for it. */
          farmFloat: farmFloated.has(one.id),
          /** Whether the Farm's own Float on it was counted home: only then is there a Farm count to take back. */
          farmCountedHome: one.floatReconciledAt !== null,
          /** The Ventures' Buying Floats this outing was given, by name: none, one or several (ADR 0038). */
          floats: theirs,
        };
      });
    }),

  /**
   * One outing recorded: where it went and what it cost beyond the animals themselves. Its cost is split
   * evenly across the Animals whose Intakes name it — and charged to nobody, and said so, while none do.
   *
   * The Manager's, as recording an arrival is; the Owner may do anything the Manager does.
   */
  record: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(recordInput)
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const wentOn = input.wentOn ?? now;
      if (wentOn.getTime() > now.getTime()) {
        throw new ORPCError("BAD_REQUEST", {
          message: "A lorry cannot have gone tomorrow",
          data: { refusal: "went_in_the_future" },
        });
      }
      const id = uuidv7(now);
      await audited(context).write(
        {
          entity: "buying_trip",
          reachesMoney: true,
          entityId: id,
          action: "create",
          after: (tx) => readTrip(tx, context.farm.id, id),
        },
        async (tx) => {
          await tx.insert(buyingTrip).values({
            id,
            farmId: context.farm.id,
            wentTo: input.wentTo,
            brokerMoney: input.brokerMoney ?? 0,
            transportMoney: input.transportMoney ?? 0,
            keepMoney: input.keepMoney ?? 0,
            laborMoney: input.laborMoney ?? 0,
            wentOn,
            recordedBy: context.actor.id,
            recordedByRole: context.roleUsed,
            createdAt: now,
          });
          await bookTripMoney(
            tx,
            bookingOf(
              context,
              context.roleUsed,
              now,
              accountSaid(["buying_trip"], input)
            ),
            id,
            input.paymentMethod,
            await assertTheHand(
              tx,
              context.farm.id,
              { id: context.actor.id, roles: context.roles },
              input.heldBy
            )
          );
        }
      );
      return { id };
    }),

  /**
   * Puts right what an outing cost, or where it went — and with it its Money Event, rather than a second
   * one. A Correction like any other: a reason, the Role's Correction Window, and the trail holding what it
   * said before. Every Animal that came home on it is re-charged at once, because no share is stored.
   */
  correct: protectedProcedure
    .use(requireRole(...buyingTripCorrection.roles))
    .input(buyingTripCorrectionInput)
    .handler(({ context, input }) =>
      correct(context, buyingTripCorrection, input)
    ),
};
