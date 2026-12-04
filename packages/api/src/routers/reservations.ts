import { reservationSlipPaper } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { audited } from "../audit";
import { correct } from "../corrections/correction";
import {
  earnestCorrection,
  earnestCorrectionInput,
} from "../corrections/earnest";
import { heldOn } from "../earnest-store";
import { exportedPaper } from "../export-store";
import { farmDay } from "../farm-clock";
import { protectedProcedure } from "../index";
import {
  amountInput,
  farmAccountIdInput,
  noteInput,
  paymentMethodInput,
  referenceInput,
} from "../money-inputs";
import { madeOn } from "../paper-values";
import {
  callOffReservation,
  changeReservation,
  moveEarnest,
  readReservation,
  reservationsOf,
  reserve,
} from "../reservation-store";
import { requirePersonalSession, requireRole } from "../roles";
import { buyerInput } from "../sale-store";
import { saveKeyInput } from "../saved-once";

const keeping = protectedProcedure
  .use(requireRole("owner", "manager"))
  .use(requirePersonalSession());

const priceInput = z.number().positive().max(100_000_000).multipleOf(0.01);

/** One animal and what was agreed for her: a price, or a rate a kilo, and never both. */
const promisedInput = z
  .object({
    tagNumber: z.string().trim().min(1).max(32),
    priceMoney: priceInput.nullable(),
    perKgMoney: priceInput.nullable(),
  })
  .refine((one) => (one.priceMoney === null) !== (one.perKgMoney === null));

const animalsInput = z.array(promisedInput).max(40);

const howPaid = {
  amountMoney: amountInput,
  paymentMethod: paymentMethodInput,
  farmAccountId: farmAccountIdInput,
  reference: referenceInput,
  heldBy: z.string().optional(),
  note: noteInput.optional(),
};

export const reservationsRouter = {
  /** Every Reservation: those still standing, the soonest to be handed over first, and then the latest finished. */
  list: protectedProcedure
    .use(requireRole("owner", "manager"))
    .handler(({ context }) =>
      reservationsOf(context.db, context.farm.id, context.clock.now())
    ),

  /** Promises animals to a buyer, with what he paid ahead where he paid any. */
  create: keeping
    .input(
      z.object({
        key: saveKeyInput,
        buyer: buyerInput,
        animals: animalsInput.min(1),
        reservedOn: farmDay,
        handOverOn: farmDay.nullable(),
        note: noteInput.nullable(),
        earnest: z.object(howPaid).optional(),
      })
    )
    .handler(({ context, input: { key, ...input } }) =>
      reserve(context, { key, ...input })
    ),

  /** Puts its day, its note and its animals right: one added is promised, and one taken off is let go. */
  change: keeping
    .input(
      z.object({
        id: z.string(),
        handOverOn: farmDay.nullable(),
        note: noteInput.nullable(),
        animals: animalsInput,
      })
    )
    .handler(async ({ context, input }) => {
      await changeReservation(context, input);
      return { id: input.id };
    }),

  /** Calls it off with why, and says what the buyer was given back. */
  callOff: keeping
    .input(
      z.object({
        id: z.string(),
        reason: noteInput,
        returned: z.object({ ...howPaid, movedOn: farmDay }).optional(),
      })
    )
    .handler(async ({ context, input }) => {
      await callOffReservation(context, input);
      return { id: input.id };
    }),

  /** More Earnest Money from him, or some of it given back. */
  moveEarnest: keeping
    .input(
      z.object({
        key: saveKeyInput,
        reservationId: z.string(),
        kind: z.enum(["taken", "returned"]),
        movedOn: farmDay,
        ...howPaid,
      })
    )
    .handler(({ context, input: { key, ...input } }) =>
      moveEarnest(context, { key, ...input })
    ),

  /** Takes back a sum of Earnest Money written wrong, its money with it. */
  correctEarnest: protectedProcedure
    .use(requireRole(...earnestCorrection.roles))
    .use(requirePersonalSession())
    .input(earnestCorrectionInput)
    .handler(({ context, input }) =>
      correct(context, earnestCorrection, input)
    ),

  /** The slip the buyer leaves with: his animals, what was agreed, and what he has paid ahead. */
  slip: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(z.object({ id: z.string() }))
    .handler(async ({ context, input }) => {
      const its = await readReservation(context.db, context.farm.id, input.id);
      const buyer = await context.db.query.counterparty.findFirst({
        where: { id: its?.counterpartyId ?? "", farmId: context.farm.id },
        columns: { name: true, address: true, phone: true },
      });
      const promised =
        its?.animals.filter(
          (one) => one.saleId === null && one.letGoOn === null
        ) ?? [];
      if (!(its && buyer) || promised.length === 0) {
        throw new ORPCError("NOT_FOUND", {
          message: "No animal is promised on it",
          data: { refusal: "nobody_promised" },
        });
      }
      const heldMoney = await heldOn(context.db, context.farm.id, input.id);
      const document = reservationSlipPaper({
        farm: context.farm,
        buyer,
        reservedOn: its.reservedOn,
        handOverOn: its.handOverOn,
        animals: promised
          .map((one) => ({
            tagNumber: one.animal.tagNumber,
            priceMoney: one.priceMoney,
            perKgMoney: one.perKgMoney,
          }))
          .toSorted((a, b) => a.tagNumber.localeCompare(b.tagNumber)),
        heldMoney,
        note: its.note,
        producedAt: madeOn(context.clock.now()),
        producedBy: context.actor.name,
      });
      await audited(context).write(
        {
          entity: "reservation",
          entityId: input.id,
          action: "export",
          after: exportedPaper(context.farm, "reservation_slip", {
            tagNumbers: promised.map((one) => one.animal.tagNumber),
            heldMoney,
          }),
        },
        () => Promise.resolve()
      );
      return { document };
    }),
};
