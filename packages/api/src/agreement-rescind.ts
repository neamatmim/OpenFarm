import { uuidv7 } from "@OpenFarm/db/ids";
import { eq } from "@OpenFarm/db/operators";
import { investmentAgreement } from "@OpenFarm/db/schema/venture";
import { ventureMovement } from "@OpenFarm/db/schema/venture-account";
import { cattleMoneyOf, roundMoney } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import { audited } from "./audit";
import { isTheFarmsOwn } from "./farm-capital-store";
import { readAgreement } from "./investor-store";
import { closePayInNotes } from "./pay-in-notes";
import { actOnVenture } from "./venture-act";
import { readMovement } from "./venture-store";

type Acting = Parameters<typeof audited>[0] & {
  farm: { id: string };
  actor: { id: string };
  clock: { now: () => Date };
};

const refused = (refusal: string, message: string) =>
  new ORPCError("BAD_REQUEST", { message, data: { refusal } });

/**
 * The Owner rescinds one Investor's Agreement on a Venture paid by the month whose Cattle Part is not all in (ADR 0036):
 * every taka it paid goes back — one refund for each capital movement, with the day and the bank reference of the
 * transfer that sent it, as calling a Venture off does — its Units are free to sign again, and it counts for nothing more.
 * Kept, marked rescinded with the day, the Owner and the reason, so its paper and its refunds still say what happened.
 *
 * The signed paper does not provide for this (its M2 says buying waits on every Cattle Part, and M7 that an Agreement
 * stands); the Owner chose to decide it alone, and the app records that they did. Only while the Venture is Open — or,
 * once it buys, one nothing has been paid on (ADR 0037) — never the Farm's own Units, and never one whose Cattle Part is
 * all in.
 */
export const rescindAgreement = async (
  context: Acting,
  input: {
    agreementId: string;
    reason: string;
    refunds: readonly {
      movementId: string;
      movedOn: string;
      reference: string;
    }[];
  }
): Promise<void> => {
  const farmId = context.farm.id;
  const now = context.clock.now();
  const agreement = await context.db.query.investmentAgreement.findFirst({
    where: { id: input.agreementId, farmId },
    columns: { ventureId: true },
  });
  if (!agreement) {
    throw new ORPCError("NOT_FOUND", { message: "No such Agreement" });
  }
  const auditing = audited(context);
  await actOnVenture(context, {
    ventureId: agreement.ventureId,
    from: ["open", "buying"],
    wrongState:
      "An Agreement is rescinded only while its Venture is open, or buying for one that has paid nothing",
    trail: {
      entity: "investment_agreement",
      entityId: input.agreementId,
      action: "update",
      reason: input.reason,
      before: (tx) => readAgreement(tx, farmId, input.agreementId),
      after: (tx) => readAgreement(tx, farmId, input.agreementId),
    },
    apply: async (tx, run) => {
      // Read again behind the lock: a payment or a second rescinding landing meanwhile is counted, not written over.
      const row = await tx.query.investmentAgreement.findFirst({
        where: { id: input.agreementId, farmId },
      });
      if (!row) {
        throw new ORPCError("NOT_FOUND", { message: "No such Agreement" });
      }
      if (row.rescindedAt) {
        throw refused(
          "agreement_rescinded",
          "This Agreement has been rescinded already"
        );
      }
      if (isTheFarmsOwn(row)) {
        throw refused(
          "farm_units_not_rescinded",
          "The Farm's own Units are not rescinded: the Farm owes itself nothing"
        );
      }
      if (run.capitalPaid !== "by_the_month" || run.cattlePartMoney === null) {
        throw refused(
          "venture_not_by_the_month",
          "Only an Agreement on a Venture paid by the month is rescinded for its Cattle Part"
        );
      }
      const movements = await tx.query.ventureMovement.findMany({
        where: {
          farmId,
          agreementId: row.id,
          kind: { in: ["capital_in", "refund"] },
        },
      });
      const backAlready = new Set(
        movements.flatMap((one) =>
          one.kind === "refund" && one.refundsId ? [one.refundsId] : []
        )
      );
      const taken = movements.filter(
        (one) => one.kind === "capital_in" && !backAlready.has(one.id)
      );
      const holds = roundMoney(
        taken.reduce((sum, one) => sum + one.amountMoney, 0)
      );
      // Once it buys, what was paid may already be cattle, with no cash to send back: only one that has paid nothing is
      // rescinded then (ADR 0037). Buying one out who has paid waits on the advisers saying how it is valued.
      if (run.state === "buying" && holds > 0) {
        throw refused(
          "paid_while_buying",
          "Once the Venture is buying, only an Agreement nothing has been paid on is rescinded"
        );
      }
      if (
        cattleMoneyOf(
          holds,
          { ...run, cattlePartMoney: run.cattlePartMoney },
          row.units
        ) >= roundMoney(row.units * run.cattlePartMoney)
      ) {
        throw refused(
          "cattle_part_all_in",
          "This Agreement's Cattle Part is all in: there is nothing unpaid to rescind it for"
        );
      }
      const sendingBack = new Map(
        input.refunds.map((one) => [one.movementId, one] as const)
      );
      const unaccounted = taken.filter((one) => !sendingBack.has(one.id));
      if (unaccounted.length > 0) {
        throw refused(
          "capital_not_sent_back",
          `${unaccounted.length} capital movements have no refund`
        );
      }
      const itsOwn = new Set(taken.map((one) => one.id));
      if (input.refunds.some((one) => !itsOwn.has(one.movementId))) {
        throw refused(
          "refund_not_its_money",
          "A refund names money this Agreement never took"
        );
      }
      const refunds = taken.map((one) => ({
        id: uuidv7(now),
        farmId,
        ventureId: run.id,
        kind: "refund" as const,
        agreementId: row.id,
        amountMoney: one.amountMoney,
        movedOn: sendingBack.get(one.id)?.movedOn ?? "",
        reference: sendingBack.get(one.id)?.reference ?? "",
        refundsId: one.id,
        recordedBy: context.actor.id,
        createdAt: now,
      }));
      if (refunds.length > 0) {
        await tx.insert(ventureMovement).values(refunds);
      }
      await tx
        .update(investmentAgreement)
        .set({
          rescindedAt: now,
          rescindedBy: context.actor.id,
          rescindedReason: input.reason,
        })
        .where(eq(investmentAgreement.id, row.id));
      // A note of money sent against it is waiting for nothing the farm can still record.
      await closePayInNotes(
        tx,
        auditing.recordEvent,
        farmId,
        { agreementId: row.id },
        "nothing_owed",
        now
      );
      // One Audit Event per refund, as calling a Venture off writes them: "where is my money" is a line per transfer.
      for (const one of refunds) {
        // oxlint-disable-next-line no-await-in-loop -- one transaction, one statement at a time
        const after = await readMovement(tx, farmId, one.id);
        // oxlint-disable-next-line no-await-in-loop -- as above
        await auditing.recordEvent(
          tx,
          {
            entity: "venture_movement",
            entityId: one.id,
            action: "create",
            reason: input.reason,
          },
          { after }
        );
      }
    },
  });
};
