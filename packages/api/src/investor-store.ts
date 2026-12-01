import type { StampKind, investor } from "@OpenFarm/db/schema/venture";
import { payInCode } from "@OpenFarm/domain";

import type { Tx } from "./audit";

/** The Ventures whose Investors still count against the cap: everything but settled and called off. */
const STILL_RUNNING = ["open", "buying", "fattening", "selling"] as const;

/** Whether this Farm has written this Investor down already: the same name on the same phone is the same Investor,
 *  however many Ventures they have joined — for an Organization, its name on its Signatory's mobile. */
export const theSamePerson = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  person: { name: string; phone: string }
) => {
  const row = await tx.query.investor.findFirst({
    where: { farmId, name: person.name, phone: person.phone },
    columns: { id: true, retiredAt: true },
  });
  return row ?? null;
};

/** What is written down about an Organization beyond what a person has — its own papers, its authority and its
 *  Signatory (ADR 0020) — or null for a person. */
export const organizationOf = (row: typeof investor.$inferSelect) =>
  row.kind === "organization"
    ? {
        tradeLicense: row.tradeLicense,
        rjscNumber: row.rjscNumber,
        tin: row.tin,
        authority: row.authority ?? "",
        authorityOn: row.authorityOn,
        signatory: {
          name: row.signatoryName ?? "",
          nid: row.signatoryNid,
          role: row.signatoryRole,
        },
      }
    : null;

/** One Investor as the trail records them. Their Nominees are each Nomination's own trail, not theirs. */
export const readInvestor = async (tx: Tx, farmId: string, id: string) => {
  const row = await tx.query.investor.findFirst({ where: { id, farmId } });
  if (!row) {
    return null;
  }
  const said = {
    name: row.name,
    phone: row.phone,
    email: row.email,
    emailConfirmedAt: row.emailConfirmedAt,
    address: row.address,
    nid: row.nid,
    bankAccount: row.bankAccount,
    retiredAt: row.retiredAt,
  };
  // An Organization's own fields side by side with the rest, so the trail reads a change to its TIN or its Signatory's
  // NID field by field rather than as one changed object.
  return row.kind === "organization"
    ? {
        kind: row.kind,
        ...said,
        tradeLicense: row.tradeLicense,
        rjscNumber: row.rjscNumber,
        tin: row.tin,
        authority: row.authority,
        authorityOn: row.authorityOn,
        signatoryName: row.signatoryName,
        signatoryNid: row.signatoryNid,
        signatoryRole: row.signatoryRole,
      }
    : said;
};

/**
 * What a read that counts what a Venture is bound by asks of its Agreements: none rescinded (ADR 0036). A rescinded
 * Agreement is kept for its paper, its refunds and the trail, and counts for nothing — not its Units, its capital, its
 * Monthly Sums, its share or its Investor. A read that answers for the paper itself, or keeps a Pay-in Code unique, does
 * not ask it.
 */
export const STILL_BOUND = { rescindedAt: { isNull: true } } as const;

/**
 * Who is in, and how much of each Venture they hold. Counted across every Venture that is not settled or
 * called off, because the law counts people in a business for gain, not people in one run of it — and the
 * Owner counts among them when her own money is in. The Farm's own Units count nobody: the Farm is the Owner's own
 * business, and she is one of the twenty already.
 */
export const countedInvestors = async (
  tx: Pick<Tx, "query">,
  farmId: string
): Promise<{ standing: number; unitsOf: Map<string, number> }> => {
  const running = await tx.query.venture.findMany({
    where: { farmId, state: { in: [...STILL_RUNNING] } },
    columns: { id: true },
  });
  const ids = running.map((one) => one.id);
  if (ids.length === 0) {
    return { standing: 0, unitsOf: new Map() };
  }
  const signed = await tx.query.investmentAgreement.findMany({
    where: {
      farmId,
      ventureId: { in: ids },
      stampKind: { ne: "farm_own" },
      ...STILL_BOUND,
    },
    columns: { investorId: true, units: true },
  });
  const unitsOf = new Map<string, number>();
  for (const one of signed) {
    unitsOf.set(one.investorId, (unitsOf.get(one.investorId) ?? 0) + one.units);
  }
  return { standing: unitsOf.size, unitsOf };
};

/** What the Farm keeps of the profit: everything the Investors do not take. Worked out from the one
 *  percentage the Agreement stores, so the two halves can never be written down disagreeing. */
export const theFarmsShare = (investorsPercent: number) =>
  100 - investorsPercent;

/**
 * The Pay-in Code the next Agreement signed on this Venture is given: the Venture's place on the farm, then the
 * Agreement's own on the Venture in the order they were signed. Asked behind the Farm lock, as the Units are, and
 * never asked again of an Agreement already holding one: no Agreement is ever undone, so the count only grows.
 */
export const nextPayInCode = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  run: { id: string; ordinal: number }
): Promise<string> => {
  const signed = await tx.query.investmentAgreement.findMany({
    where: { farmId, ventureId: run.id },
    columns: { id: true },
  });
  return payInCode(run.ordinal, signed.length + 1);
};

/** The Units of a Venture that are already spoken for. */
export const unitsTaken = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  ventureId: string
): Promise<number> => {
  const signed = await tx.query.investmentAgreement.findMany({
    where: { farmId, ventureId, ...STILL_BOUND },
    columns: { units: true },
  });
  return signed.reduce((sum, one) => sum + one.units, 0);
};

/**
 * Whether an Agreement's paper is on file as capital needs it: the photograph of its stamped paper kept, or — agreed in
 * the app — no stamped paper to photograph, the paper agreed to kept with the offer it was approved from; or the Farm's
 * own Units, which are no Agreement with anybody and have no paper to keep. The one place this is decided: capital is
 * refused on it, and every list that says whether a paper may take capital reads it.
 */
export const paperOnFile = (
  agreement: { stampKind: StampKind },
  photoKept: boolean
): boolean =>
  agreement.stampKind === "in_app" ||
  agreement.stampKind === "farm_own" ||
  photoKept;

/** One Agreement as the trail records it: what was taken, on what terms, and against what paper. */
export const readAgreement = async (tx: Tx, farmId: string, id: string) => {
  const row = await tx.query.investmentAgreement.findFirst({
    where: { id, farmId },
  });
  if (!row) {
    return null;
  }
  const paper = await tx.query.agreementPaper.findFirst({
    where: { agreementId: id },
    columns: { updatedAt: true },
  });
  return {
    ventureId: row.ventureId,
    investorId: row.investorId,
    units: row.units,
    payInCode: row.payInCode,
    requestId: row.requestId,
    investorsPercent: row.investorsPercent,
    farmPercent: theFarmsShare(row.investorsPercent),
    targetWindow: { start: row.targetWindowStart, end: row.targetWindowEnd },
    arbitrator: row.arbitrator,
    stamp: {
      kind: row.stampKind,
      valueMoney: row.stampValueMoney,
      on: row.stampedOn,
      serial: row.stampSerial,
    },
    paperKeptAt: paper?.updatedAt ?? null,
  };
};
