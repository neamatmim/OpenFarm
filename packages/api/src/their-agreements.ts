import { sumsStandingOf, takesCapital, unitsHeld } from "@OpenFarm/domain";

import type { Tx } from "./audit";
import { paperOnFile, theFarmsShare } from "./investor-store";
import { paidForBy, termsInForceOn } from "./venture-store";

/** Their Units as the portal counts them: those signed for while the Venture gathers (or was called off gathering),
 *  those paid for once it buys — what the Settlement will divide by, as `hisHolding` counts them on its page. */
const unitsCountedOn = (
  signed: number,
  heldMoney: number,
  run: { state: string; unitPriceMoney: number } | undefined
) =>
  !run || run.state === "open" || run.state === "canceled"
    ? signed
    : unitsHeld(heldMoney, run.unitPriceMoney);

/** Where one paper of a Venture paid by the month stands today, while the Venture still takes capital; null for one
 *  paid before buying, or one that takes no more. */
const monthlyStandingOf = (
  units: number,
  paidMoney: number,
  run: (Parameters<typeof paidForBy>[0] & { state: string }) | undefined,
  today: string,
  signedOn: string
) => {
  if (!run || !takesCapital(run)) {
    return null;
  }
  const { monthly } = paidForBy(run);
  if (!monthly) {
    return null;
  }
  const standing = sumsStandingOf({
    units,
    unitPriceMoney: run.unitPriceMoney,
    monthly,
    paidMoney,
    today,
    signedOn,
  });
  return {
    dueMoney: standing.dueMoney,
    missedMoney: standing.missedMoney,
    next: standing.next,
  };
};

/** One line of an Investor's money, as the Owner reads it on their page: capital that came in or went back on one
 *  of their Agreements, or a payout of what a Settlement owed them. */
export interface TheirMovement {
  id: string;
  agreementId: string;
  ventureId: string;
  kind: "capital_in" | "refund" | "payout";
  amountMoney: number;
  movedOn: string;
  reference: string | null;
}

/** What an approved Settlement owes on one paper, the day it was paid if it has been, and whether they said they
 *  had it; null before a Settlement is approved. */
const settlementOn = (
  share:
    | {
        capitalMoney: number;
        shareMoney: number;
        payoutMoney: number;
        paidMovementId: string | null;
        acknowledgedAt: Date | null;
      }
    | undefined,
  paidBy: Map<string, { movedOn: string }>
) => {
  if (!share) {
    return null;
  }
  const out = share.paidMovementId ? paidBy.get(share.paidMovementId) : null;
  return {
    capitalMoney: share.capitalMoney,
    shareMoney: share.shareMoney,
    payoutMoney: share.payoutMoney,
    paidOn: out?.movedOn ?? null,
    acknowledgedAt: share.acknowledgedAt,
  };
};

/**
 * Everything one Investor signed, read from their side rather than a Venture's: each **Investment Agreement** with
 * its Venture, the terms in force today, the stamp and whether its photo is kept, the capital the Farm holds on it,
 * and what an approved Settlement owes on it and whether it was paid and acknowledged — with every taka of theirs
 * that moved, capital in, back and paid out, the latest first.
 *
 * Narrowed to the one person in every read, as the Investor Statements are: nothing here names anybody else.
 */
export const theirAgreements = async (
  db: Pick<Tx, "query">,
  farmId: string,
  investorId: string,
  today: string
) => {
  const signed = await db.query.investmentAgreement.findMany({
    where: { farmId, investorId },
    orderBy: { createdAt: "desc", id: "desc" },
  });
  if (signed.length === 0) {
    return { agreements: [], movements: [] as TheirMovement[] };
  }
  const agreementIds = signed.map((one) => one.id);
  const [ventures, papers, moved, shares, terms] = await Promise.all([
    db.query.venture.findMany({
      where: { farmId, id: { in: signed.map((one) => one.ventureId) } },
      columns: {
        id: true,
        name: true,
        state: true,
        unitPriceMoney: true,
        capitalPaid: true,
        cattlePartMoney: true,
        monthlySums: true,
        firstSumDueOn: true,
      },
    }),
    db.query.agreementPaper.findMany({
      where: { farmId, agreementId: { in: agreementIds } },
      columns: { agreementId: true },
    }),
    db.query.ventureMovement.findMany({
      where: {
        farmId,
        agreementId: { in: agreementIds },
        kind: { in: ["capital_in", "refund"] },
      },
      columns: {
        id: true,
        agreementId: true,
        ventureId: true,
        kind: true,
        amountMoney: true,
        movedOn: true,
        reference: true,
      },
    }),
    db.query.ventureSettlementShare.findMany({
      where: { farmId, agreementId: { in: agreementIds } },
      columns: {
        agreementId: true,
        capitalMoney: true,
        shareMoney: true,
        payoutMoney: true,
        paidMovementId: true,
        acknowledgedAt: true,
      },
    }),
    Promise.all(signed.map((one) => termsInForceOn(db, farmId, one.id, today))),
  ]);
  // A payout names no Agreement on its movement — the share it settled does — so it is read through the share.
  const paidIds = shares
    .map((one) => one.paidMovementId)
    .filter((id): id is string => id !== null);
  const paid =
    paidIds.length === 0
      ? []
      : await db.query.ventureMovement.findMany({
          where: { farmId, id: { in: paidIds } },
          columns: {
            id: true,
            ventureId: true,
            amountMoney: true,
            movedOn: true,
            reference: true,
          },
        });
  const paidBy = new Map(paid.map((one) => [one.id, one]));
  const ventureOf = new Map(ventures.map((one) => [one.id, one]));
  const kept = new Set(papers.map((one) => one.agreementId));
  const shareOf = new Map(shares.map((one) => [one.agreementId, one]));

  const movements: TheirMovement[] = [];
  const heldOn = new Map<string, number>();
  for (const one of moved) {
    if (one.agreementId === null) {
      continue;
    }
    const kind = one.kind === "refund" ? "refund" : "capital_in";
    const sign = kind === "refund" ? -1 : 1;
    heldOn.set(
      one.agreementId,
      (heldOn.get(one.agreementId) ?? 0) + sign * one.amountMoney
    );
    movements.push({
      id: one.id,
      agreementId: one.agreementId,
      ventureId: one.ventureId,
      kind,
      amountMoney: one.amountMoney,
      movedOn: one.movedOn,
      reference: one.reference,
    });
  }
  for (const share of shares) {
    const out = share.paidMovementId ? paidBy.get(share.paidMovementId) : null;
    if (out) {
      movements.push({
        id: out.id,
        agreementId: share.agreementId,
        ventureId: out.ventureId,
        kind: "payout",
        amountMoney: out.amountMoney,
        movedOn: out.movedOn,
        reference: out.reference,
      });
    }
  }
  // The latest first, and `id` behind the day so two movements on one day read the same way every time.
  movements.sort(
    (a, b) => b.movedOn.localeCompare(a.movedOn) || b.id.localeCompare(a.id)
  );

  // Rescinded, nothing more is asked of it (ADR 0036).
  const standingUnlessRescinded = (one: (typeof signed)[number]) =>
    one.rescindedAt
      ? null
      : monthlyStandingOf(
          one.units,
          heldOn.get(one.id) ?? 0,
          ventureOf.get(one.ventureId),
          today,
          one.signedOn
        );
  const agreements = signed.map((one, index) => {
    const run = ventureOf.get(one.ventureId);
    const inForce = terms[index];
    const investorsPercent = inForce?.investorsPercent ?? one.investorsPercent;
    return {
      id: one.id,
      venture: {
        id: one.ventureId,
        name: run?.name ?? "",
        state: run?.state ?? "open",
        /** Whether it takes capital today: once it does not, what was not paid is not owed (ADR 0018). */
        takesCapital: run ? takesCapital(run) : false,
      },
      units: one.units,
      /** Rescinded by the Owner, its Cattle Part not all in (ADR 0036): what they paid went back, and nothing more is
       *  asked of them. Null while it stands. */
      rescinded: one.rescindedAt ? { at: one.rescindedAt } : null,
      /** The Units the portal counts them by, as their Venture's page does (`hisHolding`): those signed for while it
       *  gathers, those paid for once it buys — what the Settlement will divide by. */
      unitsCounted: unitsCountedOn(one.units, heldOn.get(one.id) ?? 0, run),
      /** What the Units are worth at the Venture's price: the capital this paper promised. */
      promisedMoney: one.units * (run?.unitPriceMoney ?? 0),
      investorsPercent,
      farmPercent: theFarmsShare(investorsPercent),
      targetWindow: {
        start: inForce?.targetWindowStart ?? one.targetWindowStart,
        end: inForce?.targetWindowEnd ?? one.targetWindowEnd,
      },
      amendedOn: inForce?.amendedOn ?? null,
      /** The farm day they signed it, as the Owner recorded it — not the moment it was recorded. */
      signedOn: one.signedOn,
      arbitrator: one.arbitrator,
      stamp: {
        kind: one.stampKind,
        valueMoney: one.stampValueMoney,
        on: one.stampedOn,
        serial: one.stampSerial,
      },
      /** Whether the photograph of its stamped paper is kept. */
      hasPaper: kept.has(one.id),
      /** Whether its paper is on file as capital needs it (`paperOnFile`). */
      paperOnFile: paperOnFile(one, kept.has(one.id)),
      /** Capital the Farm holds on this paper: what came in, less what went back. */
      capitalHeldMoney: heldOn.get(one.id) ?? 0,
      /** Paid by the month and still taking capital: what has fallen due and is not paid, what of it is missed, and
       *  the next sum still to pay — what the portal asks for, never the rest of the price. Null otherwise. */
      monthly: standingUnlessRescinded(one),
      /** What an approved Settlement owes on this paper, and what became of it; null before one is approved. */
      settlement: settlementOn(shareOf.get(one.id), paidBy),
    };
  });
  return { agreements, movements };
};
