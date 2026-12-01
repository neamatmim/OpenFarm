import { uuidv7 } from "@OpenFarm/db/ids";
import { PAYMENT_METHODS } from "@OpenFarm/db/schema/money";
import { ventureMovement } from "@OpenFarm/db/schema/venture-account";
// The Venture router's part for capital in, and the Buying Floats drawn and counted home.
import { MANY_AT_ONCE, roundMoney } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { audited } from "../../audit";
import type { Allocated } from "../../capital-receipt-store";
import {
  assertTakesCapital,
  receiveCapital,
  receiveMonthsCapital,
  theAgreement,
} from "../../capital-receipt-store";
import { assertTheHand } from "../../cash-store";
import { farmDay } from "../../farm-clock";
import { lockTheFarm } from "../../farm-lock";
import { protectedProcedure } from "../../index";
import { bookingOf } from "../../money-store";
import {
  answerNotFound,
  notFoundInput,
  notePhoto,
  notesOnVenture,
} from "../../pay-in-notes";
import {
  OWNER_ONLY,
  requireOnly,
  requirePersonalSession,
  requireRole,
} from "../../roles";
import { bookTripMoney, readTrip } from "../../trip-store";
import {
  actOnVenture,
  assertNotSettledUp,
  ours,
  theVenturesFloat,
  uncountVentureFloat,
} from "../../venture-act";
import {
  assertCattleBudgetHolds,
  assertTripIsOpen,
  closeTheFloat,
  floatGivenMoney,
  readMovement,
  whatTheFloatBought,
} from "../../venture-store";
import { assertByBank, money } from "./shared";

const capitalInput = z.object({
  agreementId: z.string(),
  amountMoney: money.multipleOf(0.01).refine((amount) => amount > 0, {
    message: "Capital in is money arriving",
  }),
  /** The day the bank moved it, on the farm's own clock. */
  movedOn: farmDay,
  /** The farm's own word for how money moved. The door takes all three so it can refuse two of them in
   *  the reader's own language: a schema that only knew "bank" would answer cash with a type error. */
  paymentMethod: z.enum(PAYMENT_METHODS),
  /** The transfer, check or deposit slip, and what it is numbered. */
  reference: z.string().trim().min(1).max(120),
  /** The Investor's Pay-in Note this is the money of, when the Owner records it from one: it answers the note
   *  received (ADR 0018). */
  payInNoteId: z.string().optional(),
  /** For the Farm's own Units: the Farm Account its capital left, where the farm lists its accounts. */
  farmAccountId: z.string().optional(),
});

export const capitalProcedures = {
  /**
   * The Investors' capital as it lands: which paper it came against, how much, the day the bank moved
   * it and the reference on the instrument.
   *
   * Never a Money Event. This is the Venture's money passing through an account in the Owner's name,
   * and the Farm's books would be lying if they counted it as income.
   */
  takeCapital: protectedProcedure
    .use(requireOnly("owner", OWNER_ONLY))
    .use(requirePersonalSession())
    .input(capitalInput)
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      if (input.paymentMethod !== "bank") {
        // A Venture Account takes bank transfers, checks and deposit slips. Cash nobody can prove is
        // exactly what an Investor's family would ask about years later.
        throw new ORPCError("BAD_REQUEST", {
          message: "A Venture takes capital by bank only",
          data: { refusal: "capital_must_be_by_bank" },
        });
      }
      const agreement = await theAgreement(context, input.agreementId);
      assertTakesCapital(await ours(context, agreement.ventureId));
      const id = uuidv7(now);
      let allocation: Allocated | null = null;
      return await audited(context).write(
        {
          entity: "venture_movement",
          entityId: id,
          action: "create",
          after: async (tx) => ({
            ...(await readMovement(tx, context.farm.id, id)),
            ...(allocation ? { allocation } : {}),
          }),
        },
        async (tx) => {
          await lockTheFarm(tx, context.farm.id);
          const received = await receiveCapital(context, tx, input, {
            id,
            now,
          });
          ({ allocation } = received);
          return received;
        }
      );
    }),

  /**
   * A month's capital from the grid: each row the Owner found on the Venture Account's statement, its own receipt as the
   * capital sheet takes one, all of them in one write or none. A refusal names the grid's line it came from.
   */
  takeMonthsCapital: protectedProcedure
    .use(requireOnly("owner", OWNER_ONLY))
    .use(requirePersonalSession())
    .input(
      z.object({
        ventureId: z.string(),
        receipts: z
          .array(capitalInput.omit({ paymentMethod: true }))
          .min(1)
          .max(MANY_AT_ONCE),
      })
    )
    .handler(async ({ context, input }) => {
      assertTakesCapital(await ours(context, input.ventureId));
      return await receiveMonthsCapital(context, input);
    }),

  /** The Investors' Pay-in Notes on a Venture, the Owner's to check against the Venture Account (ADR 0018). */
  payInNotes: {
    /** Every note on a Venture, the latest first, with whose it is and the Pay-in Code of the paper it is for. */
    list: protectedProcedure
      .use(requireOnly("owner", OWNER_ONLY))
      .use(requirePersonalSession())
      .input(z.object({ ventureId: z.string() }))
      .handler(({ context, input }) =>
        notesOnVenture(context, input.ventureId)
      ),

    /** The Venture Account does not show it: the note is answered not found, with a line to the Investor. */
    notFound: protectedProcedure
      .use(requireOnly("owner", OWNER_ONLY))
      .use(requirePersonalSession())
      .input(notFoundInput)
      .handler(({ context, input }) => answerNotFound(context, input)),

    /** The photo an Investor sent with a note, to look at beside the bank's statement; opening it is in the trail. */
    photo: protectedProcedure
      .use(requireOnly("owner", OWNER_ONLY))
      .use(requirePersonalSession())
      .input(z.object({ noteId: z.string() }))
      .handler(({ context, input }) => notePhoto(context, input.noteId)),
  },

  /** A Venture's Buying Floats: the cash an outing takes, and what it brings back. */
  floats: {
    /**
     * What a Buying Trip was given, and from which Venture. The Manager's as well as the Owner's: she is
     * the one taking it to the livestock market, and she may see what is in her hand without being able to draw it.
     */
    get: protectedProcedure
      .use(requireRole("owner", "manager"))
      .input(z.object({ buyingTripId: z.string() }))
      .handler(async ({ context, input }) => {
        const row = await context.db.query.ventureMovement.findFirst({
          where: {
            farmId: context.farm.id,
            buyingTripId: input.buyingTripId,
            kind: "float_out",
          },
          with: { venture: { columns: { name: true } } },
        });
        return row
          ? {
              id: row.id,
              ventureId: row.ventureId,
              ventureName: row.venture?.name ?? "",
              amountMoney: row.amountMoney,
              movedOn: row.movedOn,
              reference: row.reference,
            }
          : null;
      }),

    /**
     * The Buying Float: money drawn from a Venture Account for one Buying Trip, so the Manager goes to the
     * livestock market with money that is accounted for. By bank, like every movement of a Venture's money.
     *
     * Refused unless the Venture is buying, refused for more than its Cattle Budget is holding — feed
     * money is not spent on one more bull — and refused for a trip this Venture has given money already,
     * because a Float drawn twice is one nobody can reconcile. The Farm's Float and other Ventures' may go on the
     * same outing (ADR 0038).
     */
    draw: protectedProcedure
      .use(requireOnly("owner", OWNER_ONLY))
      .use(requirePersonalSession())
      .input(
        z.object({
          ventureId: z.string(),
          buyingTripId: z.string(),
          amountMoney: money.multipleOf(0.01).refine((amount) => amount > 0, {
            message: "A Float is money going out",
          }),
          movedOn: farmDay,
          paymentMethod: z.enum(PAYMENT_METHODS),
          reference: z.string().trim().min(1).max(120),
          /** Who carries its notes to the livestock market: they are in that hand until the Float is counted home, and
           *  a Cash Count there expects them (the Owner, 2026-10-07). */
          carriedBy: z.string().min(1).optional(),
        })
      )
      .handler(async ({ context, input }) => {
        const now = context.clock.now();
        assertByBank(input.paymentMethod);
        const row = await ours(context, input.ventureId);
        if (row.state !== "buying") {
          throw new ORPCError("BAD_REQUEST", {
            message: "A Venture draws a Float only while it is buying",
            data: { refusal: "venture_wrong_state" },
          });
        }
        const trip = await context.db.query.buyingTrip.findFirst({
          where: { id: input.buyingTripId, farmId: context.farm.id },
          columns: { id: true },
        });
        if (!trip) {
          throw new ORPCError("NOT_FOUND", { message: "No such outing" });
        }
        const id = uuidv7(now);
        await actOnVenture(context, {
          ventureId: row.id,
          // Read again inside the lock: a Venture moved on or called off while this was being filled in
          // would otherwise still hand out money.
          from: ["buying"],
          wrongState: "A Venture draws a Float only while it is buying",
          refusedOnceSettled: true,
          trail: {
            entity: "venture_movement",
            entityId: id,
            action: "create",
            after: (tx) => readMovement(tx, context.farm.id, id),
          },
          apply: async (tx, standing) => {
            // An outing may carry the Farm's money and other Ventures' beside this one (ADR 0038), but not once any
            // of its Floats has been counted home: that count was signed on what the outing had cost each purse.
            await assertTripIsOpen(tx, context.farm.id, input.buyingTripId);
            // Counted inside the write, behind the same lock every other Venture count takes: what the
            // Cattle Budget holds is only true until the next Float commits.
            await assertCattleBudgetHolds(
              tx,
              context.farm.id,
              standing,
              input.amountMoney
            );
            const already = await tx.query.ventureMovement.findFirst({
              where: {
                farmId: context.farm.id,
                buyingTripId: input.buyingTripId,
                ventureId: row.id,
                kind: "float_out",
              },
              columns: { id: true },
            });
            if (already) {
              throw new ORPCError("BAD_REQUEST", {
                message: "This Venture has given that outing a Float already",
                data: { refusal: "float_already_drawn" },
              });
            }
            const before = await readTrip(
              tx,
              context.farm.id,
              input.buyingTripId
            );
            await tx.insert(ventureMovement).values({
              id,
              farmId: context.farm.id,
              ventureId: row.id,
              kind: "float_out",
              buyingTripId: input.buyingTripId,
              amountMoney: input.amountMoney,
              movedOn: input.movedOn,
              reference: input.reference,
              heldBy:
                (await assertTheHand(
                  tx,
                  context.farm.id,
                  { id: context.actor.id, roles: context.roles },
                  input.carriedBy
                )) ?? null,
              recordedBy: context.actor.id,
              createdAt: now,
            });
            // What the outing costs is shared again: an outing nobody came home on yet is now this Float's too.
            await bookTripMoney(
              tx,
              bookingOf(context, "owner", now),
              input.buyingTripId
            );
            await audited(context).recordEvent(
              tx,
              {
                entity: "buying_trip",
                entityId: input.buyingTripId,
                action: "update",
              },
              {
                before,
                after: await readTrip(tx, context.farm.id, input.buyingTripId),
              }
            );
          },
        });
        return { id };
      }),

    /**
     * More sent on an outing whose Float is still out, when its money ran short at the livestock market (ADR 0039): its
     * own transfer, by bank with its reference, into the hand that carries the Float unless another is named. Held to
     * what the Cattle Budget holds, as the Float was; counted home with the Float it adds to. Refused where the
     * Venture sent no Float on the outing, or once any Float on it has been counted.
     */
    more: protectedProcedure
      .use(requireOnly("owner", OWNER_ONLY))
      .use(requirePersonalSession())
      .input(
        z.object({
          ventureId: z.string(),
          buyingTripId: z.string(),
          amountMoney: money.multipleOf(0.01).refine((amount) => amount > 0, {
            message: "More is money going out",
          }),
          movedOn: farmDay,
          paymentMethod: z.enum(PAYMENT_METHODS),
          reference: z.string().trim().min(1).max(120),
          carriedBy: z.string().min(1).optional(),
        })
      )
      .handler(async ({ context, input }) => {
        const now = context.clock.now();
        assertByBank(input.paymentMethod);
        const row = await ours(context, input.ventureId);
        const id = uuidv7(now);
        await actOnVenture(context, {
          ventureId: row.id,
          from: ["buying"],
          wrongState:
            "A Venture sends money to the livestock market only while it is buying",
          refusedOnceSettled: true,
          trail: {
            entity: "venture_movement",
            entityId: id,
            action: "create",
            after: (tx) => readMovement(tx, context.farm.id, id),
          },
          apply: async (tx, standing) => {
            await assertTripIsOpen(tx, context.farm.id, input.buyingTripId);
            const float = await tx.query.ventureMovement.findFirst({
              where: {
                farmId: context.farm.id,
                buyingTripId: input.buyingTripId,
                ventureId: row.id,
                kind: "float_out",
              },
              columns: { heldBy: true },
            });
            if (!float) {
              throw new ORPCError("BAD_REQUEST", {
                message: "This Venture sent no Float on that outing to add to",
                data: { refusal: "no_float_on_the_trip" },
              });
            }
            await assertCattleBudgetHolds(
              tx,
              context.farm.id,
              standing,
              input.amountMoney
            );
            const named = await assertTheHand(
              tx,
              context.farm.id,
              { id: context.actor.id, roles: context.roles },
              input.carriedBy
            );
            await tx.insert(ventureMovement).values({
              id,
              farmId: context.farm.id,
              ventureId: row.id,
              kind: "float_more",
              buyingTripId: input.buyingTripId,
              amountMoney: input.amountMoney,
              movedOn: input.movedOn,
              reference: input.reference,
              heldBy: input.carriedBy ? (named ?? null) : float.heldBy,
              recordedBy: context.actor.id,
              createdAt: now,
            });
          },
        });
        return { id };
      }),

    /**
     * The Float counted when the trip comes home: what went out equals the Animals it bought for this
     * Venture, plus the outing's own costs, plus the cash brought back and deposited.
     *
     * A reconciliation that does not add up is refused, and says by how much and which way — a Float that
     * nearly balances is a Float nobody has actually counted — unless the Owner says why, as a Cash Count's
     * difference is said: ৳500 lost on the road, or the Farm's notes added for a dear bull. The difference is
     * kept with the homecoming, and the Float is closed on it (the Owner, 2026-10-07). Once it is counted the
     * outing is closed: no animal and no cost may be added to it afterwards, because the sum it was counted
     * against would stop being true.
     */
    reconcile: protectedProcedure
      .use(requireOnly("owner", OWNER_ONLY))
      .use(requirePersonalSession())
      .input(
        z.object({
          buyingTripId: z.string(),
          /** Whose Float, where several Ventures' went on the outing. */
          ventureId: z.string().optional(),
          /** What came back and went into the bank. Nothing, when the whole Float was spent. */
          cashBackMoney: money,
          /** The day it was deposited, and the slip's number. Left out when nothing came back. */
          movedOn: farmDay.optional(),
          reference: z.string().trim().max(120).optional(),
          /** Why it does not balance to the taka, where it does not. Left out, a Float that does not balance is
           *  refused with the gap. */
          differenceReason: z.string().trim().min(1).max(300).optional(),
        })
      )
      .handler(async ({ context, input }) => {
        const now = context.clock.now();
        if (input.cashBackMoney > 0 && !(input.movedOn && input.reference)) {
          throw new ORPCError("BAD_REQUEST", {
            message: "Cash coming back needs the day and the deposit slip",
            data: { refusal: "cash_back_needs_a_slip" },
          });
        }
        const id = uuidv7(now);
        let counted = { animalsMoney: 0, tripMoney: 0, animals: 0 };
        await audited(context).write(
          {
            entity: "venture_movement",
            entityId: id,
            action: "create",
            // What the Float was counted against, kept with the act rather than only returned to the
            // screen: an auditor years later asks what the Owner signed, not what she was shown.
            after: async (tx) => ({
              ...(await readMovement(tx, context.farm.id, id)),
              countedAgainst: counted,
            }),
          },
          async (tx) => {
            // Everything inside the write, behind the lock every count of a Venture's money takes: the
            // sum is only true until the next animal or the next cost lands on the outing.
            await lockTheFarm(tx, context.farm.id);
            const float = await theVenturesFloat(
              tx,
              context.farm.id,
              input.buyingTripId,
              input.ventureId
            );
            if (!float) {
              throw new ORPCError("NOT_FOUND", {
                message: "That outing was never given a Float",
              });
            }
            if (float.reconciledAt) {
              throw new ORPCError("BAD_REQUEST", {
                message: "That Float has been reconciled already",
                data: { refusal: "float_already_reconciled" },
              });
            }
            await assertNotSettledUp(tx, context.farm.id, float.ventureId);
            const bought = await whatTheFloatBought(tx, context.farm.id, {
              buyingTripId: input.buyingTripId,
              ventureId: float.ventureId,
            });
            counted = bought;
            const accountedFor = roundMoney(
              bought.animalsMoney + bought.tripMoney + input.cashBackMoney
            );
            // The Float and every sum sent after it on the same outing (ADR 0039).
            const outMoney = await floatGivenMoney(tx, context.farm.id, {
              buyingTripId: input.buyingTripId,
              ventureId: float.ventureId,
            });
            // Short is positive: notes that should have come home and did not.
            const differenceMoney = roundMoney(outMoney - accountedFor);
            if (differenceMoney !== 0 && !input.differenceReason) {
              const gapMoney = roundMoney(Math.abs(accountedFor - outMoney));
              throw new ORPCError("BAD_REQUEST", {
                message: `That is ${gapMoney} ${
                  accountedFor > outMoney ? "more than" : "short of"
                } the Float`,
                data: {
                  refusal:
                    accountedFor > outMoney ? "float_over" : "float_short",
                  gapMoney,
                },
              });
            }
            // The homecoming is its own movement even when nothing came back, because the record that the
            // Float was counted, and against what, is the point of counting it.
            await tx.insert(ventureMovement).values({
              id,
              farmId: context.farm.id,
              ventureId: float.ventureId,
              kind: "float_back",
              buyingTripId: input.buyingTripId,
              amountMoney: input.cashBackMoney,
              movedOn: input.movedOn ?? float.movedOn,
              reference: input.reference ?? "",
              refundsId: float.id,
              ...(differenceMoney === 0
                ? {}
                : {
                    differenceMoney,
                    differenceReason: input.differenceReason ?? null,
                  }),
              recordedBy: context.actor.id,
              createdAt: now,
            });
            await closeTheFloat(tx, {
              farmId: context.farm.id,
              buyingTripId: input.buyingTripId,
              ventureId: float.ventureId,
              at: now,
              by: context.actor.id,
            });
          }
        );
        return { ...counted, cashBackMoney: input.cashBackMoney };
      }),

    /**
     * A Float's count taken back, with the Owner's reason: counted against the wrong figure, or the cash back typed
     * wrong. The homecoming goes and the Float is open again, to be counted afresh — the outing takes animals and costs
     * again until it is. Refused once the Venture is settled up, whose figures it is part of.
     */
    uncount: protectedProcedure
      .use(requireOnly("owner", OWNER_ONLY))
      .use(requirePersonalSession())
      .input(
        z.object({
          buyingTripId: z.string(),
          /** Whose Float, where several Ventures' went on the outing. */
          ventureId: z.string().optional(),
          reason: z.string().trim().min(1).max(400),
        })
      )
      .handler(async ({ context, input }) => {
        let floatId = "";
        await audited(context).write(
          {
            entity: "venture_movement",
            entityId: () => floatId,
            action: "correct",
            reason: input.reason,
            after: (tx) => readMovement(tx, context.farm.id, floatId),
          },
          async (tx) => {
            ({ id: floatId } = await uncountVentureFloat(
              tx,
              context.farm.id,
              input.buyingTripId,
              input.ventureId
            ));
          }
        );
        return { id: floatId };
      }),
  },
};
