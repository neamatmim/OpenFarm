import { uuidv7 } from "@OpenFarm/db/ids";
import { and, desc, eq, isNull, sql } from "@OpenFarm/db/operators";
import { farm as farmTable } from "@OpenFarm/db/schema/farm";
import {
  agreementAmendment,
  investmentAgreement,
  venture as ventureTable,
} from "@OpenFarm/db/schema/venture";
import type { StampKind } from "@OpenFarm/db/schema/venture";
import type { Nominee } from "@OpenFarm/domain";
import { farmDayOf, takesSignatures } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Trail, Tx } from "./audit";
import { farmAsItIs } from "./farm-as-signed";
import { assertTheVenturesSplit } from "./farm-capital-store";
import { lockTheFarm } from "./farm-lock";
import {
  STILL_BOUND,
  countedInvestors,
  nextPayInCode,
  unitsTaken,
} from "./investor-store";
import { nominationBySigning } from "./nominations";
import { answerBySigning } from "./requests-to-join";
import { windowInForceOn } from "./venture-store";

/** What an Investment Agreement is written with, however it came to be agreed — on stamped paper or in the app. */
export interface AgreementToWrite {
  id: string;
  venture: {
    id: string;
    units: number;
    ordinal: number;
    targetWindowStart: string;
    targetWindowEnd: string;
    /** When it was opened: nobody signs for it before that day. */
    createdAt: Date;
  };
  investorId: string;
  units: number;
  investorsPercent: number;
  arbitrator: string;
  /** How its duty was paid, or that it was agreed in the app; the day, the taka and the paper's or the offer's number. */
  stamp: { kind: StampKind; valueMoney: number; on: string; serial: string };
  /** The farm day the Investor signed it: on paper, the day the Owner says, which may be before it is recorded; agreed
   *  in the app, the day the Owner approves it. */
  signedOn: string;
  templateVersionId: string;
  /** The Request to Join it answers; left out, a Request the Investor had live reads signed all the same. */
  requestId?: string;
  /** The Nominees it names, already judged namable on its day. */
  nominees: readonly Nominee[];
  /** The day the Investor put their name to those Nominees, where it was not the day it was stamped: agreed in the app,
   *  the day they agreed — so a মনোনয়নপত্র signed between agreeing and the Owner's approval still outranks it. */
  nominatedOn?: string;
}

/**
 * The day an Agreement says it was signed, held to what a signing day can be: not a day still to come, not before its
 * stamp was bought — the duty is paid before the paper is signed — not before the Venture was opened, and not before
 * the Venture's terms were last amended, since a paper signed before that names the terms the Amendment replaced and
 * every Investor signed the Amendment but this one. Asked behind the Farm's lock, as an Amendment is written behind it.
 */
const assertSignedOn = async (
  tx: Tx,
  farmId: string,
  venture: { id: string; createdAt: Date },
  agreement: Pick<AgreementToWrite, "signedOn" | "stamp">,
  now: Date
) => {
  const { signedOn } = agreement;
  if (signedOn > farmDayOf(now)) {
    throw new ORPCError("BAD_REQUEST", {
      message: "An Agreement cannot be signed on a day still to come",
      data: { refusal: "signed_in_future" },
    });
  }
  if (signedOn < agreement.stamp.on) {
    throw new ORPCError("BAD_REQUEST", {
      message: "An Agreement cannot be signed before its stamp was bought",
      data: { refusal: "signed_before_stamped" },
    });
  }
  if (signedOn < farmDayOf(venture.createdAt)) {
    throw new ORPCError("BAD_REQUEST", {
      message: "An Agreement cannot be signed before its Venture was opened",
      data: { refusal: "signed_before_opened" },
    });
  }
  const [amended] = await tx
    .select({ signedOn: agreementAmendment.signedOn })
    .from(agreementAmendment)
    .innerJoin(
      investmentAgreement,
      eq(investmentAgreement.id, agreementAmendment.agreementId)
    )
    .where(
      and(
        eq(agreementAmendment.farmId, farmId),
        eq(investmentAgreement.ventureId, venture.id)
      )
    )
    .orderBy(desc(agreementAmendment.signedOn))
    .limit(1);
  if (amended && signedOn < amended.signedOn) {
    throw new ORPCError("BAD_REQUEST", {
      message:
        "An Agreement cannot be signed before the Venture's terms were last amended",
      data: { refusal: "signed_before_amended" },
    });
  }
};

/**
 * Writes one Investment Agreement inside a transaction already held, asking first everything signing asks: the Investor
 * not retired, not signed for this Venture already, the Request it answers, the Units left and the Investors the farm
 * may have. Every count is made behind a lock on the Farm row: the Units left, the Investors standing and the
 * Agreements that set the next Pay-in Code are only true until the next signature commits, and a rule that may not be
 * overridden may not be lost to two phones at once either. The Agreement is a Nomination too, for the Nominees it
 * names. Answers with the Pay-in Code it was given.
 *
 * One write for a paper signed and stamped and for an offer agreed in the app and approved: whatever the farm asks of
 * one, it asks of the other.
 */
export const writeAgreement = async (
  tx: Tx,
  trail: Trail,
  farm: { id: string; investorCap: number },
  by: { id: string; now: Date },
  agreement: AgreementToWrite
): Promise<string> => {
  const { venture } = agreement;
  await lockTheFarm(tx, farm.id);
  // Asked behind the lock: buying closing at the same moment must refuse the signature, not let it in after.
  const standing = await tx.query.venture.findFirst({
    where: { id: venture.id, farmId: farm.id },
    columns: { state: true, capitalPaid: true },
  });
  if (!(standing && takesSignatures(standing))) {
    throw new ORPCError("BAD_REQUEST", {
      message:
        "A Venture takes signatures while it is open, or paid by the month while it buys",
      data: { refusal: "venture_wrong_state" },
    });
  }
  await assertSignedOn(tx, farm.id, venture, agreement, by.now);
  const signing = await tx.query.investor.findFirst({
    where: { id: agreement.investorId, farmId: farm.id },
    columns: { retiredAt: true, isFarm: true, kind: true },
  });
  // The Farm's own Units are taken as its own capital, before anybody signs — never signed for as a person's.
  if (signing?.isFarm) {
    throw new ORPCError("BAD_REQUEST", {
      message:
        "The Farm's own Units are taken as its own capital, not signed for",
      data: { refusal: "the_farms_own_units" },
    });
  }
  if (signing?.retiredAt) {
    throw new ORPCError("BAD_REQUEST", {
      message:
        "This Investor is retired; restore them before signing them for a Venture",
      data: { refusal: "investor_retired" },
    });
  }
  // One Agreement per person per Venture, as the unique index insists — said here in words, where the index would only
  // say "duplicate key".
  const already = await tx.query.investmentAgreement.findFirst({
    where: {
      farmId: farm.id,
      ventureId: venture.id,
      investorId: agreement.investorId,
    },
    columns: { id: true },
  });
  if (already) {
    throw new ORPCError("BAD_REQUEST", {
      message: "This Investor has signed for this Venture already",
      data: { refusal: "investor_already_signed" },
    });
  }
  // The Request it answers reads signed in this same transaction, or the signing is refused with it; with none named, a
  // Request they had live reads signed all the same.
  await answerBySigning(
    tx,
    trail,
    farm.id,
    {
      requestId: agreement.requestId,
      ventureId: venture.id,
      investorId: agreement.investorId,
    },
    by.now
  );
  const taken = await unitsTaken(tx, farm.id, venture.id);
  if (taken + agreement.units > venture.units) {
    throw new ORPCError("BAD_REQUEST", {
      message: `Only ${venture.units - taken} Units of this Venture are left`,
      data: { refusal: "venture_units_gone" },
    });
  }
  await assertTheVenturesSplit(
    tx,
    farm.id,
    venture.id,
    agreement.investorsPercent
  );
  const counted = await countedInvestors(tx, farm.id);
  const newcomer = !counted.unitsOf.has(agreement.investorId);
  if (newcomer && counted.standing >= farm.investorCap) {
    throw new ORPCError("BAD_REQUEST", {
      message: `The farm may have ${farm.investorCap} Investors at a time`,
      data: { refusal: "investor_cap_reached" },
    });
  }
  const given = await nextPayInCode(tx, farm.id, venture);
  // As the Amendments the Investors before them signed have left it, not as the Venture opened.
  const window = await windowInForceOn(tx, farm.id, venture, farmDayOf(by.now));
  // The farm as it names itself today, kept with the paper: a copy printed after a rename is headed as the original was.
  const farmAsSigned = await farmAsItIs(tx, farm.id);
  await tx.insert(investmentAgreement).values({
    farmAsSigned,
    id: agreement.id,
    farmId: farm.id,
    ventureId: venture.id,
    investorId: agreement.investorId,
    units: agreement.units,
    investorsPercent: agreement.investorsPercent,
    // The window the Venture means to sell in, as it stands today, written onto this paper.
    targetWindowStart: window.targetWindowStart,
    targetWindowEnd: window.targetWindowEnd,
    arbitrator: agreement.arbitrator,
    stampKind: agreement.stamp.kind,
    stampValueMoney: agreement.stamp.valueMoney,
    stampedOn: agreement.stamp.on,
    stampSerial: agreement.stamp.serial,
    templateVersionId: agreement.templateVersionId,
    payInCode: given,
    requestId: agreement.requestId ?? null,
    signedBy: by.id,
    signedOn: agreement.signedOn,
    createdAt: by.now,
  });
  // The first Investor signs for the Wind-up the Agreement names: from now the farm's Parameter moves no Wind-up of
  // this Venture's.
  await tx
    .update(ventureTable)
    .set({
      windUpDays: sql`(select ${farmTable.windUpDays} from ${farmTable} where ${farmTable.id} = ${farm.id})`,
    })
    .where(
      and(eq(ventureTable.id, venture.id), isNull(ventureTable.windUpDays))
    );
  // An Organization names no Nominee, so its Agreement is no Nomination (ADR 0020).
  if (signing?.kind === "organization") {
    return given;
  }
  await nominationBySigning(tx, trail, {
    farmId: farm.id,
    investorId: agreement.investorId,
    agreementId: agreement.id,
    signedOn: agreement.nominatedOn ?? agreement.signedOn,
    nominees: agreement.nominees,
    recordedBy: by.id,
    now: by.now,
  });
  return given;
};

/** What an Amendment is written with, however it came to be agreed — on a signed paper or in the app. */
export interface AmendmentToWrite {
  ventureId: string;
  /** The one act its rows are written by, so the Venture's Amendment reads as one paper again. */
  amendedId: string;
  /** The day every Investor signed it — or, agreed in the app, the day the Owner approved it. */
  signedOn: string;
  investorsPercent: number;
  targetWindowStart: string;
  targetWindowEnd: string;
  reason: string;
  templateVersionId: string;
}

/**
 * Writes one Amendment against every Agreement on a Venture, inside a transaction already held and behind the Farm
 * lock: one paper, so a Venture is never half amended. Refused once its Settlement is approved — those figures are what
 * everybody was paid on — and with nobody signed. Answers with the Agreements it was written against.
 */
export const writeAmendment = async (
  tx: Tx,
  farmId: string,
  by: { id: string; now: Date },
  amendment: AmendmentToWrite
): Promise<string[]> => {
  await lockTheFarm(tx, farmId);
  const approved = await tx.query.ventureSettlement.findFirst({
    where: { farmId, ventureId: amendment.ventureId },
    columns: { id: true },
  });
  if (approved) {
    throw new ORPCError("BAD_REQUEST", {
      message: "This Venture's Settlement has been approved",
      data: { refusal: "already_approved" },
    });
  }
  const signed = await tx.query.investmentAgreement.findMany({
    where: { farmId, ventureId: amendment.ventureId, ...STILL_BOUND },
    columns: { id: true, stampKind: true },
    orderBy: { createdAt: "asc", id: "asc" },
  });
  // Written against every Agreement, the Farm's own Units included, which move with the rest — but signed by the
  // Investors alone: the Farm signs nothing with itself, so a Venture only it holds Units of has nobody to sign one.
  if (signed.every((one) => one.stampKind === "farm_own")) {
    throw new ORPCError("BAD_REQUEST", {
      message: "Nobody has signed for this Venture yet",
      data: { refusal: "nobody_has_signed" },
    });
  }
  await tx.insert(agreementAmendment).values(
    signed.map((one) => ({
      id: uuidv7(),
      farmId,
      agreementId: one.id,
      amendedId: amendment.amendedId,
      signedOn: amendment.signedOn,
      investorsPercent: amendment.investorsPercent,
      targetWindowStart: amendment.targetWindowStart,
      targetWindowEnd: amendment.targetWindowEnd,
      reason: amendment.reason,
      templateVersionId: amendment.templateVersionId,
      amendedBy: by.id,
      createdAt: by.now,
    }))
  );
  return signed.map((one) => one.id);
};
