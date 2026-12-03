import { uuidv7 } from "@OpenFarm/db/ids";
import { and, eq, inArray } from "@OpenFarm/db/operators";
import { sale as saleTable } from "@OpenFarm/db/schema/fattening";
import { animal } from "@OpenFarm/db/schema/herd";
import type { VentureState } from "@OpenFarm/db/schema/venture";
import { venture } from "@OpenFarm/db/schema/venture";
import type { VentureMovementKind } from "@OpenFarm/db/schema/venture-account";
import { ventureMovement } from "@OpenFarm/db/schema/venture-account";
import {
  addDays,
  cattleMoneyOf,
  EXIT_STATES,
  farmDayOf,
  handedOverAt,
  hasEnded,
  isRunning,
  isStillBuying,
  mayMoveTo,
  monthlySumsOf,
  monthRangeOf,
  roundMoney,
} from "@OpenFarm/domain";
import type { AuditEntity, CapitalPaid } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { SnapshotValue, Tx } from "./audit";
import type { BankStanding } from "./bank-standing";
import { NEVER_CHECKED, standingOf } from "./bank-standing";
import { STILL_BOUND } from "./investor-store";

/** Struck in the domain, because the screen that shows the Owner the price strikes it too. */
export { priceAtWeight } from "@OpenFarm/domain";

/**
 * The place the next Venture opened on this farm takes, counted from one: the first number in its Agreements'
 * Pay-in Codes. Asked behind the Farm lock, so two opened at once are not both given the last place and one more.
 */
export const nextVentureOrdinal = async (
  tx: Pick<Tx, "query">,
  farmId: string
): Promise<number> => {
  const last = await tx.query.venture.findFirst({
    where: { farmId },
    columns: { ordinal: true },
    orderBy: { ordinal: "desc" },
  });
  return (last?.ordinal ?? 0) + 1;
};

/** A Venture's row, as the columns hold it. */
export interface VentureRow {
  id: string;
  name: string;
  state: VentureState;
  targetCapitalMoney: number;
  floorMoney: number;
  decideBy: string;
  /** The farm day it was opened, as the Owner says it. */
  openedOn: string;
  targetWindowStart: string;
  targetWindowEnd: string;
  unitPriceMoney: number;
  units: number;
  cattleBudgetMoney: number;
  capitalPaid: CapitalPaid;
  cattlePartMoney: number | null;
  monthlySums: number | null;
  firstSumDueOn: string | null;
  /** Frozen when its first Investor signed; `windUpDaysOf` reads it. */
  windUpDays: number | null;
  canceledReason: string | null;
  shownInPortalAt: Date | null;
  portalWords: string | null;
  accountBank: string | null;
  accountBranch: string | null;
  accountName: string | null;
  accountNumber: string | null;
  accountRoutingNumber: string | null;
}

/** The Venture Account as the Owner wrote it: where a signed Investor pays. */
export interface VentureAccount {
  bank: string;
  branch: string | null;
  accountName: string;
  accountNumber: string;
  routingNumber: string | null;
}

/**
 * The Venture Account written on a Venture, or nothing until it is one somebody could pay into — the bank, the
 * account's name and its number. Read the same way for the Owner's page and for a signed Investor's "how to pay".
 */
export const accountOf = (
  row: Pick<
    VentureRow,
    | "accountBank"
    | "accountBranch"
    | "accountName"
    | "accountNumber"
    | "accountRoutingNumber"
  >
): VentureAccount | null =>
  row.accountBank && row.accountName && row.accountNumber
    ? {
        bank: row.accountBank,
        branch: row.accountBranch,
        accountName: row.accountName,
        accountNumber: row.accountNumber,
        routingNumber: row.accountRoutingNumber,
      }
    : null;

/** What has been signed for a Venture: the Units spoken for, and how many people hold them. */
export interface SignedFor {
  units: number;
  people: number;
}

const NOBODY: SignedFor = { units: 0, people: 0 };

/** What a Venture's own account has seen: its Investors' capital, what went back, what it has spent and
 *  what it has paid out. Spending and payouts arrive with the buying and settlement work; they are read
 *  as nothing until then, so every reader is already right for the day they do. */
export interface Held {
  /** What Floats are out at the livestock market, unreconciled. Money the farm has let go of and not yet counted. */
  openFloatMoney: number;
  capitalInMoney: number;
  /** Cattle money allocated per Agreement; investor advances cannot fill another Agreement's cattle shortfall. */
  cattleCapitalMoney: number;
  /** Money in that is not its Investors' capital: what it was paid for an Animal it let go. */
  proceedsMoney: number;
  /** What the Owner has put in of her own, interest-free: every Advance added up, before anything is
   *  repaid. Owed back at cost before any capital returns, and never a charge against the Venture —
   *  it earns nothing and costs it nothing. */
  advancedMoney: number;
  refundedMoney: number;
  spentMoney: number;
  /** What the Farm holds of its money ahead of its animals' keep: every **Prepayment** less what Reimbursements have
   *  taken of it and what was sent back. Out of the account and not spent. */
  prepaidMoney: number;
  /** What it has paid the Farm back for what its animals consumed: every **Reimbursement** added up.
   *  Its own line rather than part of what was spent, because the Farm paying for the feed all month
   *  and taking it back once is a different question from what the Venture spent at the livestock market. */
  reimbursedMoney: number;
  paidOutMoney: number;
  /** What the Farm paid in to carry its share of a loss the Settlement split. Its own line, because it is
   *  neither capital nor proceeds: counting it as proceeds would move the very profit it answers. */
  farmCoveredMoney: number;
  /** Of what has gone out, how much was drawn against the Cattle Budget. A Buying Float is cattle
   *  money: it buys cattle or it comes home again. */
  cattleOutMoney: number;
}

/** What a Venture Account should be holding: everything that came in, less everything that left. */
export const balanceOf = (held: Held) =>
  held.capitalInMoney +
  held.proceedsMoney +
  held.advancedMoney +
  held.farmCoveredMoney -
  held.refundedMoney -
  held.spentMoney -
  held.reimbursedMoney -
  held.prepaidMoney -
  held.paidOutMoney;

/** A Venture that has held nothing yet, and the one shape every reader of `Held` starts from. */
export const NOTHING_HELD: Held = {
  openFloatMoney: 0,
  capitalInMoney: 0,
  cattleCapitalMoney: 0,
  proceedsMoney: 0,
  advancedMoney: 0,
  refundedMoney: 0,
  spentMoney: 0,
  reimbursedMoney: 0,
  prepaidMoney: 0,
  paidOutMoney: 0,
  farmCoveredMoney: 0,
  cattleOutMoney: 0,
};

/** The last day of a Venture's Wind-up Period: the days after its Target Window in which it keeps
 *  selling, before the Farm buys whatever is left. */
export const windUpEndsOn = (targetWindowEnd: string, windUpDays: number) =>
  addDays(targetWindowEnd, windUpDays);

/** The Wind-up days a Venture runs to: its own, frozen when its first Investor signed for them, or the farm's
 *  Parameter for one nobody has signed for yet. */
export const windUpDaysOf = (
  ofTheVenture: { windUpDays: number | null },
  ofTheFarm: { windUpDays: number }
): number => ofTheVenture.windUpDays ?? ofTheFarm.windUpDays;

/**
 * A Venture's two budgets: what the plan says each is, and what is left of each.
 *
 * The budgets are a plan for the whole capital, so what has actually arrived is split in the same
 * proportion — a Venture half funded holds half of each, rather than a full Cattle Budget and nothing to
 * feed the animals with. After that the two are spent from separately, so a **Buying Float** to the livestock market
 * takes nothing from the money that keeps the animals.
 *
 * Worked out here rather than inside the Venture's own view, because an Investor's progress statement
 * needs these four figures and nothing else the view carries — and a second copy of this arithmetic is
 * how his paper and the Owner's screen would come to disagree about what is left.
 */
export const budgetsOf = (
  row: Pick<
    VentureRow,
    | "targetCapitalMoney"
    | "cattleBudgetMoney"
    | "state"
    | "capitalPaid"
    | "cattlePartMoney"
  >,
  held: Held | undefined,
  /** Every Unit signed for: a Venture paid by the month takes each one's Cattle Part as cattle money, and no more. */
  signedUnits: number
) => {
  const what = held ?? NOTHING_HELD;
  const target = row.targetCapitalMoney;
  // What of the capital arrived for cattle, less what has already been drawn against it.
  const cameInForCattle =
    row.capitalPaid === "by_the_month"
      ? what.cattleCapitalMoney
      : cattleMoneyOf(
          what.capitalInMoney - what.refundedMoney,
          row,
          signedUnits
        );
  // Once buying closes there is nothing left to buy, so what the Cattle Budget did not spend is
  // feeding money — the glossary says so of a Cattle Budget, and a Venture told it is short of keep
  // while most of its capital sits idle on the other side would be told a thing that is not true.
  const stillBuying = isStillBuying(row.state);
  /** What the cattle side was drawn against, whether or not there is still buying to do with it. */
  const cattleBudgetDrawnAgainstMoney = roundMoney(
    cameInForCattle - what.cattleOutMoney
  );
  const cattleBudgetHeldMoney = stillBuying ? cattleBudgetDrawnAgainstMoney : 0;
  return {
    // What it was planned as, which is a fact about the Venture for ever and does not move.
    cattleBudgetMoney: row.cattleBudgetMoney,
    runningBudgetMoney: target - row.cattleBudgetMoney,
    cattleBudgetHeldMoney,
    /**
     * The same figure without the roll-over, for a reader asking what an Investor's buying money did
     * rather than what there is left to spend. An Investor's **অগ্রগতি** asks the first question: told
     * "nothing left" of a Cattle Budget that simply closed, he would read it as all of it spent.
     */
    cattleBudgetDrawnAgainstMoney,
    // What is left to keep them with: the rest of the balance once the cattle side has its own. An
    // Advance is the Owner's own money landing on this side, which is why it raises what is left.
    runningBudgetHeldMoney: roundMoney(balanceOf(what) - cattleBudgetHeldMoney),
  };
};

/**
 * What a Venture paid by the month has still to take of its signed Units' Cattle Parts: the buying waits on all of it,
 * because a lorry that goes to the livestock market on part of the cattle money buys a herd the plan was not for. Nothing for a
 * Venture paid before buying. Each Agreement contributes only its own paid Cattle Part, even when paid in advance.
 */
export const cattleMoneyShortOf = (
  row: Pick<VentureRow, "capitalPaid" | "cattlePartMoney">,
  held: Held,
  signedUnits: number
) =>
  row.capitalPaid === "by_the_month" && row.cattlePartMoney !== null
    ? Math.max(
        0,
        roundMoney(signedUnits * row.cattlePartMoney - held.cattleCapitalMoney)
      )
    : 0;

/**
 * How a Venture's Investors pay for one Unit, as it opened: all before buying, or the Cattle Part and then each
 * Monthly Sum with the day it falls due. From the terms it froze, never re-worked from a window an Amendment moved.
 */
export const paidForBy = (
  row: Pick<
    VentureRow,
    | "capitalPaid"
    | "unitPriceMoney"
    | "cattlePartMoney"
    | "monthlySums"
    | "firstSumDueOn"
  >
) => {
  const { cattlePartMoney, monthlySums, firstSumDueOn } = row;
  const byTheMonth =
    row.capitalPaid === "by_the_month" &&
    cattlePartMoney !== null &&
    monthlySums !== null &&
    firstSumDueOn !== null;
  if (!byTheMonth) {
    return { capitalPaid: "before_buying" as const, monthly: null };
  }
  return {
    capitalPaid: "by_the_month" as const,
    monthly: {
      cattlePartMoney,
      sums: monthlySumsOf(row.unitPriceMoney, {
        cattlePartMoney,
        sums: monthlySums,
        firstDueOn: firstSumDueOn,
      }),
    },
  };
};

/**
 * A Venture as a screen reads it: the plan it opened on, what it holds, who has signed for it, and the
 * Running Budget, which is whatever the Cattle Budget is not — worked out, never stored, so the two can
 * never drift apart.
 */
export const ventureView = (
  row: VentureRow,
  held: Held | undefined,
  signedFor: SignedFor | undefined,
  /** What the farm knows that the Venture's own row does not. Every one of them asked for and none
   *  defaulted: a default would quietly answer "not low", "never checked" or "none left standing"
   *  wherever a caller forgot it, the trail included. */
  alsoKnown: {
    /** The taka below which what is left to keep the animals with is said to be low. */
    warnBelowMoney: number;
    /** How this Venture's account stands against the bank. */
    bank: BankStanding;
    /** The days a Venture keeps selling after its Target Window closes. */
    windUpDays: number;
    /** How many Animals it still has — neither sold, nor dead, nor culled. */
    stillHers: number;
    /** What its animals have cost the Farm and the Farm has not yet been repaid: money the account holds that is the
     *  Farm's, so not money left to keep them with (`owedTheFarmByEach`). */
    owedTheFarmMoney: number;
  }
) => {
  const what = held ?? NOTHING_HELD;
  const balanceMoney = balanceOf(what);
  const budgets = budgetsOf(row, held, signedFor?.units ?? 0);
  const { cattleBudgetHeldMoney, runningBudgetHeldMoney } = budgets;
  return {
    id: row.id,
    name: row.name,
    state: row.state,
    targetCapitalMoney: row.targetCapitalMoney,
    floorMoney: row.floorMoney,
    decideBy: row.decideBy,
    openedOn: row.openedOn,
    targetWindow: { start: row.targetWindowStart, end: row.targetWindowEnd },
    unitPriceMoney: row.unitPriceMoney,
    units: row.units,
    /** How a Unit is paid for: all before buying, or its Cattle Part and then its Monthly Sums. */
    ...paidForBy(row),
    /** Paid by the month: the signed Units' Cattle Part still to come, which the buying waits on. Nothing for a Venture
     *  paid before buying, which starts on its Floor. */
    cattleMoneyShortMoney: cattleMoneyShortOf(row, what, signedFor?.units ?? 0),
    cattleBudgetMoney: budgets.cattleBudgetMoney,
    runningBudgetMoney: budgets.runningBudgetMoney,
    ...what,
    balanceMoney,
    /** What of the balance is meant for buying animals, and what keeps them. The cattle side is read
     *  from its own money — what came in for it, less what has been drawn against it — and the running
     *  side is the rest of the balance, so the two always add to what the account should hold. */
    cattleBudgetHeldMoney,
    runningBudgetHeldMoney,
    /** What its animals have cost the Farm since the last Reimbursement, and the Farm is still owed. */
    owedTheFarmMoney: alsoKnown.owedTheFarmMoney,
    /** Whether what is left to keep the animals with has fallen below the level the Owner set. Said of
     *  a Venture that is running: one not yet buying has spent nothing, and one whose run is over is
     *  not feeding anybody. */
    runningBudgetLow:
      isRunning(row.state) &&
      runningBudgetHeldMoney - alsoKnown.owedTheFarmMoney <
        alsoKnown.warnBelowMoney,
    signedFor: signedFor ?? NOBODY,
    /** The Units nobody has signed for yet, as signing counts them before it refuses one too many. */
    unitsLeft: row.units - (signedFor?.units ?? 0),
    /** How it stands against the bank: when it was last read, and whether any month is still out. */
    bank: alsoKnown.bank,
    /** The last day of the Wind-up Period: the days after the Target Window in which it keeps selling
     *  before the Farm buys whatever is left. Said while there is still time to do something about a
     *  slow bull, rather than at the moment everybody's money is late. */
    windUpEndsOn: windUpEndsOn(
      row.targetWindowEnd,
      windUpDaysOf(row, alsoKnown)
    ),
    /** How many of its Animals are still standing. Past the wind-up day with any of them standing is
     *  the Venture that cannot settle on time. */
    animalsStanding: alsoKnown.stillHers,
    canceledReason: row.canceledReason,
    /** Whether invited Investors are offered it in the portal, and the Owner's words on it there (ADR 0008). */
    shownInPortal: row.shownInPortalAt !== null,
    portalWords: row.portalWords,
    /** The Venture Account's bank details, once the Owner has written them. The Owner's to read; an Investor is shown
     *  them only on an Agreement they signed. */
    account: accountOf(row),
  };
};

/**
 * What each Venture has been signed for, in one query rather than one per Venture — the Owner's list draws
 * every Venture she has ever opened, and a query per card is a query per card.
 */
export const signedForEach = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  ids: readonly string[]
): Promise<Map<string, SignedFor>> => {
  const summary = new Map(ids.map((id) => [id, NOBODY]));
  if (ids.length === 0) {
    return summary;
  }
  const signed = await tx.query.investmentAgreement.findMany({
    where: { farmId, ventureId: { in: [...ids] }, ...STILL_BOUND },
    columns: { ventureId: true, units: true, stampKind: true },
  });
  for (const one of signed) {
    const soFar = summary.get(one.ventureId) ?? NOBODY;
    // The Farm's own Units are taken like anybody's, but the Farm is no person signed.
    summary.set(one.ventureId, {
      units: soFar.units + one.units,
      people: soFar.people + (one.stampKind === "farm_own" ? 0 : 1),
    });
  }
  return summary;
};

/**
 * What each kind of movement does to a Venture's figures: which line it lands on, which way it moves it,
 * and whether it is drawn against the Cattle Budget or the Running one. One record per kind, so a new
 * kind is one entry here and not a sum rewritten in three places.
 *
 * The sign is what makes the Float honest when it comes home: the cash brought back is the same line and
 * the same budget as the Float that took it, moving the other way.
 */
const WHAT_IT_DOES = {
  capital_in: { line: "capitalInMoney", sign: 1, cattle: 0 },
  refund: { line: "refundedMoney", sign: 1, cattle: 0 },
  // A Float is money out of the account the moment it is drawn: it is in the Manager's hand at the
  // livestock market, not in the bank, and it is cattle money — it buys cattle or it comes home again.
  float_out: { line: "spentMoney", sign: 1, cattle: 1 },
  // What came home is the same line and the same budget, moving the other way: the unspent part was
  // never spent, and it is cattle money still.
  float_back: { line: "spentMoney", sign: -1, cattle: -1 },
  // More sent on an outing whose Float ran short: out of the account as the Float itself was, and cattle money too.
  float_more: { line: "spentMoney", sign: 1, cattle: 1 },
  // A bull bought with no outing, paid straight from the account: cattle money spent, as a Float's is.
  intake_out: { line: "spentMoney", sign: 1, cattle: 1 },
  // An Animal taken on is bought with cattle money, exactly as one bought at the livestock market is; one let go
  // gives that money back, and it is the Venture's own proceeds rather than anybody's capital.
  internal_buy: { line: "spentMoney", sign: 1, cattle: 1 },
  internal_sell: { line: "proceedsMoney", sign: 1, cattle: -1 },
  // A buyer takes her away and pays for her. Not cattle money coming back, as an Internal Sale's
  // roughly is: an outside Sale returns what she cost and the whole profit of the run with it, and a
  // Venture that is selling up must not read that as money to go and buy more cattle with. It lands on
  // the side that keeps the animals, which is what the ones still standing are eating through.
  sale_in: { line: "proceedsMoney", sign: 1, cattle: 0 },
  // What its Animals ate of the Farm's feed, repaid. Running-budget money: it is the cost of keeping
  // them, not of buying one.
  reimbursement: { line: "reimbursedMoney", sign: 1, cattle: 0 },
  // The Owner's own money, in. It lands in the Running Budget, because it is there to keep the animals
  // fed and not to buy one more of them.
  advance: { line: "advancedMoney", sign: 1, cattle: 0 },
  // The Settlement paying up. An Investor's capital and his share of the profit leave together, the
  // Owner's Advance goes back to her at cost, and the Farm's own share leaves for the Farm's books —
  // none of them a cost of the run, all of them money the account no longer holds. The Farm's money
  // never stays in a Venture Account.
  payout: { line: "paidOutMoney", sign: 1, cattle: 0 },
  advance_repaid: { line: "paidOutMoney", sign: 1, cattle: 0 },
  farm_share: { line: "paidOutMoney", sign: 1, cattle: 0 },
  // The Farm's share of a loss, paid in so the payouts the Settlement wrote down can all be made.
  farm_loss_in: { line: "farmCoveredMoney", sign: 1, cattle: 0 },
  // A lost animal made good by the Farm at what she had cost: she comes back to the Venture as her price would have
  // from a buyer, on the side that keeps the animals, so the run neither gains nor loses on her.
  made_good: { line: "proceedsMoney", sign: 1, cattle: 0 },
  // Keep money the Farm holds ahead: out of the account when it is sent, and off that line as a Reimbursement takes it —
  // the Reimbursement's own line says the whole month, and this one the part of it no transfer carried — or as it
  // comes back. Never cattle money.
  prepayment: { line: "prepaidMoney", sign: 1, cattle: 0 },
  prepayment_used: { line: "prepaidMoney", sign: -1, cattle: 0 },
  prepayment_back: { line: "prepaidMoney", sign: -1, cattle: 0 },
} as const satisfies Record<
  VentureMovementKind,
  { line: keyof Held; sign: 1 | -1; cattle: 0 | 1 | -1 }
>;

/** The movements that gave a Venture's Float its money: the Float itself, and more sent on the same outing (ADR 0039). */
export const FLOAT_GIVEN: ReadonlySet<VentureMovementKind> = new Set([
  "float_out",
  "float_more",
]);

/** One movement folded into what a Venture holds. The only place a movement becomes a figure, so a
 *  running total and a month-by-month walk cannot come to different answers about the same money. */
const folded = (
  soFar: Held,
  one: {
    kind: VentureMovementKind;
    amountMoney: number;
    reconciledAt: Date | null;
  }
): Held => {
  const does = WHAT_IT_DOES[one.kind];
  const amount = one.amountMoney;
  return {
    ...soFar,
    [does.line]: soFar[does.line] + does.sign * amount,
    cattleOutMoney: soFar.cattleOutMoney + does.cattle * amount,
    openFloatMoney:
      soFar.openFloatMoney +
      (FLOAT_GIVEN.has(one.kind) && one.reconciledAt === null ? amount : 0),
  };
};

/**
 * Which way one kind of movement moves what the account holds: in, or out.
 *
 * Asked of `folded` and `balanceOf` themselves rather than listed again, so a screen that adds a Venture's
 * movements up line by line cannot reach a different balance from the one the farm keeps.
 */
export const directionOf = (kind: VentureMovementKind): "in" | "out" =>
  balanceOf(
    folded(NOTHING_HELD, { kind, amountMoney: 1, reconciledAt: null })
  ) > 0
    ? "in"
    : "out";

/**
 * What each Venture's account has seen, in batched queries for the whole list. Capital in and refunds are
 * Venture Movements; spending and payouts are read as nothing until the work that makes them arrives.
 */
export const heldByEach = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  ids: readonly string[],
  /** The last day to count, on the farm's own calendar. Left out, everything: what the account holds
   *  today. Given, what it held at the end of that day — which is what a bank statement is of. */
  until?: string
): Promise<Map<string, Held>> => {
  const held = new Map(ids.map((id) => [id, NOTHING_HELD]));
  if (ids.length === 0) {
    return held;
  }
  const movements = await tx.query.ventureMovement.findMany({
    where: {
      farmId,
      ventureId: { in: [...ids] },
      ...(until === undefined ? {} : { movedOn: { lte: until } }),
    },
    columns: {
      ventureId: true,
      agreementId: true,
      kind: true,
      amountMoney: true,
      reconciledAt: true,
    },
  });
  const agreements = await tx.query.investmentAgreement.findMany({
    where: { farmId, ventureId: { in: [...ids] }, ...STILL_BOUND },
    columns: { id: true, ventureId: true, units: true },
  });
  const ventures = await tx.query.venture.findMany({
    where: { farmId, id: { in: [...ids] } },
    columns: {
      id: true,
      capitalPaid: true,
      cattlePartMoney: true,
      targetCapitalMoney: true,
      cattleBudgetMoney: true,
    },
  });
  const capitalByAgreement = new Map<string, number>();
  for (const one of movements) {
    held.set(
      one.ventureId,
      folded(held.get(one.ventureId) ?? NOTHING_HELD, one)
    );
    if (
      one.agreementId &&
      (one.kind === "capital_in" || one.kind === "refund")
    ) {
      const sign = one.kind === "capital_in" ? 1 : -1;
      capitalByAgreement.set(
        one.agreementId,
        roundMoney(
          (capitalByAgreement.get(one.agreementId) ?? 0) +
            sign * one.amountMoney
        )
      );
    }
  }
  const plans = new Map(ventures.map((one) => [one.id, one]));
  for (const one of agreements) {
    const plan = plans.get(one.ventureId);
    if (plan?.capitalPaid !== "by_the_month") {
      continue;
    }
    const what = held.get(one.ventureId) ?? NOTHING_HELD;
    held.set(one.ventureId, {
      ...what,
      cattleCapitalMoney: roundMoney(
        what.cattleCapitalMoney +
          cattleMoneyOf(capitalByAgreement.get(one.id) ?? 0, plan, one.units)
      ),
    });
  }
  return held;
};

/** What one Agreement has already taken in: an Investor pays for the Units they hold, and no more. */
export const takenAgainst = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  agreementId: string
): Promise<number> => {
  const rows = await tx.query.ventureMovement.findMany({
    where: { farmId, agreementId, kind: "capital_in" },
    columns: { amountMoney: true },
  });
  return roundMoney(rows.reduce((sum, one) => sum + one.amountMoney, 0));
};

/**
 * That an outing's Buying Float has not been reconciled yet — a Venture's, or the Farm's own counted home.
 *
 * Reconciling says what went out equals the animals, the outing's costs and the cash brought home. An
 * animal or a cost changed afterwards would make that sum false, and the Owner already signed it.
 */
export const assertTripIsOpen = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  tripId: string | null | undefined
) => {
  if (!tripId) {
    return;
  }
  const counted = await tx.query.ventureMovement.findFirst({
    where: {
      farmId,
      buyingTripId: tripId,
      kind: "float_out",
      reconciledAt: { isNotNull: true },
    },
    columns: { id: true },
  });
  // The Farm's own Float is counted home on the outing itself, not as a Venture Movement.
  const countedHome = counted
    ? null
    : await tx.query.buyingTrip.findFirst({
        where: { farmId, id: tripId, floatReconciledAt: { isNotNull: true } },
        columns: { id: true },
      });
  if (counted || countedHome) {
    throw new ORPCError("BAD_REQUEST", {
      message: "That outing's Float has been reconciled; it takes nothing more",
      data: { refusal: "float_already_reconciled" },
    });
  }
};

/**
 * What a Buying Float has to account for: the Animals it bought for its purse — each one's price and the livestock
 * market's toll on her — and its purse's share of the outing's own costs, the broker, the lorry and keeping the men.
 *
 * Read off what each was booked as: the purse that bought her (`ownerWhenBought`), whoever she has been sold on to
 * since, and only what was paid in cash, which is all a Float's notes could have paid for — a bull paid by mobile money
 * or the bank on the same outing came out of an account, not the hand (the Owner, 2026-10-07).
 *
 * Whatever is left of the Float is the cash the Manager should be bringing back.
 */
export const whatTheFloatBought = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  {
    buyingTripId,
    ventureId,
  }: {
    buyingTripId: string;
    /** Whose animals it bought: a Venture's, or nothing for the Farm's own float. */
    ventureId: string | null;
  }
) => {
  const brought = await tx.query.intake.findMany({
    where: { farmId, buyingTripId },
    columns: { id: true },
  });
  const purse = ventureId ?? { isNull: true as const };
  const [paid, outing] = await Promise.all([
    brought.length === 0
      ? []
      : tx.query.moneyEvent.findMany({
          where: {
            farmId,
            source: "intake",
            sourceId: { in: brought.map((one) => one.id) },
            purseVentureId: purse,
            paymentMethod: "cash",
          },
          columns: { amountMoney: true },
        }),
    // Its own purse's share of the outing's cost, where several purses bought on it (ADR 0038).
    tx.query.moneyEvent.findFirst({
      where: {
        farmId,
        source: "buying_trip",
        sourceId: buyingTripId,
        purseVentureId: purse,
        paymentMethod: "cash",
      },
      columns: { amountMoney: true },
    }),
  ]);
  return {
    animalsMoney: roundMoney(
      paid.reduce((sum, one) => sum + one.amountMoney, 0)
    ),
    tripMoney: outing?.amountMoney ?? 0,
    animals: paid.length,
  };
};

/**
 * What a Venture's Float on an outing was given: the Float drawn for it and every sum sent after it while it was out
 * (ADR 0039). What it bought there is held against all of it, and all of it is counted home.
 */
export const floatGivenMoney = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  { buyingTripId, ventureId }: { buyingTripId: string; ventureId: string }
): Promise<number> => {
  const given = await tx.query.ventureMovement.findMany({
    where: {
      farmId,
      buyingTripId,
      ventureId,
      kind: { in: ["float_out", "float_more"] },
    },
    columns: { amountMoney: true },
  });
  return roundMoney(given.reduce((sum, one) => sum + one.amountMoney, 0));
};

/**
 * A Venture's Float on an outing counted home — or, with nothing, taken back to be counted again: the Float and every
 * sum sent after it on the outing are marked together, so none is left reading as still out (ADR 0039).
 */
export const closeTheFloat = async (
  tx: Tx,
  {
    farmId,
    buyingTripId,
    ventureId,
    at,
    by,
  }: {
    farmId: string;
    buyingTripId: string;
    ventureId: string;
    at: Date | null;
    by: string | null;
  }
): Promise<void> => {
  await tx
    .update(ventureMovement)
    .set({ reconciledAt: at, reconciledBy: by })
    .where(
      and(
        eq(ventureMovement.farmId, farmId),
        eq(ventureMovement.buyingTripId, buyingTripId),
        eq(ventureMovement.ventureId, ventureId),
        inArray(ventureMovement.kind, ["float_out", "float_more"])
      )
    );
};

/**
 * What an Internal Sale is priced on: her latest Weigh-in the farm did not doubt. An Animal nobody has weighed has no
 * price anybody could defend, and the farm would rather refuse than let the Owner pick a number; a misweighing would
 * move money between the Farm and the Investors on a kilo nobody believes.
 */
export const whatSheLastWeighed = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  animalId: string
) => {
  const weighed = await tx.query.weighIn.findFirst({
    where: { farmId, animalId, flaggedNote: { isNull: true } },
    orderBy: { weighedAt: "desc", id: "desc" },
    columns: { id: true, weightKg: true, weighedAt: true },
  });
  return weighed
    ? {
        id: weighed.id,
        weightKg: Number(weighed.weightKg),
        weighedAt: weighed.weighedAt,
      }
    : null;
};

/** One Internal Sale as the trail records it: who let her go, who took her on, and on what figures. */
export const readInternalSale = async (tx: Tx, farmId: string, id: string) => {
  const row = await tx.query.internalSale.findFirst({ where: { id, farmId } });
  return row
    ? {
        animalId: row.animalId,
        fromVentureId: row.fromVentureId,
        toVentureId: row.toVentureId,
        weightKg: Number(row.weightKg),
        rateMoneyPerKg: Number(row.rateMoneyPerKg),
        priceMoney: row.priceMoney,
        note: row.note,
        soldOn: row.soldOn,
      }
    : null;
};

/**
 * When each Animal came to the Fattening side, the earliest an Internal Sale can hand her on (handedOverAt): the day
 * she crossed from Dairy, for one that did, else the moment she came off the lorry at her Intake. One Animal's alone
 * where one is named.
 */
export const whenEachCame = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  animalId?: string
): Promise<Map<string, Date>> => {
  const [arrivals, crossings] = await Promise.all([
    tx.query.intake.findMany({
      where: { farmId, animalId },
      columns: { animalId: true, arrivedAt: true },
    }),
    tx.query.fatteningJoining.findMany({
      where: { farmId, animalId, how: "crossed" },
      columns: { animalId: true, joinedAt: true },
    }),
  ]);
  return new Map([
    ...arrivals.map((one) => [one.animalId, one.arrivedAt] as const),
    // A cow bought in for the dairy came to the Fattening side when she crossed, not off the lorry years before.
    ...crossings.map((one) => [one.animalId, one.joinedAt] as const),
  ]);
};

/**
 * Who owned each Animal, and from when.
 *
 * Her owner today is on her row; every **Internal Sale** before that says who let her go and who took
 * her on, so her whole history is the sales walked backwards from where she stands now. A month's feed
 * is charged to whoever owned her the day she ate it — not to whoever happens to own her when the
 * Reimbursement is made, which would have one Venture repaying days another one's animals ate.
 *
 * A sale is hers from the moment it hands her over (handedOverAt): the start of its day, but never before she came —
 * sold the day she came off the lorry or crossed, she was her first owner's until just after, and her Intake is theirs.
 */
export const ownersOverTime = async (
  tx: Pick<Tx, "query">,
  farmId: string
): Promise<Map<string, { from: Date; ventureId: string | null }[]>> => {
  const [sales, came] = await Promise.all([
    tx.query.internalSale.findMany({
      where: { farmId },
      columns: {
        animalId: true,
        fromVentureId: true,
        toVentureId: true,
        soldOn: true,
      },
      orderBy: { soldOn: "asc", id: "asc" },
    }),
    whenEachCame(tx, farmId),
  ]);
  const byAnimal = new Map<string, typeof sales>();
  for (const one of sales) {
    byAnimal.set(one.animalId, [...(byAnimal.get(one.animalId) ?? []), one]);
  }
  const owners = new Map<string, { from: Date; ventureId: string | null }[]>();
  for (const [animalId, hers] of byAnimal) {
    const [first] = hers;
    if (!first) {
      continue;
    }
    // Before the first sale she belonged to whoever let her go in it; after each one, to whoever took
    // her on.
    owners.set(animalId, [
      { from: new Date(0), ventureId: first.fromVentureId },
      ...hers.map((one) => ({
        from: handedOverAt(one.soldOn, came.get(animalId)),
        ventureId: one.toVentureId,
      })),
    ]);
  }
  return owners;
};

/** The last day a month has, as the farm writes a day. */
export const lastDayOf = (month: string) => {
  const { until } = monthRangeOf(month);
  return farmDayOf(new Date(until.getTime() - 1));
};

/** An Agreement's terms as some day read them: the split and the window, and whether a paper moved them. */
export interface TermsInForce {
  investorsPercent: number;
  targetWindowStart: string;
  targetWindowEnd: string;
  /** The day the amendment that set these was signed, where one did. */
  amendedOn: string | null;
  /** The act that moved them, which is what the photograph of the signed paper is filed under. */
  amendedId: string | null;
}

/**
 * What an Agreement said on a given day: the latest amendment signed on or before it, or the paper as
 * it was signed.
 *
 * Asked by day rather than by "now", because that is the question a dispute asks — what had this man
 * agreed to when the thing happened. The original row is never edited, so falling back to it is always
 * an answer.
 */
export const termsInForceOn = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  agreementId: string,
  on: string
): Promise<TermsInForce | null> => {
  const agreement = await tx.query.investmentAgreement.findFirst({
    where: { farmId, id: agreementId },
    columns: {
      investorsPercent: true,
      targetWindowStart: true,
      targetWindowEnd: true,
    },
  });
  if (!agreement) {
    return null;
  }
  const amended = await tx.query.agreementAmendment.findMany({
    where: { farmId, agreementId, signedOn: { lte: on } },
    // Newest first, and `id` behind the day so two papers signed on one day still order the same way
    // every time they are read.
    orderBy: { signedOn: "desc", id: "desc" },
    limit: 1,
  });
  const [latest] = amended;
  return latest
    ? {
        investorsPercent: latest.investorsPercent,
        targetWindowStart: latest.targetWindowStart,
        targetWindowEnd: latest.targetWindowEnd,
        amendedOn: latest.signedOn,
        amendedId: latest.amendedId,
      }
    : { ...agreement, amendedOn: null, amendedId: null };
};

/**
 * What every Agreement on a Venture said on a given day, by Agreement.
 *
 * Read on both sides of an amendment, so the trail carries the terms as they stood and the terms they
 * became rather than two copies of a Venture row this act never touches. Ordered, because a trail two
 * people compare has to read the same way twice.
 */
export const termsAcrossOn = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  ventureId: string,
  on: string
): Promise<Record<string, TermsInForce>> => {
  const signed = await tx.query.investmentAgreement.findMany({
    where: { farmId, ventureId, ...STILL_BOUND },
    columns: { id: true },
    orderBy: { createdAt: "asc", id: "asc" },
  });
  const said: [string, TermsInForce | null][] = [];
  for (const one of signed) {
    // A transaction has one PostgreSQL client, so its reads must not overlap.
    // oxlint-disable-next-line no-await-in-loop
    const terms = await termsInForceOn(tx, farmId, one.id, on);
    said.push([one.id, terms]);
  }
  return Object.fromEntries(
    said.filter((pair): pair is [string, TermsInForce] => pair[1] !== null)
  );
};

/**
 * Ventures with the Target Window each had on a given day: the latest **Amendment** signed on or before it — one paper
 * moves every Agreement on a Venture at once, so the latest on any of them is the Venture's — or, with none, the window
 * it opened with. The Venture's own row is never edited by an Amendment, so reading it alone would count days, grow a
 * herd and end a Wind-up Period by a window everybody has signed away. Ordered as `termsInForceOn` orders them: `id`
 * behind the day, so two papers of one day read the same way twice.
 */
export const withWindowsInForce = async <
  Row extends {
    id: string;
    targetWindowStart: string;
    targetWindowEnd: string;
  },
>(
  tx: Pick<Tx, "query">,
  farmId: string,
  rows: Row[],
  on: string
): Promise<Row[]> => {
  if (rows.length === 0) {
    return rows;
  }
  const signed = await tx.query.investmentAgreement.findMany({
    where: {
      farmId,
      ventureId: { in: rows.map((one) => one.id) },
      ...STILL_BOUND,
    },
    columns: { id: true, ventureId: true },
  });
  if (signed.length === 0) {
    return rows;
  }
  const ventureOf = new Map(signed.map((one) => [one.id, one.ventureId]));
  const amended = await tx.query.agreementAmendment.findMany({
    where: {
      farmId,
      agreementId: { in: signed.map((one) => one.id) },
      signedOn: { lte: on },
    },
    orderBy: { signedOn: "desc", id: "desc" },
    columns: {
      agreementId: true,
      targetWindowStart: true,
      targetWindowEnd: true,
    },
  });
  // Newest first, so the first seen for a Venture is its latest.
  const latest = new Map<
    string,
    { targetWindowStart: string; targetWindowEnd: string }
  >();
  for (const one of amended) {
    const ventureId = ventureOf.get(one.agreementId);
    if (ventureId && !latest.has(ventureId)) {
      latest.set(ventureId, {
        targetWindowStart: one.targetWindowStart,
        targetWindowEnd: one.targetWindowEnd,
      });
    }
  }
  return rows.map((one) => ({ ...one, ...latest.get(one.id) }));
};

/** One Venture's Target Window as it stood on a given day: see `withWindowsInForce`. */
export const windowInForceOn = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  run: { id: string; targetWindowStart: string; targetWindowEnd: string },
  on: string
): Promise<{ targetWindowStart: string; targetWindowEnd: string }> => {
  const [inForce] = await withWindowsInForce(tx, farmId, [run], on);
  return {
    targetWindowStart: inForce?.targetWindowStart ?? run.targetWindowStart,
    targetWindowEnd: inForce?.targetWindowEnd ?? run.targetWindowEnd,
  };
};

/** A Target Window as the Intake, a joining and a Venture all keep it. */
interface KeptWindow {
  targetWindowStart: string;
  targetWindowEnd: string;
}

/**
 * The Target Window in force on a day of every Venture these animals belong to, by its id. A Venture's animals inherit
 * its window, so what her Intake or a joining kept is not hers to go by: it was the sheet's guess on the day she came,
 * and an Amendment never touches it. The Farm's own animals (a null) are not asked about.
 */
export const theirVenturesWindowsOn = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  owners: readonly (string | null)[],
  on: string
): Promise<Map<string, KeptWindow>> => {
  const ids = [...new Set(owners.filter((one) => one !== null))];
  if (ids.length === 0) {
    return new Map();
  }
  const rows = await tx.query.venture.findMany({
    where: { farmId, id: { in: ids } },
    columns: { id: true, targetWindowStart: true, targetWindowEnd: true },
  });
  const inForce = await withWindowsInForce(tx, farmId, rows, on);
  return new Map(
    inForce.map((one) => [
      one.id,
      {
        targetWindowStart: one.targetWindowStart,
        targetWindowEnd: one.targetWindowEnd,
      },
    ])
  );
};

/** One Venture's Target Window in force on a day, as a window: nothing for the Farm's own, or a Venture not this farm's. */
export const ventureWindowOf = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  ventureId: string | undefined,
  on: string
): Promise<{ start: string; end: string } | null> => {
  const windows = await theirVenturesWindowsOn(
    tx,
    farmId,
    [ventureId ?? null],
    on
  );
  const theirs = ventureId ? windows.get(ventureId) : undefined;
  return theirs
    ? { start: theirs.targetWindowStart, end: theirs.targetWindowEnd }
    : null;
};

/** Her Target Window: her Venture's, where she is a Venture's (`theirVenturesWindowsOn`), else the one she kept. */
export const aimedAs = <Kept extends KeptWindow>(
  kept: Kept,
  ownerVentureId: string | null,
  windows: ReadonlyMap<string, KeptWindow>
): Kept => {
  const theirs = ownerVentureId ? windows.get(ownerVentureId) : undefined;
  return theirs ? { ...kept, ...theirs } : kept;
};

/** What the farm thinks a Venture Account held at the end of one month. */
export const balanceAtMonthEnd = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  ventureId: string,
  month: string
): Promise<number> => {
  const held = await heldByEach(tx, farmId, [ventureId], lastDayOf(month));
  return roundMoney(balanceOf(held.get(ventureId) ?? NOTHING_HELD));
};

/**
 * What the farm believes each of these Ventures held at the end of each of these months, now.
 *
 * One ordered read of the movements folded forward, rather than a read per month: months only ever
 * accumulate, and this is asked for every Venture every time the list is drawn.
 */
const balancesAtMonthEnds = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  ids: readonly string[],
  months: readonly string[]
): Promise<Map<string, Map<string, number>>> => {
  const inOrder = [...months].toSorted();
  const answer = new Map(
    inOrder.map((month) => [month, new Map<string, number>()])
  );
  if (ids.length === 0 || inOrder.length === 0) {
    return answer;
  }
  const movements = await tx.query.ventureMovement.findMany({
    where: { farmId, ventureId: { in: [...ids] } },
    columns: {
      ventureId: true,
      kind: true,
      amountMoney: true,
      reconciledAt: true,
      movedOn: true,
    },
    orderBy: { movedOn: "asc", id: "asc" },
  });
  const held = new Map(ids.map((id) => [id, NOTHING_HELD]));
  let at = 0;
  for (const month of inOrder) {
    const lastDay = lastDayOf(month);
    while (at < movements.length && (movements[at]?.movedOn ?? "") <= lastDay) {
      const one = movements[at];
      if (one) {
        held.set(
          one.ventureId,
          folded(held.get(one.ventureId) ?? NOTHING_HELD, one)
        );
      }
      at += 1;
    }
    answer.set(
      month,
      new Map([...held].map(([id, one]) => [id, roundMoney(balanceOf(one))]))
    );
  }
  return answer;
};

/**
 * How each Venture's account stands against the bank: every month that is still out, not only the last
 * one read. An August that agreed says nothing about a July that did not, and a Settlement is owed the
 * whole answer rather than the most recent one.
 */
export const bankStandingOf = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  ids: readonly string[]
): Promise<Map<string, BankStanding>> => {
  const checks =
    ids.length === 0
      ? []
      : await tx.query.ventureBankCheck.findMany({
          where: { farmId, ventureId: { in: [...ids] } },
          orderBy: { forMonth: "asc", id: "asc" },
        });
  // What the farm believes each checked month ended on today, which is not what it believed when the
  // statement was read: a movement written or corrected into a month moves that month and every month
  // after it.
  const believedNow = await balancesAtMonthEnds(
    tx,
    farmId,
    ids,
    checks.map((one) => one.forMonth)
  );
  return new Map(
    ids.flatMap((id) => {
      const its = checks.filter((one) => one.ventureId === id);
      return its.length === 0
        ? []
        : [
            [
              id,
              standingOf(its, (month) => believedNow.get(month)?.get(id) ?? 0),
            ] as const,
          ];
    })
  );
};

/**
 * What a Venture's Sales say they fetched beyond what its account took for them: nothing while the account is open —
 * the movement is written from the Sale and moves with it — and, once the Venture is settled and its account closed, a
 * Sale put right since (`bookSaleProceeds` leaves the closed account alone). The Settlement reads it as late news, so
 * the Adjustment carries the difference from or to the Farm's own books.
 */
export const saleNewsSinceClosing = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  ventureId: string
): Promise<number> => {
  const taken = await tx.query.ventureMovement.findMany({
    where: { farmId, ventureId, kind: "sale_in", saleId: { isNotNull: true } },
    columns: { saleId: true, amountMoney: true },
  });
  const ids = taken.flatMap((one) => (one.saleId ? [one.saleId] : []));
  if (ids.length === 0) {
    return 0;
  }
  const sales = await tx.query.sale.findMany({
    where: { farmId, id: { in: ids } },
    columns: { id: true, priceMoney: true },
  });
  const price = new Map(sales.map((one) => [one.id, one.priceMoney]));
  return taken.reduce(
    (sum, one) =>
      sum + (price.get(one.saleId ?? "") ?? one.amountMoney) - one.amountMoney,
    0
  );
};

/**
 * What a buyer paid for a Venture's Animal, landing in that Venture's account.
 *
 * Written from the Sale rather than beside it, so that putting the Sale's price right moves this with
 * it: two records of one payment that can drift apart are two records an Investor can be shown in turn.
 * A beast given away fetches nothing and moves nothing.
 */
export const bookSaleProceeds = async (
  tx: Tx,
  sale: {
    id: string;
    farmId: string;
    /** Whose Animal she was when she left, or nothing for the Farm's own. */
    ventureId: string | null;
    priceMoney: number;
    soldAt: Date;
    /** What the movement is looked up by: the transfer's reference where she was paid for by bank, as the account's
     *  statement reads it; otherwise her tag, for money that came off a buyer at the livestock market. */
    reference: string;
    /** Taken in cash: held in the hand that took it, and not in the account, until a deposit carries it there. */
    inCash?: boolean;
  },
  now: Date,
  recordedBy: string | null
) => {
  const already = await tx.query.ventureMovement.findFirst({
    where: { farmId: sale.farmId, saleId: sale.id },
    columns: { id: true, handoverId: true, ventureId: true },
  });
  // A settled Venture's account is closed: a Sale put right after it moves the costing, and the difference is a
  // Settlement Adjustment, paid from or to the Farm's own books (the Owner, 2026-10-07). Rewritten here, the closed
  // account read less or more than nothing and its last Bank Check went out for good.
  const hers = [already?.ventureId, sale.ventureId].filter(
    (one): one is string => typeof one === "string"
  );
  const settled =
    hers.length === 0
      ? []
      : await tx.query.venture.findMany({
          where: { farmId: sale.farmId, id: { in: hers }, state: "settled" },
          columns: { id: true },
        });
  if (settled.length > 0) {
    return;
  }
  const itsOwn = sale.priceMoney > 0 ? sale.ventureId : null;
  if (already && itsOwn === null) {
    // Not a movement put right but a movement that should never have been written: a Correction saying
    // she was the Farm's, or that she was given away, says this money never reached the account. That
    // is not the Investor's capital appearing never to have moved — it is the farm no longer claiming
    // a payment it does not hold.
    await tx
      .delete(ventureMovement)
      .where(
        and(
          eq(ventureMovement.id, already.id),
          eq(ventureMovement.farmId, sale.farmId)
        )
      );
    return;
  }
  if (itsOwn === null) {
    return;
  }
  // Not deposited yet: the notes are in the hand that took them, and the Venture Account has nothing of it until a
  // deposit writes the movement, dated the day it went in. A Correction to its price moves what the hand holds.
  if (!already && sale.inCash) {
    return;
  }
  if (already) {
    // The Venture as well as the figure: a Correction may say she was another Venture's all along, and
    // what she fetched belongs where she did.
    await tx
      .update(ventureMovement)
      .set({
        ventureId: itsOwn,
        amountMoney: sale.priceMoney,
        // Paid by bank, it reached the account the day she was sold, and moves with that day when it is put right; a
        // deposit of cash keeps the day it went in.
        ...(already.handoverId ? {} : { movedOn: farmDayOf(sale.soldAt) }),
      })
      .where(
        and(
          eq(ventureMovement.id, already.id),
          eq(ventureMovement.farmId, sale.farmId)
        )
      );
    return;
  }
  await tx.insert(ventureMovement).values({
    id: uuidv7(now),
    farmId: sale.farmId,
    ventureId: itsOwn,
    kind: "sale_in",
    saleId: sale.id,
    amountMoney: sale.priceMoney,
    movedOn: farmDayOf(sale.soldAt),
    reference: sale.reference,
    recordedBy,
    createdAt: now,
  });
};

/** Which Animals a Venture still has, by tag: neither sold, nor dead, nor culled. */
export const stillHersOf = (
  tx: Pick<Tx, "query">,
  farmId: string,
  ventureId: string
) =>
  tx.query.animal.findMany({
    where: {
      farmId,
      ownerVentureId: ventureId,
      state: { notIn: [...EXIT_STATES] },
    },
    columns: { id: true, tagNumber: true },
    orderBy: { tagNumber: "asc", id: "asc" },
  });

/** What one Animal is worth at a live-weight rate, as the farm rounds it. */

/**
 * How many Animals each Venture still has: neither sold, nor dead, nor culled.
 *
 * What a Wind-up Period is measured against: past its last day with any of them still hers is the
 * Venture that cannot settle on time. Whether a Settlement then refuses is the Settlement's own rule
 * and not kept here.
 */
export const stillHersByEach = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  ids: readonly string[]
): Promise<Map<string, number>> => {
  const stillHers = new Map(ids.map((id) => [id, 0]));
  if (ids.length === 0) {
    return stillHers;
  }
  const hers = await tx.query.animal.findMany({
    where: {
      farmId,
      ownerVentureId: { in: [...ids] },
      state: { notIn: [...EXIT_STATES] },
    },
    columns: { ownerVentureId: true },
  });
  for (const one of hers) {
    if (one.ownerVentureId) {
      stillHers.set(
        one.ownerVentureId,
        (stillHers.get(one.ownerVentureId) ?? 0) + 1
      );
    }
  }
  return stillHers;
};

/**
 * Whose an Animal was on a given day — her owner then, not her owner now.
 *
 * What every sum narrowed to a Venture is filtered by: a month's feed belongs to whoever owned her that
 * month, and reading it off today's owner charges one Investor for another's animal for good.
 */
export const ownedThenByOf = async (
  tx: Pick<Tx, "query">,
  farmId: string
): Promise<(animalId: string, at: Date) => string | null> => {
  const nowOwned = await tx.query.animal.findMany({
    where: { farmId },
    columns: { id: true, ownerVentureId: true },
  });
  const ownsNow = new Map(nowOwned.map((one) => [one.id, one.ownerVentureId]));
  const changed = await ownersOverTime(tx, farmId);
  const ownerAt = (animalId: string, at: Date): string | null => {
    const hers = changed.get(animalId);
    if (!hers) {
      // Never sold between purses, so she has belonged to the same owner throughout.
      return ownsNow.get(animalId) ?? null;
    }
    // The last change on or before that day is who owned her then.
    let owner = hers[0]?.ventureId ?? null;
    for (const span of hers) {
      if (span.from <= at) {
        owner = span.ventureId;
      }
    }
    return owner;
  };
  return ownerAt;
};

/** One bank check as the trail records it. */
export const readBankCheck = async (tx: Tx, farmId: string, id: string) => {
  const row = await tx.query.ventureBankCheck.findFirst({
    where: { id, farmId },
  });
  return row
    ? {
        ventureId: row.ventureId,
        forMonth: row.forMonth,
        readMoney: row.readMoney,
        expectedMoney: row.expectedMoney,
        note: row.note,
      }
    : null;
};

/** One Venture Movement as the trail records it: whose money, which way, how much and against what
 *  reference. */
export const readMovement = async (tx: Tx, farmId: string, id: string) => {
  const row = await tx.query.ventureMovement.findFirst({
    where: { id, farmId },
  });
  return row
    ? {
        ventureId: row.ventureId,
        kind: row.kind,
        agreementId: row.agreementId,
        buyingTripId: row.buyingTripId,
        amountMoney: row.amountMoney,
        movedOn: row.movedOn,
        reference: row.reference,
        refundsId: row.refundsId,
        reconciledAt: row.reconciledAt,
      }
    : null;
};

/** The Venture as the trail records it. */
export const readVenture = async (tx: Tx, farmId: string, id: string) => {
  const row = await tx.query.venture.findFirst({ where: { id, farmId } });
  if (!row) {
    return null;
  }
  const held = await heldByEach(tx, farmId, [row.id]);
  const signed = await signedForEach(tx, farmId, [row.id]);
  const farmRow = await tx.query.farm.findFirst({
    where: { id: farmId },
    columns: { runningBudgetWarnMoney: true, windUpDays: true },
  });
  const bank = await bankStandingOf(tx, farmId, [row.id]);
  const stillHers = await stillHersByEach(tx, farmId, [row.id]);
  return ventureView(row, held.get(row.id), signed.get(row.id), {
    warnBelowMoney: farmRow?.runningBudgetWarnMoney ?? 0,
    bank: bank.get(row.id) ?? NEVER_CHECKED,
    windUpDays: farmRow?.windUpDays ?? 0,
    stillHers: stillHers.get(row.id) ?? 0,
    // The trail keeps what the account holds. What the Farm is owed is the live costing's, read where it is shown —
    // and worked out here it would take the whole farm's costing for every act on a Venture.
    owedTheFarmMoney: 0,
  });
};

/**
 * A Venture put back where it stood when the Sale that made it Selling is voided — written against the wrong animal, so
 * none of its animals has been sold after all. Left Selling where another of its animals has been sold since.
 */
export const backFromSellingOnAVoid = async (
  tx: Tx,
  farmId: string,
  ventureId: string,
  stoodAt: VentureState,
  /** The void's own `recordEvent`, so the move is on the same transaction as the void that caused it. */
  trail: (
    tx: Tx,
    event: { entity: AuditEntity; entityId: string; action: "update" },
    snapshots: { before?: SnapshotValue; after?: SnapshotValue }
  ) => Promise<string>
) => {
  const row = await tx.query.venture.findFirst({
    where: { id: ventureId, farmId },
    columns: { state: true },
  });
  if (row?.state !== "selling") {
    return;
  }
  const [another] = await tx
    .select({ id: saleTable.id })
    .from(saleTable)
    .innerJoin(animal, eq(animal.id, saleTable.animalId))
    .where(
      and(eq(saleTable.farmId, farmId), eq(animal.ownerVentureId, ventureId))
    )
    .limit(1);
  if (another) {
    return;
  }
  const before = await readVenture(tx, farmId, ventureId);
  await tx
    .update(venture)
    .set({ state: stoodAt })
    .where(eq(venture.id, ventureId));
  await trail(
    tx,
    { entity: "venture", entityId: ventureId, action: "update" },
    { before, after: await readVenture(tx, farmId, ventureId) }
  );
};

/**
 * A Venture keeping up with its own animals: the first of them sold is what makes it Selling.
 *
 * A fact rather than a chore — the Owner is not asked to remember, and the Manager selling at the livestock market
 * is not asked to know whose animal she is selling. Nothing to do once it is already Selling, so a
 * second Sale writes no second event. Says where it stood before, or nothing where it did not move.
 */
export const reachesSellingOnASale = async (
  tx: Tx,
  farmId: string,
  ventureId: string,
  /** How the change is recorded — the Sale's own `recordEvent`, so the move is on the same
   *  transaction as the Sale that caused it. */
  trail: (
    tx: Tx,
    event: { entity: AuditEntity; entityId: string; action: "update" },
    snapshots: { before?: SnapshotValue; after?: SnapshotValue }
  ) => Promise<string>
) => {
  const row = await tx.query.venture.findFirst({
    where: { id: ventureId, farmId },
    columns: { state: true },
  });
  if (row && hasEnded(row.state)) {
    // Its books are closed and its money has gone. An Animal of its cannot be sold, because the taka
    // would land in an account whose Settlement has already said what it held — and that Settlement is
    // what every Investor was paid on.
    throw new ORPCError("BAD_REQUEST", {
      message: `That Animal belongs to a Venture that is ${row.state}`,
      data: { refusal: "venture_wrong_state" },
    });
  }
  if (!(row && mayMoveTo(row.state, "selling"))) {
    // Already Selling: it is where a Sale would put it, and there is nothing to record.
    return null;
  }
  const before = await readVenture(tx, farmId, ventureId);
  await tx
    .update(venture)
    .set({ state: "selling" })
    .where(eq(venture.id, ventureId));
  await trail(
    tx,
    { entity: "venture", entityId: ventureId, action: "update" },
    { before, after: await readVenture(tx, farmId, ventureId) }
  );
  // Said rather than acted on here: the run turning back into money is one of the four moments an
  // Investor hears at, and this is the one place that knows it was the *first* Sale — the state only
  // moves once. Telling him is the caller's, because a store that told anybody would have to reach
  // back into the notices and make a circle of the imports. Where it stood is the Sale's to keep, should it be voided.
  return row.state;
};

/**
 * Refuses money out of a Venture's Cattle Budget past what it holds — a Float drawn, a bull at the gate paid from the
 * account, an Animal bought from another purse — less what this same payment already took, where it is being put
 * right. Asked behind the Farm lock, inside the write: what the budget holds is only true until the next payment
 * commits. The one place the rule is written.
 */
export const assertCattleBudgetHolds = async (
  tx: Tx,
  farmId: string,
  run: Parameters<typeof budgetsOf>[0] & { id: string },
  amountMoney: number,
  { alreadyPaidMoney = 0 }: { alreadyPaidMoney?: number } = {}
): Promise<void> => {
  const held = await heldByEach(tx, farmId, [run.id]);
  // Its signed Units too: paid by the month, its cattle money is what their Cattle Parts brought in.
  const signed = await signedForEach(tx, farmId, [run.id]);
  const { cattleBudgetHeldMoney } = budgetsOf(
    run,
    held.get(run.id),
    signed.get(run.id)?.units ?? 0
  );
  const room = cattleBudgetHeldMoney + alreadyPaidMoney;
  if (amountMoney > room) {
    throw new ORPCError("BAD_REQUEST", {
      message: `The Cattle Budget is holding ${room}`,
      data: { refusal: "cattle_budget_short" },
    });
  }
};
