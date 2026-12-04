import { uuidv7 as newId } from "@OpenFarm/db/ids";
import {
  PRODUCT_MOVES,
  PRODUCT_UNITS,
  farmProduct,
} from "@OpenFarm/db/schema/store-sale";
import { STANDARD_PRODUCT_KEYS } from "@OpenFarm/domain";
import { z } from "zod";

import type { Tx } from "../audit";
import { audited } from "../audit";
import { correct } from "../corrections/correction";
import {
  productMoveCorrection,
  productMoveCorrectionInput,
  storeSaleCorrection,
  storeSaleCorrectionInput,
} from "../corrections/store-sale";
import { sayWhoseCrop } from "../crop-store";
import { farmDay } from "../farm-clock";
import type { FarmList } from "../farm-list";
import { assertNameFree, bringBackToList, retireFromList } from "../farm-list";
import {
  productMovements,
  productOnHand,
  writeProductMove,
} from "../farm-product-store";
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
import { saveKeyInput, saveOnce } from "../saved-once";
import { addStandardProducts, productsToOffer } from "../standard-store";
import { quantityInput } from "../stock-store";
import { sellFromTheStore, storeSales } from "../store-sale-store";

const nameInput = z.string().trim().min(1).max(120);

const readProduct = async (tx: Tx, farmId: string, id: string) =>
  (await tx.query.farmProduct.findFirst({ where: { id, farmId } })) ?? null;

const PRODUCTS = {
  entity: "farm_product",
  table: farmProduct,
  read: readProduct,
  notFound: "No such product",
  names: { bn: farmProduct.nameBn, en: farmProduct.nameEn },
  nameTaken: {
    refusal: "farm_product_exists",
    message: "The farm already has that product",
  },
} satisfies FarmList & Parameters<typeof assertNameFree>[2];

const keeping = protectedProcedure
  .use(requireRole("owner", "manager"))
  .use(requirePersonalSession());

/** How many of a product's movements its page shows, newest first. */
const MOVES_SHOWN = 100;

/**
 * What the farm makes and no animal eats — its **Farm Products** — and what is sold out of either of its stores, a
 * **Store Sale** (ADR 0043). The Owner's and the Manager's, as the feed store is.
 */
export const farmProductsRouter = {
  /** Every product with how much of it is there, and what became of it lately. */
  list: protectedProcedure
    .use(requireRole("owner", "manager"))
    .handler(async ({ context }) => {
      const [products, moves, sold, movements] = await Promise.all([
        context.db.query.farmProduct.findMany({
          where: { farmId: context.farm.id },
          orderBy: { nameBn: "asc", id: "asc" },
        }),
        context.db.query.farmProductMovement.findMany({
          where: { farmId: context.farm.id },
          with: { recorder: { columns: { name: true } } },
          orderBy: { movedOn: "desc", id: "desc" },
          limit: MOVES_SHOWN,
        }),
        context.db.query.storeSale.findMany({
          where: { farmId: context.farm.id, productId: { isNotNull: true } },
          with: {
            buyer: { columns: { name: true } },
            recorder: { columns: { name: true } },
          },
          orderBy: { soldOn: "desc", id: "desc" },
          limit: MOVES_SHOWN,
        }),
        productMovements(context.db, context.farm.id),
      ]);
      // What was sold stands among them, so what is left can be followed; it is put right with the other sales.
      const became = [
        ...moves.map((one) => ({
          id: one.id,
          productId: one.productId,
          kind: one.kind,
          quantity: Number(one.quantity),
          movedOn: one.movedOn,
          note: one.note,
          byName: one.recorder?.name ?? null,
        })),
        ...sold.map((one) => ({
          id: one.id,
          productId: one.productId,
          kind: "sold" as const,
          quantity: Number(one.quantity),
          movedOn: one.soldOn,
          note: one.buyer.name,
          byName: one.recorder?.name ?? null,
        })),
      ].toSorted(
        (a, b) => b.movedOn.localeCompare(a.movedOn) || b.id.localeCompare(a.id)
      );
      return products.map((one) => ({
        id: one.id,
        nameBn: one.nameBn,
        nameEn: one.nameEn,
        unit: one.unit,
        retiredAt: one.retiredAt,
        onHand: productOnHand(movements.get(one.id) ?? []),
        moves: became.filter((move) => move.productId === one.id),
      }));
    }),

  /** The standard products the farm does not have yet, by their names. */
  standardMissing: protectedProcedure
    .use(requireRole("owner", "manager"))
    .handler(async ({ context }) =>
      productsToOffer(
        await context.db.query.farmProduct.findMany({
          where: { farmId: context.farm.id },
          columns: { id: true, nameBn: true, nameEn: true },
        })
      )
    ),

  /** The standard products ticked, added as if by hand; one the farm already has by name is left as the farm's. */
  addStandard: keeping
    .input(z.object({ keys: z.array(z.enum(STANDARD_PRODUCT_KEYS)).min(1) }))
    .handler(async ({ context, input }) => ({
      added: await addStandardProducts(
        context.db,
        audited(context).recordEvent,
        {
          farmId: context.farm.id,
          actorId: context.actor.id,
          roleUsed: context.roleUsed,
          now: context.clock.now(),
        },
        input.keys
      ),
    })),

  create: keeping
    .input(
      z.object({
        nameBn: nameInput,
        nameEn: nameInput.optional(),
        unit: z.enum(PRODUCT_UNITS),
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const id = newId(now);
      await audited(context).write(
        {
          entity: "farm_product",
          entityId: id,
          action: "create",
          after: (tx) => readProduct(tx, context.farm.id, id),
        },
        async (tx) => {
          await assertNameFree(tx, context.farm.id, PRODUCTS, {
            bn: input.nameBn,
            en: input.nameEn,
          });
          await tx.insert(farmProduct).values({
            id,
            farmId: context.farm.id,
            nameBn: input.nameBn,
            nameEn: input.nameEn ?? null,
            unit: input.unit,
            createdBy: context.actor.id,
            createdAt: now,
          });
        }
      );
      return { id };
    }),

  retire: keeping
    .input(z.object({ id: z.string() }))
    .handler(({ context, input }) =>
      retireFromList(context, PRODUCTS, input.id)
    ),

  restore: keeping
    .input(z.object({ id: z.string() }))
    .handler(({ context, input }) =>
      bringBackToList(context, PRODUCTS, input.id)
    ),

  /** So much made, put on the farm's own land, or counted: a count says what is there, whatever the book said. */
  move: keeping
    .input(
      z.object({
        key: saveKeyInput,
        productId: z.string(),
        kind: z.enum(PRODUCT_MOVES),
        quantity: z.number().min(0).max(1_000_000),
        movedOn: farmDay,
        /** The Crop whose land it went on. */
        cropId: z.string().optional(),
        note: noteInput.optional(),
      })
    )
    .handler(({ context, input: { key, ...input } }) => {
      const now = context.clock.now();
      const id = newId(now);
      const entity = "farm_product_movement";
      return saveOnce(context, { key, entity, id, said: input }, (claim) =>
        audited(context).write(
          {
            entity,
            entityId: id,
            action: "create",
            after: async (tx) =>
              (await tx.query.farmProductMovement.findFirst({
                where: { id },
              })) ?? null,
          },
          async (tx) => {
            await claim(tx);
            await writeProductMove(
              tx,
              context.farm.id,
              { ...input, id, by: context.actor.id, role: context.roleUsed },
              now
            );
            if (input.cropId) {
              const record = { what: "manure", id } as const;
              await sayWhoseCrop(tx, context, record, input.cropId, now);
            }
          }
        )
      );
    }),

  correctMove: protectedProcedure
    .use(requireRole(...productMoveCorrection.roles))
    .use(requirePersonalSession())
    .input(productMoveCorrectionInput)
    .handler(({ context, input }) =>
      correct(context, productMoveCorrection, input)
    ),

  /** What was sold out of the stores, the latest first. */
  sales: protectedProcedure
    .use(requireRole("owner", "manager"))
    .handler(({ context }) => storeSales(context.db, context.farm.id)),

  /** Sells feed or a Farm Product out of its store: less in the store, the money paid booked, and the rest owed. */
  sell: keeping
    .input(
      z.object({
        key: saveKeyInput,
        source: z.enum(["feed", "product"]),
        id: z.string(),
        quantity: quantityInput,
        worthMoney: amountInput.multipleOf(0.01),
        buyer: counterpartyInput,
        soldOn: farmDay,
        /** The Crop it was cut from, for feed of the farm's own. */
        cropId: z.string().optional(),
        credit: z
          .object({
            paidNowMoney: z.number().min(0).max(100_000_000).multipleOf(0.01),
            promisedBy: farmDay.optional(),
          })
          .optional(),
        paymentMethod: paymentMethodInput,
        farmAccountId: farmAccountIdInput,
        reference: referenceInput,
        heldBy: z.string().optional(),
        note: noteInput.optional(),
      })
    )
    .handler(({ context, input: { key, ...input } }) =>
      sellFromTheStore(context, { key, ...input })
    ),

  correctSale: protectedProcedure
    .use(requireRole(...storeSaleCorrection.roles))
    .use(requirePersonalSession())
    .input(storeSaleCorrectionInput)
    .handler(({ context, input }) =>
      correct(context, storeSaleCorrection, input)
    ),
};
