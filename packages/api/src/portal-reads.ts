import { and, eq } from "@OpenFarm/db/operators";
import { investorAccess } from "@OpenFarm/db/schema/venture";
import {
  FIELDS_OF,
  factsMissing,
  farmDayOf,
  isExitState,
  maskedDigits,
  monthlyPaymentAllocationOf,
  readingOf,
} from "@OpenFarm/domain";
import type { PaperNominee, TemplateContent } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Context } from "./context";
import { farmsOwnValues } from "./data-keepers";
import { farmUnitsOf } from "./farm-capital-store";
import { howToPay } from "./how-to-pay";
import { maskedEmail } from "./investor-email";
import type { PaperMaking } from "./investor-papers";
import {
  joiningLetterFor,
  progressStatementFor,
  settlementStatementFor,
} from "./investor-papers";
import {
  hisHolding,
  hisStanding,
  theVentureOf,
  theirSpend,
} from "./investor-statement-store";
import { signedInOn } from "./membership";
import { nominationInForce, paperNominees } from "./nomination-store";
import { theirPayInNotes, whatANoteMaySay } from "./pay-in-notes";
import { consentInForce } from "./portal-consent";
import { ownerNameOf, requireTheirs } from "./portal-store";
import { hisProjection, projectionOf } from "./projection-store";
import { theirRequests } from "./requests-to-join";
import { agreementReturnOnCapital } from "./returns-store";
import { wordingInForce } from "./template-store";
import { theirAgreements } from "./their-agreements";
import { theirProgress } from "./venture-herd-store";
import { openVenturesFor } from "./venture-showing";
import { paidForBy } from "./venture-store";

// What one Investor reads in the portal, page by page. Asked for by the Investor from their own sign-in, or by the
// Owner's Portal Preview for them: the answer is the same either way, so each page is read here once, and nothing here
// marks anything read — that is the Investor's own door's business.

/** Whose portal is being read, on which farm, and when. */
export interface PortalReader {
  db: Context["db"];
  clock: Context["clock"];
  farm: NonNullable<Context["farm"]>;
  investor: { id: string; name: string; phone: string };
  /** The Owner reading it in the Portal Preview, who is shown what Investors will be before they are. */
  previewing?: boolean;
  /** How the farm sends email, for whether an email can be confirmed at all. */
  email?: { sends: boolean };
}

/** Whether this reader is shown Projections: every Investor once the Owner turns them on, and the Owner in the
 *  Preview either way (ADR 0010). */
const showsProjections = (reader: PortalReader) =>
  reader.previewing === true || reader.farm.investorProjections;

/** Whether this reader is shown a settled Venture's Return on Capital: every Investor once the Owner turns it on,
 *  and the Owner in the Preview either way (ADR 0012). */
const showsReturns = (reader: PortalReader) =>
  reader.previewing === true || reader.farm.investorReturns;

/** Whom an Investor calls about any of it: the farm, by name, phone and address. What the portal's account page shows
 *  and the Welcome Letter prints, from here alone, so the two cannot give different numbers. */
export const farmToCall = (farm: PortalReader["farm"]) => ({
  name: farm.name,
  phone: farm.phone,
  address: farm.address,
});

const hidden = (number: string | null) =>
  number ? maskedDigits(number) : null;

/** A Nominee as the portal shows them: their NID or birth registration, and their Receiver's NID, all but the last
 *  digits hidden. */
const numbersHidden = (one: PaperNominee): PaperNominee => ({
  ...one,
  nid: hidden(one.nid),
  birthRegistration: hidden(one.birthRegistration),
  receiver: one.receiver
    ? { ...one.receiver, nid: hidden(one.receiver.nid) }
    : null,
});

/** An email as its owner is shown it back: most of its name hidden, and whether they confirmed it. */
const emailShown = (
  theirs: { email: string | null; emailConfirmedAt: Date | null } | undefined
) =>
  theirs?.email
    ? {
        shown: maskedEmail(theirs.email),
        confirmed: theirs.emailConfirmedAt !== null,
      }
    : null;

/**
 * Who the portal is for, which farm's and how to reach it, and their own record as the farm holds it — the NID and
 * the bank account with all but their last digits hidden, enough to know them by on a screen somebody may be looking
 * over. For an Organization, its record, read by its Signatory. They are put right by the Owner, not in the portal; their Nominees change only by a paper they sign.
 */
export const theirRecord = async ({
  db,
  clock,
  farm,
  investor,
  email,
}: PortalReader) => {
  const [theirs, inForce, consent] = await Promise.all([
    db.query.investor.findFirst({
      where: { id: investor.id, farmId: farm.id },
    }),
    nominationInForce(db, farm.id, investor.id),
    consentInForce(db, farm.id, investor.id),
  ]);
  return {
    investorId: investor.id,
    name: investor.name,
    farm: farmToCall(farm),
    record: {
      phone: theirs?.phone ?? investor.phone,
      /** Their email with most of its name hidden, and whether they confirmed it here (ADR 0022); null with none. */
      email: emailShown(theirs),
      /** Whether the farm sends email at all, so an email can be confirmed. */
      farmSendsEmail: email?.sends ?? false,
      address: theirs?.address ?? null,
      nid: theirs?.nid ? maskedDigits(theirs.nid) : null,
      /** Whether their consent in force carries the signing clause, so they may agree to papers in the portal (ADR
       *  0022); null with no consent in force. */
      signsInApp: consent?.signsInApp ?? null,
      bankAccount: theirs?.bankAccount
        ? maskedDigits(theirs.bankAccount)
        : null,
      // The list in force, each marked a minor or not today: theirs to read, and to ask the Owner in writing to change.
      // Their numbers are hidden as the Investor's own NID is. None for an Organization, which names none (ADR 0020).
      nominees:
        theirs?.kind === "organization"
          ? []
          : paperNominees(inForce, farmDayOf(clock.now())).map(numbersHidden),
      /** An Organization's own papers and the Signatory reading this, their NID hidden as a person's is; null for a
       *  person. */
      organization:
        theirs?.kind === "organization"
          ? {
              tradeLicense: theirs.tradeLicense,
              rjscNumber: theirs.rjscNumber,
              tin: theirs.tin,
              signatory: {
                name: theirs.signatoryName ?? "",
                role: theirs.signatoryRole,
                nid: theirs.signatoryNid
                  ? maskedDigits(theirs.signatoryNid)
                  : null,
              },
            }
          : null,
    },
  };
};

/**
 * Their whole part in the farm's Ventures: each Agreement with the capital held on it and what a Settlement paid, and
 * every taka of theirs that moved — capital in, capital back, payouts — the latest first. Read from their side and
 * narrowed to them before anything is assembled, as the Owner's page of them is. On a settled Venture, once the Owner
 * shows it, what their own capital made: a share over its days, never a rate a year (ADR 0012).
 */
export const theirPortfolio = async (reader: PortalReader) => {
  const { db, clock, farm, investor } = reader;
  const theirs = await theirAgreements(
    db,
    farm.id,
    investor.id,
    farmDayOf(clock.now())
  );
  const shown = showsReturns(reader);
  const agreements = [];
  for (const one of theirs.agreements) {
    const settled = shown && one.settlement !== null;
    agreements.push({
      ...one,
      returnOnCapital: settled
        ? // oxlint-disable-next-line no-await-in-loop -- one client, one Agreement at a time
          await agreementReturnOnCapital(db, farm.id, one.id)
        : null,
    });
  }
  return { ...theirs, agreements };
};

/**
 * The Ventures still gathering capital that the Owner has shown in the portal (ADR 0008): their terms, the split the
 * farm signs on today, and the Owner's few words — never how many Units are left, who else has asked or anything off
 * an Agreement. None for a retired Investor, and none they are already signed for.
 */
export const theirOpenVentures = async (reader: PortalReader) => {
  const access = await reader.db.query.investorAccess.findFirst({
    where: { farmId: reader.farm.id, investorId: reader.investor.id },
    columns: { offersSeenAt: true },
  });
  return openVenturesFor(
    reader.db,
    reader.farm,
    reader.investor.id,
    reader.clock.now(),
    {
      withProjections: showsProjections(reader),
      offersSeenAt: access?.offersSeenAt ?? null,
    }
  );
};

/**
 * They have looked at the Ventures offered to them: none shown until now is new to them any more. Theirs alone, like
 * when they were last in — not an Audit Event, since it records nothing the farm did.
 */
export const theySawOffers = async ({
  db,
  clock,
  farm,
  investor,
}: PortalReader) => {
  await db
    .update(investorAccess)
    .set({ offersSeenAt: clock.now() })
    .where(
      and(
        eq(investorAccess.farmId, farm.id),
        eq(investorAccess.investorId, investor.id)
      )
    );
  return { seen: true };
};

/** Their own Requests to Join, the latest first, and where each stands. Never anybody else's. */
export const theirOwnRequests = ({ db, farm, investor }: PortalReader) =>
  theirRequests(db, farm.id, investor.id);

/**
 * Where their portal account is signed in now, the one being read on marked — none of them when it is the Owner
 * reading. Nothing for somebody who never took an invitation up.
 */
export const theirSignIns = async (
  { db, clock, farm, investor }: PortalReader,
  readingOn: string | null
) => {
  const access = await db.query.investorAccess.findFirst({
    where: { farmId: farm.id, investorId: investor.id },
    columns: { userId: true },
  });
  if (!access?.userId) {
    return [];
  }
  const places = await signedInOn(db, access.userId, clock.now());
  return places.map((one) => ({ ...one, here: one.id === readingOn }));
};

/**
 * One of their Ventures as it stands today, to draw rather than print: their part of it, how the animals are doing,
 * where the Venture's money has gone and what is left of its budgets. The same figures the progress statement says —
 * days are counted, weights are read — and, apart from them and only once the Owner shows it, its **Projection** as a
 * labeled range (ADR 0010); the paper never carries one. Refused for an Agreement not theirs.
 */
export const theirVentureToday = async (
  reader: PortalReader,
  agreementId: string
) => {
  const { db, clock, farm, investor } = reader;
  await requireTheirs(db, farm.id, investor.id, agreementId);
  const now = clock.now();
  const standing = await hisStanding(db, farm.id, agreementId, farmDayOf(now));
  const run = await theVentureOf(db, farm.id, standing.venture.id);
  const [theirs, spend, paying, projected, notes] = await Promise.all([
    theirProgress(db, farm.id, run, now),
    theirSpend(db, farm.id, run),
    howToPay(db, farm.id, agreementId, run, farmDayOf(now)),
    showsProjections(reader)
      ? projectionOf(
          db,
          farm.id,
          run,
          // Theirs is frozen on their Agreement: an offer's own figure is for those who have not signed.
          standing.agreement.investorsPercent,
          now
        )
      : null,
    theirPayInNotes(db, farm.id, investor.id),
  ]);
  // While the farm takes notes, something is owed and the page says where to pay it.
  const mayNote =
    (farm.payInNotes || reader.previewing === true) &&
    paying !== null &&
    paying.account !== null;
  // Asked as a note is refused, so the portal never offers one the farm would turn away.
  const noting = await whatANoteMaySay(
    db,
    farm.id,
    { id: agreementId, stampKind: standing.agreement.stampKind },
    paying?.owedMoney ?? 0
  );
  // The Units signed for while the Venture gathers, the Units paid for once it buys — one rule for the page, its
  // projection and the papers (the Owner's decision, 2026-10-06).
  const holding = hisHolding(
    {
      units: standing.agreement.units,
      capitalMoney: standing.capitalMoney,
    },
    spend,
    run
  );
  // The Farm's own Units in it, as his Agreement and his progress statement tell him: how many of how many.
  const theFarmsUnits = await farmUnitsOf(db, farm.id, run.id);
  const { monthly } = paidForBy(run);
  return {
    // Rescinded, nothing is asked of it: no schedule to pay against (ADR 0036).
    paymentAllocation:
      monthly && !standing.agreement.rescinded
        ? monthlyPaymentAllocationOf({
            units: standing.agreement.units,
            unitPriceMoney: run.unitPriceMoney,
            monthly,
            paidMoney: standing.capitalMoney,
            today: farmDayOf(now),
          })
        : null,
    agreementId,
    venture: { name: standing.venture.name, state: run.state },
    /** The Farm's own Units in the Venture, where it holds any (ADR 0019); nothing where it holds none. */
    farmUnits:
      theFarmsUnits > 0
        ? { farmUnits: theFarmsUnits, ventureUnits: run.units }
        : null,
    his: {
      ...holding,
      capitalMoney: standing.capitalMoney,
      investorsPercent: standing.agreement.investorsPercent,
      amendedOn: standing.agreement.amendedOn,
    },
    window: {
      start: standing.agreement.targetWindowStart,
      end: standing.agreement.targetWindowEnd,
      daysTo: theirs.daysToWindow,
    },
    herd: {
      standing: theirs.standingCount,
      sold: theirs.soldCount,
      died: theirs.diedCount,
      lost: theirs.lostCount,
      weighed: theirs.weighedCount,
      averageIntakeKg: theirs.averageIntakeKg,
      averageLatestKg: theirs.averageLatestKg,
      gainKgPerDay: theirs.gainKgPerDay,
      lastWeighedAt: theirs.lastWeighedAt,
      weights: theirs.weights,
      animals: theirs.animals
        .filter((one) => one.standing)
        .map((one) => ({
          tagNumber: one.tagNumber,
          intakeKg: one.intakeKg,
          latestKg: one.latestKg,
          latestAt: one.latestAt,
          dailyGainKg: one.dailyGainKg,
          photoAt: one.photoAt,
        })),
    },
    spend: {
      charges: spend.charges.map((one) => ({
        word: one.word,
        amount: one.amount,
      })),
      chargedMoney: spend.chargedMoney,
      cattleBudgetMoney: spend.cattleBudgetMoney,
      cattleBudgetLeftMoney: spend.cattleBudgetLeftMoney,
      runningBudgetMoney: spend.runningBudgetMoney,
      runningSpentMoney: spend.runningSpentMoney,
    },
    /** Where to pay and how much is left, while their capital is still owed; nothing once it is all in. */
    howToPay: paying,
    /** Their Pay-in Notes on this Agreement, the latest first (ADR 0018), and whether the portal offers to send one:
     *  while something is owed into a Venture Account the page shows, and the Owner has the switch on — or, in the
     *  Owner's Preview, either way, so it can be read before anybody else does. The Preview sends nothing; its screen
     *  says whose act that is. */
    payIn: {
      mayTell: mayNote && noting.paperOnFile && noting.roomMoney > 0,
      /** Whether a note still waiting may be changed: the room it takes up is its own to say again, so only the
       *  switch, the money still owed and the account written decide it. */
      mayChange: mayNote,
      /** How much a note may still tell of, the notes waiting counted: what the form starts from. */
      roomMoney: noting.roomMoney,
      notes: notes.filter((one) => one.agreementId === agreementId),
    },
    /** What it might come to for their own Units at the Owner's low and high sale prices (ADR 0010): an estimate,
     *  and nothing unless the Owner shows Projections, has set the prices, and the Venture is still running. */
    projection: projected
      ? hisProjection(projected, {
          // As his page counts them; and what they put in, signed for while it gathers, paid once it buys.
          units: holding.units,
          capitalMoney: Math.max(
            standing.capitalMoney,
            holding.units * run.unitPriceMoney
          ),
        })
      : null,
  };
};

/**
 * The photograph of one animal standing in one of their Ventures, one at a time: a photograph is up to two megabytes,
 * so the Venture's own answer says only which animals have one and when it was taken. The same photographs the
 * progress statement prints, so nothing is shown here that the paper does not. Refused for an Agreement not theirs,
 * and for an animal that is not standing in its Venture — another Venture's, or one already sold or lost.
 */
export const theirAnimalPhoto = async (
  { db, farm, investor }: PortalReader,
  agreementId: string,
  tagNumber: string
): Promise<{ contentType: string; data: string } | null> => {
  const agreement = await requireTheirs(db, farm.id, investor.id, agreementId);
  const her = await db.query.animal.findFirst({
    where: { farmId: farm.id, tagNumber, ownerVentureId: agreement.ventureId },
    columns: { id: true, state: true },
  });
  if (!her || isExitState(her.state)) {
    throw new ORPCError("NOT_FOUND", {
      message: "No such animal",
      data: { refusal: "no_such_animal" },
    });
  }
  const photo = await db.query.animalPhoto.findFirst({
    where: { farmId: farm.id, animalId: her.id },
    columns: { contentType: true, data: true },
  });
  return photo ?? null;
};

/** The three papers the portal shows an Investor. */
export const PORTAL_PAPER_KINDS = [
  "joining",
  "progress",
  "settlement",
] as const;
export type PortalPaperKind = (typeof PORTAL_PAPER_KINDS)[number];

/**
 * One of their own papers, as the Owner would print it — in both languages, for them to read in either (ADR 0021):
 * the joining letter, the progress statement, or — once the Settlement is approved — the settlement statement. An Export in the trail, attributed to whoever `making` names:
 * the Investor in the portal, the Owner in the Preview.
 */
export const theirPaper = async (
  making: PaperMaking,
  investorId: string,
  agreementId: string,
  kind: PortalPaperKind
) => {
  await requireTheirs(making.db, making.farm.id, investorId, agreementId);
  if (kind === "joining") {
    const { document } = await joiningLetterFor(
      making,
      agreementId,
      await ownerNameOf(making.db, making.farm.id)
    );
    return { document, photos: [] };
  }
  if (kind === "progress") {
    const { document, photos } = await progressStatementFor(
      making,
      agreementId
    );
    return { document, photos };
  }
  const { document } = await settlementStatementFor(making, agreementId);
  return { document, photos: [] };
};

/**
 * What fills the privacy notice's wording — the farm's own facts, signed for by its Owner — and whether every fact it
 * names is written down: a notice with a blank in it tells an Investor nothing, so it is shown or handed over whole,
 * or not at all.
 */
export const noticeFilling = async (
  db: Context["db"],
  farm: NonNullable<Context["farm"]>,
  content: TemplateContent
) => {
  const values = await farmsOwnValues(db, farm, await ownerNameOf(db, farm.id));
  const whole =
    factsMissing(content, values, FIELDS_OF.privacy_notice).length === 0;
  return { values, whole };
};

/**
 * «আপনার তথ্য», the privacy notice, as a page of the portal reads it: the Version in force with the farm's own facts
 * in it, in Bangla, and the same notice read in English (ADR 0021) — both at once, so a reader who switches the
 * portal's language is not kept waiting. The Bangla is `notice`, as the Welcome Letter's back prints it. Nothing while
 * any fact it names is still unwritten (`noticeFilling`) — only the farm to ask, by name and phone where it has one.
 */
export const theNoticeToRead = async (
  db: Context["db"],
  farm: NonNullable<Context["farm"]>
) => {
  const content = await wordingInForce(db, farm.id, "privacy_notice");
  const { values, whole } = await noticeFilling(db, farm, content);
  return {
    notice: whole ? readingOf(content, values, "bn") : null,
    inEnglish: whole ? readingOf(content, values, "en") : null,
    farm: { name: farm.name, phone: farm.phone },
  };
};
