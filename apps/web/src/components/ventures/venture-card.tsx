import { isRunning, mayPrepay, startOfFarmDay } from "@OpenFarm/domain";
import type { MessageKey, MessageParams } from "@OpenFarm/i18n";
import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Gavel,
  HandCoins,
  History,
  Landmark,
  Pencil,
  PenLine,
  PiggyBank,
  Receipt,
  Scale,
  ScrollText,
  ShoppingCart,
  Truck,
  Undo2,
  Wheat,
  XCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { useInvestorNames } from "@/components/investors/investor-names";
import { SECTION_TITLE, StatusBadge } from "@/components/page";
import type { RowAction } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { saidMonth } from "@/lib/months";
import type { Venture } from "@/lib/ventures";
import {
  cattleMoneyShort,
  decisionIsDue,
  floorCountsSigned,
  mayStartBuying,
  monthsStillOut,
  pastWindUp,
  raisedMoney,
  shortOfFloor,
} from "@/lib/ventures";
import { orpc } from "@/utils/orpc";

/** Where a Venture stands, in a word the Owner reads at a glance. */
const TONES = {
  open: "info",
  buying: "info",
  fattening: "info",
  selling: "info",
  settled: "success",
  canceled: "neutral",
} as const;

export const StateBadge = ({ state }: { state: Venture["state"] }) => {
  const { t } = useLanguage();
  return (
    <StatusBadge tone={TONES[state]}>
      {t(`ventures.state.${state}`)}
    </StatusBadge>
  );
};

/**
 * How a Venture's account stands against the bank: every month still out, and which of them went stale.
 *
 * The two are said separately because they are different problems — a stale month needs the statement
 * read again, a disagreeing one needs explaining — and both are said, because a Venture with one of each
 * has both to deal with. Straight with the bank is claimed only up to the last month that is over: an
 * account nobody has read since July is not straight in October, it is unread.
 */
export const BankStanding = ({
  bank,
  lastMonthOver,
}: {
  bank: Venture["bank"];
  lastMonthOver: string;
}) => {
  const { t, language } = useLanguage();
  // A month is stored as 2026-08 and said as আগস্ট ২০২৬: the badge is a Bangla sentence, and a farm
  // reading it should not have to decode a date format in the middle of one.
  const said = (month: string) => saidMonth(month, language);
  const saidAll = (months: string[]) => months.map(said).join(", ");
  const { stale, disagreed } = monthsStillOut(bank);
  if (stale.length > 0 || disagreed.length > 0) {
    return (
      <>
        {stale.length > 0 ? (
          <StatusBadge tone="warning">
            {t("ventures.bankStale", { month: saidAll(stale) })}
          </StatusBadge>
        ) : null}
        {disagreed.length > 0 ? (
          <StatusBadge tone="warning">
            {t("ventures.bankDisagrees", { month: saidAll(disagreed) })}
          </StatusBadge>
        ) : null}
      </>
    );
  }
  if (!bank?.lastCheckedMonth) {
    return (
      <StatusBadge tone="neutral">{t("ventures.bankNeverChecked")}</StatusBadge>
    );
  }
  // Named, and this way round, because the guard against untranslated JSX text takes a closing angle
  // bracket in an expression for the end of a tag.
  const readToTheLastMonthOver = lastMonthOver <= bank.lastCheckedMonth;
  return readToTheLastMonthOver ? (
    <StatusBadge tone="success">
      {t("ventures.bankStraight", { month: said(bank.lastCheckedMonth) })}
    </StatusBadge>
  ) : (
    <StatusBadge tone="neutral">
      {t("ventures.bankUnreadSince", { month: said(bank.lastCheckedMonth) })}
    </StatusBadge>
  );
};

/** What a Venture's card needs of the figures, whatever shape the answer it was drawn from had. A phone
 *  can be holding a fortnight-old cache written before any of this existed. */
export const moneyOf = (venture: Venture) => ({
  balanceMoney: venture.balanceMoney ?? 0,
  cattleBudgetHeldMoney: venture.cattleBudgetHeldMoney ?? 0,
  runningBudgetHeldMoney: venture.runningBudgetHeldMoney ?? 0,
  /** What its animals have cost the Farm since the last Reimbursement, less what the Farm holds ahead: in the account, but
   *  the Farm's. Below nothing while the Farm holds more than it is owed. */
  owedTheFarmMoney: venture.owedTheFarmMoney ?? 0,
  spentMoney: venture.spentMoney ?? 0,
  reimbursedMoney: venture.reimbursedMoney ?? 0,
  /** What the Farm holds of its money ahead of its animals' keep (ADR 0040). */
  prepaidMoney: venture.prepaidMoney ?? 0,
  advancedMoney: venture.advancedMoney ?? 0,
  openFloatMoney: venture.openFloatMoney ?? 0,
  paidOutMoney: venture.paidOutMoney ?? 0,
  signedFor: venture.signedFor ?? { units: 0, people: 0 },
  /** The Units nobody has signed for yet, as the farm counts them; worked out from what it signed for in an answer
   *  kept from before the farm said. */
  unitsLeft:
    venture.unitsLeft ?? venture.units - (venture.signedFor?.units ?? 0),
});

/**
 * Whether the run is still on.
 *
 * What is left of each budget is a question about a Venture that is still feeding animals. Once the
 * payouts have gone the balance is nearly nothing while the cattle side still counts its whole share,
 * so the figure turns deeply negative — a settled run read "৳-1,83,359 to feed with", which is not a
 * thing that happened to it. The server draws the same line for its low-budget warning, and now from
 * the same function, which is why this one is `isRunning` and not a third spelling of it.
 */
const stillRunning = (venture: Venture) => isRunning(venture.state);

/** How many Units nobody has signed for yet. Nothing left is a Sign that can only be refused. */
const unitsLeft = (venture: Venture) => moneyOf(venture).unitsLeft;

/**
 * Whether its Settlement has been approved. From then every Investor is paid on figures written down, and
 * the farm refuses a month reimbursed, the Owner's own money in and the terms amended — so none is offered.
 * A list cached before the answer carried it says nothing, which is read as not yet.
 */
const settlementApproved = (venture: Venture) =>
  venture.settlementApproved ?? false;

/**
 * Whether anybody is owed one of the three papers.
 *
 * Asked of the Agreements rather than of the Venture's state, because the first of the three is wanted
 * while it is still Open — capital arrives before an animal is bought — and the last of them is wanted
 * after it has settled. A run that was called off has refunded every taka and owes nobody a paper.
 */
const hasPapersToGive = (venture: Venture) =>
  moneyOf(venture).signedFor.people !== 0 && venture.state !== "canceled";

/**
 * Whether the terms can still move.
 *
 * Once a Settlement is approved every Investor has been paid on the split and the window as they then
 * stood, so the farm refuses an amendment — and a button that can only ever be refused is worse than no
 * button, because somebody fills the whole form before hearing it.
 */
const termsCanStillMove = (venture: Venture) =>
  venture.state !== "settled" && !settlementApproved(venture);

/** Everything one card can ask the page to open. One object rather than sixteen props, so a new act is
 *  one line here and one line there rather than a fourth row of buttons. */
export interface VentureActs {
  sign: (venture: Venture) => void;
  /** Capital against the Venture — or, from one Investor's row, against his paper. */
  takeCapital: (venture: Venture, agreementId?: string) => void;
  callOff: (venture: Venture) => void;
  drawFloat: (venture: Venture) => void;
  countFloat: (venture: Venture) => void;
  /** On a given month, "YYYY-MM", where a notice said it is due; left out, last month. */
  reimburse: (venture: Venture, month?: string) => void;
  buyWhatIsLeft: (venture: Venture) => void;
  settle: (venture: Venture) => void;
  advance: (venture: Venture) => void;
  prepay: (venture: Venture) => void;
  prepayBack: (venture: Venture) => void;
  /** What its animals were kept on in the months before the app. */
  earlierKeep: (venture: Venture) => void;
  checkTheBank: (venture: Venture) => void;
  amend: (venture: Venture) => void;
  changeTerms: (venture: Venture) => void;
  startBuying: (venture: Venture) => void;
  startFattening: (venture: Venture) => void;
}

export const Line = ({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  /** A Venture's own page reads them as a ruled list, with room between the rules. */
  className?: string;
}) => (
  <div className={cn("flex justify-between gap-2 py-0.5", className)}>
    <span className="text-muted-foreground">{label}</span>
    <span className="font-medium tabular-nums">{children}</span>
  </div>
);

/** How many of those still owing cattle money the line names; the rest are counted, and the Investors tab lists all. */
const NAMED_AT_MOST = 3;

/**
 * Paid by the month and Open: who has still to pay their cattle money, and how much each, most first — whom the Owner
 * rings. Null while nobody is short or the papers are not read yet, and the line then says only the total.
 */
const useWhoOwesCattleMoney = (venture: Venture, short: boolean) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const nameOf = useInvestorNames();
  const papers = useQuery({
    ...orpc.ventures.agreements.list.queryOptions({
      input: { ventureId: venture.id },
    }),
    enabled: short,
  });
  // An answer cached before each paper said its own cattle money has none, and names nobody.
  const owing = (papers.data ?? [])
    .filter((one) => (one.cattlePartLeftMoney ?? 0) > 0)
    .toSorted(
      (a, b) =>
        (b.cattlePartLeftMoney ?? 0) - (a.cattlePartLeftMoney ?? 0) ||
        a.id.localeCompare(b.id)
    );
  if (!short || owing.length === 0) {
    return null;
  }
  const named = owing
    .slice(0, NAMED_AT_MOST)
    .map(
      (one) =>
        `${nameOf(one.investorId)} ${asMoney(one.cattlePartLeftMoney ?? 0)}`
    );
  const rest = owing.length - named.length;
  if (rest > 0) {
    named.push(
      t("ventures.cattleMoneyShortMore", {
        count: formatNumber(rest, language),
      })
    );
  }
  return named.join(", ");
};

/**
 * Why the button that moves a Venture along is dim, and what pressing it will cost her.
 *
 * Its own component because the card was over the complexity the linter allows, and because these are
 * one idea: the act is there, and here is what stands in front of it. A dim button is not a reason.
 */
export const WhatStopsHer = ({
  venture,
  dense = false,
}: {
  venture: Venture;
  /** The table's: smaller, to sit under the buttons in a row rather than above them on a card. */
  dense?: boolean;
}) => {
  const { t, language } = useLanguage();
  const opened = venture.state === "open";
  const who = useWhoOwesCattleMoney(
    venture,
    opened && cattleMoneyShort(venture) > 0
  );
  const said = cn(
    "text-muted-foreground text-right",
    dense ? "max-w-64 text-xs" : "text-sm"
  );
  if (opened) {
    const short = shortOfFloor(venture);
    const cattleShort = cattleMoneyShort(venture);
    // Paid by the month, a newcomer may still sign while it buys (ADR 0037); paid before buying, the Units are fixed.
    let stops = t(
      venture.capitalPaid === "by_the_month"
        ? "ventures.startBuyingHintMonthly"
        : "ventures.startBuyingHint"
    );
    if (short > 0) {
      // Paid by the month, what the Floor is waiting on is signatures: the money comes after them.
      stops = t(
        floorCountsSigned(venture)
          ? "ventures.floorNotSignedYet"
          : "ventures.floorNotMetYet",
        {
          short: formatNumber(short, language),
          floor: formatNumber(venture.floorMoney, language),
        }
      );
    } else if (cattleShort > 0) {
      // Named, so the Owner knows whom to ring and for how much; the total alone until the papers are read.
      stops = who
        ? t("ventures.cattleMoneyShortFrom", {
            short: formatNumber(cattleShort, language),
            who,
          })
        : t("ventures.cattleMoneyShort", {
            short: formatNumber(cattleShort, language),
          });
    }
    return (
      <p className={said}>
        {stops}
        {unitsLeft(venture) > 0 ? null : ` ${t("ventures.noUnitsLeft")}`}
      </p>
    );
  }
  // Paid by the month: the keep running short because Monthly Sums are missed, which her own money may cover until they
  // come. Said beside the acts, the Advance among them. An answer cached before Ventures were paid by the month has
  // nothing missed.
  const sumsMissed = venture.sumsMissedMoney ?? 0;
  if (venture.runningBudgetLow && sumsMissed > 0) {
    return (
      <p className={said}>
        {t("ventures.sumsMissedAdvance", {
          missed: formatNumber(sumsMissed, language),
        })}
      </p>
    );
  }
  if (venture.state === "buying" && moneyOf(venture).openFloatMoney !== 0) {
    return <p className={said}>{t("ventures.floatStillOut")}</p>;
  }
  return null;
};

/**
 * The few figures the card is read by, chosen by where the Venture stands.
 *
 * A run still Open is read against what it is looking for and what it may not start below; one that is
 * running is read against what its account holds and what is left to feed with; one that is over is read
 * against what went out of it. The rest of the terms are said once, quietly, under them.
 */
const MoneyLines = ({ venture }: { venture: Venture }) => {
  const { t, language } = useLanguage();
  const money = moneyOf(venture);
  const asMoney = useMoney();
  // What came in, as a way to the Venture's money, where every movement of it is listed.
  const held = (
    <Link
      aria-label={t("ventures.movements")}
      className="rounded-md outline-none hover:underline focus-visible:ring-2"
      params={{ ventureId: venture.id }}
      to="/ventures/$ventureId/money"
    >
      {asMoney(raisedMoney(venture))}
    </Link>
  );
  return (
    <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
      <Line label={t("ventures.held")}>{held}</Line>
      {venture.state === "open" ? (
        <Line label={t("ventures.target")}>
          {asMoney(venture.targetCapitalMoney)}
        </Line>
      ) : (
        <Line label={t("ventures.balance")}>{asMoney(money.balanceMoney)}</Line>
      )}
      <Line label={t("ventures.signedFor")}>
        {t("ventures.unitsOfUnits", {
          taken: formatNumber(money.signedFor.units, language),
          units: formatNumber(venture.units, language),
          people: formatNumber(money.signedFor.people, language),
        })}
      </Line>
      {stillRunning(venture) ? (
        <Line label={t("ventures.budgetsHeld")}>
          {t("ventures.budgetSplit", {
            cattle: asMoney(money.cattleBudgetHeldMoney),
            running: asMoney(money.runningBudgetHeldMoney),
          })}
        </Line>
      ) : null}
      {stillRunning(venture) && money.owedTheFarmMoney > 0 ? (
        <Line label={t("ventures.owedTheFarm")}>
          {asMoney(money.owedTheFarmMoney)}
        </Line>
      ) : null}
      {money.openFloatMoney === 0 ? null : (
        <Line label={t("ventures.openFloat")}>
          {asMoney(money.openFloatMoney)}
        </Line>
      )}
      {money.advancedMoney === 0 ? null : (
        <Line label={t("ventures.owedToYou")}>
          {asMoney(money.advancedMoney)}
        </Line>
      )}
      {venture.state === "open" ? null : (
        <Line label={t("ventures.outOfTheAccount")}>
          {`${asMoney(money.spentMoney)} · ${asMoney(money.paidOutMoney)}`}
        </Line>
      )}
      {Math.round(money.prepaidMoney) === 0 ? null : (
        <Line label={t("ventures.prepay.held")}>
          {asMoney(money.prepaidMoney)}
        </Line>
      )}
      {money.reimbursedMoney === 0 ? null : (
        <Line label={t("ventures.reimbursedSoFar")}>
          {asMoney(money.reimbursedMoney)}
        </Line>
      )}
    </div>
  );
};

/**
 * The terms, said once and quietly: what a Unit costs and how many there are, the two budgets, the floor
 * and the day it is decided by, the selling window, and the day the Wind-up Period ends.
 *
 * Under the figures rather than among them, because these do not change while the run is on — the Owner
 * reads them when she is asked about them, not every time she opens the page.
 */
export const Terms = ({ venture }: { venture: Venture }) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const day = (on: string) => formatDate(startOfFarmDay(on), language, "date");
  const said = [
    `${t("ventures.units")}: ${t("ventures.unitsAt", {
      units: formatNumber(venture.units, language),
      price: asMoney(venture.unitPriceMoney),
    })}`,
    `${t("ventures.budgets")}: ${t("ventures.budgetSplit", {
      cattle: asMoney(venture.cattleBudgetMoney),
      running: asMoney(venture.runningBudgetMoney),
    })}`,
    `${t("ventures.floor")}: ${asMoney(venture.floorMoney)}`,
    `${t("ventures.decideBy")}: ${day(venture.decideBy)}`,
    `${t("ventures.window")}: ${day(venture.targetWindow.start)} – ${day(
      venture.targetWindow.end
    )}`,
  ];
  if (venture.windUpEndsOn) {
    said.push(`${t("ventures.windUpEnds")}: ${day(venture.windUpEndsOn)}`);
  }
  return (
    <p className="text-muted-foreground border-t pt-2 text-xs">
      {said.join(" · ")}
    </p>
  );
};

/** What is wrong, or worth knowing, about this run: the bank, a Running Budget nearly gone, and animals
 *  still standing with the Wind-up Period over. */
export const CardBadges = ({
  venture,
  lastMonthOver,
}: {
  venture: Venture;
  lastMonthOver: string;
}) => {
  const { t, language } = useLanguage();
  return (
    <div className="flex flex-wrap gap-1">
      <BankStanding bank={venture.bank} lastMonthOver={lastMonthOver} />
      {venture.runningBudgetLow ? (
        <StatusBadge tone="warning">{t("ventures.runningLow")}</StatusBadge>
      ) : null}
      {decisionIsDue(venture) ? (
        <StatusBadge tone="warning">
          {t("ventures.decisionDue", {
            day: formatDate(startOfFarmDay(venture.decideBy), language),
          })}
        </StatusBadge>
      ) : null}
      {pastWindUp(venture) ? (
        <StatusBadge tone="warning">
          {t("ventures.pastWindUp", {
            standing: formatNumber(venture.animalsStanding ?? 0, language),
          })}
        </StatusBadge>
      ) : null}
    </div>
  );
};

/** One act a card or a row draws as a button of its own. */
interface PrimaryAct {
  label: string;
  icon: LucideIcon;
  handleSelect: () => void;
  variant?: "default" | "outline";
  disabled?: boolean;
}

/**
 * The one or two acts a run is waiting for, by where it stands: the act that moves it along, and the one
 * beside it somebody reaches for in the same breath. Everything else a Venture can do is in the menu
 * beside its name, so a card is never four rows of buttons again.
 *
 * Said as a list rather than as buttons, because a card has room for their words and a table row has not:
 * the same acts in the same order, drawn twice over.
 */
export const primaryActsOf = (
  venture: Venture,
  acts: VentureActs,
  t: (key: MessageKey, params?: MessageParams) => string
): PrimaryAct[] => {
  const money = moneyOf(venture);
  if (venture.state === "open") {
    return [
      {
        label: t("ventures.sign"),
        icon: PenLine,
        variant: "outline",
        disabled: unitsLeft(venture) <= 0,
        handleSelect: () => acts.sign(venture),
      },
      {
        label: t("ventures.startBuying"),
        icon: ShoppingCart,
        disabled: !mayStartBuying(venture),
        handleSelect: () => acts.startBuying(venture),
      },
    ];
  }
  if (venture.state === "buying") {
    return [
      {
        label: t("ventures.drawFloat"),
        icon: Truck,
        variant: "outline",
        handleSelect: () => acts.drawFloat(venture),
      },
      {
        label: t("ventures.startFattening"),
        icon: Wheat,
        disabled: money.openFloatMoney !== 0,
        handleSelect: () => acts.startFattening(venture),
      },
    ];
  }
  if (venture.state === "fattening" || venture.state === "selling") {
    const said: PrimaryAct[] = settlementApproved(venture)
      ? []
      : [
          {
            label: t("ventures.reimburse"),
            icon: Receipt,
            variant: "outline",
            handleSelect: () => acts.reimburse(venture),
          },
        ];
    if (pastWindUp(venture)) {
      said.push({
        label: t("ventures.buyWhatIsLeft"),
        icon: Gavel,
        handleSelect: () => acts.buyWhatIsLeft(venture),
      });
    }
    // A fattening run with no animal left — every one of them died — never reaches Selling, and is settled
    // from where it stands: what is left of its money is still its Investors'.
    const nothingLeftStanding =
      venture.state === "fattening" && (venture.animalsStanding ?? 0) === 0;
    if (venture.state === "selling" || nothingLeftStanding) {
      said.push({
        label: t("ventures.settlement"),
        icon: Scale,
        handleSelect: () => acts.settle(venture),
      });
    }
    return said;
  }
  if (venture.state === "settled") {
    return [
      {
        label: t("ventures.settlement"),
        icon: Scale,
        variant: "outline",
        handleSelect: () => acts.settle(venture),
      },
    ];
  }
  return [];
};

/**
 * Those acts as buttons.
 *
 * `dense` is the table's: the same words, smaller, and free to take a second line — a row is narrower
 * than a card and "Reimburse the month's spending" is a sentence, but a button whose words are hidden is
 * a button somebody has to hover to understand.
 */
export const PrimaryActs = ({
  venture,
  acts,
  dense = false,
}: {
  venture: Venture;
  acts: VentureActs;
  dense?: boolean;
}) => {
  const { t } = useLanguage();
  return (
    <>
      {primaryActsOf(venture, acts, t).map((act) => (
        <Button
          disabled={act.disabled}
          key={act.label}
          onClick={act.handleSelect}
          size={dense ? "sm" : undefined}
          type="button"
          variant={act.variant ?? "default"}
        >
          <act.icon aria-hidden data-icon="inline-start" />
          {act.label}
        </Button>
      ))}
    </>
  );
};

/**
 * Everything else the run can do, in the menu at the head of its own page — the list offers only the act it is
 * waiting for, and its name opens the page.
 *
 * Each act is asked for on its own terms — whether there is a Float out, whether anybody has signed —
 * rather than off the state alone, because starting from the state is how the Statements button and the
 * Settlement button each came to be drawn for the wrong runs.
 */
export const actsInTheMenu = (
  venture: Venture,
  acts: VentureActs,
  t: (key: MessageKey, params?: MessageParams) => string
): RowAction[] => {
  const money = moneyOf(venture);
  const inTheMenu: RowAction[] = [];
  // Capital is taken from each Investor's row on the Investors tab, against his own paper — not chosen again
  // here from a list of the same people.
  // Asked of the Float, not of the state: the first Sale moves a run from buying to selling with a Float
  // still out, and that Float then stands in the way of its Settlement.
  if (money.openFloatMoney !== 0) {
    inTheMenu.push({
      label: t("ventures.countFloat"),
      icon: ScrollText,
      handleSelect: () => acts.countFloat(venture),
    });
  }
  // A settled run is read against the bank too: a month that goes out after it closed means the figures
  // everybody was paid on no longer read the same, and the badge saying so needs the act that answers it.
  if (venture.state !== "canceled") {
    inTheMenu.push({
      label: t("ventures.checkTheBank"),
      icon: Landmark,
      handleSelect: () => acts.checkTheBank(venture),
    });
  }
  if (stillRunning(venture) && !settlementApproved(venture)) {
    inTheMenu.push({
      label: t("ventures.advance"),
      icon: PiggyBank,
      handleSelect: () => acts.advance(venture),
    });
  }
  // Keep money to the Farm ahead of its feed and medicine, while it buys or fattens; and back, while the Farm holds any.
  if (mayPrepay(venture.state) && !settlementApproved(venture)) {
    inTheMenu.push({
      label: t("ventures.prepay.act"),
      icon: HandCoins,
      handleSelect: () => acts.prepay(venture),
    });
  }
  if (
    stillRunning(venture) &&
    Math.round(money.prepaidMoney) > 0 &&
    !settlementApproved(venture)
  ) {
    inTheMenu.push({
      label: t("ventures.prepayBack.act"),
      icon: Undo2,
      handleSelect: () => acts.prepayBack(venture),
    });
  }
  if (venture.state === "buying" && !settlementApproved(venture)) {
    inTheMenu.push({
      label: t("ventures.reimburse"),
      icon: Receipt,
      handleSelect: () => acts.reimburse(venture),
    });
  }
  // A Venture with animals of its own, which may have been fed before the app was: never one still Open, which has none.
  if (
    stillRunning(venture) &&
    venture.state !== "open" &&
    !settlementApproved(venture)
  ) {
    inTheMenu.push({
      label: t("ventures.earlierKeep.act"),
      icon: History,
      handleSelect: () => acts.earlierKeep(venture),
    });
  }
  // Each Investor's papers are in his row on the Investors tab, and what each animal made in hers on the Animals
  // tab: neither is a sheet of its own.
  if (hasPapersToGive(venture) && termsCanStillMove(venture)) {
    inTheMenu.push({
      label: t("ventures.amend"),
      icon: PenLine,
      handleSelect: () => acts.amend(venture),
    });
  }
  if (venture.state === "open") {
    // Dim rather than gone once somebody has signed: it is the first place anybody would look to put a term right.
    const signed = money.signedFor.units > 0;
    inTheMenu.push(
      {
        label: t("ventures.changeTerms"),
        icon: Pencil,
        disabled: signed,
        hint: signed ? t("ventures.changeTerms.signed") : undefined,
        handleSelect: () => acts.changeTerms(venture),
      },
      {
        label: t("ventures.callOff"),
        icon: XCircle,
        destructive: true,
        handleSelect: () => acts.callOff(venture),
      }
    );
  }
  return inTheMenu;
};

/**
 * One Venture: what it is called and where it stands, the few figures it is judged by, what is wrong with
 * it, and the act it is waiting for. Everything else it can do is on its own page, which its name opens.
 */
export const VentureCard = ({
  venture,
  acts,
  lastMonthOver,
  bare = false,
}: {
  venture: Venture;
  acts: VentureActs;
  /** The last month that is over, so "straight with the bank" is claimed only up to it. */
  lastMonthOver: string;
  /** Inside a list that already draws a line between its rows, where a card in a card is noise. */
  bare?: boolean;
}) => (
  <div
    className={cn("flex flex-col gap-3 text-sm", !bare && "surface p-4 md:p-5")}
  >
    <div className="flex items-start justify-between gap-3">
      <h3 className={SECTION_TITLE}>
        <Link
          className="rounded-md underline-offset-4 outline-none hover:underline focus-visible:ring-2"
          params={{ ventureId: venture.id }}
          to="/ventures/$ventureId"
        >
          {venture.name}
        </Link>
      </h3>
      <StateBadge state={venture.state} />
    </div>
    <MoneyLines venture={venture} />
    <CardBadges lastMonthOver={lastMonthOver} venture={venture} />
    {venture.canceledReason ? (
      <p className="text-muted-foreground text-xs">{venture.canceledReason}</p>
    ) : null}
    <Terms venture={venture} />
    <WhatStopsHer venture={venture} />
    <div className="flex flex-wrap justify-end gap-2">
      <PrimaryActs acts={acts} venture={venture} />
    </div>
  </div>
);
