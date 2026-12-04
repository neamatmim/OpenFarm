import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import { and, eq, isNull, sql } from "@OpenFarm/db/operators";
import { FEED_UNITS, feedIn, feedItem, ration } from "@OpenFarm/db/schema/feed";
import { pen } from "@OpenFarm/db/schema/herd";
import {
  MAX_BAG_KG,
  SMALLEST_FEED_AMOUNT,
  STANDARD_FEED_KEYS,
  STANDARD_MORE_FEED_KEYS,
  addRationSpell,
  correctRationSpell,
  farmDayOf,
  findBandProblems,
  findExpectedGainProblems,
  findRationProblems,
  putOnRation,
  rationSpellFrom,
  rationSpellUntil,
  removeRationSpell,
  stockLedger,
} from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import type { Tx } from "../audit";
import { audited } from "../audit";
import {
  changeOf,
  correctionInput,
  reasonInput,
} from "../corrections/correction";
import { farmGainsByRation, gainingBandsOf } from "../expected-gain-store";
import { farmDay } from "../farm-clock";
import type { FarmList } from "../farm-list";
import { assertNameFree, bringBackToList, retireFromList } from "../farm-list";
import {
  bandColumns,
  bandOf,
  expectedGainColumns,
  expectedGainOf,
  feedingTargetForPen,
  linesOf,
  publishRationVersion,
  refuseFeedsNotFed,
} from "../feed-store";
import { requirePen } from "../herd-store";
import { protectedProcedure } from "../index";
import { leftoversOf } from "../leftover-store";
import {
  newSpellId,
  rationSpellsOf,
  requireRation,
  saidSpell,
  spellsOrRefusal,
  writeRationSpells,
} from "../ration-spell-store";
import {
  OWNER_ONLY,
  requireOnly,
  requirePersonalSession,
  requireRole,
} from "../roles";
import { requirePenInScope } from "../scope";
import { addStandardFeeds, feedsToOffer } from "../standard-store";
import { movementsByItem } from "../stock-store";

/** A Pen's Ration history, held while it is written: two people putting one Pen right wait for each other. */
const heldSpells = async (tx: Tx, farmId: string, penId: string) => {
  await tx
    .select({ id: pen.id })
    .from(pen)
    .where(and(eq(pen.id, penId), eq(pen.farmId, farmId)))
    .for("no key update");
  return rationSpellsOf(tx, farmId, penId);
};

/** One spell of this farm's, with the Pen it is of. */
const ourSpell = async (
  context: { db: Database; farm: { id: string } },
  id: string
) => {
  const spell = await context.db.query.penRationSpell.findFirst({
    where: { id, farmId: context.farm.id },
  });
  if (!spell) {
    throw new ORPCError("NOT_FOUND", { message: "No such Ration Spell" });
  }
  return spell;
};

/** Somebody put the history right since the page was drawn: the page is read again (ADR 0005). */
const changedSince = () =>
  new ORPCError("CONFLICT", {
    message: "That was corrected by someone else since you opened it",
    data: { refusal: "changed_since" },
  });

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/** How far back the Leftovers are read: a week, as the store is counted, or longer to see a pattern. */
const LEFTOVER_PERIODS = [7, 14, 30] as const;

/** What one bag of a feed weighs, in kilos: a sack of bran is fifty, a bag of mineral mixture five. */
const bagSizeInput = z.number().positive().max(MAX_BAG_KG);

/** A bag is a weight in kilos, so only feed counted in kilos is bought by it. */
const refuseBagOfNonKilos = (unit: string, bagSizeKg: number | undefined) => {
  if (bagSizeKg !== undefined && unit !== "kg") {
    throw new ORPCError("BAD_REQUEST", {
      message: "Only feed counted in kilos is bought by the bag",
      data: { refusal: "pack_needs_kg" },
    });
  }
};

const bilingual = z.object({
  bn: z.string().trim().min(1).max(80),
  en: z.string().trim().max(80).optional(),
});

const rationInput = z.object({
  /** Omitted for a new Ration; given to publish the next Version of one that exists. */
  rationId: z.string().optional(),
  name: bilingual,
  // Each line by the head, or by every hundred kilos of body weight.
  items: z
    .array(
      z.union([
        z.object({ feedItemId: z.string(), kgPerAnimalPerDay: z.number() }),
        z.object({ feedItemId: z.string(), kgPer100KgPerDay: z.number() }),
      ])
    )
    .min(1),
  note: z.string().trim().max(400).optional(),
  /** The weights it is written for, either end open. Left out, a Ration keeps the band it had — and a new one has none. */
  band: z
    .object({ fromKg: z.number().nullable(), toKg: z.number().nullable() })
    .optional(),
  /** The kilos a day, low to high, it is written to put on the animals that eat it; null for none. Left out, a Ration
   *  keeps the Expected Gain it had — and a new one has none. */
  expectedGain: z
    .object({ lowKg: z.number(), highKg: z.number() })
    .nullable()
    .optional(),
});

/** What a Ration says right now, for the trail to record as the before and the after. */
const readRation = async (tx: Tx, rationId: string) => {
  const row = await tx.query.ration.findFirst({
    where: { id: rationId },
    with: { currentVersion: true },
  });
  return row?.currentVersion
    ? {
        name: row.nameBn,
        number: row.currentVersion.number,
        items: linesOf(row.currentVersion.items),
        band: bandOf(row),
        expectedGain: expectedGainOf(row),
      }
    : null;
};

/** A feed of this farm's, retired or not, or a refusal: a trail that records a change to something the farm does not
 *  have is a trail that lies. */
const requireFeedItem = async (
  db: Pick<Tx, "query">,
  farmId: string,
  id: string
) => {
  const existing = await db.query.feedItem.findFirst({
    where: { id, farmId },
    columns: { id: true, nameBn: true, nameEn: true, retiredAt: true },
  });
  if (!existing) {
    throw new ORPCError("NOT_FOUND", { message: "No such feed" });
  }
  return existing;
};

/** A feed as the trail keeps it either side of a change. */
const readFeedItem = async (tx: Tx, farmId: string, id: string) =>
  (await tx.query.feedItem.findFirst({
    where: { id, farmId },
    columns: { nameBn: true, nameEn: true, retiredAt: true },
  })) ?? null;

/** The farm's list of feeds, as the one way a list is kept keeps it. */
const FEED_ITEMS = {
  entity: "feed_item",
  table: feedItem,
  read: readFeedItem,
  notFound: "No such feed",
  names: { bn: feedItem.nameBn, en: feedItem.nameEn },
  nameTaken: {
    refusal: "feed_item_exists",
    message: "The farm already has a feed by that name",
  },
} satisfies FarmList & Parameters<typeof assertNameFree>[2];

/** The names of the Rations a Pen is on whose Version now gives this feed. */
const rationsStillFeeding = async (
  tx: Tx,
  farmId: string,
  feedItemId: string
) => {
  const rations = await tx.query.ration.findMany({
    where: { farmId },
    columns: { nameBn: true },
    with: { currentVersion: true, pens: { columns: { penId: true } } },
  });
  return rations
    .filter(
      (one) =>
        one.pens.length > 0 &&
        linesOf(one.currentVersion?.items).some(
          (line) => line.feedItemId === feedItemId
        )
    )
    .map((one) => one.nameBn);
};

export const feedRouter = {
  /** The Feed Items the store holds and the farm feeds. */
  items: {
    /** The farm's Feed Items. A retired one is kept: a Ration that fed it still names it. */
    list: protectedProcedure
      .use(requireRole("owner", "manager", "staff", "vet"))
      .handler(async ({ context }) => {
        const rows = await context.db.query.feedItem.findMany({
          where: { farmId: context.farm.id },
          orderBy: { nameBn: "asc" },
        });
        // What a kilo of fodder is worth is money, and money is not Barn Staff's or the Vet's to see (roles matrix).
        const readsMoney = context.roles.some(
          (role) => role === "owner" || role === "manager"
        );
        return rows.map(({ fodderPriceMoney, ...row }) => ({
          ...row,
          ...(readsMoney ? { fodderPriceMoney } : {}),
          bagSizeKg: row.bagSizeKg === null ? null : Number(row.bagSizeKg),
        }));
      }),

    create: protectedProcedure
      .use(requireRole("owner", "manager"))
      .input(
        z.object({
          name: bilingual,
          unit: z.enum(FEED_UNITS).default("kg"),
          /** What one of its bags weighs, for feed bought by the bag: kilos, so for feed counted in kilos only. */
          bagSizeKg: bagSizeInput.optional(),
        })
      )
      .handler(async ({ context, input }) => {
        refuseBagOfNonKilos(input.unit, input.bagSizeKg);
        const now = context.clock.now();
        const id = uuidv7(now);
        await audited(context).write(
          {
            entity: "feed_item",
            entityId: id,
            action: "create",
            after: {
              nameBn: input.name.bn,
              nameEn: input.name.en ?? null,
              unit: input.unit,
              bagSizeKg: input.bagSizeKg ?? null,
            },
          },
          async (tx) => {
            await assertNameFree(tx, context.farm.id, FEED_ITEMS, input.name);
            await tx.insert(feedItem).values({
              id,
              farmId: context.farm.id,
              nameBn: input.name.bn,
              nameEn: input.name.en ?? null,
              unit: input.unit,
              bagSizeKg:
                input.bagSizeKg === undefined ? null : String(input.bagSizeKg),
              createdBy: context.actor.id,
              createdAt: now,
            });
          }
        );
        return { id, name: input.name, unit: input.unit };
      }),

    /** Puts a feed's names right. A Ration, a purchase and a count name the feed, not its words, so each follows. */
    rename: protectedProcedure
      .use(requireRole("owner", "manager"))
      .input(z.object({ id: z.string(), name: bilingual }))
      .handler(async ({ context, input }) => {
        const existing = await requireFeedItem(
          context.db,
          context.farm.id,
          input.id
        );
        await audited(context).write(
          {
            entity: "feed_item",
            entityId: existing.id,
            action: "update",
            before: { nameBn: existing.nameBn, nameEn: existing.nameEn },
            after: { nameBn: input.name.bn, nameEn: input.name.en ?? null },
          },
          async (tx) => {
            await assertNameFree(
              tx,
              context.farm.id,
              FEED_ITEMS,
              input.name,
              existing.id
            );
            await tx
              .update(feedItem)
              .set({ nameBn: input.name.bn, nameEn: input.name.en ?? null })
              .where(eq(feedItem.id, existing.id));
          }
        );
        return { id: existing.id };
      }),

    /** Retired, never removed: what a Pen was fed in March still names it. */
    retire: protectedProcedure
      .use(requireRole("owner", "manager"))
      .input(z.object({ id: z.string() }))
      .handler(async ({ context, input }) => {
        await retireFromList(context, FEED_ITEMS, input.id, {
          // Not while a Pen is still fed it: it would go on being fed, but could no longer be counted, bought or
          // warned of running low, and its store would drift out of sight. The Ration is changed first.
          refuseWhile: async (tx) => {
            const feeding = await rationsStillFeeding(
              tx,
              context.farm.id,
              input.id
            );
            if (feeding.length > 0) {
              throw new ORPCError("BAD_REQUEST", {
                message:
                  "A Ration a Pen is on still feeds it; change the Ration first",
                data: {
                  refusal: "feed_on_a_ration",
                  ration: feeding.join(", "),
                },
              });
            }
            // Nor while the store holds any (the Owner's decision of 2026-10-07): retired, it is asked for at no count,
            // so feed gone short would be retired before the count the Owner checks the Manager by. A count that
            // finds none brings it to nothing, and it may go then.
            const movements = await movementsByItem(tx, context.farm.id);
            const { onHand } = stockLedger(movements.get(input.id) ?? []);
            if (onHand > 0) {
              throw new ORPCError("BAD_REQUEST", {
                message:
                  "The store still holds some of it; count it to nothing first",
                data: { refusal: "feed_in_the_store", left: onHand },
              });
            }
          },
        });
        return { id: input.id };
      }),

    /** Brings a retired feed back onto the list a Ration, a purchase and a count choose from. */
    restore: protectedProcedure
      .use(requireRole("owner", "manager"))
      .input(z.object({ id: z.string() }))
      .handler(async ({ context, input }) => {
        await bringBackToList(context, FEED_ITEMS, input.id);
        return { id: input.id };
      }),

    /**
     * What one of a feed's bags weighs, so it can be bought by the bag and the store still counts kilos — or nothing, to
     * stop buying it so. Feed counted in kilos only: a bag is a weight.
     */
    setBagSize: protectedProcedure
      .use(requireRole("owner", "manager"))
      .input(
        z.object({ feedItemId: z.string(), bagSizeKg: bagSizeInput.nullable() })
      )
      .handler(async ({ context, input }) => {
        const existing = await context.db.query.feedItem.findFirst({
          where: { id: input.feedItemId, farmId: context.farm.id },
          columns: { id: true, nameBn: true, unit: true, bagSizeKg: true },
        });
        if (!existing) {
          throw new ORPCError("NOT_FOUND", { message: "No such feed" });
        }
        refuseBagOfNonKilos(existing.unit, input.bagSizeKg ?? undefined);
        await audited(context).write(
          {
            entity: "feed_item",
            entityId: existing.id,
            action: "update",
            before: { nameBn: existing.nameBn, bagSizeKg: existing.bagSizeKg },
            after: { nameBn: existing.nameBn, bagSizeKg: input.bagSizeKg },
          },
          (tx) =>
            tx
              .update(feedItem)
              .set({
                bagSizeKg:
                  input.bagSizeKg === null ? null : String(input.bagSizeKg),
              })
              .where(
                and(
                  eq(feedItem.id, existing.id),
                  eq(feedItem.farmId, context.farm.id)
                )
              )
        );
        return { feedItemId: existing.id, bagSizeKg: input.bagSizeKg };
      }),

    /**
     * What a kilo of home-grown fodder is worth. A Harvest comes into the store at the price in force when
     * it is recorded, so the animals that eat it are charged as they are for bought feed — and what was cut
     * before keeps the price it came in at.
     *
     * The Owner's alone: it is a price the farm puts on its own land's work, and it moves every Margin.
     */
    setFodderPrice: protectedProcedure
      .use(requireOnly("owner", OWNER_ONLY))
      .use(requirePersonalSession())
      .input(
        z.object({
          feedItemId: z.string(),
          fodderPriceMoney: z.number().min(0).max(100_000).nullable(),
        })
      )
      .handler(async ({ context, input }) => {
        const existing = await context.db.query.feedItem.findFirst({
          where: { id: input.feedItemId, farmId: context.farm.id },
          columns: { id: true, nameBn: true, fodderPriceMoney: true },
        });
        if (!existing) {
          throw new ORPCError("NOT_FOUND", { message: "No such feed" });
        }
        const { fodderPriceMoney } = input;
        await audited(context).write(
          {
            entity: "feed_item",
            entityId: existing.id,
            action: "update",
            before: {
              nameBn: existing.nameBn,
              fodderPriceMoney: existing.fodderPriceMoney,
            },
            after: { nameBn: existing.nameBn, fodderPriceMoney },
          },
          async (tx) => {
            await tx
              .update(feedItem)
              .set({ fodderPriceMoney })
              .where(eq(feedItem.id, existing.id));
            // The cuts made before the farm said what its fodder is worth take this price: none could be priced,
            // a Correction may not type one on a Harvest, and a Venture fed from them could never settle.
            if (fodderPriceMoney !== null) {
              await tx
                .update(feedIn)
                .set({
                  priceMoney: sql`round(${feedIn.quantity} * ${fodderPriceMoney}, 2)`,
                })
                .where(
                  and(
                    eq(feedIn.feedItemId, existing.id),
                    eq(feedIn.kind, "harvest"),
                    isNull(feedIn.priceMoney)
                  )
                );
            }
          }
        );
        return { fodderPriceMoney: input.fodderPriceMoney };
      }),

    /**
     * How low a Feed Item may run before the Manager is told — or null, for one nobody watches. The
     * Manager's to set, as the store is theirs to keep, and the Owner's, who may do anything the Manager
     * does (the Owner, 2026-09-17).
     */
    setLowStock: protectedProcedure
      .use(requireRole("owner", "manager"))
      .input(
        z.object({
          feedItemId: z.string(),
          threshold: z
            .number()
            .min(SMALLEST_FEED_AMOUNT)
            .max(10_000_000)
            .nullable(),
        })
      )
      .handler(async ({ context, input }) => {
        const existing = await context.db.query.feedItem.findFirst({
          where: { id: input.feedItemId, farmId: context.farm.id },
          columns: { id: true, nameBn: true, lowStockAt: true },
        });
        if (!existing) {
          throw new ORPCError("NOT_FOUND", { message: "No such feed" });
        }
        const lowStockAt =
          input.threshold === null ? null : input.threshold.toFixed(1);
        await audited(context).write(
          {
            entity: "feed_item",
            entityId: existing.id,
            action: "update",
            before: {
              nameBn: existing.nameBn,
              lowStockAt: existing.lowStockAt,
            },
            after: { nameBn: existing.nameBn, lowStockAt },
          },
          (tx) =>
            tx
              .update(feedItem)
              .set({ lowStockAt })
              .where(eq(feedItem.id, existing.id))
        );
        return { feedItemId: existing.id, threshold: input.threshold };
      }),

    /** The standard feeds the farm does not have yet, by their names; `more` is one to be chosen on its own, since every feed
     *  on the list is counted each week. */
    standardMissing: protectedProcedure
      .use(requireRole("owner", "manager"))
      .handler(async ({ context }) => {
        const have = await context.db.query.feedItem.findMany({
          where: { farmId: context.farm.id },
          columns: { id: true, nameBn: true, nameEn: true },
        });
        return feedsToOffer(have);
      }),

    /**
     * The standard feeds ticked — or, with none named, all those a farm starts with — added as if by hand,
     * each with its line in the trail. A feed the farm already calls by one of their names, in either language, is left as
     * the farm's; asked twice, the second adds nothing. The Manager's too, since keeping the list of feeds is.
     */
    addStandard: protectedProcedure
      .use(requireRole("owner", "manager"))
      .input(
        z
          .object({
            keys: z
              .array(
                z.enum([...STANDARD_FEED_KEYS, ...STANDARD_MORE_FEED_KEYS])
              )
              .min(1),
          })
          .optional()
      )
      .handler(async ({ context, input }) => {
        const added = await addStandardFeeds(
          context.db,
          audited(context).recordEvent,
          {
            farmId: context.farm.id,
            actorId: context.actor.id,
            roleUsed: context.roleUsed,
            now: context.clock.now(),
          },
          input?.keys ?? STANDARD_FEED_KEYS
        );
        return { added };
      }),
  },

  /** The Rations a Pen is fed on. */
  rations: {
    /** Every Ration the farm has, with the Pens on it. */
    list: protectedProcedure
      .use(requireRole("owner", "manager", "staff", "vet"))
      .handler(async ({ context }) => {
        const rows = await context.db.query.ration.findMany({
          where: { farmId: context.farm.id },
          orderBy: { nameBn: "asc" },
          with: { currentVersion: true, pens: { columns: { penId: true } } },
        });
        return rows.map((row) => ({
          id: row.id,
          name: { bn: row.nameBn, en: row.nameEn },
          retiredAt: row.retiredAt,
          number: row.currentVersion?.number ?? null,
          items: linesOf(row.currentVersion?.items),
          band: bandOf(row),
          expectedGain: expectedGainOf(row),
          penIds: row.pens.map((assignment) => assignment.penId),
        }));
      }),

    /**
     * Writes a Ration, as a new Version of it. Never an edit: what a Pen was fed in March can
     * still be shown in June (ADR 0001).
     */
    save: protectedProcedure
      .use(requireRole("owner", "manager"))
      .input(rationInput)
      .handler(async ({ context, input }) => {
        const problems = [
          ...findRationProblems(input),
          ...(input.band ? findBandProblems(input.band) : []),
          ...(input.expectedGain
            ? findExpectedGainProblems(input.expectedGain)
            : []),
        ];
        if (problems.length > 0) {
          throw new ORPCError("BAD_REQUEST", {
            message: `This ration cannot be saved — ${problems.join("; ")}`,
            data: { refusal: "ration_not_saved", problems },
          });
        }
        const now = context.clock.now();
        let number = 1;
        let rationId = input.rationId ?? "";
        await audited(context).write(
          {
            entity: "ration",
            entityId: () => rationId,
            action: input.rationId ? "update" : "create",
            reason: input.note,
            before: async (tx) =>
              rationId ? await readRation(tx, rationId) : null,
            after: (tx) => readRation(tx, rationId),
          },
          async (tx) => {
            const known = await tx.query.feedItem.findMany({
              where: {
                farmId: context.farm.id,
                id: { in: input.items.map((line) => line.feedItemId) },
              },
              columns: { id: true, nameBn: true, unit: true, retiredAt: true },
            });
            if (known.length !== input.items.length) {
              throw new ORPCError("NOT_FOUND", {
                message: "That is not one of this farm's feeds",
              });
            }
            refuseFeedsNotFed(known, input.items);
            if (rationId) {
              const existing = await tx.query.ration.findFirst({
                where: { id: rationId, farmId: context.farm.id },
                columns: { id: true },
              });
              if (!existing) {
                throw new ORPCError("NOT_FOUND", { message: "No such ration" });
              }
              await tx
                .update(ration)
                .set({
                  nameBn: input.name.bn,
                  nameEn: input.name.en ?? null,
                  ...(input.band ? bandColumns(input.band) : {}),
                  ...(input.expectedGain === undefined
                    ? {}
                    : expectedGainColumns(input.expectedGain)),
                })
                .where(eq(ration.id, rationId));
            } else {
              rationId = uuidv7(now);
              await tx.insert(ration).values({
                id: rationId,
                farmId: context.farm.id,
                nameBn: input.name.bn,
                nameEn: input.name.en ?? null,
                ...(input.band ? bandColumns(input.band) : {}),
                ...expectedGainColumns(input.expectedGain ?? null),
                createdAt: now,
              });
            }
            number = await publishRationVersion(tx, {
              farmId: context.farm.id,
              rationId,
              items: input.items,
              note: input.note ?? null,
              actorId: context.actor.id,
              roleUsed: context.roleUsed,
              now,
            });
          }
        );
        return { rationId, number };
      }),

    /**
     * Puts a Pen on a Ration: from now, or — written up later — from a day past. One at a time, and the trail says who
     * moved it. Put on the Ration it is already on, the Pen keeps the day it went on it: every gain on the Ration is
     * counted from then, and starting it again would send each animal back to "too soon to say".
     */
    assign: protectedProcedure
      .use(requireRole("owner", "manager"))
      .input(
        z.object({
          penId: z.string(),
          rationId: z.string(),
          fromDay: farmDay.optional(),
        })
      )
      .handler(async ({ context, input }) => {
        const now = context.clock.now();
        const { penId, rationId } = input;
        const from = input.fromDay ? rationSpellFrom(input.fromDay, now) : now;
        let onIt: string | null = null;
        await audited(context).write(
          {
            entity: "pen",
            entityId: penId,
            action: "update",
            before: async (tx) => {
              const row = await tx.query.penRation.findFirst({
                where: { penId },
                columns: { rationId: true },
              });
              onIt = row?.rationId ?? null;
              return { rationId: onIt };
            },
            after: () =>
              Promise.resolve(
                onIt === rationId
                  ? { rationId }
                  : { rationId, fromDay: farmDayOf(from) }
              ),
          },
          async (tx) => {
            await requirePen(tx, context.farm.id, penId);
            await requireRation(tx, context.farm.id, rationId);
            const was = await heldSpells(tx, context.farm.id, penId);
            if (
              was.at(-1)?.until === null &&
              was.at(-1)?.rationId === rationId
            ) {
              return;
            }
            const id = newSpellId(now);
            await writeRationSpells(tx, {
              farmId: context.farm.id,
              penId,
              was,
              spells: spellsOrRefusal(
                putOnRation(was, { id, rationId, from }, now)
              ),
              actorId: context.actor.id,
            });
          }
        );
        return { penId, rationId };
      }),

    /**
     * A Pen's Ration history — which Ration it was on, from which day to which — read, added to and put right by the
     * Owner or the Manager, who put it on them (the Owner, 2026-12-04). The rules are `ration-spells.ts`'s.
     */
    spells: {
      /** Every Ration a Pen has been on, the latest first. */
      list: protectedProcedure
        .use(requireRole("owner", "manager"))
        .input(z.object({ penId: z.string() }))
        .handler(async ({ context, input }) => {
          const spells = await rationSpellsOf(
            context.db,
            context.farm.id,
            input.penId
          );
          const rations = await context.db.query.ration.findMany({
            where: {
              farmId: context.farm.id,
              id: { in: [...new Set(spells.map((one) => one.rationId))] },
            },
            columns: { id: true, nameBn: true, nameEn: true },
          });
          const named = new Map(rations.map((one) => [one.id, one]));
          return spells
            .map((one) => ({
              id: one.id,
              ...saidSpell(one),
              nameBn: named.get(one.rationId)?.nameBn ?? "",
              nameEn: named.get(one.rationId)?.nameEn ?? null,
            }))
            .toReversed();
        }),

      /** A Ration the Pen was on and nobody wrote: to its last day, or until the next one began. */
      add: protectedProcedure
        .use(requireRole("owner", "manager"))
        .use(requirePersonalSession())
        .input(
          z.object({
            penId: z.string(),
            rationId: z.string(),
            fromDay: farmDay,
            untilDay: farmDay.optional(),
          })
        )
        .handler(async ({ context, input }) => {
          const now = context.clock.now();
          const { penId, rationId, fromDay, untilDay } = input;
          const id = newSpellId(now);
          await audited(context).write(
            {
              entity: "pen",
              entityId: penId,
              action: "update",
              after: { rationId, fromDay, untilDay: untilDay ?? null },
            },
            async (tx) => {
              await requirePen(tx, context.farm.id, penId);
              await requireRation(tx, context.farm.id, rationId);
              const was = await heldSpells(tx, context.farm.id, penId);
              const one = {
                id,
                rationId,
                from: rationSpellFrom(fromDay, now),
                until: untilDay ? rationSpellUntil(untilDay, now) : null,
              };
              await writeRationSpells(tx, {
                farmId: context.farm.id,
                penId,
                was,
                spells: spellsOrRefusal(addRationSpell(was, one, now)),
                actorId: context.actor.id,
              });
            }
          );
          return { penId };
        }),

      /** A spell put right, with why: its Ration, its first day or its last. */
      correct: protectedProcedure
        .use(requireRole("owner", "manager"))
        .use(requirePersonalSession())
        .input(
          correctionInput({
            rationId: changeOf(z.string(), z.string()),
            fromDay: changeOf(farmDay, farmDay),
            untilDay: changeOf(farmDay.nullable(), farmDay.nullable()),
          })
        )
        .handler(async ({ context, input }) => {
          const now = context.clock.now();
          const { rationId, fromDay, untilDay } = input.changes;
          const spell = await ourSpell(context, input.id);
          await audited(context).write(
            {
              entity: "pen",
              entityId: spell.penId,
              action: "update",
              reason: input.reason,
              before: saidSpell(spell),
              after: {
                ...saidSpell(spell),
                ...(rationId ? { rationId: rationId.to } : {}),
                ...(fromDay ? { fromDay: fromDay.to } : {}),
                ...(untilDay ? { untilDay: untilDay.to } : {}),
              },
            },
            async (tx) => {
              const was = await heldSpells(tx, context.farm.id, spell.penId);
              const shown = was.find((one) => one.id === input.id);
              const says = shown ? saidSpell(shown) : null;
              if (
                !says ||
                (rationId && rationId.from !== says.rationId) ||
                (fromDay && fromDay.from !== says.fromDay) ||
                (untilDay && untilDay.from !== says.untilDay)
              ) {
                throw changedSince();
              }
              if (rationId) {
                await requireRation(tx, context.farm.id, rationId.to);
              }
              const change = {
                ...(rationId ? { rationId: rationId.to } : {}),
                ...(fromDay ? { from: rationSpellFrom(fromDay.to, now) } : {}),
                ...(untilDay
                  ? {
                      until: untilDay.to
                        ? rationSpellUntil(untilDay.to, now)
                        : null,
                    }
                  : {}),
              };
              await writeRationSpells(tx, {
                farmId: context.farm.id,
                penId: spell.penId,
                was,
                spells: spellsOrRefusal(
                  correctRationSpell(was, input.id, change, now)
                ),
                actorId: context.actor.id,
              });
            }
          );
          return { id: input.id };
        }),

      /** A spell that never was, taken out with why; the trail keeps what it said. */
      remove: protectedProcedure
        .use(requireRole("owner", "manager"))
        .use(requirePersonalSession())
        .input(z.object({ id: z.string(), reason: reasonInput }))
        .handler(async ({ context, input }) => {
          const spell = await ourSpell(context, input.id);
          await audited(context).write(
            {
              entity: "pen",
              entityId: spell.penId,
              action: "update",
              reason: input.reason,
              before: saidSpell(spell),
              after: { rationId: null, fromDay: null, untilDay: null },
            },
            async (tx) => {
              const was = await heldSpells(tx, context.farm.id, spell.penId);
              if (!was.some((one) => one.id === input.id)) {
                throw changedSince();
              }
              await writeRationSpells(tx, {
                farmId: context.farm.id,
                penId: spell.penId,
                was,
                spells: removeRationSpell(was, input.id),
                actorId: context.actor.id,
              });
            }
          );
          return { id: input.id };
        }),
    },

    /**
     * Takes a Ration off the list of what a Pen may be put on. Retired rather than removed: every Feeding it fed still
     * names its Version, and a farm reading March's feed in June reads it by name. Not while a Pen is on it — the Pen
     * would go on being fed from a Ration nobody may choose — so the Pens are put on another first.
     */
    retire: protectedProcedure
      .use(requireRole("owner", "manager"))
      .input(z.object({ id: z.string() }))
      .handler(async ({ context, input }) => {
        const now = context.clock.now();
        const existing = await context.db.query.ration.findFirst({
          where: { id: input.id, farmId: context.farm.id },
          columns: { id: true, nameBn: true, retiredAt: true },
          with: { pens: { columns: { penId: true } } },
        });
        if (!existing) {
          throw new ORPCError("NOT_FOUND", { message: "No such ration" });
        }
        if (existing.pens.length > 0) {
          throw new ORPCError("BAD_REQUEST", {
            message:
              "Pens are still fed on this ration: put them on another first",
            data: { refusal: "ration_in_use" },
          });
        }
        if (existing.retiredAt) {
          return { id: input.id, retiredAt: existing.retiredAt };
        }
        await audited(context).write(
          {
            entity: "ration",
            entityId: input.id,
            action: "update",
            before: { name: existing.nameBn, retiredAt: null },
            after: { name: existing.nameBn, retiredAt: now.toISOString() },
          },
          (tx) =>
            tx
              .update(ration)
              .set({ retiredAt: now })
              .where(
                and(eq(ration.id, input.id), eq(ration.farmId, context.farm.id))
              )
        );
        return { id: input.id, retiredAt: now };
      }),

    /** Puts a retired Ration back on the list a Pen may be put on, as it was when it was retired. */
    restore: protectedProcedure
      .use(requireRole("owner", "manager"))
      .input(z.object({ id: z.string() }))
      .handler(async ({ context, input }) => {
        const existing = await context.db.query.ration.findFirst({
          where: { id: input.id, farmId: context.farm.id },
          columns: { id: true, nameBn: true, retiredAt: true },
        });
        if (!existing) {
          throw new ORPCError("NOT_FOUND", { message: "No such ration" });
        }
        if (!existing.retiredAt) {
          return { id: input.id };
        }
        await audited(context).write(
          {
            entity: "ration",
            entityId: input.id,
            action: "update",
            before: {
              name: existing.nameBn,
              retiredAt: existing.retiredAt.toISOString(),
            },
            after: { name: existing.nameBn, retiredAt: null },
          },
          (tx) =>
            tx
              .update(ration)
              .set({ retiredAt: null })
              .where(
                and(eq(ration.id, input.id), eq(ration.farmId, context.farm.id))
              )
        );
        return { id: input.id };
      }),
  },

  /**
   * The farm's Rations in use that say both who they are for and what they should put on a crossbred bull, lightest
   * first: the ladder a bull climbs as he grows, which a Venture's plan is offered its gains from.
   */
  gainingBands: protectedProcedure
    .use(requireRole("owner", "manager"))
    .handler(
      async ({ context }) => await gainingBandsOf(context.db, context.farm.id)
    ),

  /**
   * What the farm's own fattening animals have put on eating each Ration in use, by kind — crossbred bulls, deshi
   * bulls, bulls with no Breed written, cows and heifers — once five of a kind have a gain: set beside what the Ration
   * is written to give, so the farm's own weigh-ins can put the published figures right. The Owner's and the
   * Manager's, who write the Rations.
   */
  farmGains: protectedProcedure
    .use(requireRole("owner", "manager"))
    .handler(
      async ({ context }) =>
        await farmGainsByRation(context.db, context.farm, context.clock.now())
    ),

  /**
   * What one session calls for in this Pen, with the working shown: the Ration in force, the
   * animals standing there, and how often the Playbook feeds them.
   *
   * `rationAsOf` asks which Ration Version to read — work raised yesterday is fed on
   * yesterday's Ration. The animals are always the animals standing there *now*, because they
   * are who eats: a cow who arrived this morning is fed this evening.
   */
  target: protectedProcedure
    .use(requireRole("owner", "manager", "staff", "vet"))
    .input(
      z.object({ penId: z.string(), rationAsOf: z.coerce.date().optional() })
    )
    .handler(async ({ context, input }) => {
      requirePenInScope(context.scope, input.penId);
      const found = await feedingTargetForPen(
        context.db,
        context.farm.id,
        input.penId,
        input.rationAsOf ?? context.clock.now()
      );
      if (!found) {
        // A Pen on no Ration, or a Playbook that does not feed yet: things the screen says,
        // not zeros it shows.
        return {
          ration: null,
          animals: 0,
          herd: null,
          sessionsPerDay: 0,
          items: [],
        };
      }
      return {
        ration: {
          id: found.rationId,
          versionId: found.rationVersionId,
          name: found.name,
          number: found.number,
        },
        animals: found.animals,
        herd: found.herd,
        sessionsPerDay: found.sessionsPerDay,
        items: found.items,
      };
    }),

  /**
   * What each Pen left in the trough of each Feed Item over the last days, what that feed cost, and where it stands —
   * so a Ration giving more than a Pen eats is seen and cut, and one never leaving a scrap is looked at. Priced, so
   * the Owner's and the Manager's alone, as the farm's money is.
   */
  leftovers: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z
        .object({
          days: z
            .union(LEFTOVER_PERIODS.map((days) => z.literal(days)))
            .default(7),
        })
        .default({ days: 7 })
    )
    .handler(async ({ context, input }) => {
      const until = context.clock.now();
      const since = new Date(until.getTime() - input.days * ONE_DAY_MS);
      return await leftoversOf(context.db, context.farm.id, { since, until });
    }),
};
