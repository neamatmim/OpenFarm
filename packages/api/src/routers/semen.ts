import { uuidv7 as newId } from "@OpenFarm/db/ids";
import { and, eq } from "@OpenFarm/db/operators";
import { STRAW_MOVES, semen } from "@OpenFarm/db/schema/semen";
import { strawKeyOf } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import type { Tx } from "../audit";
import { audited } from "../audit";
import { correct } from "../corrections/correction";
import { strawCorrection, strawCorrectionInput } from "../corrections/straws";
import { farmDay } from "../farm-clock";
import type { FarmList } from "../farm-list";
import { bringBackToList, retireFromList } from "../farm-list";
import { protectedProcedure } from "../index";
import {
  amountInput,
  counterpartyInput,
  farmAccountIdInput,
  noteInput,
  paymentMethodInput,
  referenceInput,
} from "../money-inputs";
import { requirePersonalSession, requireRole } from "../roles";
import { saveKeyInput } from "../saved-once";
import { moveStraws, semenOf, strawsToGive } from "../semen-store";

const readSemen = async (tx: Tx, farmId: string, id: string) =>
  (await tx.query.semen.findFirst({ where: { id, farmId } })) ?? null;

const SEMEN = {
  entity: "semen",
  table: semen,
  read: readSemen,
  notFound: "No such semen",
} satisfies FarmList;

const keeping = protectedProcedure
  .use(requireRole("owner", "manager"))
  .use(requirePersonalSession());

const saidInput = {
  code: z.string().trim().min(1).max(60),
  about: z.string().trim().min(1).max(200).nullable(),
  keepAtLeast: z.number().int().min(0).max(10_000).nullable(),
};

/** The number as it is matched, refused where nothing of it is a letter or a digit, or another Semen has it. */
const keyFree = async (
  tx: Tx,
  farmId: string,
  code: string,
  id: string
): Promise<string> => {
  const codeKey = strawKeyOf(code);
  const taken = await tx.query.semen.findFirst({
    where: { farmId, codeKey, id: { ne: id } },
    columns: { id: true },
  });
  if (codeKey === "" || taken) {
    throw new ORPCError("BAD_REQUEST", {
      message: "The farm already has a straw by that number",
      data: {
        refusal: codeKey === "" ? "straw_has_no_number" : "straw_exists",
      },
    });
  }
  return codeKey;
};

export const semenRouter = {
  /** The straws the farm keeps, how many are left, and what came of each. For those who breed the herd. */
  list: protectedProcedure
    .use(requireRole("owner", "manager", "vet"))
    .handler(({ context }) => semenOf(context.db, context.farm.id)),

  /** The straws to be given from, for the box a Service names its straw in: whoever the Playbook gives that Step to. */
  toGive: protectedProcedure
    .use(requireRole("owner", "manager", "staff", "vet"))
    .handler(({ context }) => strawsToGive(context.db, context.farm.id)),

  add: keeping
    .input(z.object(saidInput))
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const id = newId(now);
      await audited(context).write(
        {
          entity: "semen",
          entityId: id,
          action: "create",
          after: (tx) => readSemen(tx, context.farm.id, id),
        },
        async (tx) => {
          const codeKey = await keyFree(tx, context.farm.id, input.code, id);
          await tx.insert(semen).values({
            id,
            farmId: context.farm.id,
            ...input,
            codeKey,
            createdBy: context.actor.id,
            createdAt: now,
          });
        }
      );
      return { id };
    }),

  /** Puts right its number, what it is, or how few is too few. */
  change: keeping
    .input(z.object({ id: z.string(), ...saidInput }))
    .handler(async ({ context, input: { id, ...said } }) => {
      const read = (tx: Tx) => readSemen(tx, context.farm.id, id);
      await audited(context).write(
        {
          entity: "semen",
          entityId: id,
          action: "update",
          before: read,
          after: read,
        },
        async (tx) => {
          const codeKey = await keyFree(tx, context.farm.id, said.code, id);
          const changed = await tx
            .update(semen)
            .set({ ...said, codeKey })
            .where(and(eq(semen.id, id), eq(semen.farmId, context.farm.id)))
            .returning({ id: semen.id });
          if (changed.length === 0) {
            throw new ORPCError("NOT_FOUND", { message: SEMEN.notFound });
          }
        }
      );
      return { id };
    }),

  retire: keeping
    .input(z.object({ id: z.string() }))
    .handler(({ context, input }) => retireFromList(context, SEMEN, input.id)),

  bringBack: keeping
    .input(z.object({ id: z.string() }))
    .handler(({ context, input }) => bringBackToList(context, SEMEN, input.id)),

  /** Straws bought, lost or counted. What is given is a Service's to say. */
  move: keeping
    .input(
      z
        .object({
          key: saveKeyInput,
          semenId: z.string(),
          kind: z.enum(STRAW_MOVES),
          straws: z.number().int().min(0).max(10_000),
          movedOn: farmDay,
          note: noteInput.optional(),
          paid: z
            .object({
              seller: counterpartyInput,
              priceMoney: amountInput.multipleOf(0.01),
              paymentMethod: paymentMethodInput,
              farmAccountId: farmAccountIdInput,
              reference: referenceInput,
              heldBy: z.string().optional(),
            })
            .optional(),
        })
        // Only a count may find none, and only what is bought is paid for.
        .refine(
          (one) =>
            (one.straws > 0 || one.kind === "counted") &&
            (one.paid === undefined || one.kind === "bought")
        )
    )
    .handler(({ context, input: { key, ...input } }) =>
      moveStraws(context, { key, ...input })
    ),

  correctMove: protectedProcedure
    .use(requireRole(...strawCorrection.roles))
    .input(strawCorrectionInput)
    .handler(({ context, input }) => correct(context, strawCorrection, input)),
};
