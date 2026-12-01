import { farmDayOf, takesCapital, towardsTheFloor } from "@OpenFarm/domain";

import type { orpc } from "@/utils/orpc";

/** A Venture as the list answers it. */
export type Venture = Awaited<
  ReturnType<typeof orpc.ventures.list.call>
>[number];

/**
 * Whether the Wind-up Period has run out with Animals still hers.
 *
 * The one condition, so the warning, the act it calls for and the Owner's own page cannot disagree —
 * being told the run is over while the button that ends it is not there would be worse than not being
 * told. Written without a closing angle bracket because the guard against untranslated JSX text reads
 * one as the end of a tag.
 *
 * Worked out where it is read rather than sent down with the Venture, on purpose: a fortnight-old cached
 * answer was written before either figure existed and says nothing about either, and a stale `true` is a
 * screen telling her a run is over on the strength of a date that has since moved.
 */
export const pastWindUp = (venture: Venture) =>
  // Fattening as well as selling: a run whose animals never went to market is past its window all the same,
  // and what is left of it has to be bought back before it can settle.
  (venture.state === "selling" || venture.state === "fattening") &&
  (venture.animalsStanding ?? 0) !== 0 &&
  (venture.windUpEndsOn ?? "9999-12-31") < farmDayOf(new Date());

/** Whether its Floor is counted in the Units signed for and not the money held, which a screen has to say, because
 *  the two read very differently beside what has come in. An answer cached before Ventures were paid by the month says
 *  nothing, and is one paid before buying. */
export const floorCountsSigned = (venture: Venture) =>
  venture.capitalPaid === "by_the_month";

/** What a Venture has towards its Floor: the one figure the Floor's line, its bar and the words beside them read. */
export const towardsItsFloor = (venture: Venture) =>
  towardsTheFloor({
    capitalPaid: floorCountsSigned(venture) ? "by_the_month" : "before_buying",
    heldMoney: venture.capitalInMoney,
    signedUnits: venture.signedFor.units,
    unitPriceMoney: venture.unitPriceMoney,
  });

/**
 * How far a Venture still is from its Floor, and so whether buying may start.
 *
 * Paid before buying, the farm judges on what the account **holds** — "money sent back is not money to start on" — and
 * on a Venture still Open nothing has gone back, so what arrived is what it holds. Should a refund ever reach one
 * before it starts buying, `towardsItsFloor` is the line to move onto the balance, and the server will already be
 * refusing what this still offers.
 */
export const shortOfFloor = (venture: Venture) =>
  venture.floorMoney - towardsItsFloor(venture);

/** Paid by the month: the signed Units' Cattle Part still to come, which the buying waits on as well as the Floor. An
 *  answer cached before Ventures were paid by the month has none, and is a Venture paid before buying. */
export const cattleMoneyShort = (venture: Venture) =>
  venture.cattleMoneyShortMoney ?? 0;

/** Whether it takes capital today: any Venture while Open, and one paid by the month while it buys and fattens. An
 *  answer cached before Ventures were paid by the month is one paid before buying. */
export const takesCapitalNow = (venture: Venture) =>
  takesCapital({
    state: venture.state,
    capitalPaid: venture.capitalPaid ?? "before_buying",
  });

/** What an Open Venture has raised so far: capital in, less any sent back — an Agreement rescinded before buying gets
 *  its money back (ADR 0036). Once it runs, what came in; a called-off one sends everything back and says so apart. An
 *  answer cached before refunds were said has none. */
export const raisedMoney = (venture: Venture) =>
  venture.state === "open"
    ? venture.capitalInMoney - (venture.refundedMoney ?? 0)
    : venture.capitalInMoney;

/** Whether the buying may start: the Floor met. Paid by the month and short of the signed Cattle Parts, it may still
 *  start, with the Owner saying how much is short (ADR 0036). */
export const mayStartBuying = (venture: Venture) => shortOfFloor(venture) <= 0;

/** How many days before its decision date an Open Venture short of its Floor starts asking for the Owner:
 *  a week, the time it takes to chase the signatures and the money still owed, or to decide to call it off. */
const DECIDE_BY_WARNING_DAYS = 7;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Whether an Open Venture is at or past the day it has to be decided by with its Floor still unmet.
 *
 * That day is when the Owner either starts buying or calls the run off and sends the money back, and a run
 * that reaches it unmet has only the second — so it is said a week ahead, while there is still time to
 * find the rest, rather than on the day.
 */
export const decisionIsDue = (venture: Venture, now = new Date()) => {
  const warnFrom = farmDayOf(
    new Date(now.getTime() + DECIDE_BY_WARNING_DAYS * ONE_DAY_MS)
  );
  // Named, and this way round, because the guard against untranslated JSX text reads a closing angle
  // bracket in an expression as the end of a tag.
  const decisionWithinTheWeek = venture.decideBy <= warnFrom;
  return (
    venture.state === "open" &&
    shortOfFloor(venture) > 0 &&
    decisionWithinTheWeek
  );
};

/** How a Venture's account stands against the bank, as it is read on both screens that read it. */
export interface BankStanding {
  lastCheckedMonth: string | null;
  monthsOut: string[];
  monthsStale?: string[];
}

/**
 * The months still out, told apart: one nobody's statement has been read against since the farm changed
 * its mind about it, and one that was read and did not agree.
 *
 * They are different problems — a stale month needs the statement read again, a disagreeing one needs
 * explaining — and a month that is both is only the first. A fortnight-old cache was written before a
 * month could go stale and says nothing about one, which is why the field is optional.
 */
export const monthsStillOut = (bank: BankStanding | undefined) => {
  const stale = bank?.monthsStale ?? [];
  return {
    stale,
    disagreed: (bank?.monthsOut ?? []).filter(
      (month) => !stale.includes(month)
    ),
  };
};

/**
 * What is wrong with a Venture, in the farm's own words.
 *
 * A bank month that disagrees and one that went stale are told apart, because they are different
 * problems: a stale month needs the statement read again, a disagreeing one needs explaining. A month
 * nobody has opened yet is not here at all — that is a gap rather than trouble, and the Venture's own
 * card says so quietly.
 */
export type VentureTrouble =
  | { word: "decision_due"; decideBy: string; shortMoney: number }
  | { word: "decision_due_unsigned"; decideBy: string; shortMoney: number }
  | { word: "pay_in_notes"; count: number }
  | { word: "running_budget_low"; leftMoney: number }
  | { word: "past_wind_up"; standing: number }
  | { word: "bank_disagrees"; months: string[] }
  | { word: "bank_stale"; months: string[] }
  | { word: "sums_missed"; missedMoney: number }
  | { word: "reimbursement_due"; month: string; owedMoney: number }
  | { word: "statements_due"; count: number }
  | { word: "requests_waiting"; count: number }
  | { word: "payouts_unsent"; count: number };

/**
 * The money, papers and answers a Venture waits on her for, each said only when there is something: Monthly Sums its
 * Investors have missed, the month just over it owes the Farm, this month's progress statements, Requests to Join, and
 * payouts approved but not sent. Every one missing from an answer kept from before it was counted, and read as nothing.
 */
const waitingOnHer = (venture: Venture): VentureTrouble[] => {
  const troubles: VentureTrouble[] = [];
  const missedMoney = venture.sumsMissedMoney ?? 0;
  if (missedMoney > 0) {
    troubles.push({ word: "sums_missed", missedMoney });
  }
  const owed = venture.reimbursementDue ?? null;
  if (owed) {
    troubles.push({
      word: "reimbursement_due",
      month: owed.month,
      owedMoney: owed.owedMoney,
    });
  }
  const counted = [
    ["statements_due", venture.statementsDue],
    ["requests_waiting", venture.requestsWaiting],
    ["payouts_unsent", venture.payoutsUnsent],
  ] as const;
  for (const [word, count] of counted) {
    if ((count ?? 0) > 0) {
      troubles.push({ word, count: count ?? 0 });
    }
  }
  return troubles;
};

/**
 * Everything about one Venture that wants the Owner.
 *
 * Asked of what the Venture is, never of what state it is in: each of these is already true or not on
 * its own terms, and starting from the state is how the Statements button, the Settlement button and
 * the budget line each came to be drawn for the wrong runs.
 *
 * There is deliberately nothing here for "running over cost". `drawFloat` and the Internal Sale both
 * refuse to spend more than the Cattle Budget is holding, so it cannot be overdrawn — the Running
 * Budget falling low is the farm's one way of saying a run is going over, and a second figure saying
 * the same thing differently would only disagree with it.
 */
export const troubleWith = (venture: Venture): VentureTrouble[] => {
  const troubles: VentureTrouble[] = [];
  if (decisionIsDue(venture)) {
    troubles.push({
      // Paid by the month, what would meet the Floor in time is more signatures, not more money in.
      word: floorCountsSigned(venture)
        ? "decision_due_unsigned"
        : "decision_due",
      decideBy: venture.decideBy,
      shortMoney: shortOfFloor(venture),
    });
  }
  // Investors who say they have sent money are waiting on her to find it (ADR 0018). Missing from an answer cached
  // before notes were counted.
  const notes = venture.payInNotesWaiting ?? 0;
  if (notes > 0) {
    troubles.push({ word: "pay_in_notes", count: notes });
  }
  if (venture.runningBudgetLow) {
    troubles.push({
      word: "running_budget_low",
      // What is really left: what the account holds less what its animals have cost the Farm since the last
      // Reimbursement. Missing from an answer cached before it was said.
      leftMoney:
        (venture.runningBudgetHeldMoney ?? 0) - (venture.owedTheFarmMoney ?? 0),
    });
  }
  if (pastWindUp(venture)) {
    troubles.push({
      word: "past_wind_up",
      standing: venture.animalsStanding ?? 0,
    });
  }
  // A run that was called off refunded every taka and has no figures resting on it, so a month of its
  // that disagrees is history rather than something she can act on. A **settled** one is different: its
  // Settlement could not have closed while a month was out, so a month that has gone out since means
  // the figures everybody was paid on no longer read the same, and she is owed that news.
  if (venture.state !== "canceled") {
    const { stale, disagreed } = monthsStillOut(venture.bank);
    if (stale.length > 0) {
      troubles.push({ word: "bank_stale", months: stale });
    }
    if (disagreed.length > 0) {
      troubles.push({ word: "bank_disagrees", months: disagreed });
    }
  }
  troubles.push(...waitingOnHer(venture));
  return troubles;
};

/** One Venture and what is wrong with it, for the Owner's own page. */
export interface VentureNeedingHer {
  id: string;
  name: string;
  troubles: VentureTrouble[];
}

/** The Ventures that want her, in the order the list gave them, and none of the ones that do not. */
export const venturesNeedingHer = (
  ventures: Venture[] | undefined
): VentureNeedingHer[] =>
  (ventures ?? [])
    .map((one) => ({
      id: one.id,
      name: one.name,
      troubles: troubleWith(one),
    }))
    .filter((one) => one.troubles.length > 0);
