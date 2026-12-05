import { uuidv7 } from "@OpenFarm/db/ids";
import { and, eq } from "@OpenFarm/db/operators";
import { farm } from "@OpenFarm/db/schema/farm";
import { drugProduct } from "@OpenFarm/db/schema/health";
import { medicinePurchase } from "@OpenFarm/db/schema/medicine-purchase";
import {
  MAX_WITHDRAWAL_DAYS,
  mayBePrescribed,
  startOfFarmDay,
  whyNotPrescribable,
} from "@OpenFarm/domain";
import { expiryStanding, expiryWindow, runsLow } from "@OpenFarm/domain/lots";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import type { Tx } from "../audit";
import { audited } from "../audit";
import { changeByOf } from "../closed-month-store";
import { correct } from "../corrections/correction";
import {
  medicinePurchaseCorrection,
  medicinePurchaseCorrectionInput,
} from "../corrections/medicine-purchase";
import { farmDay } from "../farm-clock";
import type { FarmList } from "../farm-list";
import { assertNameFree, bringBackToList, retireFromList } from "../farm-list";
import { reachBackWithdrawalDays } from "../health-store";
import { protectedProcedure } from "../index";
import { assertNotExpiredWhenBought, lotFields } from "../lot-input";
import { bookMedicineMoney, medicineBill } from "../medicine-bill-store";
import { medicineStockOf, noMedicine } from "../medicine-stock";
import {
  amountInput,
  farmAccountIdInput,
  paymentMethodInput,
  referenceInput,
} from "../money-inputs";
import { accountSaid, bookingOf } from "../money-store";
import { olderThan, olderThanInput } from "../older-rows";
import { answerForLoadOwed } from "../owed-on-its-day";
import {
  forbidden,
  requireOnly,
  requirePersonalSession,
  requireRole,
} from "../roles";
import { saveKeyInput, saveOnce } from "../saved-once";
import { addStandardDrugs, drugsNotHad } from "../standard-store";

const name = z.object({
  bn: z.string().trim().min(1).max(120),
  en: z.string().trim().max(120).optional(),
});

const days = z.number().int().min(0).max(MAX_WITHDRAWAL_DAYS);

/** The farm's Default Withdrawal Days, for the trail either side of the Vet writing them. */
const readDefaultDays = async (db: Pick<Tx, "query">, farmId: string) =>
  (await db.query.farm.findFirst({
    where: { id: farmId },
    columns: {
      defaultMilkWithdrawalDays: true,
      defaultMeatWithdrawalDays: true,
    },
  })) ?? null;

/** The product as it stands, for the trail to record either side of a change. */
const readProduct = async (tx: Tx, id: string) => {
  const row = await tx.query.drugProduct.findFirst({
    where: { id },
    columns: {
      nameBn: true,
      milkWithdrawalDays: true,
      meatWithdrawalDays: true,
      vaccine: true,
      retiredAt: true,
      lowStockAt: true,
    },
  });
  return row ?? null;
};

/** The farm's Drug List, as the one way a list is kept keeps it. */
const DRUGS = {
  entity: "drug_product",
  table: drugProduct,
  read: (tx: Tx, _farmId: string, id: string) => readProduct(tx, id),
  notFound: "No such product",
  names: { bn: drugProduct.nameBn, en: drugProduct.nameEn },
  nameTaken: {
    refusal: "drug_exists",
    message: "That product is already on the list",
    whenRetired: {
      refusal: "drug_exists_retired",
      message:
        "That product is already on the list, retired; restore it rather than adding it twice",
    },
  },
} satisfies FarmList & Parameters<typeof assertNameFree>[2];

/**
 * One change to one product, audited, refusing inside the transaction when it changed
 * nothing. Checking first and updating afterwards would let the trail record a change to a
 * row that was not there — a trail that says something happened is worse than no trail.
 */
const changeProduct = async (
  context: Parameters<typeof audited>[0],
  id: string,
  apply: (tx: Tx) => Promise<{ id: string }[]>
): Promise<void> => {
  await audited(context).write(
    {
      entity: "drug_product",
      entityId: id,
      action: "update",
      before: (tx) => readProduct(tx, id),
      after: (tx) => readProduct(tx, id),
    },
    async (tx) => {
      const [changed] = await apply(tx);
      if (!changed) {
        throw new ORPCError("NOT_FOUND", {
          message: "No such product, or it is already as you are asking for",
        });
      }
    }
  );
};

/** The Drug List is the Vet's to keep (roles matrix): the withdrawal days are the
 *  prescriber's statement and the farm's evidence at slaughter. */
const VET_ONLY = {
  message:
    "Only the Vet keeps the Drug List; a product can be added for them to fill in",
  reason: "vet_only",
} as const;

/**
 * For the one place the Vet's part is a field rather than the whole procedure: a Manager may
 * add a product, but not say what it costs the milk. A person may hold several Roles and
 * their permissions are the union, so this asks what they hold rather than which Role the
 * request happens to be acting under — an in-house Vet who is also the Manager is still
 * the Vet.
 */
const assertIsVet = (context: { roles: readonly string[] }) => {
  if (!context.roles.includes("vet")) {
    throw forbidden(VET_ONLY);
  }
};

/** How many purchases of a medicine are read at a time, newest first: the screen asks for the older ones. */
export const PURCHASES_READ = 100;

export const drugsRouter = {
  /** The farm's Drug List, and which of it may actually be prescribed. */
  list: protectedProcedure
    .use(requireRole("owner", "manager", "vet", { visitingVet: true }))
    .handler(async ({ context }) => {
      const rows = await context.db.query.drugProduct.findMany({
        where: { farmId: context.farm.id },
        orderBy: { nameBn: "asc" },
        with: { setBy: { columns: { name: true } } },
      });
      const stock = await medicineStockOf(
        context.db,
        context.farm.id,
        expiryWindow(context.clock.now(), context.farm.expiryWarnDays)
      );
      return rows.map(({ setBy, ...row }) => {
        const held = stock.get(row.id) ?? noMedicine();
        return {
          ...row,
          /** What the store holds of it, in doses and by Lot, and whether that is under the level set for it. */
          stock: {
            ...held,
            lowStockAt: row.lowStockAt,
            runningLow: runsLow({
              onHand: held.onHand,
              level: row.lowStockAt,
              retired: row.retiredAt !== null,
            }),
          },
          /** Who said what the days are: evidence, so it is shown and not only stored. */
          daysSetByName: setBy?.name ?? null,
          prescribable: mayBePrescribed(row),
          /** Why not — the same answer the refusal will give, because it is the same
           *  question. A reason rather than a sentence: the words belong to the reader. */
          whyNot: whyNotPrescribable(row),
        };
      });
    }),

  /**
   * Medicine bought for a product on the Drug List: how much in the words on the box, roughly how many
   * doses that is, what it cost, and who sold it. It becomes the Money Event for the medicine, and the
   * doses are what a dose given is later costed from (the Owner's decision, 2026-09-13).
   *
   * The Manager's to record, or the Owner's, who may do anything the Manager does (the Owner,
   * 2026-09-17). A retired product is not bought.
   */
  purchase: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z.object({
        key: saveKeyInput,
        drugProductId: z.string(),
        quantity: z.string().trim().min(1).max(60),
        doses: z.number().int().positive().max(100_000),
        priceMoney: amountInput,
        seller: z.object({
          /** The one chosen from the farm's list, where he was: that man, whatever the name says. */
          id: z.string().min(1).optional(),
          name: z.string().trim().min(1).max(120),
          address: z.string().trim().max(300).optional(),
          phone: z.string().trim().max(40).optional(),
        }),
        purchasedOn: farmDay,
        /** Some of it left owing: what was paid there and then, nothing included, and the bill it stands on. Left out, it
         *  was paid in full. */
        credit: z
          .object({
            paidNowMoney: z.number().min(0).max(100_000_000).multipleOf(0.01),
            /** The shop's number on it, where it gave one; another of the same number joins that bill. */
            number: z.string().trim().min(1).max(120).optional(),
            dueOn: farmDay.optional(),
          })
          .optional(),
        paymentMethod: paymentMethodInput,
        /** Which Farm Account mobile money or bank money went into or came out of. */
        farmAccountId: farmAccountIdInput,
        /** Its transaction ID, or the check's or slip's number. */
        reference: referenceInput,
        ...lotFields,
      })
    )
    .handler(async ({ context, input: { key, ...input } }) => {
      const now = context.clock.now();
      const purchasedOn = startOfFarmDay(input.purchasedOn);
      assertNotExpiredWhenBought(input.expiresOn, input.purchasedOn);
      if (purchasedOn > now) {
        throw new ORPCError("BAD_REQUEST", {
          message:
            "Medicine cannot have been bought on a day that has not come yet",
          data: { refusal: "bought_in_the_future" },
        });
      }
      const product = await context.db.query.drugProduct.findFirst({
        where: { id: input.drugProductId, farmId: context.farm.id },
        columns: { id: true, retiredAt: true },
      });
      if (!product) {
        throw new ORPCError("NOT_FOUND", { message: "No such product" });
      }
      if (product.retiredAt) {
        throw new ORPCError("BAD_REQUEST", {
          message:
            "That product is retired; the Vet brings it back before more is bought",
          data: { refusal: "drug_retired" },
        });
      }
      const id = uuidv7(now);
      return await saveOnce(
        context,
        { key, entity: "medicine_purchase", id, said: input },
        (claim) =>
          audited(context).write(
            {
              entity: "medicine_purchase",
              reachesMoney: true,
              entityId: id,
              action: "create",
              after: async (tx) =>
                (await tx.query.medicinePurchase.findFirst({
                  where: { id },
                })) ?? null,
            },
            async (tx) => {
              await claim(tx);
              const { sellerId, ...owed } = await medicineBill(
                tx,
                context,
                input,
                now
              );
              await tx.insert(medicinePurchase).values({
                id,
                farmId: context.farm.id,
                drugProductId: product.id,
                quantity: input.quantity,
                doses: input.doses,
                priceMoney: input.priceMoney,
                counterpartyId: sellerId,
                purchasedOn,
                ...owed,
                lotNumber: input.lotNumber ?? null,
                expiresOn: input.expiresOn ?? null,
                recordedBy: context.actor.id,
                recordedByRole: context.roleUsed,
                recordedAt: now,
              });
              await bookMedicineMoney(
                tx,
                bookingOf(
                  context,
                  context.roleUsed,
                  now,
                  accountSaid(["medicine_purchase"], input)
                ),
                id,
                input.paymentMethod
              );
              await answerForLoadOwed(
                tx,
                changeByOf(context, now),
                "medicine_purchase",
                id,
                null
              );
            }
          )
      );
    }),

  /**
   * Medicine bought, put right with a reason — its doses, its cost, its seller, its day, its Lot, how it was paid —
   * and its Money Event with it, because a typo would otherwise sit in the store and every dose's cost for good.
   */
  correctPurchase: protectedProcedure
    .use(requireRole(...medicinePurchaseCorrection.roles))
    .input(medicinePurchaseCorrectionInput)
    .handler(({ context, input }) =>
      correct(context, medicinePurchaseCorrection, input)
    ),

  /** What the farm has bought of a product, newest first. The Owner's and the Manager's: it carries
   *  prices, and money is not the Vet's or Barn Staff's. */
  purchases: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z.object({
        drugProductId: z.string(),
        /** The last purchase read: the part older than it. */
        before: olderThanInput,
      })
    )
    .handler(async ({ context, input }) => {
      const rows = await context.db.query.medicinePurchase.findMany({
        where: {
          farmId: context.farm.id,
          drugProductId: input.drugProductId,
          ...olderThan("purchasedOn", input.before),
        },
        with: { seller: { columns: { name: true } } },
        orderBy: { purchasedOn: "desc", id: "desc" },
        limit: PURCHASES_READ,
      });
      const window = expiryWindow(
        context.clock.now(),
        context.farm.expiryWarnDays
      );
      const stock = await medicineStockOf(context.db, context.farm.id, window);
      const lotOf = new Map(
        (stock.get(input.drugProductId)?.lots ?? []).map(
          (one) => [one.purchaseId, one] as const
        )
      );
      return rows.map((row) => ({
        id: row.id,
        quantity: row.quantity,
        doses: row.doses,
        priceMoney: row.priceMoney,
        /** What was paid there and then of one on a bill; nothing for one paid in full. */
        paidAtDeliveryMoney: row.paidAtDeliveryMoney,
        sellerName: row.seller.name,
        purchasedOn: row.purchasedOn,
        lotNumber: row.lotNumber,
        expiresOn: row.expiresOn,
        /** Doses of this Lot still in the store, the first to expire taken first. */
        left: lotOf.get(row.id)?.left ?? row.doses,
        /** Where it stands against its day, by the farm's own warning. */
        standing:
          lotOf.get(row.id)?.standing ?? expiryStanding(row.expiresOn, window),
      }));
    }),

  /**
   * The doses on hand below which the store says a product is running low, or none. The Manager's, as a Feed
   * Item's level is: keeping the store stocked is who buys for it.
   */
  setLowStock: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z.object({
        drugProductId: z.string(),
        threshold: z.number().int().min(0).max(100_000).nullable(),
      })
    )
    .handler(async ({ context, input }) => {
      await changeProduct(context, input.drugProductId, (tx) =>
        tx
          .update(drugProduct)
          .set({ lowStockAt: input.threshold })
          .where(
            and(
              eq(drugProduct.id, input.drugProductId),
              eq(drugProduct.farmId, context.farm.id)
            )
          )
          .returning({ id: drugProduct.id })
      );
      return { id: input.drugProductId };
    }),

  /**
   * Adds a product. The Manager may add one the day it is bought, with the days blank —
   * buying is not blocked on the Vet being reachable — and the Vet may add one outright. The
   * Owner may add one as the Manager does; the withdrawal days stay the Vet's to write.
   */
  create: protectedProcedure
    .use(requireRole("owner", "manager", "vet"))
    .input(
      z
        .object({
          name,
          milkWithdrawalDays: days.optional(),
          meatWithdrawalDays: days.optional(),
        })
        // Both or neither. One day on its own is half a Withdrawal, which is not a thing
        // the farm can act on and not a thing anybody meant to say.
        .refine(
          (given) =>
            (given.milkWithdrawalDays === undefined) ===
            (given.meatWithdrawalDays === undefined),
          {
            message:
              "Give both withdrawal days or neither: one on its own is half a withdrawal",
          }
        )
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const withDays = input.milkWithdrawalDays !== undefined;
      if (withDays) {
        assertIsVet(context);
      }
      const id = uuidv7(now);
      await audited(context).write(
        {
          entity: "drug_product",
          entityId: id,
          action: "create",
          after: {
            nameBn: input.name.bn,
            milkWithdrawalDays: input.milkWithdrawalDays ?? null,
            meatWithdrawalDays: input.meatWithdrawalDays ?? null,
          },
        },
        async (tx) => {
          // A name in either language, whatever the capitals: two products both called "Albendazole drench" are one
          // box written down twice — and naming a retired one again is how somebody re-buys it, so say so.
          await assertNameFree(tx, context.farm.id, DRUGS, input.name);
          await tx.insert(drugProduct).values({
            id,
            farmId: context.farm.id,
            nameBn: input.name.bn,
            nameEn: input.name.en ?? null,
            milkWithdrawalDays: input.milkWithdrawalDays ?? null,
            meatWithdrawalDays: input.meatWithdrawalDays ?? null,
            daysSetBy: withDays ? context.actor.id : null,
            daysSetAt: withDays ? now : null,
            addedBy: context.actor.id,
            addedByRole: context.roleUsed,
            createdAt: now,
          });
        }
      );
      return { id };
    }),

  /**
   * The Vet writes the withdrawal days off the label — and only from their own account, not
   * from a Shed Phone with somebody PIN-switched in: these days are the prescriber's
   * statement and the farm's evidence at slaughter.
   */
  setWithdrawal: protectedProcedure
    .use(requireOnly("vet", VET_ONLY))
    .use(requirePersonalSession())
    .input(
      z.object({
        id: z.string(),
        milkWithdrawalDays: days,
        meatWithdrawalDays: days,
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      await changeProduct(context, input.id, async (tx) => {
        const changed = await tx
          .update(drugProduct)
          .set({
            milkWithdrawalDays: input.milkWithdrawalDays,
            meatWithdrawalDays: input.meatWithdrawalDays,
            daysSetBy: context.actor.id,
            daysSetAt: now,
          })
          .where(
            and(
              eq(drugProduct.id, input.id),
              eq(drugProduct.farmId, context.farm.id)
            )
          )
          .returning({ id: drugProduct.id });
        // Raised days hold every animal already given it; lowered ones free nobody (health-store).
        await reachBackWithdrawalDays(
          tx,
          context.farm.id,
          input.id,
          input,
          context.clock.now()
        );
        return changed;
      });
      return { id: input.id };
    }),

  /** The farm's Default Withdrawal Days: what a dose not prescribed holds her for when its product has none. */
  defaultDays: protectedProcedure
    .use(requireRole("owner", "manager", "vet", { visitingVet: true }))
    .handler(async ({ context }) => {
      const row = await readDefaultDays(context.db, context.farm.id);
      return {
        milkDays: row?.defaultMilkWithdrawalDays ?? null,
        meatDays: row?.defaultMeatWithdrawalDays ?? null,
      };
    }),

  /**
   * The Vet writes the farm's Default Withdrawal Days, from their own account, as every withdrawal day is theirs: the
   * cautious days a dose not prescribed takes when its product has none on the Drug List yet. A dose recorded earlier
   * keeps the days it took.
   */
  setDefaultDays: protectedProcedure
    .use(requireOnly("vet", VET_ONLY))
    .use(requirePersonalSession())
    .input(z.object({ milkDays: days, meatDays: days }))
    .handler(async ({ context, input }) => {
      await audited(context).write(
        {
          entity: "farm",
          entityId: context.farm.id,
          action: "update",
          before: (tx) => readDefaultDays(tx, context.farm.id),
          after: (tx) => readDefaultDays(tx, context.farm.id),
        },
        async (tx) => {
          await tx
            .update(farm)
            .set({
              defaultMilkWithdrawalDays: input.milkDays,
              defaultMeatWithdrawalDays: input.meatDays,
            })
            .where(eq(farm.id, context.farm.id));
        }
      );
      return { milkDays: input.milkDays, meatDays: input.meatDays };
    }),

  /**
   * The Vet says whether a product is a vaccine: its doses then go on the vaccination register, and a campaign
   * giving it asks which lot it came from. The Vet's, from their own phone, as the withdrawal days are — it is
   * the prescriber's statement of what the product is.
   */
  markVaccine: protectedProcedure
    .use(requireOnly("vet", VET_ONLY))
    .use(requirePersonalSession())
    .input(z.object({ id: z.string(), vaccine: z.boolean() }))
    .handler(async ({ context, input }) => {
      await changeProduct(context, input.id, (tx) =>
        tx
          .update(drugProduct)
          .set({ vaccine: input.vaccine })
          .where(
            and(
              eq(drugProduct.id, input.id),
              eq(drugProduct.farmId, context.farm.id)
            )
          )
          .returning({ id: drugProduct.id })
      );
      return { id: input.id, vaccine: input.vaccine };
    }),

  /**
   * Puts a product's names right — a label misread, a strength left off. The Vet's alone, as retiring it is: every
   * Prescription, Treatment and paper names the product, so each says the new name, and the trail keeps the old one.
   */
  rename: protectedProcedure
    .use(requireOnly("vet", VET_ONLY))
    .input(z.object({ id: z.string(), name }))
    .handler(async ({ context, input }) => {
      await changeProduct(context, input.id, async (tx) => {
        await assertNameFree(tx, context.farm.id, DRUGS, input.name, input.id);
        return await tx
          .update(drugProduct)
          .set({ nameBn: input.name.bn, nameEn: input.name.en ?? null })
          .where(
            and(
              eq(drugProduct.id, input.id),
              eq(drugProduct.farmId, context.farm.id)
            )
          )
          .returning({ id: drugProduct.id });
      });
      return { id: input.id };
    }),

  /** The standard medicines the farm does not have yet, by their names: what adding them would add. */
  standardMissing: protectedProcedure
    .use(requireRole("owner", "manager", "vet"))
    .handler(async ({ context }) => {
      const listed = await context.db.query.drugProduct.findMany({
        where: { farmId: context.farm.id },
        columns: { id: true, nameBn: true, nameEn: true },
      });
      return drugsNotHad(listed);
    }),

  /**
   * The standard medicines the farm does not have yet, added by name — whoever may add a product may, since this is
   * adding products. Their withdrawal days stay the Vet's: none of them may be prescribed until the Vet says them.
   */
  addStandard: protectedProcedure
    .use(requireRole("owner", "manager", "vet"))
    .handler(async ({ context }) => {
      const added = await addStandardDrugs(
        context.db,
        audited(context).recordEvent,
        {
          farmId: context.farm.id,
          actorId: context.actor.id,
          roleUsed: context.roleUsed,
          now: context.clock.now(),
        }
      );
      return { added };
    }),

  /** Retired, never removed: a Treatment given last March still names its product. Taking
   *  something out of what may be prescribed is the Vet's call (roles matrix). */
  retire: protectedProcedure
    .use(requireOnly("vet", VET_ONLY))
    .input(z.object({ id: z.string() }))
    .handler(async ({ context, input }) => {
      await retireFromList(context, DRUGS, input.id);
      return { id: input.id };
    }),

  /** A retired product bought again. The Vet's, like retiring it. */
  restore: protectedProcedure
    .use(requireOnly("vet", VET_ONLY))
    .input(z.object({ id: z.string() }))
    .handler(async ({ context, input }) => {
      await bringBackToList(context, DRUGS, input.id);
      return { id: input.id };
    }),
};
