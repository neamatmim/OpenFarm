import { uuidv7 } from "@OpenFarm/db/ids";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { audited } from "../audit";
import {
  uncountFarmFloat,
  cashInHand,
  cashMovementsOf,
  farmTripFloat,
  openFarmFloats,
  readHandover,
  reconcileFarmFloat,
  recordHandover,
} from "../cash-store";
import type { HandEnd } from "../cash-store";
import { changeByOf } from "../closed-month-store";
import { correct } from "../corrections/correction";
import {
  handoverCorrection,
  handoverCorrectionInput,
} from "../corrections/handover";
import { protectedProcedure } from "../index";
import { amountInput } from "../money-inputs";
import { bookingOf } from "../money-store";
import { farmsOwnMoneyAt } from "../month-store";
import { heldAheadByTheFarm } from "../prepayment-store";
import {
  OWNER_ONLY,
  forbidden,
  requireOnly,
  requirePersonalSession,
  requireRole,
} from "../roles";
import { saveKeyInput, saveOnce } from "../saved-once";
import { bookTripMoney } from "../trip-store";

// Who holds the farm's cash. The Owner reads every hand; a Manager reads their own and hands over from it.

const handEnd = z.union([
  z.object({ userId: z.string() }),
  z.object({ bank: z.literal(true) }),
  /** One of the Farm's own mobile money numbers or bank accounts. */
  z.object({ farmAccountId: z.string().min(1) }),
]);

/** Where a Handover may go: a hand, the bank, or a Venture's sale cash into its Venture Account with the Sales it carries. */
const handTo = z.union([
  handEnd,
  z.object({
    ventureId: z.string(),
    saleIds: z.array(z.string()).min(1).max(100),
  }),
]);

/** Whether this person may read, or move, the cash in someone's hand: the Owner anybody's, a Manager their own. */
const mayActFor = (
  context: { roles: readonly string[]; actor: { id: string } },
  userId: string | null
) => context.roles.includes("owner") || userId === context.actor.id;

const NOT_YOURS = {
  message: "Another person's cash in hand is the Owner's to read or move",
  reason: "owner_only",
} as const;

export const cashRouter = {
  /** The Farm's own money now — every hand's notes less the Ventures', and each Farm Account as its statements say — with
   *  the accounts never read named; the Owner's, as the month's report is. */
  farmsOwnNow: protectedProcedure
    .use(requireOnly("owner", OWNER_ONLY))
    .use(requirePersonalSession())
    .handler(async ({ context }) => {
      const [{ position, notReadNames }, venturesAheadMoney] =
        await Promise.all([
          farmsOwnMoneyAt(context.db, context.farm.id, context.clock.now()),
          heldAheadByTheFarm(context.db, context.farm.id),
        ]);
      return {
        ...position,
        accountsNotReadNames: notReadNames,
        /** Of that, what the Farm holds ahead of the Ventures' money: counted, as a loan is, and said beside it. */
        venturesAheadMoney,
      };
    }),

  /** Every hand holding the farm's cash for the Owner; a Manager's own for a Manager. */
  inHand: protectedProcedure
    .use(requireRole("owner", "manager"))
    .use(requirePersonalSession())
    .handler(async ({ context }) => {
      const hands = await cashInHand(context.db, context.farm.id);
      return context.roles.includes("owner")
        ? hands
        : hands.filter((one) => one.userId === context.actor.id);
    }),

  /** Who holds the farm's cash, by name alone: whom a Handover may go to. */
  holders: protectedProcedure
    .use(requireRole("owner", "manager"))
    .use(requirePersonalSession())
    .handler(async ({ context }) => {
      const hands = await cashInHand(context.db, context.farm.id);
      return hands.map(({ userId, name }) => ({ userId, name }));
    }),

  /** Everything that moved cash into or out of one hand, newest first. */
  movements: protectedProcedure
    .use(requireRole("owner", "manager"))
    .use(requirePersonalSession())
    .input(z.object({ userId: z.string() }))
    .handler(({ context, input }) => {
      if (!mayActFor(context, input.userId)) {
        throw forbidden(NOT_YOURS);
      }
      return cashMovementsOf(context.db, context.farm.id, input.userId);
    }),

  /**
   * A **Handover**: cash passed from one hand to another, into the bank, or out of it. A Manager hands over what is in
   * their own hand; the Owner may write any Handover, and only the Owner draws cash out of the bank.
   */
  handOver: protectedProcedure
    .use(requireRole("owner", "manager"))
    .use(requirePersonalSession())
    .input(
      z.object({
        key: saveKeyInput,
        from: handEnd,
        to: handTo,
        amountMoney: amountInput,
        /** When it changed hands, if not now. */
        handedAt: z.coerce.date().optional(),
        /** The deposit slip or the check, where the bank is one end. */
        reference: z.string().trim().min(1).max(80).optional(),
        note: z.string().trim().max(300).optional(),
        /** The Farm's own outing this is the Buying Float for, where it is one. */
        buyingTripId: z.string().optional(),
      })
    )
    .handler(async ({ context, input: { key, ...input } }) => {
      const now = context.clock.now();
      const role = context.roleUsed;
      if (!role) {
        throw new ORPCError("FORBIDDEN");
      }
      const from: HandEnd = input.from;
      const fromUser = "userId" in from ? from.userId : null;
      if (!mayActFor(context, fromUser)) {
        throw forbidden(NOT_YOURS);
      }
      const handedAt = input.handedAt ?? now;
      if (handedAt > now) {
        throw new ORPCError("BAD_REQUEST", {
          message: "Cash cannot have changed hands tomorrow",
          data: { refusal: "handed_later_than_now" },
        });
      }
      const id = uuidv7(now);
      return await saveOnce(
        context,
        { key, entity: "handover", id, said: input },
        (claim) =>
          audited(context).write(
            {
              entity: "handover",
              reachesMoney: true,
              entityId: id,
              action: "create",
              after: (tx) => readHandover(tx, id),
            },
            async (tx) => {
              await claim(tx);
              await recordHandover(tx, {
                id,
                farmId: context.farm.id,
                from,
                to: input.to,
                amountMoney: input.amountMoney,
                handedAt,
                reference: input.reference ?? null,
                note: input.note ?? null,
                buyingTripId: input.buyingTripId,
                recordedBy: context.actor.id,
                recordedByRole: role,
                now,
                by: changeByOf(context, now),
              });
              // The Farm's Float on an outing nobody came home on yet makes it one of the purses that share its cost.
              if (input.buyingTripId) {
                await bookTripMoney(
                  tx,
                  bookingOf(context, role, now),
                  input.buyingTripId
                );
              }
            }
          )
      );
    }),

  /** A Handover voided: written twice, or to the wrong hand (`handoverCorrection`). */
  correctHandover: protectedProcedure
    .use(requireRole(...handoverCorrection.roles))
    .use(requirePersonalSession())
    .input(handoverCorrectionInput)
    .handler(async ({ context, input }) => {
      await correct(context, handoverCorrection, input);
      return { id: input.id };
    }),

  /** A Farm Float's count taken back, with the Owner's reason (`uncountFarmFloat`). */
  uncountFloat: protectedProcedure
    .use(requireOnly("owner", OWNER_ONLY))
    .use(requirePersonalSession())
    .input(
      z.object({
        tripId: z.string(),
        reason: z.string().trim().min(1).max(400),
      })
    )
    .handler(async ({ context, input }) => {
      await audited(context).write(
        {
          entity: "buying_trip",
          reachesMoney: true,
          entityId: input.tripId,
          action: "correct",
          reason: input.reason,
          after: async (tx) => {
            const float = await farmTripFloat(
              tx,
              context.farm.id,
              input.tripId
            );
            return float ? { ...float } : null;
          },
        },
        (tx) =>
          uncountFarmFloat(tx, {
            farmId: context.farm.id,
            tripId: input.tripId,
            by: changeByOf(context, context.clock.now()),
          })
      );
      return { tripId: input.tripId };
    }),

  /** Every Buying Float the Farm handed out for its own outings and has not yet counted home. */
  tripFloats: protectedProcedure
    .use(requireRole("owner", "manager"))
    .use(requirePersonalSession())
    .handler(({ context }) => openFarmFloats(context.db, context.farm.id)),

  /**
   * The Owner counts a Farm float home: what was handed out must be what the outing bought of the Farm's own and the
   * cash brought back, to the taka; the cash back goes from the hand that carried it to the Owner's, and the float
   * closes. Refused over or short, with the gap.
   */
  countFloatHome: protectedProcedure
    .use(requireOnly("owner", OWNER_ONLY))
    .use(requirePersonalSession())
    .input(
      z.object({
        tripId: z.string(),
        /** The cash brought back, in taka; nothing where all of it was spent. */
        cashBackMoney: z.number().min(0).max(100_000_000),
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const role = context.roleUsed;
      if (!role) {
        throw new ORPCError("FORBIDDEN");
      }
      await audited(context).write(
        {
          entity: "buying_trip",
          reachesMoney: true,
          entityId: input.tripId,
          action: "update",
          after: async (tx) => {
            const float = await farmTripFloat(
              tx,
              context.farm.id,
              input.tripId
            );
            return float ? { ...float } : null;
          },
        },
        (tx) =>
          reconcileFarmFloat(tx, {
            farmId: context.farm.id,
            tripId: input.tripId,
            cashBackMoney: input.cashBackMoney,
            ownerId: context.actor.id,
            role,
            now,
            by: changeByOf(context, now),
          })
      );
      return { tripId: input.tripId };
    }),
};
