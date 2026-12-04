import type { Database } from "@OpenFarm/db";
import { uuidv7 as newId } from "@OpenFarm/db/ids";
import { eq } from "@OpenFarm/db/operators";
import { counterparty } from "@OpenFarm/db/schema/fattening";
import {
  RECEIVABLE_KINDS as KINDS,
  RECEIVABLE_SOURCES,
  receivablePayment,
  receivableWriteOff,
} from "@OpenFarm/db/schema/money";
import { farmDayOf } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { audited } from "../audit";
import { assertTheHand } from "../cash-store";
import { changeByOf } from "../closed-month-store";
import { correct } from "../corrections/correction";
import {
  statedReceivableCorrection,
  statedReceivableCorrectionInput,
} from "../corrections/opening-balance";
import {
  receivablePaymentCorrection,
  receivablePaymentCorrectionInput,
} from "../corrections/receivable-payment";
import {
  writeOffCorrection,
  writeOffCorrectionInput,
} from "../corrections/receivable-write-off";
import { knownAs } from "../counterparty-store";
import { farmDay } from "../farm-clock";
import { protectedProcedure } from "../index";
import { enteredOn } from "../money-by-hand-store";
import {
  amountInput,
  counterpartyInput,
  farmAccountIdInput,
  noteInput,
  paymentMethodInput,
  receiptInput,
  referenceInput,
  sideInput,
} from "../money-inputs";
import { accountSaid, bookingOf, bookMoney } from "../money-store";
import { writeBuyersOwed } from "../opening-balance-store";
import {
  answerForWriteOff,
  assertPaidNoMoreThanOwed,
  bookedUnder,
  receivableOfBuyers,
  assertWrittenOffNoMoreThanOwed,
  lockTheBuyer,
  overdueOfBuyer,
  owingOf,
  owingOnItem,
  readReceivablePayment,
  readWriteOff,
} from "../receivable-store";
import {
  OWNER_ONLY,
  requireOnly,
  requirePersonalSession,
  requireRole,
} from "../roles";
import { saveKeyInput, saveOnce } from "../saved-once";
import { sellOnCredit, soldAs, soldOtherwise } from "../sold-on-credit-store";

/** The most Opening Balances one form takes. */
const OPENING_MOST = 60;

const buyerNameInput = z.string().trim().min(1).max(120);

/** The buyer a name names on this farm, or nobody: found as a Sale finds him, whatever the capitals and however the
 *  keyboard spelled its letters (`knownAs`). */
const buyerNamed = (db: Database, farmId: string, name: string) =>
  knownAs(db, farmId, name);

export const receivablesRouter = {
  /**
   * Every buyer who owes the farm — or has paid it ahead — oldest owing first, with what he took, what he has paid
   * and what each payment cleared. The Owner's and the Manager's, as the Money page is.
   */
  list: protectedProcedure
    .use(requireRole("owner", "manager"))
    .handler(({ context }) => receivableOfBuyers(context.db, context.farm.id)),

  /**
   * What one buyer still owes, for the Sale and the Dispatch sheets to say as his name is typed. Nothing for a name the
   * farm has never sold to.
   */
  ofBuyer: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(z.object({ name: buyerNameInput }))
    .handler(async ({ context, input }) => {
      const known = await buyerNamed(context.db, context.farm.id, input.name);
      if (!known) {
        return null;
      }
      const [his] = await receivableOfBuyers(context.db, context.farm.id, {
        counterpartyId: known.id,
      });
      if (!his) {
        return null;
      }
      // And whether any of it is past its day, which the sheets say more loudly.
      const overdue = overdueOfBuyer(
        his,
        farmDayOf(context.clock.now()),
        context.farm.receivableDays
      );
      return { ...his, overdueSince: overdue?.overdueSince ?? null };
    }),

  /**
   * A buyer paying towards his Receivable: one handover of money, for his milk or his cattle, and one Money Event on the day
   * it came, under that one's Category. It clears his oldest Receivable first. More than he owes is taken only with a note.
   */
  pay: protectedProcedure
    .use(requireRole("owner", "manager"))
    .use(requirePersonalSession())
    .input(
      z.object({
        key: saveKeyInput,
        buyer: buyerNameInput,
        kind: z.enum(KINDS),
        /** What else it was for, where it was neither cattle nor milk. */
        categoryId: z.string().optional(),
        amountMoney: amountInput,
        paidOn: farmDay,
        paymentMethod: paymentMethodInput,
        /** Which Farm Account mobile money or bank money went into or came out of. */
        farmAccountId: farmAccountIdInput,
        /** Its transaction ID, or the check's or slip's number. */
        reference: referenceInput,
        note: noteInput.optional(),
        /** Whose hand took the cash, where it was not the writer's: the Owner writing up what the Manager was handed. */
        heldBy: z.string().optional(),
      })
    )
    .handler(async ({ context, input: { key, ...input } }) => {
      const now = context.clock.now();
      const occurredAt = enteredOn(input.paidOn, now);
      const known = await buyerNamed(context.db, context.farm.id, input.buyer);
      if (!known) {
        throw new ORPCError("NOT_FOUND", {
          message: "The farm has never sold to anybody by that name",
          data: { refusal: "no_such_buyer" },
        });
      }
      const what = await soldAs(context.db, context.farm.id, input);
      const id = newId(now);
      return await saveOnce(
        context,
        { key, entity: "receivable_payment", id, said: input },
        (claim) =>
          audited(context).write(
            {
              entity: "receivable_payment",
              reachesMoney: true,
              entityId: id,
              action: "create",
              after: (tx) => readReceivablePayment(tx, id),
            },
            async (tx) => {
              await claim(tx);
              // Held while his Receivable is read, so two phones taking his money at once each see the other's.
              await lockTheBuyer(tx, known.id);
              assertPaidNoMoreThanOwed({
                amountMoney: input.amountMoney,
                owingMoney: await owingOf(tx, context.farm.id, known.id, what),
                note: input.note ?? null,
              });
              await tx.insert(receivablePayment).values({
                id,
                farmId: context.farm.id,
                counterpartyId: known.id,
                ...what,
                amountMoney: input.amountMoney,
                paidOn: input.paidOn,
                note: input.note ?? null,
                recordedBy: context.actor.id,
                recordedByRole: context.roleUsed,
                recordedAt: now,
              });
              await bookMoney(
                tx,
                bookingOf(
                  context,
                  context.roleUsed,
                  now,
                  accountSaid(["receivable_payment"], input)
                ),
                {
                  source: "receivable_payment",
                  sourceId: id,
                  amountMoney: input.amountMoney,
                  occurredAt,
                  counterpartyId: known.id,
                  paymentMethod: input.paymentMethod,
                  ...(input.heldBy === undefined
                    ? {}
                    : {
                        heldBy: await assertTheHand(
                          tx,
                          context.farm.id,
                          { id: context.actor.id, roles: context.roles },
                          input.heldBy
                        ),
                      }),
                  ...bookedUnder(what),
                }
              );
            }
          )
      );
    }),

  /**
   * The Owner writing off Receivable that will not be paid: so much of one Sale's or Dispatch's, with a reason. What the
   * animal or the milk fetched is then its price less it, and the buyer carries the mark. The Owner's alone.
   */
  writeOff: protectedProcedure
    .use(requireOnly("owner", OWNER_ONLY))
    .use(requirePersonalSession())
    .input(
      z.object({
        source: z.enum(RECEIVABLE_SOURCES),
        id: z.string(),
        amountMoney: amountInput,
        why: noteInput,
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const id = newId(now);
      await audited(context).write(
        {
          entity: "receivable_write_off",
          reachesMoney: true,
          entityId: id,
          action: "create",
          after: (tx) => readWriteOff(tx, id),
        },
        async (tx) => {
          const standing = await owingOnItem(
            tx,
            context.farm.id,
            input.source,
            input.id
          );
          if (!standing) {
            throw new ORPCError("NOT_FOUND", {
              message: "Nothing was ever owed on that",
              data: { refusal: "nothing_owed_on_it" },
            });
          }
          // Held while what is owing is read, as a payment is — and read again behind it: what was owing a moment ago
          // may have been paid or written off by another phone since.
          await lockTheBuyer(tx, standing.counterpartyId);
          const owingNow = await owingOnItem(
            tx,
            context.farm.id,
            input.source,
            input.id
          );
          assertWrittenOffNoMoreThanOwed(
            input.amountMoney,
            owingNow?.owingMoney ?? 0
          );
          await answerForWriteOff(tx, changeByOf(context, now), {
            id,
            source: input.source,
            sourceId: input.id,
            counterpartyId: standing.counterpartyId,
            amountMoney: input.amountMoney,
          });
          await tx.insert(receivableWriteOff).values({
            id,
            farmId: context.farm.id,
            source: input.source,
            sourceId: input.id,
            counterpartyId: standing.counterpartyId,
            amountMoney: input.amountMoney,
            reason: input.why,
            writtenOn: farmDayOf(now),
            recordedBy: context.actor.id,
            recordedAt: now,
          });
        }
      );
      return { id };
    }),

  /**
   * What buyers already owed the farm when its books here began, as the Owner's paper says it: each in his Receivable as
   * a Sale left owing is, with no Sale behind it and no money moved. The Owner's alone; all of the form or none of it.
   */
  writeOpening: protectedProcedure
    .use(requireOnly("owner", OWNER_ONLY))
    .use(requirePersonalSession())
    .input(
      z.object({
        key: saveKeyInput,
        rows: z
          .array(
            counterpartyInput.extend({
              kind: z.enum(KINDS),
              /** What else it was, where it was neither cattle nor milk. */
              categoryId: z.string().optional(),
              amountMoney: amountInput.multipleOf(0.01),
              owedOn: farmDay,
              promisedBy: farmDay.optional(),
              note: noteInput.optional(),
            })
          )
          .min(1)
          .max(OPENING_MOST),
      })
    )
    .handler(({ context, input }) =>
      writeBuyersOwed(context, { key: input.key, rows: input.rows })
    ),

  /**
   * Anything but cattle and milk sold on credit — manure, empty sacks, whatever else the farm has a Category of money coming
   * in for: what he paid there and then is money that day, and the rest stands in his Receivable under that Category. The
   * Manager's or the Owner's, as money entered by hand is.
   */
  sellOnCredit: protectedProcedure
    .use(requireRole("owner", "manager"))
    .use(requirePersonalSession())
    .input(
      z.object({
        key: saveKeyInput,
        buyer: counterpartyInput,
        categoryId: z.string(),
        worthMoney: amountInput.multipleOf(0.01),
        paidNowMoney: z.number().min(0).max(100_000_000).multipleOf(0.01),
        soldOn: farmDay,
        promisedBy: farmDay.optional(),
        paymentMethod: paymentMethodInput,
        farmAccountId: farmAccountIdInput,
        reference: referenceInput,
        heldBy: z.string().optional(),
        side: sideInput.optional(),
        cropId: z.string().optional(),
        note: noteInput.optional(),
        /** Of what was paid there and then. */
        receipt: receiptInput.optional(),
      })
    )
    .handler(({ context, input: { key, ...input } }) =>
      sellOnCredit(context, { key, ...input })
    ),

  /** What else a buyer may owe for, by name: the Categories of money coming in that no record books. */
  soldOtherwise: protectedProcedure
    .use(requireRole("owner", "manager"))
    .handler(({ context }) => soldOtherwise(context.db, context.farm.id)),

  /** What a buyer owes by the farm's own word put right, or taken off: the Owner's, and the Manager's in their window for
   *  what they sold. */
  correctStated: protectedProcedure
    .use(requireRole(...statedReceivableCorrection.roles))
    .input(statedReceivableCorrectionInput)
    .handler(({ context, input }) =>
      correct(context, statedReceivableCorrection, input)
    ),

  /** A Write-off put right, or taken back by setting it to nothing. The Owner's alone. */
  correctWriteOff: protectedProcedure
    .use(requireOnly("owner", OWNER_ONLY))
    .input(writeOffCorrectionInput)
    .handler(({ context, input }) =>
      correct(context, writeOffCorrection, input)
    ),

  /**
   * A Receivable Payment put right: how much, the day, how it was paid, the note. A Correction like any other — a reason,
   * the Role's Correction Window, the trail holding what it said — and its Money Event with it.
   */
  correctPayment: protectedProcedure
    .use(requireRole(...receivablePaymentCorrection.roles))
    .input(receivablePaymentCorrectionInput)
    .handler(({ context, input }) =>
      correct(context, receivablePaymentCorrection, input)
    ),

  /**
   * A buyer's phone put right: the number the overdue list gives the Manager to ring. A later Sale never overwrites the one
   * the farm has, so a number that changed is changed here — by the Owner or the Manager, with why, the old number kept on
   * the trail (the Owner, 2026-10-07).
   */
  setPhone: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z.object({
        counterpartyId: z.string().min(1),
        phone: z.string().trim().min(3).max(40),
        reason: z.string().trim().min(1).max(300),
      })
    )
    .handler(async ({ context, input }) => {
      const his = await context.db.query.counterparty.findFirst({
        where: { id: input.counterpartyId, farmId: context.farm.id },
        columns: { id: true, phone: true },
      });
      if (!his) {
        throw new ORPCError("NOT_FOUND", { message: "No such buyer" });
      }
      await audited(context).write(
        {
          entity: "receivable",
          entityId: his.id,
          action: "update",
          reason: input.reason,
          before: () => Promise.resolve({ phone: his.phone }),
          after: () => Promise.resolve({ phone: input.phone }),
        },
        async (tx) => {
          await tx
            .update(counterparty)
            .set({ phone: input.phone })
            .where(eq(counterparty.id, his.id));
        }
      );
      return { phone: input.phone };
    }),
};
