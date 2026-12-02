import { uuidv7 } from "@OpenFarm/db/ids";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { audited } from "../audit";
import { changeByOf } from "../closed-month-store";
import {
  addCounterparty,
  counterpartiesListed,
  knownByPhone,
  mergeCounterparties,
  putCounterpartyRight,
  readCounterparty,
} from "../counterparty-merge";
import { addPhone } from "../counterparty-phones";
import { lockTheFarm } from "../farm-lock";
import { protectedProcedure } from "../index";
import {
  OWNER_ONLY,
  requireOnly,
  requirePersonalSession,
  requireRole,
} from "../roles";

/** Why a record of somebody was put right or two were made one, kept with the act. */
const reason = z.string().trim().min(1).max(300);

/**
 * The people and businesses the farm has a record of — sellers, buyers, suppliers, people paid a wage — kept right
 * (the Owner, 2026-12-02): a name, place or phone put right, and two records of one man made one.
 */
export const counterpartiesRouter = {
  /** Everybody, by name, with what each is to the farm and the names that look like his. */
  list: protectedProcedure
    .use(requireRole("owner", "manager"))
    .handler(({ context }) =>
      counterpartiesListed(context.db, context.farm.id)
    ),

  /**
   * Whom the farm already has under a phone number, however it was typed: what the Intake and Sale sheets ask as a
   * phone is typed, so the man at the lorry is offered as the one he may already be. The Owner's and the Manager's.
   */
  byPhone: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(z.object({ phone: z.string().trim().max(20) }))
    .handler(({ context, input }) =>
      knownByPhone(context.db, context.farm.id, input.phone)
    ),

  /**
   * A person written down before anything is bought from or sold to him, his name spelled once and right, with his
   * place and phone. The Owner's and the Manager's, who meet him. Him as the sheets will find him.
   */
  add: protectedProcedure
    .use(requireRole("owner", "manager"))
    .use(requirePersonalSession())
    .input(
      z.object({
        name: z.string().trim().min(1).max(120),
        address: z.string().trim().max(200).nullable(),
        phone: z.string().trim().max(20).nullable(),
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const id = uuidv7(now);
      await audited(context).write(
        {
          entity: "counterparty",
          entityId: id,
          action: "create",
          after: (tx) => readCounterparty(tx, context.farm.id, id),
        },
        (tx) =>
          addCounterparty(
            tx,
            context.farm.id,
            {
              name: input.name,
              address: input.address || null,
              phone: input.phone || null,
            },
            { id, now }
          )
      );
      return {
        id,
        name: input.name.normalize("NFC").trim(),
        address: input.address || null,
        phone: input.phone || null,
      };
    }),

  /** His name, place or phone put right, with why. The Owner's and the Manager's, who write him down. */
  putRight: protectedProcedure
    .use(requireRole("owner", "manager"))
    .use(requirePersonalSession())
    .input(
      z.object({
        id: z.string(),
        name: z.string().trim().min(1).max(120),
        address: z.string().trim().max(200).nullable(),
        phone: z.string().trim().max(20).nullable(),
        /** His other numbers as they now stand (the Owner, 2026-12-02); left as they were where not sent. */
        otherPhones: z.array(z.string().trim().max(20)).max(20).optional(),
        reason,
      })
    )
    .handler(async ({ context, input }) => {
      await audited(context).write(
        {
          entity: "counterparty",
          entityId: input.id,
          action: "update",
          reason: input.reason,
          before: (tx) => readCounterparty(tx, context.farm.id, input.id),
          after: (tx) => readCounterparty(tx, context.farm.id, input.id),
        },
        (tx) =>
          putCounterpartyRight(
            tx,
            context.farm.id,
            {
              id: input.id,
              name: input.name,
              address: input.address || null,
              phone: input.phone || null,
              ...(input.otherPhones ? { otherPhones: input.otherPhones } : {}),
            },
            context.clock.now()
          )
      );
      return { id: input.id };
    }),

  /**
   * A number typed on a sheet for somebody chosen from the list, which the sheet asked about and was told is his (the
   * Owner, 2026-12-02): his main number where he had none, another of his where he had, nothing where it is his
   * already. The Owner's and the Manager's, who write him down.
   */
  addPhone: protectedProcedure
    .use(requireRole("owner", "manager"))
    .use(requirePersonalSession())
    .input(
      z.object({ id: z.string(), phone: z.string().trim().min(1).max(20) })
    )
    .handler(async ({ context, input }) => {
      let became: "main" | "other" | "already" = "already";
      await audited(context).write(
        {
          entity: "counterparty",
          entityId: input.id,
          action: "update",
          before: (tx) => readCounterparty(tx, context.farm.id, input.id),
          after: (tx) => readCounterparty(tx, context.farm.id, input.id),
        },
        async (tx) => {
          // Before he is read: two sheets telling the farm the same number at once keep it once.
          await lockTheFarm(tx, context.farm.id);
          const him = await readCounterparty(tx, context.farm.id, input.id);
          if (!him) {
            throw new ORPCError("NOT_FOUND", { message: "No such person" });
          }
          became = await addPhone(
            tx,
            context.farm.id,
            { id: input.id, main: him.phone, phone: input.phone },
            context.clock.now()
          );
        }
      );
      return { id: input.id, became };
    }),

  /**
   * Two records of one man made one: everything under `fromId` moved to `intoId`, and `fromId` gone. The Owner's alone:
   * it moves money, a closed month's included.
   */
  merge: protectedProcedure
    .use(requireOnly("owner", OWNER_ONLY))
    .use(requirePersonalSession())
    .input(z.object({ fromId: z.string(), intoId: z.string(), reason }))
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const auditing = audited(context);
      let moved = 0;
      let from: Awaited<ReturnType<typeof readCounterparty>> = null;
      await auditing.write(
        {
          entity: "counterparty",
          entityId: input.intoId,
          action: "update",
          reason: input.reason,
          before: (tx) => readCounterparty(tx, context.farm.id, input.intoId),
          after: async (tx) => ({
            ...(await readCounterparty(tx, context.farm.id, input.intoId)),
            mergedFrom: from?.name ?? null,
            recordsMoved: moved,
          }),
        },
        async (tx) => {
          from = await readCounterparty(tx, context.farm.id, input.fromId);
          ({ moved } = await mergeCounterparties(
            tx,
            changeByOf(context, now),
            input
          ));
          const kept = await readCounterparty(
            tx,
            context.farm.id,
            input.intoId
          );
          await auditing.recordEvent(
            tx,
            {
              entity: "counterparty",
              entityId: input.fromId,
              action: "update",
              reason: input.reason,
            },
            // Gone into the other: his trail ends saying whom he was made one with.
            {
              before: from ?? undefined,
              after: {
                mergedInto: kept?.name ?? null,
              },
            }
          );
        }
      );
      return { moved };
    }),
};
