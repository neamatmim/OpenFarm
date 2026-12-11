import { uuidv7 as newId } from "@OpenFarm/db/ids";
import { FEED_PACKS, RECEIVED_FEED_IN_KINDS } from "@OpenFarm/db/schema/feed";
import type { FeedPack, FeedUnit } from "@OpenFarm/domain";
import {
  FEED_IN_SHOWN,
  carriageShares,
  madeUnitPriceOf,
  maundsOf,
  quantityOfPacks,
} from "@OpenFarm/domain";
import { FEED_ESTIMATE_BASES } from "@OpenFarm/domain/feed-estimate";
import { expiryStanding, expiryWindow } from "@OpenFarm/domain/lots";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import type { Context } from "../context";
import { correct } from "../corrections/correction";
import {
  feedArrivalCorrection,
  feedArrivalCorrectionInput,
} from "../corrections/feed-arrival";
import {
  feedCarriageCorrection,
  feedCarriageCorrectionInput,
} from "../corrections/feed-carriage";
import { farmDay } from "../farm-clock";
import {
  MOST_LOTS,
  carriageInput,
  recordCarriage,
} from "../feed-carriage-store";
import { monthlyFeedEstimate } from "../feed-estimate-store";
import { recordFeedBill, recordFeedIn } from "../feed-in-store";
import { protectedProcedure } from "../index";
import { assertNotExpiredWhenBought, lotFields } from "../lot-input";
import type { LoadedMaking } from "../making-shape";
import { MAKING_WITH, inputsSaid } from "../making-shape";
import {
  farmAccountIdInput,
  monthInput,
  paymentMethodInput,
  referenceInput,
} from "../money-inputs";
import { olderThan, olderThanInput } from "../older-rows";
import { refuse } from "../refuse";
import { requireRole } from "../roles";
import {
  assertShapeOf,
  feedPriceInput,
  quantityInput,
  receivedDay,
  sellerInput,
  adjustmentsOf,
  stockOnHand,
  feedStoreOf,
  lastPurchaseOf,
  purchasePricesIn,
  scaleBySeller,
} from "../stock-store";
import { supplierRefused } from "../supplier-store";

/**
 * How much came, in the feed's own unit: as typed, or worked out from the bags or maunds a trader's slip gives — one or
 * the other, never both. A pack that cannot be turned into kilos is refused with why: feed not counted in kilos has
 * none, and a bag weighs only what the farm has said this feed's bags weigh.
 */
const quantityReceived = (
  input: { quantity?: number; pack?: { kind: FeedPack; count: number } },
  item: { unit: FeedUnit; bagSizeKg: string | null }
): number => {
  if ((input.quantity === undefined) === (input.pack === undefined)) {
    throw new ORPCError("BAD_REQUEST", {
      message: "Say how much came — in its own unit, or in bags or maunds",
      data: { refusal: "say_how_much_came" },
    });
  }
  if (input.quantity !== undefined) {
    return input.quantity;
  }
  const packed = quantityOfPacks(input.pack ?? { kind: "bag", count: 0 }, {
    unit: item.unit,
    bagSizeKg: item.bagSizeKg === null ? null : Number(item.bagSizeKg),
  });
  if ("refusal" in packed) {
    throw new ORPCError("BAD_REQUEST", {
      message:
        packed.refusal === "pack_needs_kg"
          ? "Only feed counted in kilos is bought by the bag or the maund"
          : "Say what a bag of this feed weighs first",
      data: { refusal: packed.refusal },
    });
  }
  return packed.quantity;
};

/**
 * What the farm's scale showed, where the lot was weighed: only a Purchase, which has a slip to weigh against, and only
 * feed counted in kilos, which is what a scale says. Nothing where it was not weighed.
 */
const weighedOnArrival = (
  input: { kind: string; weighed?: number },
  item: { unit: FeedUnit }
): number | null => {
  if (input.weighed === undefined) {
    return null;
  }
  if (input.kind !== "purchase" || item.unit !== "kg") {
    throw new ORPCError("BAD_REQUEST", {
      message:
        "Only feed bought by the kilo is weighed against the seller's slip",
      data: { refusal: "weighed_needs_a_kilo_slip" },
    });
  }
  return input.weighed;
};

/** The Feed Items feed is coming in as, in the order asked: refused where one is not this farm's, or is retired — kept for
 *  what it was fed, not for buying more of. */
const feedToBuy = async (
  context: { db: Context["db"]; farm: { id: string } },
  feedItemIds: readonly string[]
) => {
  const items = await context.db.query.feedItem.findMany({
    where: { id: { in: [...new Set(feedItemIds)] }, farmId: context.farm.id },
    columns: {
      id: true,
      nameBn: true,
      retiredAt: true,
      fodderPriceMoney: true,
      unit: true,
      bagSizeKg: true,
    },
  });
  const byId = new Map(items.map((one) => [one.id, one]));
  return feedItemIds.map((id) => {
    const item = byId.get(id);
    if (!item) {
      throw new ORPCError("NOT_FOUND", { message: "No such feed" });
    }
    if (item.retiredAt) {
      throw new ORPCError("BAD_REQUEST", {
        message: "That feed is retired; restore it before buying more",
        data: { refusal: "feed_retired", feed: item.nameBn },
      });
    }
    return item;
  });
};

/** The Feed Making a made Feed In came from, as the history lists it. */
type MadeBy = Pick<LoadedMaking, "id" | "inputs">;

/**
 * What a Feed In cost, and a unit of it: a Purchase what was paid, set beside the last Purchase of the same feed; a
 * Harvest its Fodder Price's worth; made feed what went into it, over what came out — worked out with the store, never
 * set beside a purchase, and nothing while something that went in has no price.
 */
const whatItCost = (
  row: { id: string; priceMoney: number | null },
  quantity: number,
  making: MadeBy | null,
  {
    prices,
    makings,
  }: {
    prices: ReadonlyMap<string, { unitPriceMoney: number }>;
    makings: ReadonlyMap<string, { worthMoney: number | null }>;
  }
): { priceMoney: number | null; unitPriceMoney: number | null } => {
  if (!making) {
    return {
      priceMoney: row.priceMoney,
      unitPriceMoney: prices.get(row.id)?.unitPriceMoney ?? null,
    };
  }
  const worth = makings.get(making.id)?.worthMoney ?? null;
  return {
    priceMoney: worth,
    unitPriceMoney: madeUnitPriceOf(worth, quantity),
  };
};

/** What went into made feed, as the history says it beneath; nothing for feed bought or cut. */
const madeFrom = (making: MadeBy | null) =>
  making ? { id: making.id, inputs: inputsSaid(making.inputs) } : null;

export const stockRouter = {
  /** Monthly buying quantities and cost estimates are for the people who keep the farm's store. */
  monthlyEstimate: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z.object({
        month: monthInput,
        basis: z.enum(FEED_ESTIMATE_BASES).default("rations"),
      })
    )
    .handler(({ context, input }) =>
      monthlyFeedEstimate(
        context.db,
        context.farm,
        context.clock.now(),
        input.month,
        input.basis
      )
    ),
  /**
   * What is in the store, Feed Item by Feed Item, and what a unit of each cost.
   *
   * The Owner's to read and the Manager's to keep (roles matrix: Feed stock — Owner R, Manager C R
   * U). Barn Staff and the Vet see none of it: it carries prices, and money is never theirs.
   */
  onHand: protectedProcedure
    .use(requireRole("owner", "manager"))
    .handler(({ context }) =>
      stockOnHand(
        context.db,
        context.farm.id,
        expiryWindow(context.clock.now(), context.farm.expiryWarnDays),
        { now: context.clock.now(), feedDaysLow: context.farm.feedDaysLow }
      )
    ),

  /**
   * Everything that came into the store, newest first: what, how much — in maunds as well, for feed
   * weighed in kilos, because a trader's slip is in maunds — what it cost, who sold it, and when.
   */
  feedIn: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z
        .object({
          feedItemId: z.string().optional(),
          /** The last arrival read: the part older than it. */
          before: olderThanInput,
        })
        .default({})
    )
    .handler(async ({ context, input }) => {
      const rows = await context.db.query.feedIn.findMany({
        where: {
          farmId: context.farm.id,
          ...(input.feedItemId ? { feedItemId: input.feedItemId } : {}),
          ...olderThan("receivedOn", input.before),
        },
        with: {
          feedItem: { columns: { nameBn: true, nameEn: true, unit: true } },
          seller: { columns: { name: true } },
          making: {
            columns: { id: true },
            with: { inputs: MAKING_WITH.inputs },
          },
          carried: {
            columns: { shareMoney: true },
            with: {
              carriage: {
                columns: {
                  id: true,
                  amountMoney: true,
                  paidOn: true,
                  note: true,
                },
                with: {
                  paidTo: { columns: { name: true } },
                  lots: { columns: { feedInId: true } },
                },
              },
            },
          },
        },
        orderBy: { receivedOn: "desc", id: "desc" },
        limit: FEED_IN_SHOWN,
      });
      const window = expiryWindow(
        context.clock.now(),
        context.farm.expiryWarnDays
      );
      const lines = await stockOnHand(context.db, context.farm.id, window);
      // Made feed is worth what went into it, worked out with the store rather than kept on the row.
      const { makings } = await feedStoreOf(context.db, context.farm.id);
      const prices = await purchasePricesIn(
        context.db,
        context.farm.id,
        input.feedItemId
      );
      const lotOf = new Map(
        lines.flatMap((line) =>
          line.lots.map((one) => [one.arrivalId, one] as const)
        )
      );
      return rows.map(({ feedItem, seller, making, carried, ...row }) => {
        const quantity = Number(row.quantity);
        return {
          id: row.id,
          feedItemId: row.feedItemId,
          nameBn: feedItem.nameBn,
          nameEn: feedItem.nameEn,
          unit: feedItem.unit,
          kind: row.kind,
          quantity,
          maunds: feedItem.unit === "kg" ? maundsOf(quantity) : null,
          /** What the seller's slip said, where the lot was weighed on the farm's scale: `quantity` is then what the
           *  scale showed. Nothing for a lot never weighed. */
          slipQuantity:
            row.slipQuantity === null ? null : Number(row.slipQuantity),
          /** The bags or maunds it was typed as, where it was; nothing for feed bought by its own unit. */
          pack: row.packKind
            ? { kind: row.packKind, count: Number(row.packCount) }
            : null,
          ...whatItCost(row, quantity, making, {
            prices,
            makings,
          }),
          priceChangePercent: prices.get(row.id)?.changePercent ?? null,
          /** The Feed Making that made it, and what went into it; nothing for feed bought or cut. */
          making: madeFrom(making),
          sellerName: seller?.name ?? null,
          /** What bringing it here cost, by each Feed Carriage that brought it: its own share, and the whole fare where
           *  the lorry brought other lots too. */
          carriages: carried.map(({ shareMoney, carriage }) => ({
            id: carriage.id,
            amountMoney: carriage.amountMoney,
            shareMoney,
            paidOn: carriage.paidOn,
            note: carriage.note,
            paidTo: carriage.paidTo.name,
            lots: carriage.lots.length,
          })),
          receivedOn: row.receivedOn,
          lotNumber: row.lotNumber,
          expiresOn: row.expiresOn,
          /** What is left of this delivery in the store; nothing once it is all fed out. */
          left: lotOf.get(row.id)?.left ?? 0,
          /** Where it stands against its day, by the farm's own warning. */
          standing:
            lotOf.get(row.id)?.standing ??
            expiryStanding(row.expiresOn, window),
          recordedAt: row.recordedAt,
        };
      });
    }),

  /**
   * How short each seller has run on the farm's scale over the last 90 days, from the lots weighed as they came: kilos,
   * percent of the slips, and taka at what each slip kilo was charged. A lot never weighed claims nothing.
   */
  onTheScale: protectedProcedure
    .use(requireRole("owner", "manager"))
    .handler(({ context }) =>
      scaleBySeller(context.db, context.farm.id, context.clock.now())
    ),

  /**
   * The last Feed Purchase of a feed — what a unit cost, and when — for the receiving sheet to set the lorry at the gate
   * beside before it is saved. Nothing for a feed never bought.
   */
  lastPurchase: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(z.object({ feedItemId: z.string() }))
    .handler(({ context, input }) =>
      lastPurchaseOf(context.db, context.farm.id, input.feedItemId)
    ),

  /**
   * The differences the Stock Counts booked, newest first, as they read now — so a late entry dated
   * before a count shows in it — with who counted and why. A count that agreed is not listed.
   */
  adjustments: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(z.object({ feedItemId: z.string().optional() }).default({}))
    .handler(({ context, input }) =>
      adjustmentsOf(context.db, context.farm.id, input.feedItemId)
    ),

  /**
   * Feed coming into the store: a Purchase — how much, what the lot cost, and who sold it — or a
   * Harvest from the farm's own fields.
   *
   * The Manager's to record, or the Owner's, who may do anything the Manager does. Carries the id the
   * screen made for this entry, so a second tap on the same form is the same arrival and not a second
   * lorry. A retired Feed Item takes nothing in: it is kept for what it was fed, not for buying more of.
   */
  receive: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z.object({
        id: z.string().uuid().optional(),
        purchaseOrderId: z.string().uuid().optional(),
        feedItemId: z.string(),
        // Bought or cut: made feed comes in only through the Feed Making that made it.
        kind: z.enum(RECEIVED_FEED_IN_KINDS),
        /** How much, in the feed's own unit — or, for feed counted in kilos, the bags or maunds it came as. */
        quantity: quantityInput.optional(),
        pack: z
          .object({
            kind: z.enum(FEED_PACKS),
            count: z.number().positive().max(100_000),
          })
          .optional(),
        priceMoney: feedPriceInput.optional(),
        seller: sellerInput.optional(),
        supplierId: z.string().optional(),
        invoice: z
          .object({
            number: z.string().trim().min(1).max(120),
            invoicedOn: farmDay,
            dueOn: farmDay,
          })
          .optional(),
        paidAtDeliveryMoney: z
          .number()
          .min(0)
          .max(100_000_000)
          .multipleOf(0.01)
          .optional(),
        /** What the farm's scale showed, in kilos, where the lot was weighed as it came: then what the store holds,
         *  and the slip's figure is kept beside it. */
        weighed: quantityInput.optional(),
        receivedOn: farmDay,
        /** How the seller was paid, for a purchase. */
        paymentMethod: paymentMethodInput,
        /** Which Farm Account mobile money or bank money went into or came out of. */
        farmAccountId: farmAccountIdInput,
        /** Its transaction ID, or the check's or slip's number. */
        reference: referenceInput,
        /** The Crop it was cut from, for a Harvest. */
        cropId: z.string().optional(),
        /** What bringing it here cost, paid to whoever brought it: the lorry, the men who unloaded it. */
        carriage: carriageInput.optional(),
        ...lotFields,
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const recordedByRole = context.roleUsed;
      if (!recordedByRole) {
        throw new ORPCError("FORBIDDEN");
      }
      assertShapeOf({
        kind: input.kind,
        priced: input.priceMoney !== undefined,
        seller: input.seller !== undefined,
      });
      if (
        (input.invoice || input.paidAtDeliveryMoney !== undefined) &&
        input.kind !== "purchase"
      ) {
        supplierRefused("supplier_invoice_purchase");
      }
      if (input.carriage && input.kind !== "purchase") {
        throw refuse(
          "carriage_only_for_purchases",
          "Only feed bought carries what bringing it cost"
        );
      }
      if (input.paidAtDeliveryMoney !== undefined && !input.invoice) {
        supplierRefused("supplier_invoice_required");
      }
      if ((input.paidAtDeliveryMoney ?? 0) > (input.priceMoney ?? 0)) {
        supplierRefused("supplier_payment_limit");
      }
      const receivedOn = receivedDay(input.receivedOn, now);
      assertNotExpiredWhenBought(input.expiresOn, input.receivedOn);
      const id = input.id ?? newId(now);
      const already = await context.db.query.feedIn.findFirst({
        where: { id, farmId: context.farm.id },
        columns: { id: true, purchaseOrderId: true },
      });
      if (already) {
        if ((already.purchaseOrderId ?? undefined) !== input.purchaseOrderId) {
          throw new ORPCError("CONFLICT", {
            data: { refusal: "feed_order_changed" },
          });
        }
        return { id };
      }
      const [item] = await feedToBuy(context, [input.feedItemId]);
      if (!item) {
        throw new ORPCError("NOT_FOUND", { message: "No such feed" });
      }
      const slip = quantityReceived(input, item);
      const weighed = weighedOnArrival(input, item);
      const quantity = weighed ?? slip;
      await recordFeedIn(context, {
        id,
        input,
        item,
        quantity,
        slip,
        weighed,
        receivedOn,
        recordedByRole,
        now,
      });
      return { id };
    }),

  /**
   * Feed bought on one bill (the Owner, 2026-12-11): one seller, one day, one way of paying and — bought on credit — one
   * invoice, said once, over as many feeds as came; each written as its own Feed Purchase, all of them or none. What was
   * paid at the door is shared over them by their prices, the bill keeping the whole; a transaction ID names one payment,
   * so it is kept on the first. What bringing the lorry cost, where it is said, is shared over them all. Carries the ids
   * the screen made, so a second tap is the same bill.
   */
  receiveBill: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z.object({
        seller: sellerInput,
        supplierId: z.string().optional(),
        invoice: z
          .object({
            number: z.string().trim().min(1).max(120),
            invoicedOn: farmDay,
            dueOn: farmDay,
          })
          .optional(),
        /** What was paid at the door, of the whole bill, where it was bought on credit. */
        paidAtDeliveryMoney: z
          .number()
          .min(0)
          .max(100_000_000)
          .multipleOf(0.01)
          .optional(),
        receivedOn: farmDay,
        paymentMethod: paymentMethodInput,
        farmAccountId: farmAccountIdInput,
        reference: referenceInput,
        lines: z
          .array(
            z.object({
              id: z.string().uuid(),
              feedItemId: z.string(),
              quantity: quantityInput.optional(),
              pack: z
                .object({
                  kind: z.enum(FEED_PACKS),
                  count: z.number().positive().max(100_000),
                })
                .optional(),
              priceMoney: feedPriceInput,
              /** What the farm's scale showed, in kilos, where this lot was weighed as it came. */
              weighed: quantityInput.optional(),
              ...lotFields,
            })
          )
          .min(1)
          .max(MOST_LOTS),
        carriage: carriageInput.optional(),
        carriageId: z.string().uuid().optional(),
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const recordedByRole = context.roleUsed;
      if (!recordedByRole) {
        throw new ORPCError("FORBIDDEN");
      }
      if (input.paidAtDeliveryMoney !== undefined && !input.invoice) {
        supplierRefused("supplier_invoice_required");
      }
      const total = input.lines.reduce((sum, one) => sum + one.priceMoney, 0);
      if ((input.paidAtDeliveryMoney ?? 0) > total) {
        supplierRefused("supplier_payment_limit");
      }
      const receivedOn = receivedDay(input.receivedOn, now);
      for (const line of input.lines) {
        assertNotExpiredWhenBought(line.expiresOn, input.receivedOn);
      }
      const ids = input.lines.map((one) => one.id);
      const items = await feedToBuy(
        context,
        input.lines.map((one) => one.feedItemId)
      );
      // Paid at the door, of the whole: each lot its part by its price, so the bill's own sum stays what was paid.
      const paidAtDoor =
        input.paidAtDeliveryMoney === undefined
          ? null
          : new Map(
              carriageShares(
                input.paidAtDeliveryMoney,
                input.lines.map((one) => ({
                  id: one.id,
                  quantity: one.priceMoney,
                }))
              ).map((one) => [one.id, one.shareMoney])
            );
      const lots = input.lines.map((line, index) => {
        const item = items[index];
        if (!item) {
          throw new ORPCError("NOT_FOUND", { message: "No such feed" });
        }
        const said = {
          kind: "purchase" as const,
          feedItemId: line.feedItemId,
          seller: input.seller,
          supplierId: input.supplierId,
          invoice: input.invoice,
          priceMoney: line.priceMoney,
          paidAtDeliveryMoney: paidAtDoor?.get(line.id),
          pack: line.pack,
          receivedOn: input.receivedOn,
          paymentMethod: input.paymentMethod,
          farmAccountId: input.farmAccountId,
          reference: index === 0 ? input.reference : undefined,
          lotNumber: line.lotNumber,
          expiresOn: line.expiresOn,
        };
        const slip = quantityReceived(line, item);
        const weighed = weighedOnArrival(
          { kind: "purchase", weighed: line.weighed },
          item
        );
        return {
          id: line.id,
          input: said,
          item,
          quantity: weighed ?? slip,
          slip,
          weighed,
          receivedOn,
          recordedByRole,
          now,
        };
      });
      await recordFeedBill(context, {
        lots,
        ...(input.carriage
          ? {
              carriage: {
                id: input.carriageId ?? newId(now),
                paidOn: input.receivedOn,
                said: input.carriage,
              },
            }
          : {}),
      });
      return { ids };
    }),

  /**
   * What bringing feed here cost (a Feed Carriage, the Owner, 2026-12-11): the lorry's fare, the men who unloaded it —
   * paid there and then to whoever was paid, and shared over the lots it brought by how much of each came, so their
   * price in the store is what having them here cost. One lorry may bring several feeds; the lot's own form names a
   * carriage for that lot alone. The Manager's, or the Owner's, as feed coming in is. Carries the id the screen made, so
   * a second tap is the same carriage.
   */
  carry: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      carriageInput.extend({
        id: z.string().uuid().optional(),
        lotIds: z.array(z.string().min(1)).min(1).max(MOST_LOTS),
        paidOn: farmDay,
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const role = context.roleUsed;
      if (!role) {
        throw new ORPCError("FORBIDDEN");
      }
      const id = input.id ?? newId(now);
      await recordCarriage(context, {
        id,
        lotIds: input.lotIds,
        paidOn: input.paidOn,
        said: input,
        role,
        now,
      });
      return { id };
    }),

  /** A Feed Carriage put right, or taken away (`feedCarriageCorrection`). */
  correctCarriage: protectedProcedure
    .use(requireRole(...feedCarriageCorrection.roles))
    .input(feedCarriageCorrectionInput)
    .handler(async ({ context, input }) => {
      await correct(context, feedCarriageCorrection, input);
      return { id: input.id };
    }),

  /**
   * Puts right feed recorded coming in: how much, what it cost, who sold it, or the day. A Correction
   * like any other — a reason, the Role's Correction Window, and the trail holding what it said before —
   * because 5000 kg typed for 500 would otherwise sit in the store, and in its price, for good.
   */
  correct: protectedProcedure
    .use(requireRole(...feedArrivalCorrection.roles))
    .input(feedArrivalCorrectionInput)
    .handler(({ context, input }) =>
      correct(context, feedArrivalCorrection, input)
    ),
};
