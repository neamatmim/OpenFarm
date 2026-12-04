import type { Database } from "@OpenFarm/db";
import type {
  FinancialYear,
  PenHistoryLine,
  YearRules,
} from "@OpenFarm/domain";
import {
  billsOwingAt,
  capitalEmployedOf,
  cashFlowOf,
  cashPositionOf,
  cropsOver,
  farmDayOf,
  financialYearsBack,
  financialYearStarting,
  headDaysBySide,
  litersPerCowMilked,
  milkPriceOf,
  monthHasBegun,
  monthRangeOf,
  monthsEndingIn,
  monthsFromTo,
  monthsOfFinancialYear,
  monthsReturnOf,
  owedToSuppliersByAge,
  receivablesByAge,
  roundLiters,
  roundMoney,
  sideResultsOf,
  inThePitAt,
  stockLedger,
  storeValueOf,
  summarizeMoney,
} from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { CapitalBooks } from "./capital-store";
import { animalsAt, capitalBooksOf, venturesCapitalAt } from "./capital-store";
import { handsHeldAt } from "./cash-store";
import { changesMadeIn, closingOf } from "./closed-month-store";
import {
  chargedOf,
  costsBySide,
  farmCosts,
  narrowedToEach,
  boughtInOf,
  theFarmsOwn,
} from "./cost-store";
import { cropsGaveIn } from "./crop-month-store";
import { farmAccountsHeldAt } from "./farm-account-store";
import { bookAt } from "./medicine-stock";
import { moneyForTheAccountant } from "./money-export-store";
import { THE_FARMS_PURSE } from "./money-store";
import type { OverheadMoneyOn } from "./overhead-store";
import { overheadMoneyIn, overheadsOf } from "./overhead-store";
import {
  milkFetched,
  receivableOfBuyers,
  writtenOffByItem,
} from "./receivable-store";
import { approvedSettlementOf } from "./settlement-store";
import { feedStoreOf } from "./stock-store";
import { heldBySuppliers } from "./supplier-held-store";
import { supplierBillsOf } from "./supplier-store";
import { planAgainstActual } from "./venture-plan-store";
import { ownedThenByOf, ownersOverTime } from "./venture-store";
import { yearRulesOf } from "./year-store";

/** How far back the Owner reads the farm month by month: a year, this month among them. */
export const MONTHS_READ = 12;

/** Each Venture that has not been called off, against the plan it opened on: what the plan said it would make, what it
 *  is projected to make now while it runs, and what it made once it settled. */
const venturesAgainstPlan = async (
  db: Database,
  farm: { id: string; ventureInvestorsPercent: number },
  now: Date
) => {
  const rows = await db.query.venture.findMany({
    where: { farmId: farm.id, state: { ne: "canceled" } },
    orderBy: { ordinal: "asc" },
  });
  return await Promise.all(
    rows.map(async (row) => {
      const [measured, settled] = await Promise.all([
        planAgainstActual(db, farm.id, row, farm.ventureInvestorsPercent, now),
        row.state === "settled"
          ? approvedSettlementOf(db, farm.id, row.id)
          : null,
      ]);
      return {
        id: row.id,
        ordinal: row.ordinal,
        name: row.name,
        state: row.state,
        /** What its plan said it would make, low and high; nothing where it has no plan. */
        planned: measured?.money.planned ?? null,
        /** What it is projected to make now, low and high; nothing once it has ended. */
        projected: measured?.money.projected ?? null,
        /** What its approved Settlement says it made; nothing until then. */
        settledProfitMoney: settled?.row.profitMoney ?? null,
      };
    })
  );
};

/** What a stretch of the monthly report is read as once (`readOver`), and every month in it is cut from. */
interface Read {
  costs: Awaited<ReturnType<typeof farmCosts>>;
  money: Awaited<ReturnType<typeof moneyForTheAccountant>>;
  dispatched: {
    id: string;
    dispatchedAt: Date;
    liters: string;
    pricePerLiterMoney: string | null;
    receivableMoney: number;
    buyerStatementId: string | null;
    buyerStatement: { recordedAt: Date } | null;
  }[];
  /** What stays written off of each Dispatch: milk a buyer never paid for did not fetch its price. */
  writtenOff: ReadonlyMap<string, number>;
  overheadMoney: OverheadMoneyOn[];
  /** What was spent on the Crops, in none of the Overheads, and what they gave (ADR 0045). */
  onCrops: OverheadMoneyOn[];
  cropsGave: Awaited<ReturnType<typeof cropsGaveIn>>;
  /** Where every Animal stood, the Ventures' too: the place and the people keep them all, so an Overhead a head a day
   *  is over all of them, where the Sides' figures are over the Farm's own. */
  everyAnimal: PenHistoryLine[];
  /** Whose each Animal was from each moment on: the Farm's (null) or a Venture's. */
  ownersOf: (
    animalId: string
  ) => readonly { from: Date; ventureId: string | null }[];
  now: Date;
}

/**
 * One stretch of the farm — a month, or the whole year — as the pages these come from say it: the cash the Farm's purse
 * moved, the milk its Dispatches sold with what a liter fetched, and Costs by Side over the
 * same days, narrowed to the Farm's own animals. Worked over the stretch itself rather than added up from its months, so a year's cost a liter is its
 * costs over its liters, not a mean of twelve.
 */
const figuresOver = (
  { from, until }: { from: Date; until: Date },
  {
    costs,
    money,
    dispatched,
    writtenOff,
    overheadMoney,
    onCrops,
    cropsGave,
    everyAnimal,
    ownersOf,
    now,
  }: Read
) => {
  const within = (at: Date) => at >= from && at < until;
  const sides = costsBySide(costs, { from, until });
  const cash = summarizeMoney(money.filter((one) => within(one.occurredAt)));
  // Milk whose price is still to follow is liters, not money: said apart, never counted at a price nobody has set.
  const fetched = milkFetched(
    dispatched.filter((one) => within(one.dispatchedAt)),
    writtenOff
  );
  const milk = milkPriceOf(fetched.priced);
  // Milk of the stretch a Buyer Statement priced only after it ended: in its milk money, and owed from the statement —
  // in no Receivable at its end — so the report says it beside the money, and the stretch ties (ADR 0033).
  const pricedAfter = fetched.priced.filter(
    (one) =>
      one.row.buyerStatement !== null &&
      one.row.buyerStatement.recordedAt >= until
  );
  const sold = sides.soldFattening.animals;
  const overheads = overheadsOf(
    overheadMoney,
    everyAnimal,
    { from, until },
    now
  );
  const crops = cropsOver(
    cropsGave.filter((one) => within(one.occurredAt)),
    onCrops.filter((one) => within(one.occurredAt)).map((one) => one.amount)
  );
  const results = sideResultsOf({
    dairy: {
      broughtInMoney: milk?.amount ?? 0,
      chargedMoney: roundMoney(chargedOf(sides.dairy)),
    },
    fattening: {
      broughtInMoney: roundMoney(
        sold.reduce((sum, one) => sum + (one.saleMoney ?? 0), 0)
      ),
      marginMoney: sold.length === 0 ? null : sides.soldFattening.marginMoney,
    },
    crops,
    overheadsMoney: overheads.totalMoney,
    // Over the same days the Overheads a head a day are: up to now and no further.
    headDays: headDaysBySide(everyAnimal, ownersOf, {
      from,
      until: until < now ? until : now,
    }),
  });
  return {
    // The cash that moved, the money outside the results among it (ADR 0027): a loan in is cash in, never income.
    money: {
      inMoney: cash.cash.inMoney,
      outMoney: cash.cash.outMoney,
      netMoney: cash.cash.netMoney,
      /** Money Events in it still waiting for the Owner, counted in the figures above as the accountant's are. */
      awaitingCount: cash.awaiting.count,
    },
    dairy: {
      milkSoldMoney: milk?.amount ?? 0,
      litersSold: milk?.liters ?? 0,
      /** Milk sent in it whose price is still to follow, for its buyer's statement to set: in no money above. */
      litersPriceToFollow: fetched.toFollowLiters,
      /** Of the milk sold, what Buyer Statements recorded after it ended priced, its liters, and the farm days they
       *  were recorded on: owed from then, so in no Receivable at its end. */
      pricedAfterMoney: roundMoney(
        pricedAfter.reduce(
          (sum, one) => sum + one.liters * one.pricePerLiterMoney,
          0
        )
      ),
      pricedAfterLiters: roundLiters(
        pricedAfter.reduce((sum, one) => sum + one.liters, 0)
      ),
      pricedAfterOn: [
        ...new Set(
          pricedAfter.flatMap((one) =>
            one.row.buyerStatement
              ? [farmDayOf(one.row.buyerStatement.recordedAt)]
              : []
          )
        ),
      ].toSorted(),
      /** What a liter fetched; nothing where no milk left. */
      fetchedPerLiterMoney: milk?.moneyPerLiter ?? null,
      /** Everything charged to the dairy side's animals in it. */
      chargedMoney: roundMoney(chargedOf(sides.dairy)),
      litersToBulk: sides.dairy.litersToBulk,
      /** Liters to Bulk for each cow milked, a day: what the herd gives a cow, apart from how many it has. */
      litersPerCowMilked: litersPerCowMilked(costs.liters, { from, until }),
      costPerLiterMoney: sides.dairy.costPerLiterMoney,
      unpricedKg: sides.dairy.unpricedKg,
      uncostedDoses: sides.dairy.uncostedDoses,
    },
    fattening: {
      /** Everything charged to the fattening side's animals in it, sold or standing. */
      chargedMoney: roundMoney(chargedOf(sides.fattening)),
      sold: sold.length,
      /** The whole-life Margins of the fattening animals sold in it; nothing where none was. */
      marginMoney: sold.length === 0 ? null : sides.soldFattening.marginMoney,
      unpricedKg: sides.fattening.unpricedKg,
      uncostedDoses: sides.fattening.uncostedDoses,
    },
    /** What running the place cost in it, and a head a day — charged to no Side above. */
    overheads: {
      amount: overheads.totalMoney,
      perHeadPerDayMoney: overheads.perHeadPerDayMoney,
    },
    /** What the Crops gave in it, less what was spent on them in it: in no Side's figure and no Overhead (ADR 0045). */
    crops,
    /** What each Side came to, before and after its share of the Overheads, and the Farm with them (ADR 0023). */
    results,
  };
};

/** The farm the end of a stretch is read for: its own days before a Receivable that names none is overdue. */
interface EndFarm {
  id: string;
  receivableDays: number;
}

/**
 * The Farm's own money at a moment (CONTEXT.md: **Cash Position**), with the Farm Accounts not yet read by then named:
 * the one figure for "how much have we got", worked out as the month's report works out its end.
 */
export const farmsOwnMoneyAt = async (
  db: Database,
  farmId: string,
  at: Date
) => {
  const [hands, accounts] = await Promise.all([
    // A hand holds what moved up to and at the moment before; an account what moved before it.
    handsHeldAt(db, farmId, new Date(at.getTime() - 1)),
    farmAccountsHeldAt(db, farmId, at),
  ]);
  // A retired account nobody ever read was put away unused: no statement of it is awaited, so it is not counted as
  // waiting for one, nor named.
  const counted = accounts.filter(
    (one) => !(one.retired && one.heldMoney === null)
  );
  return {
    position: cashPositionOf({
      hands,
      accounts: counted.map((one) => one.heldMoney),
    }),
    notReadNames: counted
      .filter((one) => one.heldMoney === null)
      .map((one) => one.name),
  };
};

/** What the Farm held of its own money at a moment: the hands' notes less the Ventures', and its Farm Accounts. */
const cashAt = async (db: Database, farmId: string, at: Date) => {
  const own = await farmsOwnMoneyAt(db, farmId, at);
  return own.position;
};

/**
 * Where the Farm stood at the end of a stretch — or now, for one still going (ADR 0023): what buyers owed, by age, what
 * it owed its Suppliers, by age, what the store held, in taka, the Farm's own money, and what it had tied up, at cost.
 */
const atTheEndOf = async (
  db: Database,
  farm: EndFarm,
  until: Date,
  now: Date,
  books: CapitalBooks,
  bills: Awaited<ReturnType<typeof supplierBillsOf>>
) => {
  const end = until < now ? until : now;
  // Its last moment, and the farm day it ended on: its last, or today.
  const last = new Date(end.getTime() - 1);
  const lastDay = farmDayOf(last);
  const [buyers, feed, medicine, cash, withSuppliersMoney] = await Promise.all([
    receivableOfBuyers(db, farm.id, { asOf: lastDay }),
    feedStoreOf(db, farm.id),
    // Every count up to then set against it: no count is being put right.
    bookAt(db, farm.id, last, ""),
    cashAt(db, farm.id, end),
    heldBySuppliers(db, farm.id, lastDay),
  ]);
  const receivables = receivablesByAge(
    buyers.flatMap((buyer) => buyer.kinds.flatMap((kind) => kind.items)),
    lastDay,
    farm.receivableDays
  );
  const owedToSuppliers = owedToSuppliersByAge(
    billsOwingAt(bills, lastDay),
    lastDay
  );
  const store = storeValueOf({
    feed: [...feed.movements.values()].map((movements) =>
      stockLedger(movements, last)
    ),
    inThePit: inThePitAt(feed.makings, last),
    medicine: [...medicine.values()],
  });
  return {
    /** What buyers owed at its end, by the days since each Sale or Dispatch left, and what of it was overdue. */
    receivables,
    /** What the Farm owed its Suppliers at its end, by the days since each bill's date, and what of it was past due. */
    owedToSuppliers,
    /** What the store held at its end: the feed at its average price, the medicine at a dose's. */
    store,
    /** What the Farm had tied up at its end, at cost: its animals by Side, its capital in Ventures, the store, the
     *  Receivables, what Suppliers hold of its own — less what it owed its Suppliers for feed not yet paid for. */
    capital: capitalEmployedOf({
      at: last,
      animals: animalsAt(books, last),
      venturesMoney: venturesCapitalAt(books, end),
      storeMoney: store.totalMoney,
      receivablesMoney: receivables.owingMoney,
      withSuppliersMoney,
      owedToSuppliersMoney: owedToSuppliers.owingMoney,
    }),
    /** The Farm's own money at its end: in the hands, less the Ventures', and in its Farm Accounts. */
    cash,
  };
};

/** Where the Farm stood at a stretch's end (`atTheEndOf`). */
type AtTheEnd = Awaited<ReturnType<typeof atTheEndOf>>;

/**
 * A month's figures with where the Farm stood as it began and ended (ADR 0023): its end, the cash flow between the two,
 * and what its capital made — each Side's Result after Overheads over its capital at the two ends.
 */
const withItsEnds = (
  figures: ReturnType<typeof figuresOver>,
  began: AtTheEnd,
  ended: AtTheEnd
) => ({
  ...figures,
  atEnd: ended,
  cashFlow: cashFlowOf(began.cash, ended.cash, figures.money),
  monthsReturn: monthsReturnOf(
    {
      dairy: figures.results.dairy.afterOverheadsMoney,
      fattening: figures.results.fattening.afterOverheadsMoney,
      farm: figures.results.farm.afterOverheadsMoney,
    },
    began.capital,
    ended.capital
  ),
});

/** The day the Farm's purse first moved a taka, or today for a farm whose purse has moved nothing yet. */
const firstDayKept = async (db: Database, farmId: string, today: string) => {
  const first = await db.query.moneyEvent.findFirst({
    where: { farmId, purseVentureId: THE_FARMS_PURSE },
    orderBy: { occurredAt: "asc" },
    columns: { occurredAt: true },
  });
  const firstDay = first ? farmDayOf(first.occurredAt) : today;
  return firstDay < today ? firstDay : today;
};

/**
 * The financial years the farm has kept money in, newest first: this one, back to the year of the first taka its purse
 * ever moved, each its own length (ADR 0016, 0017). This year alone for a farm whose purse has moved nothing yet.
 */
const financialYearsKept = async (
  db: Database,
  farmId: string,
  rules: YearRules,
  today: string
): Promise<FinancialYear[]> => {
  const firstDay = await firstDayKept(db, farmId, today);
  return financialYearsBack(rules, today, firstDay);
};

/** The months a report reads: the last `MONTHS_READ`, or a financial year's months that have begun — all of a year
 *  gone by, and this year's up to this month. A month no year begins in, or a year still to come, is refused. */
const monthsRead = (
  rules: YearRules,
  today: string,
  financialYear?: string
): { months: string[]; year: FinancialYear | null } => {
  if (financialYear === undefined) {
    return { months: monthsEndingIn(today, MONTHS_READ), year: null };
  }
  const year = financialYearStarting(rules, financialYear);
  if (!year) {
    throw new ORPCError("BAD_REQUEST", {
      message: `No financial year begins in ${financialYear}`,
      data: { refusal: "no_such_financial_year" },
    });
  }
  if (!monthHasBegun(year.start, today)) {
    throw new ORPCError("BAD_REQUEST", {
      message: `The financial year beginning ${financialYear} has not begun`,
      data: { refusal: "financial_year_not_begun" },
    });
  }
  return {
    months: monthsOfFinancialYear(year).filter((month) =>
      monthHasBegun(month, today)
    ),
    year,
  };
};

/**
 * Everything a stretch of the monthly report is cut from, read once: the Farm's costs narrowed to its own animals, as
 * its purse is its own money — a Venture's are on its own line — the purse's money, the milk dispatched, what stays
 * written off, the Overheads, and where every Animal stood.
 */
const readOver = async (
  db: Database,
  farmId: string,
  span: { from: Date; until: Date },
  now: Date
): Promise<Read> => {
  const [costs, ownedThenBy, money, dispatched, place, gave, changed, owned] =
    await Promise.all([
      farmCosts(db, farmId),
      ownedThenByOf(db, farmId),
      moneyForTheAccountant(db, farmId, span),
      db.query.dispatch.findMany({
        where: {
          farmId,
          dispatchedAt: { gte: span.from, lt: span.until },
        },
        columns: {
          id: true,
          dispatchedAt: true,
          liters: true,
          pricePerLiterMoney: true,
          receivableMoney: true,
          buyerStatementId: true,
        },
        with: { buyerStatement: { columns: { recordedAt: true } } },
      }),
      overheadMoneyIn(db, farmId, span),
      cropsGaveIn(db, farmId, span),
      ownersOverTime(db, farmId),
      db.query.animal.findMany({
        where: { farmId },
        columns: { id: true, ownerVentureId: true },
      }),
    ]);
  const ownsNow = new Map(owned.map((one) => [one.id, one.ownerVentureId]));
  return {
    costs: theFarmsOwn(costs, ownedThenBy, await boughtInOf(db, farmId)),
    money,
    dispatched,
    writtenOff: await writtenOffByItem(db, farmId),
    overheadMoney: place.overheads,
    onCrops: place.onCrops,
    cropsGave: gave,
    everyAnimal: costs.history,
    // Never sold between purses, she has had one owner throughout: her owner now.
    ownersOf: (animalId) =>
      changed.get(animalId) ?? [
        { from: new Date(0), ventureId: ownsNow.get(animalId) ?? null },
      ],
    now,
  };
};

/**
 * The farm month by month, for the Owner: the last `MONTHS_READ` months, or the financial year asked for, oldest
 * first, this one so far, and the year they make together — with the financial years there are to ask for.
 *
 * Nothing here is a sum of its own. Each is the accountant's income and expense of the Farm's purse, the milk its
 * Dispatches sold with what a liter fetched, and Costs by Side — what the dairy cows and the fattening animals were
 * charged, what a liter cost, and the Margins of the fattening animals sold — so a month here reads the same as the
 * same month on the pages those come from, but for one thing: as the purse is the Farm's own money, the animals are
 * the Farm's own, and a Venture's are left to its own line rather than counted twice. Money and costs stay apart: the
 * purse is what moved, and a Side's charges are what its animals ate and were dosed with, bought whenever.
 */
export const monthByMonth = async (
  db: Database,
  farm: { id: string; ventureInvestorsPercent: number },
  now: Date,
  financialYear?: string
) => {
  const today = farmDayOf(now);
  const rules = await yearRulesOf(db, farm.id);
  const { months, year: asked } = monthsRead(rules, today, financialYear);
  const span = {
    from: monthRangeOf(months[0] ?? "").from,
    until: monthRangeOf(months.at(-1) ?? "").until,
  };
  const [read, ventures, financialYears] = await Promise.all([
    readOver(db, farm.id, span, now),
    venturesAgainstPlan(db, farm, now),
    financialYearsKept(db, farm.id, rules, today),
  ]);
  // Each month's charges sorted out of the year's once, rather than every month reading all of them.
  const ranges = months.map(monthRangeOf);
  const narrowed = narrowedToEach(read.costs, [...ranges, span]);
  const over = (range: { from: Date; until: Date }, index: number) =>
    figuresOver(range, { ...read, costs: narrowed[index] ?? read.costs });
  return {
    months: months.map((month, index) => {
      const range = ranges[index] ?? monthRangeOf(month);
      return {
        month,
        /** This month, still going: its figures are what it has come to so far. */
        soFar: range.until > now,
        ...over(range, index),
      };
    }),
    /** The months together, worked over the whole of them. */
    year: over(span, months.length),
    /** The financial year these months are, or nothing for the last `MONTHS_READ`. */
    financialYear: asked,
    /** The financial years there are to ask for, newest first: this one first. */
    financialYears,
    ventures,
  };
};

/** The Ventures that ran in a stretch: opened before it ended, and not settled before it began. One called off is left
 *  out, whenever it was: the farm keeps no day it was called off on, so the months it ran cannot be told. */
const venturesRunningIn = async (
  db: Database,
  farmId: string,
  { from, until }: { from: Date; until: Date }
) => {
  const [rows, settled] = await Promise.all([
    db.query.venture.findMany({
      where: { farmId, state: { ne: "canceled" }, createdAt: { lt: until } },
      orderBy: { ordinal: "asc" },
      columns: { id: true, ordinal: true, name: true, state: true },
    }),
    db.query.ventureSettlement.findMany({
      where: { farmId },
      columns: { ventureId: true, approvedAt: true },
    }),
  ]);
  const settledAt = new Map(
    settled.map((one) => [one.ventureId, one.approvedAt])
  );
  return rows.filter((row) => {
    const ended = settledAt.get(row.id);
    return !ended || ended >= from;
  });
};

/**
 * One month of the farm, for the Owner: its figures as the monthly report says them, beside the month before's, its
 * money by Category and by Side as the accountant's summary adds the same days, the months there are to read — back to
 * the month of the first taka the purse moved — and the Ventures that ran in it, each keeping its own accounts. A month
 * still to come is refused; one before the farm kept anything reads as nothing.
 */
export const aMonth = async (
  db: Database,
  farm: EndFarm,
  now: Date,
  month: string
) => {
  const today = farmDayOf(now);
  if (!monthHasBegun(month, today)) {
    throw new ORPCError("BAD_REQUEST", {
      message: `${month} has not begun`,
      data: { refusal: "month_not_begun" },
    });
  }
  const [before = month] = monthsEndingIn(`${month}-01`, 2);
  const range = monthRangeOf(month);
  const earlier = monthRangeOf(before);
  const span = { from: earlier.from, until: range.until };
  // Read once for all three ends: the capital's books, and every bill the farm owes or owed its Suppliers.
  const [books, bills] = await Promise.all([
    capitalBooksOf(db, farm.id),
    supplierBillsOf(db, farm.id),
  ]);
  const [
    read,
    ventures,
    firstDay,
    end,
    endBefore,
    beganBefore,
    changedAfterClosing,
    closing,
  ] = await Promise.all([
    readOver(db, farm.id, span, now),
    venturesRunningIn(db, farm.id, range),
    firstDayKept(db, farm.id, today),
    atTheEndOf(db, farm, range.until, now, books, bills),
    atTheEndOf(db, farm, earlier.until, now, books, bills),
    atTheEndOf(db, farm, earlier.from, now, books, bills),
    changesMadeIn(db, farm.id, range),
    closingOf(db, farm.id, month, now),
  ]);
  const [thisMonth, monthBefore] = narrowedToEach(read.costs, [range, earlier]);
  // One for each range, always: a month falling back on the whole stretch's costs would say two months as one.
  if (!(thisMonth && monthBefore)) {
    throw new Error("Expected the month's costs and the month before's");
  }
  const figures = figuresOver(range, { ...read, costs: thisMonth });
  const figuresBefore = figuresOver(earlier, { ...read, costs: monthBefore });
  const within = (at: Date) => at >= range.from && at < range.until;
  const money = summarizeMoney(
    read.money.filter((one) => within(one.occurredAt))
  );

  return {
    month,

    /** The month before it, which it is set beside. */
    before,
    /** This month, still going: its figures are what it has come to so far. */
    soFar: range.until > now,
    figures: withItsEnds(figures, endBefore, end),
    figuresBefore: withItsEnds(figuresBefore, beganBefore, endBefore),
    /** The month's money as the accountant adds it: by Category, and by Side. */
    moneyBy: {
      category: money.byCategory,
      side: money.bySide,
      /** By Category, the money that moved the cash and was neither income nor cost (ADR 0027). */
      outsideTheResults: money.outsideTheResults,
    },
    /** The months there are to read, newest first: this one back to the month of the first taka the purse moved. */
    monthsKept: monthsFromTo(
      firstDay.slice(0, 7),
      today.slice(0, 7)
    ).toReversed(),
    /** The Ventures that ran in it: each keeps its own accounts, and has its own month. */
    ventures,
    /** Whether the Owner has closed it, and what of it still waits for her (a **Closed Month**). */
    closing,
    /** What was changed in this month to the money of months already closed: entered, put right or taken off. */
    changedAfterClosing,
  };
};
