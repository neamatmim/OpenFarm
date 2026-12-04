import { uuidv7 as newId } from "@OpenFarm/db/ids";
import { eq } from "@OpenFarm/db/operators";
import { crop } from "@OpenFarm/db/schema/crop";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import type { Tx } from "../audit";
import { audited } from "../audit";
import {
  CROP_RECORDS,
  cropRead,
  cropsOf,
  recordsForACrop,
  sayWhoseCrop,
} from "../crop-store";
import { farmDay } from "../farm-clock";
import { assertHasCome } from "../farm-product-store";
import { protectedProcedure } from "../index";
import { noteInput } from "../money-inputs";
import { requirePersonalSession, requireRole } from "../roles";

const keeping = protectedProcedure
  .use(requireRole("owner", "manager"))
  .use(requirePersonalSession());

const reading = protectedProcedure.use(requireRole("owner", "manager"));

const cropSaid = z.object({
  name: z.string().trim().min(1).max(120),
  field: z.string().trim().min(1).max(120).nullable(),
  landDecimals: z.number().positive().max(1_000_000).nullable(),
  startedOn: farmDay,
  endedOn: farmDay.nullable(),
  note: noteInput.nullable(),
});

const readCrop = async (tx: Tx, farmId: string, id: string) =>
  (await tx.query.crop.findFirst({ where: { id, farmId } })) ?? null;

const refuse = (message: string, refusal: string) =>
  new ORPCError("BAD_REQUEST", { message, data: { refusal } });

/** A Crop as its form says it, kept as a row — refused for days that have not come or end before they begin, or a name
 *  another Crop has. */
const rowSaid = async (
  tx: Tx,
  farmId: string,
  id: string,
  said: z.infer<typeof cropSaid>,
  now: Date
) => {
  assertHasCome(said.startedOn, now);
  if (said.endedOn !== null) {
    assertHasCome(said.endedOn, now);
    if (said.endedOn < said.startedOn) {
      throw refuse("It ended before it began", "crop_ended_before_it_began");
    }
  }
  const others = await tx.query.crop.findMany({
    where: { farmId, id: { ne: id } },
    columns: { name: true },
  });
  if (
    others.some((one) => one.name.toLowerCase() === said.name.toLowerCase())
  ) {
    throw refuse("There is a crop by that name already", "crop_exists");
  }
  return { ...said, landDecimals: said.landDecimals?.toFixed(1) ?? null };
};

/** The farm's **Crops**: what each sowing cost, what it gave, and which of the farm's records are its (ADR 0044). */
export const cropsRouter = {
  /** Every Crop with what it came to so far. */
  list: reading.handler(({ context }) => cropsOf(context.db, context.farm.id)),

  /** One Crop with every record of it. */
  read: reading
    .input(z.object({ id: z.string() }))
    .handler(({ context, input }) =>
      cropRead(context.db, context.farm.id, input.id)
    ),

  /** The records that may be its, and are no Crop's yet. */
  toAdd: reading
    .input(z.object({ id: z.string() }))
    .handler(({ context, input }) =>
      recordsForACrop(context.db, context.farm.id, input.id)
    ),

  create: keeping.input(cropSaid).handler(async ({ context, input }) => {
    const now = context.clock.now();
    const id = newId(now);
    await audited(context).write(
      {
        entity: "crop",
        entityId: id,
        action: "create",
        after: (tx) => readCrop(tx, context.farm.id, id),
      },
      async (tx) => {
        await tx.insert(crop).values({
          ...(await rowSaid(tx, context.farm.id, id, input, now)),
          id,
          farmId: context.farm.id,
          createdBy: context.actor.id,
          createdAt: now,
        });
      }
    );
    return { id };
  }),

  /** What is said of it changed: its name, its land, its days — its last cut in, or standing again — and its note. */
  update: keeping
    .input(cropSaid.extend({ id: z.string() }))
    .handler(async ({ context, input: { id, ...said } }) => {
      const now = context.clock.now();
      const farmId = context.farm.id;
      await audited(context).write(
        {
          entity: "crop",
          entityId: id,
          action: "update",
          before: (tx) => readCrop(tx, farmId, id),
          after: (tx) => readCrop(tx, farmId, id),
        },
        async (tx) => {
          if (!(await readCrop(tx, farmId, id))) {
            throw new ORPCError("NOT_FOUND", { message: "No such crop" });
          }
          await tx
            .update(crop)
            .set(await rowSaid(tx, farmId, id, said, now))
            .where(eq(crop.id, id));
        }
      );
      return { id };
    }),

  /** Says records are a Crop's, or — for no Crop — no Crop's, all of them or none. */
  say: keeping
    .input(
      z.object({
        cropId: z.string().nullable(),
        records: z
          .array(z.object({ what: z.enum(CROP_RECORDS), id: z.string() }))
          .min(1)
          .max(500),
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      // The cuts before what was sold of them, whichever was ticked first.
      const inOrder = input.records.toSorted(
        (a, b) => Number(a.what === "sale") - Number(b.what === "sale")
      );
      await context.db.transaction(async (tx) => {
        for (const record of inOrder) {
          // oxlint-disable-next-line no-await-in-loop -- each is asked of the Crop as the one before left it
          await sayWhoseCrop(tx, context, record, input.cropId, now);
        }
      });
      return { said: input.records.length };
    }),
};
