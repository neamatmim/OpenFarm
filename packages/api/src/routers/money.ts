import { uuidv7 as newId } from "@OpenFarm/db/ids";
import { moneyEvent, vetFee, vetFeeAnimal } from "@OpenFarm/db/schema/money";
import { startOfFarmDay, tagNumberAsWritten } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import type { Tx } from "../audit";
import { audited } from "../audit";
import { changeByOf } from "../closed-month-store";
import { correct } from "../corrections/correction";
import {
  vetFeeCorrection,
  vetFeeCorrectionInput,
} from "../corrections/vet-fee";
import { counterpartyNamed } from "../counterparty-store";
import { farmDay } from "../farm-clock";
import { requireAnimal, tagsOfHerRecords } from "../herd-store";
import { protectedProcedure } from "../index";
import { chargedToOf } from "../money-by-hand-store";
import {
  amountInput,
  farmAccountIdInput,
  paymentMethodInput,
  referenceInput,
} from "../money-inputs";
import {
  categoriesIn,
  narrowedTo,
  registerFilterInput,
  waitingForTheOwner,
} from "../money-register";
import {
  THE_FARMS_PURSE,
  venturesTotalsOf,
  accountSaid,
  approveMoney,
  bookMoney,
  bookingOf,
  moneyTotalsOf,
  settleMoneyNotices,
  termsOf,
} from "../money-store";
import { olderThan, olderThanInput } from "../older-rows";
import { requirePasswordGiven } from "../password-again";
import { periodInput, periodOf } from "../period";
import {
  OWNER_ONLY,
  forbidden,
  requireOnly,
  requirePersonalSession,
  requireRole,
} from "../roles";
import { moneyEntryProcedures } from "./money-entries";

/** As much of a period as one screen reads; a busy period says there is more rather than dropping
 *  it quietly, and the accountant's export is where all of it goes. */
const LISTED = 500;

/** The Money Event as the trail records it either side of the Owner's approval. */
const readMoney = async (tx: Tx, id: string) =>
  (await tx.query.moneyEvent.findFirst({
    where: { id },
    columns: {
      amountMoney: true,
      approval: true,
      approvedBy: true,
      approvedAt: true,
    },
  })) ?? null;

/** The Vet's fee as the trail records it. */
const readFee = async (tx: Tx, id: string) =>
  (await tx.query.vetFee.findFirst({
    where: { id },
    with: { animals: { columns: { animalId: true } } },
  })) ?? null;

/** Refused: the money is not waiting for approval — approved already, or never over the threshold. */
const notWaiting = () =>
  new ORPCError("BAD_REQUEST", {
    message: "That money is not waiting for approval",
    data: { refusal: "not_awaiting_approval" },
  });

const VET_ONLY = {
  message: "A visit fee is the Vet's own to enter",
  reason: "vet_only",
} as const;

export const moneyRouter = {
  ...moneyEntryProcedures,

  /**
   * The farm's Money Events in a period, newest first: how much, which way, under what Category, with
   * whom, how it was paid, the record it came from, and where it stands with the Owner.
   *
   * The Owner's and the Manager's, from their own phones (roles matrix: Money Events — Owner R, Manager
   * C R U). Barn Staff never see money, and the Vet sees only their own fees.
   *
   * A Venture's own money is the Owner's alone, like every other Venture surface, so asking for one by
   * name is refused for anybody else — the Manager keeps the farm's register, not the Investors' money.
   */
  list: protectedProcedure
    .use(requireRole("owner", "manager"))
    .use(requirePersonalSession())
    .input(
      z.object({
        ...periodInput,
        /** Whose money to read. Left out, the Farm's own. */
        ventureId: z.string().optional(),
        /** Every purse at once, each entry saying whose (the Owner, 2026-12-08): the Farm's own totals, and each
         *  Venture's told apart beside them, never added. */
        allPurses: z.boolean().optional(),
        ...registerFilterInput,
        /** The last entry read: the part older than it. */
        before: olderThanInput,
      })
    )
    .handler(async ({ context, input }) => {
      const { from, until } = periodOf(input);
      const narrow = narrowedTo(input);
      if (
        (input.ventureId !== undefined || input.allPurses === true) &&
        !context.roles.some((role) => role === "owner")
      ) {
        throw forbidden(OWNER_ONLY);
      }
      const rows = await context.db.query.moneyEvent.findMany({
        where: {
          farmId: context.farm.id,
          // Whose money: the Farm's own unless a Venture is asked for by name, or every purse at once — each entry then
          // saying whose, and the totals kept apart below, because a figure that mixed them would be nobody's.
          ...(input.allPurses
            ? {}
            : {
                purseVentureId:
                  input.ventureId === undefined
                    ? THE_FARMS_PURSE
                    : input.ventureId,
              }),
          occurredAt: { gte: from, lt: until },
          ...olderThan("occurredAt", input.before),
          RAW: narrow,
        },
        with: {
          category: {
            columns: {
              key: true,
              nameBn: true,
              nameEn: true,
              chargedToAnimals: true,
            },
          },
          counterparty: { columns: { name: true } },
          approver: { columns: { name: true } },
          receipt: { columns: { moneyEventId: true } },
          purse: { columns: { name: true } },
          chargedVenture: { columns: { name: true } },
          holder: { columns: { name: true } },
        },
        orderBy: { occurredAt: "desc", id: "desc" },
        limit: LISTED + 1,
      });
      const listed = rows.slice(0, LISTED);
      // The Animal an entry was for, where it was booked from her Intake, her Sale or an Internal Sale of
      // her — so the register names her and leads to her page.
      const idsFrom = (...sources: string[]) =>
        listed.flatMap((row) =>
          sources.includes(row.source) ? [row.sourceId] : []
        );
      const tagOf = await tagsOfHerRecords(context.db, context.farm.id, {
        intakeIds: idsFrom("intake"),
        saleIds: idsFrom("sale"),
        internalSaleIds: idsFrom("internal_sale_in", "internal_sale_out"),
      });
      // The Farm Account mobile money or bank money named, by its name: what the register reads beside the transaction ID.
      const accountIds = [
        ...new Set(listed.flatMap((row) => row.farmAccountId ?? [])),
      ];
      const accounts =
        accountIds.length === 0
          ? []
          : await context.db.query.farmAccount.findMany({
              where: { farmId: context.farm.id, id: { in: accountIds } },
              columns: { id: true, name: true },
            });
      const accountName = new Map(accounts.map((one) => [one.id, one.name]));
      // The Venture an entry moved money with, where it came from one of that Venture's movements and names nobody else —
      // an Advance it sent, the month it paid back, what was taken of the Advance (the Owner, 2026-12-08): the register
      // says whose, rather than nobody.
      const withNobody = listed.flatMap((row) =>
        row.counterpartyId === null ? [row.sourceId] : []
      );
      const movements =
        withNobody.length === 0
          ? []
          : await context.db.query.ventureMovement.findMany({
              where: { farmId: context.farm.id, id: { in: withNobody } },
              columns: { id: true, ventureId: true },
              with: { venture: { columns: { name: true } } },
            });
      const ventureOf = new Map(
        movements.map((one) => [
          one.id,
          { id: one.ventureId, name: one.venture.name },
        ])
      );
      const events = listed.map((row) => ({
        id: row.id,
        occurredAt: row.occurredAt,
        direction: row.direction,
        amountMoney: row.amountMoney,
        categoryKey: row.category.key,
        categoryBn: row.category.nameBn,
        categoryEn: row.category.nameEn,
        counterpartyName: row.counterparty?.name ?? null,
        paymentMethod: row.paymentMethod,
        source: row.source,
        sourceId: row.sourceId,
        /** The Animal it was for, where it came from one of her records. */
        tagNumber: tagOf.get(row.sourceId) ?? null,
        approval: row.approval,
        /** The terms the Owner reads, which her approval names; corrected under her since, it is refused. */
        termsRead: termsOf(row),
        approvedByName: row.approver?.name ?? null,
        approvedAt: row.approvedAt,
        note: row.note,
        wageMonth: row.wageMonth,
        side: row.side,
        /** Whether its Category is charged to the animals of its Side: what makes it a Herd Cost, with a Side. */
        chargedToAnimals: row.category.chargedToAnimals,
        /** Whose animals of the Side alone it is charged to: the Farm's own (`ventureId` null), one Venture's, or nothing
         *  for every owner's. */
        chargedTo: chargedToOf(row),
        /** The Venture it is charged to, by name. */
        chargedVentureName: row.chargedVenture?.name ?? null,
        /** The Venture it moved money with, where it came from one of that Venture's movements and names nobody else. */
        withVenture: ventureOf.get(row.sourceId) ?? null,
        /** Whose money it was, where it was not the Farm's. */
        purse: row.purse
          ? { id: row.purseVentureId, name: row.purse.name }
          : null,
        hasReceipt: row.receipt !== null,
        /** Whose hand its cash went into or came out of; nothing for mobile money, the bank, or one booked before hands
         *  were named. */
        holderName: row.holder?.name ?? null,
        /** The Farm Account mobile money or bank money went into or came out of, and its transaction ID or reference. */
        farmAccountId: row.farmAccountId,
        farmAccountName: row.farmAccountId
          ? (accountName.get(row.farmAccountId) ?? null)
          : null,
        reference: row.reference,
      }));
      // Told from every entry the list is narrowed to, not from the rows above: what the screens' totals read.
      // Every purse at once still totals the Farm's own: each Venture's comes apart beside it.
      const whose = {
        ventureId: input.allPurses ? undefined : input.ventureId,
        from,
        until,
      };
      const [totals, categories, waiting, ventures] = await Promise.all([
        moneyTotalsOf(context.db, context.farm.id, {
          ...whose,
          narrowed: narrow(moneyEvent),
        }),
        categoriesIn(context.db, context.farm.id, whose),
        waitingForTheOwner(context.db, context.farm.id, whose.ventureId),
        input.allPurses
          ? venturesTotalsOf(context.db, context.farm.id, {
              from,
              until,
              narrowed: narrow(moneyEvent),
            })
          : [],
      ]);
      return {
        events,
        more: rows.length > LISTED,
        totals,
        /** Each Venture's money in the period, told apart, where every purse was asked for. */
        venturesApart: ventures,
        categories,
        waiting,
      };
    }),

  /**
   * The Owner approves a Money Event over the Approval Threshold. The Owner's alone, and recorded with
   * the amount approved; the record that made it went ahead long before.
   *
   * An approval is of its terms, so the Owner names the amount they read and — from a screen that has it — the terms
   * whole: what it comes to, under which Category, to whom and in whose purse. One corrected while they were reading it
   * is refused rather than approved unseen, and so is one somebody else approved first.
   */
  approve: protectedProcedure
    .use(requireOnly("owner", OWNER_ONLY))
    .use(requirePersonalSession())
    .use(requirePasswordGiven())
    .input(
      z.object({
        id: z.string(),
        amountMoney: amountInput,
        /** The terms read, as the row gave them; a screen kept from before it did sends only the amount. */
        termsRead: z.string().optional(),
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const waiting = await context.db.query.moneyEvent.findFirst({
        where: { id: input.id, farmId: context.farm.id },
        columns: {
          id: true,
          approval: true,
          amountMoney: true,
          categoryId: true,
          counterpartyId: true,
          purseVentureId: true,
        },
      });
      if (!waiting) {
        throw new ORPCError("NOT_FOUND", { message: "No such money entry" });
      }
      if (waiting.approval !== "awaiting") {
        throw notWaiting();
      }
      if (waiting.amountMoney !== input.amountMoney) {
        throw new ORPCError("BAD_REQUEST", {
          message: "The amount has been corrected since it was read",
          data: {
            refusal: "amount_changed",
            amountMoney: waiting.amountMoney,
          },
        });
      }
      if (
        input.termsRead !== undefined &&
        input.termsRead !== termsOf(waiting)
      ) {
        throw new ORPCError("BAD_REQUEST", {
          message: "It has been corrected since it was read",
          data: { refusal: "terms_changed" },
        });
      }
      await audited(context).write(
        {
          entity: "money_event",
          entityId: waiting.id,
          action: "update",
          before: (tx) => readMoney(tx, waiting.id),
          after: (tx) => readMoney(tx, waiting.id),
        },
        async (tx) => {
          // Only while it still waits at the amount read: a correction or another approval landing
          // between the read and this write changes nothing, and nothing is recorded.
          const approved = await approveMoney(tx, changeByOf(context, now), {
            id: waiting.id,
            amountMoney: input.amountMoney,
          });
          if (!approved) {
            throw notWaiting();
          }
          await settleMoneyNotices(tx, context.farm.id, waiting.id, now);
        }
      );
      return { id: waiting.id };
    }),

  /**
   * The Vet's own fee for a visit: how much, the day, and the animals seen when the Vet names them. It
   * becomes a Money Event paid to the Vet. The Vet's alone, from their own phone.
   */
  vetFee: protectedProcedure
    .use(requireOnly("vet", VET_ONLY))
    .use(requirePersonalSession())
    .input(
      z.object({
        amountMoney: amountInput,
        visitedOn: farmDay,
        animalTags: z
          .array(z.string().trim().min(1).max(32))
          .max(100)
          .default([]),
        note: z.string().trim().min(1).max(300).optional(),
        paymentMethod: paymentMethodInput,
        /** Which Farm Account mobile money or bank money went into or came out of. */
        farmAccountId: farmAccountIdInput,
        /** Its transaction ID, or the check's or slip's number. */
        reference: referenceInput,
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const visitedOn = startOfFarmDay(input.visitedOn);
      if (visitedOn > now) {
        throw new ORPCError("BAD_REQUEST", {
          message: "A visit cannot have been on a day that has not come yet",
          data: { refusal: "visited_in_the_future" },
        });
      }
      const seen = await Promise.all(
        [
          ...new Set(input.animalTags.map((tag) => tagNumberAsWritten(tag))),
        ].map((tag) => requireAnimal(context.db, context.farm.id, tag))
      );
      const id = newId(now);
      await audited(context).write(
        {
          entity: "vet_fee",
          reachesMoney: true,
          entityId: id,
          action: "create",
          after: (tx) => readFee(tx, id),
        },
        async (tx) => {
          await tx.insert(vetFee).values({
            id,
            farmId: context.farm.id,
            vetId: context.actor.id,
            amountMoney: input.amountMoney,
            visitedOn,
            note: input.note ?? null,
            recordedAt: now,
          });
          if (seen.length > 0) {
            await tx
              .insert(vetFeeAnimal)
              .values(
                seen.map((animal) => ({ vetFeeId: id, animalId: animal.id }))
              );
          }
          await bookMoney(
            tx,
            bookingOf(context, "vet", now, accountSaid(["vet_fee"], input)),
            {
              source: "vet_fee",
              sourceId: id,
              amountMoney: input.amountMoney,
              occurredAt: visitedOn,
              counterpartyId: await counterpartyNamed(
                tx,
                context.farm.id,
                { name: context.actor.name },
                now
              ),
              paymentMethod: input.paymentMethod,
            }
          );
        }
      );
      return { id };
    }),

  /** A Vet Fee put right, or voided: by the Vet who charged it within the Vet's window, by the Owner at any time
   *  (`vetFeeCorrection`). */
  correctVetFee: protectedProcedure
    .use(requireRole(...vetFeeCorrection.roles))
    .use(requirePersonalSession())
    .input(vetFeeCorrectionInput)
    .handler(async ({ context, input }) => {
      await correct(context, vetFeeCorrection, input);
      return { id: input.id };
    }),

  /** The Vet's own fees, newest first — the only money the Vet sees. */
  mine: protectedProcedure
    .use(requireOnly("vet", VET_ONLY))
    .handler(async ({ context }) => {
      const rows = await context.db.query.vetFee.findMany({
        where: { farmId: context.farm.id, vetId: context.actor.id },
        with: {
          animals: {
            with: { animal: { columns: { tagNumber: true } } },
          },
        },
        orderBy: { visitedOn: "desc", id: "desc" },
        limit: 100,
      });
      return rows.map((row) => ({
        id: row.id,
        amountMoney: row.amountMoney,
        visitedOn: row.visitedOn,
        note: row.note,
        tagNumbers: row.animals.map((one) => one.animal.tagNumber).toSorted(),
      }));
    }),
};
