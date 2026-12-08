import type { Language } from "@OpenFarm/i18n";
import { formatDate, formatNumber } from "@OpenFarm/i18n";

import type { CapitalEmployed, MonthsReturn } from "./capital-employed";
import type { CashFlow, CashPosition } from "./cash-position";
import type { CropsOver } from "./crop";
import { cropsDidAnything } from "./crop";
import type { FarmIdentity } from "./farm";
import { startOfFarmDay } from "./farm-clock";
import { producedSaid } from "./investor-statements";
import { moneySaid } from "./joining-letter";
import type { Side } from "./lifecycle";
import { roundMoney } from "./money";
import { changeBetween } from "./month-change";
import { daySaid } from "./nominees";
import type { OwedToSuppliers } from "./owed-to-suppliers";
import { letterheadOf } from "./paper-template";
import type { PaperDocument, PaperSection } from "./paper-template";
import type { Said, Worded } from "./papers";
import { SIDE_LABEL } from "./papers";
import type { ReceivableAge, ReceivablesByAge } from "./receivable-ages";
import { RECEIVABLE_AGES } from "./receivable-ages";
import type { SideResult, SideResults } from "./side-results";
import type { StoreValue } from "./store-value";

/** One stretch's figures as the monthly report works them (`figuresOver`): the Farm's own money, milk, fattening and
 *  overheads. */
export interface MonthFigures {
  money: {
    inMoney: number;
    outMoney: number;
    netMoney: number;
    awaitingCount: number;
  };
  dairy: {
    milkSoldMoney: number;
    litersSold: number;
    /** Milk sent in it whose price is still to follow, for its buyer's statement to set: in no money (ADR 0033). */
    litersPriceToFollow: number;
    /** Of the milk sold, what Buyer Statements recorded after it ended priced, its liters, and the farm days they were
     *  recorded on: owed from then, so in no Receivable at its end (ADR 0033). */
    pricedAfterMoney: number;
    pricedAfterLiters: number;
    pricedAfterOn: readonly string[];
    fetchedPerLiterMoney: number | null;
    chargedMoney: number;
    litersToBulk: number;
    litersPerCowMilked: number | null;
    costPerLiterMoney: number | null;
    unpricedKg: number;
    uncostedDoses: number;
  };
  fattening: {
    chargedMoney: number;
    sold: number;
    marginMoney: number | null;
    unpricedKg: number;
    uncostedDoses: number;
  };
  /** A head a day is nothing where no animal stood. */
  overheads: { amount: number; perHeadPerDayMoney: number | null };
  /** What the Crops gave in it, less what was spent on them in it (ADR 0045); none in facts read before it was told apart. */
  crops?: CropsOver;
  /** What each Side came to, before and after its share of the Overheads, and the Farm with them (ADR 0023). */
  results: SideResults;
  /** Where the Farm stood at the stretch's end — or now, for one still going. */
  atEnd: {
    receivables: ReceivablesByAge;
    /** What the farm owed its Suppliers at the end, by age. */
    owedToSuppliers: OwedToSuppliers;
    store: StoreValue;
    cash: CashPosition;
    capital: CapitalEmployed;
  };
  /** What its capital made, each Side's over its own, for every hundred taka. */
  monthsReturn: MonthsReturn;
  /** The Farm's own money from where the stretch began to where it ended, with what moved besides. */
  cashFlow: CashFlow;
}

/** The money moved in a month, one way of adding it, as the accountant's summary does. */
interface InAndOut {
  inMoney: number;
  outMoney: number;
}

/** What one month of the **Monthly Report** prints from. */
export interface MonthlyReportFacts {
  farm: FarmIdentity;
  /** The month, "YYYY-MM", and the one before it, which it is set beside. */
  month: string;
  before: string;
  /** The farm day it was read to, while the month is still going; nothing for a month gone by. */
  soFarTo: string | null;
  figures: MonthFigures;
  figuresBefore: MonthFigures;
  /** The month's money by Category and by Side; the month alone, as the accountant adds it. */
  moneyBy: {
    category: readonly ({ nameBn: string; nameEn: string | null } & InAndOut)[];
    side: readonly ({ side: Side | null } & InAndOut)[];
    /** By Category, the money that moved the cash and was neither income nor cost (ADR 0027); nothing where none did. */
    outsideTheResults?: readonly ({
      nameBn: string;
      nameEn: string | null;
    } & InAndOut)[];
  };

  /** What the Owner changed in this month to months already closed (a **Closed Month**); nothing where nothing was, or
   *  for facts made before months were closed. */
  changedAfterClosing?: readonly ChangedAfterClosing[];

  producedAt: Said;
  producedBy: string;
}

/** One change made to a **Closed Month** after it was closed, as the paper of the month it was made in lists it. */
export interface ChangedAfterClosing {
  /** The closed month that changed, "YYYY-MM": where the record stood, or where it was moved to. */
  month: string;
  change: "entered" | "corrected" | "moved" | "voided";
  /** What the record was — a Sale's money, a Handover, a Write-off — in each language. */
  record: Said;
  /** Whom it was with or about, and the tag of the Animal it was for, where there was one. */
  about: string | null;
  tagNumber: string | null;
  /** What the closed month held of it before, and after: nothing before for one entered or moved in, nothing after for
   *  one voided or moved out. */
  beforeMoney: number | null;
  afterMoney: number | null;
  /** The farm day the change was made on, and who made it. */
  changedOn: string;
  by: string | null;
}

/** What a change to a Closed Month's money did, in each language. */
const CHANGE_SAID: Record<ChangedAfterClosing["change"], Said> = {
  entered: { bn: "নতুন লেখা", en: "Entered" },
  corrected: { bn: "সংশোধন", en: "Put right" },
  moved: { bn: "সরানো", en: "Moved" },
  voided: { bn: "বাতিল", en: "Taken off" },
};

/** A dash, for a figure nobody made: never a price of nought. */
export const NONE: Said = { bn: "—", en: "—" };

/** The record a change was made to, said whole: what it was, whom it was with, and the tag of the Animal it was for. */
const recordSaid = (one: ChangedAfterClosing): Said => {
  const rest = [one.about, one.tagNumber].filter(
    (part): part is string => part !== null && part !== ""
  );
  return {
    bn: [one.record.bn, ...rest].join(" · "),
    en: [one.record.en, ...rest].join(" · "),
  };
};

/** The heading changes to closed months go under, on the paper and in the CSV alike. */
const CHANGED_AFTER_CLOSING: Said = {
  bn: "বন্ধ করা মাসে পরে যা বদলেছে",
  en: "Changed after closing",
};

/** A month by its name and year, in each language. */
export const monthSaid = (month: string): Said => {
  const said = (language: Language) =>
    formatDate(startOfFarmDay(`${month}-01`), language, "monthYear");
  return { bn: said("bn"), en: said("en") };
};

/** A sum in whole taka, as the monthly report's screen says it; or the dash where nothing was made. */
export const sumSaid = (amount: number | null): Said =>
  amount === null ? NONE : moneySaid(Math.round(amount));

/** A price or a cost a unit, to the paisa — its line already says a unit of what — or the dash where there was none. */
const rateSaid = (amount: number | null): Said =>
  amount === null ? NONE : moneySaid(roundMoney(amount));

/** Liters in each language's numerals — one liter, never "1 liters" — or the dash where there were none. */
const litersSaid = (amount: number | null): Said =>
  amount === null
    ? NONE
    : {
        bn: `${formatNumber(amount, "bn")} লিটার`,
        en: `${formatNumber(amount, "en")} ${amount === 1 ? "liter" : "liters"}`,
      };

/** A percentage, to the one decimal it was worked to, or the dash where there was none. */
const percentSaid = (amount: number | null): Said =>
  amount === null
    ? NONE
    : {
        bn: `${formatNumber(amount, "bn")}%`,
        en: `${formatNumber(amount, "en")}%`,
      };

/** Taka made on every hundred, to the one decimal it was worked to, or the dash where there was none. */
const per100Said = (amount: number | null): Said =>
  amount === null
    ? NONE
    : {
        bn: `প্রতি ১০০ টাকায় ${formatNumber(amount, "bn")} টাকা`,
        en: `${formatNumber(amount, "en")} taka on every 100`,
      };

/** What kind of figure a line holds, which says how it is written: a sum in whole taka, a rate to the paisa, liters,
 *  kilogrammes, a count, a percentage, or taka on every hundred. */
type Kind = "sum" | "rate" | "liters" | "kg" | "count" | "percent" | "per100";

/** One line of a part: its name, what kind of figure it is, and where a month's figures keep it — nothing where the
 *  month made none. */
interface Figure {
  label: Said;
  kind: Kind;
  of: (figures: MonthFigures) => number | null;
  /** Said only where this holds for the month or the month before; said always where there is no such test. */
  onlyWhen?: (figures: MonthFigures) => boolean;
}

/** Whether the farm owed its Suppliers anything at a month's end: what says it is left out of a month that owed none,
 *  beside a month before that owed none either. */
const owedSuppliers = (figures: MonthFigures) =>
  figures.atEnd.owedToSuppliers.owingMoney > 0;

/** Whether a Supplier held anything of the farm's at a month's end. */
const suppliersHold = (figures: MonthFigures) =>
  figures.atEnd.capital.withSuppliersMoney > 0;

/** Whether the Crops gave or cost anything in a month. */
const hadCrops = (figures: MonthFigures) => cropsDidAnything(figures.crops);

/** The lines of a part said for these two months: each one, unless it is only for months neither of these is. */
const linesShown = (
  lines: readonly Figure[],
  {
    figures,
    figuresBefore,
  }: Pick<MonthlyReportFacts, "figures" | "figuresBefore">
) =>
  lines.filter(
    (line) =>
      line.onlyWhen === undefined ||
      line.onlyWhen(figures) ||
      line.onlyWhen(figuresBefore)
  );

/** One part of the month: its heading and its lines, said the same on the paper and in the CSV. */
interface Part {
  heading: Said;
  lines: readonly Figure[];
}

/** A figure as the paper writes it, in each language. */
const figureSaid = (kind: Kind, amount: number | null): Said => {
  switch (kind) {
    case "sum": {
      return sumSaid(amount);
    }
    case "rate": {
      return rateSaid(amount);
    }
    case "liters": {
      return litersSaid(amount);
    }
    case "kg": {
      return amount === null
        ? NONE
        : {
            bn: `${formatNumber(amount, "bn")} কেজি`,
            en: `${formatNumber(amount, "en")} kg`,
          };
    }
    case "count": {
      return amount === null
        ? NONE
        : { bn: formatNumber(amount, "bn"), en: formatNumber(amount, "en") };
    }
    case "percent": {
      return percentSaid(amount);
    }
    case "per100": {
      return per100Said(amount);
    }
    default: {
      return kind satisfies never;
    }
  }
};

/** A figure as a spreadsheet takes it: a number — whole taka for a sum, a rate to the paisa — or nothing for none.
 *  A number, never text: a spreadsheet adds a number, and text beginning with a minus is kept from it as a formula. */
const figurePlain = (kind: Kind, amount: number | null): number | null => {
  if (amount === null) {
    return null;
  }
  if (kind === "sum") {
    return Math.round(amount);
  }
  return kind === "rate" ? roundMoney(amount) : amount;
};

/** The month at a glance: what came in and what it came to, then where the Farm stood at its end. */
const SUMMARY: Part = {
  heading: { bn: "এক নজরে মাস", en: "The month at a glance" },
  lines: [
    {
      label: { bn: "আয়", en: "Brought in" },
      kind: "sum",
      of: (one) => one.results.farm.broughtInMoney,
    },
    {
      label: { bn: "পরিচালন খরচের আগে", en: "Before overheads" },
      kind: "sum",
      of: (one) => one.results.farm.beforeOverheadsMoney,
    },
    {
      label: { bn: "পরিচালন খরচ", en: "Overheads" },
      kind: "sum",
      of: (one) => one.overheads.amount,
    },
    {
      label: { bn: "পরিচালন খরচের পরে", en: "After overheads" },
      kind: "sum",
      of: (one) => one.results.farm.afterOverheadsMoney,
    },
    {
      label: { bn: "পরিচালন খরচের পরে মার্জিন", en: "Margin after overheads" },
      kind: "percent",
      of: (one) => one.results.farm.marginAfterPercent,
    },
    {
      label: { bn: "দুগ্ধ, পরিচালন খরচের পরে", en: "Dairy, after overheads" },
      kind: "sum",
      of: (one) => one.results.dairy.afterOverheadsMoney,
    },
    {
      label: {
        bn: "মোটাতাজাকরণ, পরিচালন খরচের পরে",
        en: "Fattening, after overheads",
      },
      kind: "sum",
      of: (one) => one.results.fattening.afterOverheadsMoney,
    },
    {
      label: { bn: "ফসল", en: "Crops" },
      kind: "sum",
      of: (one) => one.crops?.resultMoney ?? 0,
      onlyWhen: hadCrops,
    },
    {
      label: { bn: "ক্রেতাদের কাছে বাকি", en: "Owed by buyers" },
      kind: "sum",
      of: (one) => one.atEnd.receivables.owingMoney,
    },
    {
      label: { bn: "সরবরাহকারীদের কাছে দেনা", en: "Owed to suppliers" },
      kind: "sum",
      of: (one) => one.atEnd.owedToSuppliers.owingMoney,
      onlyWhen: owedSuppliers,
    },
    {
      label: { bn: "ভান্ডার", en: "The store" },
      kind: "sum",
      of: (one) => one.atEnd.store.totalMoney,
    },
    {
      label: { bn: "খামারের নিজের টাকা", en: "The farm's own money" },
      kind: "sum",
      of: (one) => one.atEnd.cash.farmsOwnMoney,
    },
  ],
};

/** The change from the month before to this one (`changeBetween`), with its sign: a sum in taka, a margin in points;
 *  the dash for anything else, or where either month has nothing. */
const changeSaid = (kind: Kind, now: number | null, before: number | null) => {
  if (kind !== "sum" && kind !== "percent") {
    return NONE;
  }
  const change = changeBetween(kind, now, before);
  if (change === null) {
    return NONE;
  }
  const said: Said =
    kind === "sum"
      ? sumSaid(change)
      : {
          bn: `${formatNumber(change, "bn")} পয়েন্ট`,
          en: `${formatNumber(change, "en")} ${Math.abs(change) === 1 ? "point" : "points"}`,
        };
  return change > 0 ? { bn: `+${said.bn}`, en: `+${said.en}` } : said;
};

/** The month at a glance as a table: each line, the month, the month before, and the change between them. */
const summaryPart = ({
  month,
  before,
  figures,
  figuresBefore,
}: MonthlyReportFacts): PaperSection => ({
  kind: "table",
  heading: SUMMARY.heading,
  columns: [
    { label: { bn: "হিসাব", en: "Figure" } },
    { label: monthSaid(month), figures: true },
    { label: monthSaid(before), figures: true },
    { label: { bn: "পরিবর্তন", en: "Change" }, figures: true },
  ],
  rows: linesShown(SUMMARY.lines, { figures, figuresBefore }).map((line) => [
    line.label,
    figureSaid(line.kind, line.of(figures)),
    figureSaid(line.kind, line.of(figuresBefore)),
    changeSaid(line.kind, line.of(figures), line.of(figuresBefore)),
  ]),
  foot: null,
  note: null,
});

/** The farm's own money in the month: in, out, and what was left. */
const MONEY: Part = {
  heading: { bn: "খামারের টাকা", en: "The farm's money" },
  lines: [
    {
      label: { bn: "টাকা এসেছে", en: "Money in" },
      kind: "sum",
      of: (one) => one.money.inMoney,
    },
    {
      label: { bn: "টাকা গেছে", en: "Money out" },
      kind: "sum",
      of: (one) => one.money.outMoney,
    },
    {
      // The purse's in less out — every way money moves, in hand, at the bank and on bKash — said as in less out so it never
      // reads as what the Farm came to, which is after overheads.
      label: { bn: "আসা-যাওয়ার ফারাক", en: "In less out" },
      kind: "sum",
      of: (one) => one.money.netMoney,
    },
  ],
};

/** The dairy: milk sold and what a liter fetched, against what the Farm's own cows cost. */
const DAIRY: Part = {
  heading: { bn: "দুগ্ধ", en: "Dairy" },
  lines: [
    {
      label: { bn: "দুধ বিক্রি", en: "Milk sold" },
      kind: "sum",
      of: (one) => one.dairy.milkSoldMoney,
    },
    {
      label: { bn: "বিক্রি হওয়া দুধ", en: "Liters sold" },
      kind: "liters",
      of: (one) => one.dairy.litersSold,
    },
    {
      // Milk a processor will price by its own statement: liters the month sent, in no money until then.
      label: { bn: "দাম পরে ঠিক হবে এমন দুধ", en: "Liters, price to follow" },
      kind: "liters",
      of: (one) => one.dairy.litersPriceToFollow,
      onlyWhen: (one) => one.dairy.litersPriceToFollow > 0,
    },
    {
      // Of the milk sold, what a statement priced once the month was over: why the month's money owed does not hold it.
      label: {
        bn: "মাস শেষ হওয়ার পরে দাম ঠিক হয়েছে",
        en: "Priced after the month ended",
      },
      kind: "sum",
      of: (one) => one.dairy.pricedAfterMoney,
      onlyWhen: (one) => one.dairy.pricedAfterMoney > 0,
    },
    {
      label: { bn: "লিটারে পাওয়া", en: "Fetched a liter" },
      kind: "rate",
      of: (one) => one.dairy.fetchedPerLiterMoney,
    },
    {
      label: { bn: "দুগ্ধ গাভীর খরচ", en: "Dairy cows cost" },
      kind: "sum",
      of: (one) => one.dairy.chargedMoney,
    },
    {
      label: { bn: "সংগ্রহে যাওয়া দুধ", en: "Milk to bulk" },
      kind: "liters",
      of: (one) => one.dairy.litersToBulk,
    },
    {
      label: { bn: "গাভীপ্রতি দিনে", en: "Per cow, a day" },
      kind: "liters",
      of: (one) => one.dairy.litersPerCowMilked,
    },
    {
      label: { bn: "লিটারে খরচ", en: "Cost a liter" },
      kind: "rate",
      of: (one) => one.dairy.costPerLiterMoney,
    },
  ],
};

/** The Farm's own fattening animals: what they cost, and the Margins of those sold. */
const FATTENING: Part = {
  heading: { bn: "মোটাতাজাকরণ", en: "Fattening" },
  lines: [
    {
      label: { bn: "মোটাতাজাকরণের খরচ", en: "Fattening cost" },
      kind: "sum",
      of: (one) => one.fattening.chargedMoney,
    },
    {
      label: { bn: "বিক্রি হওয়া পশু", en: "Animals sold" },
      kind: "count",
      of: (one) => one.fattening.sold,
    },
    {
      label: { bn: "তাদের মার্জিন", en: "Their margins" },
      kind: "sum",
      of: (one) => one.fattening.marginMoney,
    },
  ],
};

/** An age of what buyers owe, in days, in each language's numerals. */
const AGE_SAID: Record<ReceivableAge, Said> = {
  "0-7": { bn: "০–৭ দিন", en: "0–7 days" },
  "8-15": { bn: "৮–১৫ দিন", en: "8–15 days" },
  "16-30": { bn: "১৬–৩০ দিন", en: "16–30 days" },
  "31-60": { bn: "৩১–৬০ দিন", en: "31–60 days" },
  "over-60": { bn: "৬০ দিনের বেশি", en: "Over 60 days" },
};

/** What buyers owed at the month's end, by the days since it left, the whole, and what of it was overdue. */
const RECEIVABLES: Part = {
  heading: {
    bn: "মাস শেষে ক্রেতাদের কাছে বাকি, কত দিনের",
    en: "Owed by buyers at the month's end, by age",
  },
  lines: [
    ...RECEIVABLE_AGES.map(({ age }) => ({
      label: AGE_SAID[age],
      kind: "sum" as const,
      of: (one: MonthFigures) =>
        one.atEnd.receivables.ages.find((each) => each.age === age)
          ?.owingMoney ?? 0,
    })),
    {
      label: { bn: "মোট বাকি", en: "Owed in all" },
      kind: "sum",
      of: (one) => one.atEnd.receivables.owingMoney,
    },
    {
      label: { bn: "এর মধ্যে মেয়াদ পেরোনো", en: "Of it overdue" },
      kind: "sum",
      of: (one) => one.atEnd.receivables.overdueMoney,
    },
  ],
};

/** What the farm owed its Suppliers at the month's end, by the days since each bill's date, the whole, and what of it
 *  was past its due day (CONTEXT.md: **Owed to Suppliers**). */
const OWED_TO_SUPPLIERS: Part = {
  heading: {
    bn: "মাস শেষে সরবরাহকারীদের কাছে দেনা, কত দিনের",
    en: "Owed to suppliers at the month's end, by age",
  },
  lines: [
    ...RECEIVABLE_AGES.map(({ age }) => ({
      label: AGE_SAID[age],
      kind: "sum" as const,
      of: (one: MonthFigures) =>
        one.atEnd.owedToSuppliers.ages.find((each) => each.age === age)
          ?.owingMoney ?? 0,
      onlyWhen: owedSuppliers,
    })),
    {
      label: {
        bn: "সরবরাহকারীদের কাছে মোট দেনা",
        en: "Owed to suppliers in all",
      },
      kind: "sum",
      of: (one) => one.atEnd.owedToSuppliers.owingMoney,
      onlyWhen: owedSuppliers,
    },
    {
      label: {
        bn: "এর মধ্যে পরিশোধের দিন পেরোনো",
        en: "Of it past its due day",
      },
      kind: "sum",
      of: (one) => one.atEnd.owedToSuppliers.overdueMoney,
      onlyWhen: owedSuppliers,
    },
  ],
};

/** The Farm's own money through the month: where it began, in, out, what moved besides, and where it ended. */
const CASH_FLOW: Part = {
  heading: { bn: "নগদের হিসাব", en: "Cash flow" },
  lines: [
    {
      label: { bn: "মাসের শুরুতে", en: "Where the month began" },
      kind: "sum",
      of: (one) => one.cashFlow.openingMoney,
    },
    {
      label: { bn: "টাকা এসেছে", en: "Money in" },
      kind: "sum",
      of: (one) => one.cashFlow.inMoney,
    },
    {
      label: { bn: "টাকা গেছে", en: "Money out" },
      kind: "sum",
      of: (one) => one.cashFlow.outMoney,
    },
    {
      label: {
        bn: "হাত বা হিসাবের বাইরে নড়েছে",
        en: "Moved without a hand or an account",
      },
      kind: "sum",
      of: (one) => one.cashFlow.differenceMoney,
    },
    {
      label: { bn: "মাসের শেষে", en: "Where the month ended" },
      kind: "sum",
      of: (one) => one.cashFlow.closingMoney,
    },
  ],
};

/** Where the Farm's own money was at the month's end: the hands' notes, the Ventures' among them, and the accounts. */
const CASH: Part = {
  heading: {
    bn: "মাস শেষে খামারের নিজের টাকা",
    en: "The farm's own money at the month's end",
  },
  lines: [
    {
      label: { bn: "হাতে মোট নগদ", en: "Notes in the hands" },
      kind: "sum",
      of: (one) => one.atEnd.cash.inHandsMoney,
    },
    {
      label: { bn: "এর মধ্যে ভেঞ্চারের", en: "Of it the ventures'" },
      kind: "sum",
      of: (one) => one.atEnd.cash.venturesInHandsMoney,
    },
    {
      label: { bn: "হাতে খামারের নিজের", en: "The farm's own in the hands" },
      kind: "sum",
      of: (one) => one.atEnd.cash.farmsInHandsMoney,
    },
    {
      label: {
        bn: "খামারের হিসাবে (ব্যাংক ও মোবাইল)",
        en: "In the farm's accounts",
      },
      kind: "sum",
      of: (one) => one.atEnd.cash.inAccountsMoney,
    },
    {
      label: { bn: "খামারের নিজের মোট", en: "The farm's own in all" },
      kind: "sum",
      of: (one) => one.atEnd.cash.farmsOwnMoney,
    },
  ],
};

/** What the Farm had tied up at the month's end, at cost, by where it was. */
const CAPITAL: Part = {
  heading: {
    bn: "মাস শেষে খাটানো পুঁজি, খরচের হিসাবে",
    en: "Capital employed at the month's end, at cost",
  },
  lines: [
    {
      label: { bn: "দুগ্ধ পাল", en: "The dairy herd" },
      kind: "sum",
      of: (one) => one.atEnd.capital.dairyMoney,
    },
    {
      label: { bn: "মোটাতাজাকরণের পশু", en: "Fattening animals" },
      kind: "sum",
      of: (one) => one.atEnd.capital.fatteningMoney,
    },
    {
      label: { bn: "ভেঞ্চারে", en: "In ventures" },
      kind: "sum",
      of: (one) => one.atEnd.capital.venturesMoney,
    },
    {
      label: { bn: "ভান্ডার", en: "The store" },
      kind: "sum",
      of: (one) => one.atEnd.capital.storeMoney,
    },
    {
      label: { bn: "ক্রেতাদের কাছে বাকি", en: "Owed by buyers" },
      kind: "sum",
      of: (one) => one.atEnd.capital.receivablesMoney,
    },
    {
      label: {
        bn: "সরবরাহকারীদের কাছে জমা",
        en: "Held by suppliers",
      },
      kind: "sum",
      of: (one) => one.atEnd.capital.withSuppliersMoney,
      onlyWhen: suppliersHold,
    },
    {
      label: {
        bn: "সরবরাহকারীদের কাছে দেনা, বাদ",
        en: "Owed to suppliers, taken off",
      },
      kind: "sum",
      // Below nought, so the part's lines add up to its whole; nought, never minus nought, where none was owed.
      of: (one) => 0 - one.atEnd.capital.owedToSuppliersMoney,
      onlyWhen: owedSuppliers,
    },
    {
      label: { bn: "মোট পুঁজি", en: "Capital in all" },
      kind: "sum",
      of: (one) => one.atEnd.capital.totalMoney,
    },
  ],
};

/** What the capital made in the month: each Side's result after overheads over its own, the Farm's over all but the
 *  Ventures', whose return comes at Settlement. */
const MONTHS_RETURN: Part = {
  heading: {
    bn: "এই মাসে পুঁজিতে যা এল",
    en: "What the capital made this month",
  },
  lines: [
    {
      label: { bn: "দুগ্ধ", en: "Dairy" },
      kind: "per100",
      of: (one) => one.monthsReturn.dairyPer100,
    },
    {
      label: { bn: "মোটাতাজাকরণ", en: "Fattening" },
      kind: "per100",
      of: (one) => one.monthsReturn.fatteningPer100,
    },
    {
      label: { bn: "পুরো খামার, ভেঞ্চার বাদে", en: "Whole farm, ventures apart" },
      kind: "per100",
      of: (one) => one.monthsReturn.farmPer100,
    },
  ],
};

/** What the store held at the month's end, in taka: the feed at its average price, the medicine at a dose's. */
const STORE: Part = {
  heading: { bn: "মাস শেষে ভান্ডার", en: "The store at the month's end" },
  lines: [
    {
      label: { bn: "খাদ্য", en: "Feed" },
      kind: "sum",
      of: (one) => one.atEnd.store.feedMoney,
    },
    {
      label: { bn: "ওষুধ", en: "Medicine" },
      kind: "sum",
      of: (one) => one.atEnd.store.medicineMoney,
    },
    {
      label: { bn: "মোট ভান্ডার", en: "The store in all" },
      kind: "sum",
      of: (one) => one.atEnd.store.totalMoney,
    },
  ],
};

/** What running the place cost, charged to no Side, and a head a day. */
const OVERHEADS: Part = {
  heading: { bn: "পরিচালন খরচ", en: "Overheads" },
  lines: [
    {
      label: { bn: "মাসে মোট", en: "In the month" },
      kind: "sum",
      of: (one) => one.overheads.amount,
    },
    {
      label: { bn: "মাথাপিছু দিনে", en: "A head a day" },
      kind: "rate",
      of: (one) => one.overheads.perHeadPerDayMoney,
    },
  ],
};

/** What the Crops gave, less what was spent on them: in no Side's figure and no Overhead (ADR 0045). */
const CROPS: Part = {
  heading: { bn: "ফসল", en: "Crops" },
  lines: [
    {
      label: {
        bn: "কাটা ফসল, নিজের উৎপাদনের দামে",
        en: "Cut, at the farm's own fodder price",
      },
      kind: "sum",
      of: (one) => one.crops?.cutWorthMoney ?? 0,
      onlyWhen: hadCrops,
    },
    {
      label: {
        bn: "বিক্রিতে সেই দামের চেয়ে বেশি-কম",
        en: "Sold for over or under that",
      },
      kind: "sum",
      of: (one) => one.crops?.soldOverMoney ?? 0,
      onlyWhen: hadCrops,
    },
    {
      label: { bn: "ক্ষেত থেকেই বিক্রি", en: "Sold straight off the field" },
      kind: "sum",
      of: (one) => one.crops?.takingsMoney ?? 0,
      onlyWhen: hadCrops,
    },
    {
      label: { bn: "ফসলের খরচ", en: "Spent on them" },
      kind: "sum",
      of: (one) => one.crops?.costMoney ?? 0,
      onlyWhen: hadCrops,
    },
    {
      label: { bn: "ফসলের লাভ-ক্ষতি", en: "What the crops came to" },
      kind: "sum",
      of: (one) => one.crops?.resultMoney ?? 0,
      onlyWhen: hadCrops,
    },
  ],
};

/** The heading of the month's money by Category, which holds this month alone. */
const BY_CATEGORY: Said = {
  bn: "খাত অনুযায়ী, এই মাসে",
  en: "By category, this month",
};
/** The heading of the month's money by Side, which holds this month alone. */
const BY_SIDE: Said = { bn: "বিভাগ অনুযায়ী, এই মাসে", en: "By side, this month" };
/** The heading of the month's money that moved the cash and was neither income nor cost (ADR 0027). */
const OUTSIDE_THE_RESULTS: Said = {
  bn: "আয়-ব্যয়ের বাইরে, এই মাসে",
  en: "Outside the results, this month",
};

/** The month's money outside the results; none in facts read before it was kept apart. */
const outsideOf = (facts: MonthlyReportFacts) =>
  facts.moneyBy.outsideTheResults ?? [];

/** A part of the month as a table: each line, the month beside the month before. */
const partOf = (
  { heading, lines }: Part,
  { month, before, figures, figuresBefore }: MonthlyReportFacts
): PaperSection => ({
  kind: "table",
  heading,
  columns: [
    { label: { bn: "হিসাব", en: "Figure" } },
    { label: monthSaid(month), figures: true },
    { label: monthSaid(before), figures: true },
  ],
  rows: linesShown(lines, { figures, figuresBefore }).map((line) => [
    line.label,
    figureSaid(line.kind, line.of(figures)),
    figureSaid(line.kind, line.of(figuresBefore)),
  ]),
  foot: null,
  note: null,
});

/** A part whose every line is only for some months, as a table where either month is one of them, and nothing where
 *  neither is. */
const partIfAny = (part: Part, facts: MonthlyReportFacts): PaperSection[] =>
  linesShown(part.lines, facts).length > 0 ? [partOf(part, facts)] : [];

/** The month's money by one way of adding it — by Category, or by Side — in and out, the month alone. */
const moneyByPart = (
  heading: Said,
  first: Said,
  rows: readonly { name: Worded; inMoney: number; outMoney: number }[]
): PaperSection =>
  rows.length === 0
    ? {
        kind: "facts",
        heading,
        rows: [],
        note: {
          // Said of income and expense, which these parts are, so a month where only money outside the results moved
          // never reads as one where nothing did.
          bn: "এই মাসে কোনো আয় বা ব্যয় নেই।",
          en: "No income or expense this month.",
        },
      }
    : {
        kind: "table",
        heading,
        columns: [
          { label: first },
          { label: { bn: "টাকা এসেছে", en: "Money in" }, figures: true },
          { label: { bn: "টাকা গেছে", en: "Money out" }, figures: true },
        ],
        rows: rows.map((row) => [
          row.name,
          row.inMoney === 0 ? NONE : sumSaid(row.inMoney),
          row.outMoney === 0 ? NONE : sumSaid(row.outMoney),
        ]),
        foot: null,
        note: null,
      };

/**
 * What was changed this month to the money of months the Owner had already closed — entered, put right, moved or
 * taken off — so a paper already handed over is known to have moved. Left off the paper when nothing was.
 */
const changedAfterClosingPart = (facts: MonthlyReportFacts): PaperSection[] => {
  const changes = facts.changedAfterClosing ?? [];
  if (changes.length === 0) {
    return [];
  }
  return [
    {
      kind: "table",
      heading: CHANGED_AFTER_CLOSING,
      columns: [
        { label: { bn: "দিন", en: "Day" } },
        { label: { bn: "যে মাসের", en: "Month changed" } },
        { label: { bn: "কী হলো", en: "What" } },
        { label: { bn: "কোন হিসাব", en: "Record" } },
        { label: { bn: "আগে", en: "Before" }, figures: true },
        { label: { bn: "পরে", en: "After" }, figures: true },
        { label: { bn: "কে", en: "By" } },
      ],
      rows: changes.map((one) => [
        daySaid(one.changedOn),
        monthSaid(one.month),
        CHANGE_SAID[one.change],
        recordSaid(one),
        sumSaid(one.beforeMoney),
        sumSaid(one.afterMoney),
        one.by ?? NONE,
      ]),
      foot: null,
      note: {
        bn: "মালিক মাসটি বন্ধ করার পরে এগুলো লেখা হয়েছে; সেই মাসের আগের কাগজের অঙ্ক এখন বদলে গেছে।",
        en: "Written after the owner closed the month: that month's paper, as handed over, no longer holds.",
      },
    },
  ];
};

/** A Side by the name the farm's papers give it; the whole farm for money that belongs to no one Side. */
const sideSaid = (side: Side | null): Said => {
  if (side === null) {
    return { bn: "পুরো খামার", en: "Whole farm" };
  }
  const [bn, en] = SIDE_LABEL[side];
  return { bn, en };
};

/** The heading of what each Side came to. */
const RESULTS: Said = { bn: "প্রতিটি বিভাগের ফল", en: "What each side came to" };
/** Each figure of a Side's result, said the same on the paper and in the CSV; the share of the overheads is the one
 *  figure the Ventures' animals' days have. */
const RESULT_FIGURES: readonly {
  label: Said;
  kind: Kind;
  of: (result: SideResult) => number | null;
  share?: true;
}[] = [
  {
    label: { bn: "আয়", en: "Brought in" },
    kind: "sum",
    of: (one) => one.broughtInMoney,
  },
  {
    label: { bn: "পরিচালন খরচের আগে", en: "Before overheads" },
    kind: "sum",
    of: (one) => one.beforeOverheadsMoney,
  },
  {
    label: { bn: "মার্জিন", en: "Margin" },
    kind: "percent",
    of: (one) => one.marginBeforePercent,
  },
  {
    label: { bn: "পরিচালন খরচের ভাগ", en: "Share of overheads" },
    kind: "sum",
    of: (one) => one.overheadsMoney,
    share: true,
  },
  {
    label: { bn: "পরিচালন খরচের পরে", en: "After overheads" },
    kind: "sum",
    of: (one) => one.afterOverheadsMoney,
  },
  {
    label: { bn: "পরিচালন খরচের পরে মার্জিন", en: "Margin after overheads" },
    kind: "percent",
    of: (one) => one.marginAfterPercent,
  },
];
/** The one figure of a Side's result the Ventures' animals' days have: their share of the overheads. */
const SHARE = RESULT_FIGURES.find((one) => one.share) ?? {
  label: { bn: "পরিচালন খরচের ভাগ", en: "Share of overheads" },
};

/** The Overheads the Ventures' animals' days come to, which the Farm bears: a share and nothing else. */
const VENTURES_DAYS: Said = {
  bn: "ভেঞ্চারের পশুর দিন",
  en: "The ventures' animals' days",
};
/** The rows of what each Side came to, a Side's figures to a row, and the Crops' beneath where there were any; the Ventures'
 *  days hold their share alone. */
const resultRows = (results: SideResults, withCrops: boolean) => {
  const sides = [
    { name: sideSaid("dairy"), result: results.dairy },
    { name: sideSaid("fattening"), result: results.fattening },
    ...(withCrops && results.crops
      ? [{ name: CROPS.heading, result: results.crops }]
      : []),
  ];
  return {
    sides,
    rest: results.restOfOverheadsMoney,
    farm: { name: sideSaid(null), result: results.farm },
  };
};

/** What each Side's figures are made of, under them. */
const RESULTS_NOTE: Said = {
  bn: "দুগ্ধের আয় বিক্রি করা দুধ, মোটাতাজাকরণের আয় বিক্রি হওয়া পশুর দাম; পরিচালন খরচ ভাগ হয়েছে প্রতিটি বিভাগে খামারের নিজের পশু যত দিন ছিল সেই হিসাবে। এটি খামারের মুনাফা নয়: তা হিসাবরক্ষকের পূর্ণ হিসাব বলবে।",
  en: "The dairy brought in the milk it sold, the fattening side the prices of the animals it sold; the overheads are shared by the days the farm's own animals stood on each side. Not the farm's profit, which its accountant's full books say.",
};
/** And what the Crops' are, where there were any. */
const CROPS_NOTE: Said = {
  bn: "ফসলের আয় শুধু বাইরে বিক্রি; খামারের পশু যা খায় তা ফলনের দামে ধরা, আর চাষের খরচ পরিচালন খরচে নেই।",
  en: "The crops brought in only what was sold outside; what the farm's animals eat is in what was cut, and what growing cost is in no overhead.",
};

/** What each Side came to this month, before and after its share of the overheads, with the farm's as the total. */
const resultsPart = ({ figures }: MonthlyReportFacts): PaperSection => {
  const withCrops = hadCrops(figures);
  const { sides, rest, farm } = resultRows(figures.results, withCrops);
  const row = (name: Said, result: SideResult) => [
    name,
    ...RESULT_FIGURES.map((one) => figureSaid(one.kind, one.of(result))),
  ];
  return {
    kind: "table",
    heading: { bn: `${RESULTS.bn}, এই মাসে`, en: `${RESULTS.en}, this month` },
    columns: [
      { label: { bn: "বিভাগ", en: "Side" } },
      ...RESULT_FIGURES.map((one) => ({
        label:
          one.kind === "percent" ? { bn: "মার্জিন", en: "Margin" } : one.label,
        figures: true,
      })),
    ],
    rows: [
      ...sides.map((one) => row(one.name, one.result)),
      [
        VENTURES_DAYS,
        ...RESULT_FIGURES.map((one) => (one.share ? sumSaid(rest) : NONE)),
      ],
    ],
    foot: row(farm.name, farm.result),
    note: withCrops
      ? {
          bn: `${RESULTS_NOTE.bn} ${CROPS_NOTE.bn}`,
          en: `${RESULTS_NOTE.en} ${CROPS_NOTE.en}`,
        }
      : RESULTS_NOTE,
  };
};

/** The fodder fed at no price, both Sides together, in kilogrammes: left out of every cost above. */
const unpricedKgOf = (figures: MonthFigures) =>
  figures.dairy.unpricedKg + figures.fattening.unpricedKg;

/** The doses of medicine the farm had not bought, both Sides together: not costed. */
const uncostedDosesOf = (figures: MonthFigures) =>
  figures.dairy.uncostedDoses + figures.fattening.uncostedDoses;

/** The milk the month sent with its price to follow, said as in no money (ADR 0033); nothing where it sent none. */
const priceToFollowSaid = (liters: number): Said | null =>
  liters > 0
    ? {
        bn: `${formatNumber(liters, "bn")} লিটার দুধ দাম পরে ঠিক হবে বলে গেছে, ক্রেতার বিল তা ঠিক করবে; ওপরের কোনো টাকায় তা নেই।`,
        en: `${formatNumber(liters, "en")} ${liters === 1 ? "liter" : "liters"} of milk went with the price to follow, for the buyer's statement to set; ${liters === 1 ? "it is" : "they are"} in no money above.`,
      }
    : null;

/** Days said together in a sentence: "3 June 2026 and 18 June 2026". */
const daysTogether = (days: readonly string[]): Said => {
  const said = days.map(daySaid);
  return {
    bn: said.map((one) => one.bn).join(" ও "),
    en: said.map((one) => one.en).join(" and "),
  };
};

/**
 * Of the milk sold in the month, what a Buyer Statement recorded after it ended priced: in its milk money, yet owed only
 * from the statement, so in nothing buyers owed at its end — said, so the month ties with its end (ADR 0033).
 */
const pricedAfterSaid = (dairy: MonthFigures["dairy"]): Said | null => {
  if (dairy.pricedAfterMoney <= 0) {
    return null;
  }
  const money = sumSaid(dairy.pricedAfterMoney);
  const days = daysTogether(dairy.pricedAfterOn);
  const many = dairy.pricedAfterOn.length > 1;
  return {
    bn: `বিক্রি হওয়া দুধের ${money.bn} (${formatNumber(dairy.pricedAfterLiters, "bn")} লিটার) মাস শেষ হওয়ার পরে দাম ঠিক হয়েছে, ${days.bn} তারিখে লেখা ক্রেতার বিলে; তখন থেকে পাওনা, তাই মাস শেষের বাকিতে নেই।`,
    en: `${money.en} of the milk sold (${formatNumber(dairy.pricedAfterLiters, "en")} ${dairy.pricedAfterLiters === 1 ? "liter" : "liters"}) was priced after the month ended, by ${many ? "buyers' statements" : "a buyer's statement"} recorded on ${days.en}; owed from then, it is in no money owed at the month's end.`,
  };
};

/** What the month's figures leave out, and the money still waiting: said, never shown as nothing. */
const leftOut = (figures: MonthFigures): Said[] => {
  const kg = unpricedKgOf(figures);
  const doses = uncostedDosesOf(figures);
  const waiting = figures.money.awaitingCount;
  const { unpriced } = figures.atEnd.store;
  const { accountsNotRead } = figures.atEnd.cash;
  const { unpriced: unpricedAnimals } = figures.atEnd.capital;
  return [
    priceToFollowSaid(figures.dairy.litersPriceToFollow),
    pricedAfterSaid(figures.dairy),
    kg > 0
      ? {
          bn: `${formatNumber(kg, "bn")} কেজি নিজের জমির ঘাস এই মাসে দাম ছাড়া খাওয়ানো হয়েছে; এর খরচ ওপরে নেই।`,
          en: `${formatNumber(kg, "en")} kg of home-grown fodder was fed at no price this month, and costs nothing above.`,
        }
      : null,
    doses > 0
      ? {
          bn: `${formatNumber(doses, "bn")}টি ডোজ এই মাসে খামারে না-কেনা ওষুধের; খরচ ধরা হয়নি।`,
          en: `${formatNumber(doses, "en")} ${doses === 1 ? "dose was" : "doses were"} of medicine the farm had not bought this month, and ${doses === 1 ? "is" : "are"} not costed.`,
        }
      : null,
    unpricedAnimals > 0
      ? {
          bn: `${formatNumber(unpricedAnimals, "bn")}টি পশুর কোনো দাম দেওয়া হয়নি; পুঁজিতে শুধু তার খরচ ধরা হয়েছে।`,
          en: `${formatNumber(unpricedAnimals, "en")} ${unpricedAnimals === 1 ? "animal was" : "animals were"} never priced, and ${unpricedAnimals === 1 ? "counts" : "count"} in the capital at ${unpricedAnimals === 1 ? "its" : "their"} charges alone.`,
        }
      : null,
    accountsNotRead > 0
      ? {
          bn: `${formatNumber(accountsNotRead, "bn")}টি খামারের হিসাব এখনো একবারও বিবরণীর সাথে মেলানো হয়নি; তা শূন্য ধরা হয়েছে।`,
          en: `${formatNumber(accountsNotRead, "en")} farm ${accountsNotRead === 1 ? "account was" : "accounts were"} not yet read once against ${accountsNotRead === 1 ? "its statement" : "their statements"}, and ${accountsNotRead === 1 ? "counts" : "count"} nothing.`,
        }
      : null,
    unpriced > 0
      ? {
          bn: `${formatNumber(unpriced, "bn")}টি খাদ্য বা ওষুধ মাস শেষে ভান্ডারে ছিল যার কোনো দাম নেই; ভান্ডারের হিসাবে তা ধরা হয়নি।`,
          en: `${formatNumber(unpriced, "en")} ${unpriced === 1 ? "feed or medicine was" : "feeds or medicines were"} in the store at the month's end with no price, and ${unpriced === 1 ? "is" : "are"} not in its worth.`,
        }
      : null,
    waiting > 0
      ? {
          bn: `${formatNumber(waiting, "bn")}টি টাকার হিসাব এই মাসে এখনো অনুমোদনের অপেক্ষায়; যোগফলে ধরা আছে, হিসাবরক্ষকের সারাংশে যেমন।`,
          en: `${formatNumber(waiting, "en")} ${waiting === 1 ? "entry of money is" : "entries of money are"} still waiting for approval this month, and counted, as the accountant's summary counts them.`,
        }
      : null,
  ].filter((line) => line !== null);
};

/** That each Venture keeps its own accounts and has its own monthly report: never named here, as their money is not
 *  the Farm's. */
const VENTURES_KEEP_THEIR_OWN: Said = {
  bn: "প্রতিটি ভেঞ্চার নিজের হিসাব নিজে রাখে, তাই এই প্রতিবেদনে নেই; প্রতিটির নিজের মাসিক প্রতিবেদন আছে।",
  en: "Each venture keeps its own accounts, so none are in this report; each has its own monthly report.",
};

/**
 * One month of the **Monthly Report** on paper, for the Owner and the farm's accountant: on the **Farm Identity**
 * letterhead, read in Bangla or English (ADR 0021), each figure of the month beside the month before's — the Farm's own
 * money, and by Category and by Side for the month alone, the dairy, the fattening side and the overheads — then what
 * the figures leave out, and the Ventures, which keep their own accounts. A month still going says to which day. No
 * Projection and no rate a year (ADR 0010, 0012): every figure is one the month made.
 */
export const monthlyReportPaper = (
  facts: MonthlyReportFacts
): PaperDocument => {
  const named = monthSaid(facts.month);
  const soFar = facts.soFarTo === null ? null : daySaid(facts.soFarTo);
  return {
    letterhead: letterheadOf(facts.farm),
    title: {
      bn: `মাসিক প্রতিবেদন — ${named.bn}`,
      en: `Monthly report — ${named.en}`,
    },
    preamble: soFar
      ? {
          bn: `মাস এখনো চলছে: ${soFar.bn} পর্যন্ত যা হয়েছে, আগের মাসের পাশে।`,
          en: `The month is still going: what it came to so far, to ${soFar.en}, beside the month before.`,
        }
      : {
          bn: "মাসের হিসাব, আগের মাসের পাশে।",
          en: "The month's figures, beside the month before.",
        },
    sections: [
      summaryPart(facts),
      partOf(MONEY, facts),
      moneyByPart(
        BY_CATEGORY,
        { bn: "খাত", en: "Category" },
        facts.moneyBy.category.map((row) => ({
          name: { bn: row.nameBn, en: row.nameEn ?? row.nameBn },
          inMoney: row.inMoney,
          outMoney: row.outMoney,
        }))
      ),
      moneyByPart(
        BY_SIDE,
        { bn: "বিভাগ", en: "Side" },
        facts.moneyBy.side.map((row) => ({
          name: sideSaid(row.side),
          inMoney: row.inMoney,
          outMoney: row.outMoney,
        }))
      ),
      ...(outsideOf(facts).length > 0
        ? [
            moneyByPart(
              OUTSIDE_THE_RESULTS,
              { bn: "খাত", en: "Category" },
              outsideOf(facts).map((row) => ({
                name: { bn: row.nameBn, en: row.nameEn ?? row.nameBn },
                inMoney: row.inMoney,
                outMoney: row.outMoney,
              }))
            ),
          ]
        : []),
      partOf(DAIRY, facts),
      partOf(FATTENING, facts),
      partOf(OVERHEADS, facts),
      ...partIfAny(CROPS, facts),
      resultsPart(facts),
      partOf(CASH_FLOW, facts),
      partOf(CASH, facts),
      partOf(RECEIVABLES, facts),
      ...partIfAny(OWED_TO_SUPPLIERS, facts),
      partOf(STORE, facts),
      partOf(CAPITAL, facts),
      partOf(MONTHS_RETURN, facts),
      ...changedAfterClosingPart(facts),
    ],
    closing: [...leftOut(facts.figures), VENTURES_KEEP_THEIR_OWN],
    produced: producedSaid(facts.producedAt, facts.producedBy),
  };
};

/** One row of the month for a spreadsheet: its part and line in Bangla and in English — no English where a Category
 *  was given none, as the accountant's own file leaves it — which way the money went for a row of the month's money
 *  by Category or by Side, and its figure this month and the month before as numbers: nothing where there was none,
 *  or where a figure is the month's alone. */
export interface MonthlyReportRow {
  part: Said;
  line: { bn: string; en: string | null };
  way: "in" | "out" | null;
  thisMonth: number | null;
  monthBefore: number | null;
  /** For a change to a closed month alone: what that month held of the record before it, and after. */
  before?: number | null;
  after?: number | null;
}

/**
 * Each change the Owner made this month to a closed month, a row each: the day, the month it changed, what happened,
 * the record and who made it, said in its line, and what that month held of it before and after.
 */
const changedRows = (facts: MonthlyReportFacts): MonthlyReportRow[] =>
  (facts.changedAfterClosing ?? []).map((one) => {
    const parts = [
      daySaid(one.changedOn),
      monthSaid(one.month),
      CHANGE_SAID[one.change],
      recordSaid(one),
      one.by === null ? null : { bn: one.by, en: one.by },
    ].filter((part): part is Said => part !== null);
    return {
      part: CHANGED_AFTER_CLOSING,
      line: {
        bn: parts.map((part) => part.bn).join(" — "),
        en: parts.map((part) => part.en).join(" — "),
      },
      way: null,
      thisMonth: null,
      monthBefore: null,
      before: one.beforeMoney,
      after: one.afterMoney,
    };
  });

/** The month's money in and out by one way of adding it, a row each way: the month alone. */
const moneyByRows = (
  part: Said,
  rows: readonly {
    name: { bn: string; en: string | null };
    inMoney: number;
    outMoney: number;
  }[]
): MonthlyReportRow[] =>
  rows.flatMap((row) =>
    (["in", "out"] as const).map((way) => ({
      part,
      line: row.name,
      way,
      thisMonth: figurePlain("sum", way === "in" ? row.inMoney : row.outMoney),
      monthBefore: null,
    }))
  );

/** A row of a Side's figure: whose, then which. */
const named = (who: Said, what: Said): Said => ({
  bn: `${who.bn} — ${what.bn}`,
  // Sentence case runs on past the dash: "Dairy — margin after overheads".
  en: `${who.en} — ${what.en.charAt(0).toLowerCase()}${what.en.slice(1)}`,
});

/** What each Side came to, a row a figure — this month and the month before — and the Ventures' days' share. */
const resultsRows = ({
  figures,
  figuresBefore,
}: MonthlyReportFacts): MonthlyReportRow[] => {
  const withCrops = hadCrops(figures) || hadCrops(figuresBefore);
  const now = resultRows(figures.results, withCrops);
  const before = resultRows(figuresBefore.results, withCrops);
  const whose = [
    ...now.sides.map((one, index) => ({
      name: one.name,
      now: one.result,
      before: before.sides[index]?.result ?? null,
    })),
    { name: now.farm.name, now: now.farm.result, before: before.farm.result },
  ];
  return [
    ...whose.flatMap(({ name, now: result, before: earlier }) =>
      RESULT_FIGURES.map((one) => ({
        part: RESULTS,
        line: named(name, one.label),
        way: null,
        thisMonth: figurePlain(one.kind, one.of(result)),
        monthBefore:
          earlier === null ? null : figurePlain(one.kind, one.of(earlier)),
      }))
    ),
    {
      part: RESULTS,
      line: named(VENTURES_DAYS, SHARE.label),
      way: null,
      thisMonth: figurePlain("sum", now.rest),
      monthBefore: figurePlain("sum", before.rest),
    },
  ];
};

/** What a month's figures leave out, each a figure of its own: the fodder fed at no price, and the doses not costed. */
const LEFT_OUT: Part = {
  heading: { bn: "বাদ পড়েছে", en: "Left out" },
  lines: [
    {
      label: { bn: "দাম ছাড়া খাওয়ানো ঘাস", en: "Fodder fed at no price" },
      kind: "kg",
      of: unpricedKgOf,
    },
    {
      label: {
        bn: "না-কেনা ওষুধের ডোজ, খরচ ধরা হয়নি",
        en: "Doses of medicine not bought, not costed",
      },
      kind: "count",
      of: uncostedDosesOf,
    },
  ],
};

/** The money still waiting for the Owner's approval: counted in every total above, as the accountant's summary counts
 *  it, and said apart so it is never mistaken for money left out. */
const AWAITING: Part = {
  heading: {
    bn: "অনুমোদনের অপেক্ষায়, যোগফলে ধরা আছে",
    en: "Awaiting approval, counted in",
  },
  lines: [
    {
      label: { bn: "টাকার হিসাব", en: "Entries of money" },
      kind: "count",
      of: (one) => one.money.awaitingCount,
    },
  ],
};

/**
 * One month of the **Monthly Report** as a spreadsheet takes it, for the farm's accountant beside the accountant's own
 * file: a row a figure, from the same parts and lines the paper prints (`monthlyReportPaper`), so the two never say a
 * month differently — then its money by Category and by Side, a row each way, what its figures leave out, and the
 * money still waiting, which is counted in.
 */
export const monthlyReportRows = (
  facts: MonthlyReportFacts
): MonthlyReportRow[] => {
  const rowsOf = ({ heading, lines }: Part): MonthlyReportRow[] =>
    linesShown(lines, facts).map((line) => ({
      part: heading,
      line: line.label,
      way: null,
      thisMonth: figurePlain(line.kind, line.of(facts.figures)),
      monthBefore: figurePlain(line.kind, line.of(facts.figuresBefore)),
    }));
  return [
    ...rowsOf(SUMMARY),
    ...rowsOf(MONEY),
    ...moneyByRows(
      BY_CATEGORY,
      facts.moneyBy.category.map((row) => ({
        name: { bn: row.nameBn, en: row.nameEn },
        inMoney: row.inMoney,
        outMoney: row.outMoney,
      }))
    ),
    ...moneyByRows(
      BY_SIDE,
      facts.moneyBy.side.map((row) => ({
        name: sideSaid(row.side),
        inMoney: row.inMoney,
        outMoney: row.outMoney,
      }))
    ),
    ...moneyByRows(
      OUTSIDE_THE_RESULTS,
      outsideOf(facts).map((row) => ({
        name: { bn: row.nameBn, en: row.nameEn },
        inMoney: row.inMoney,
        outMoney: row.outMoney,
      }))
    ),
    ...rowsOf(DAIRY),
    ...rowsOf(FATTENING),
    ...rowsOf(OVERHEADS),
    ...rowsOf(CROPS),
    ...resultsRows(facts),
    ...rowsOf(CASH_FLOW),
    ...rowsOf(CASH),
    ...rowsOf(RECEIVABLES),
    ...rowsOf(OWED_TO_SUPPLIERS),
    ...rowsOf(STORE),
    ...rowsOf(CAPITAL),
    ...rowsOf(MONTHS_RETURN),
    ...rowsOf(LEFT_OUT),
    ...rowsOf(AWAITING),
    ...changedRows(facts),
  ];
};
