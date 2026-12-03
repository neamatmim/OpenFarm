import { isRunning, startOfFarmDay } from "@OpenFarm/domain";
import { formatDate, formatNumber } from "@OpenFarm/i18n";
import type { ReactNode } from "react";

import { Section } from "@/components/page";
import { FigureTerm } from "@/components/page-kit";
import { VentureReturnsPanel } from "@/components/returns/returns-page";
import { VenturePaymentsPanel } from "@/components/ventures/agreement-payments";
import { CorrectOpenedOn } from "@/components/ventures/correct-opened-on";
import { InThePortal } from "@/components/ventures/in-the-portal";
import { PaidForByTerms } from "@/components/ventures/paid-for-by";
import { PlanAgainstActual } from "@/components/ventures/plan-against-actual";
import { RaisingBar } from "@/components/ventures/raising-bar";
import { VentureAccountPanel } from "@/components/ventures/venture-account";
import { Line, moneyOf } from "@/components/ventures/venture-card";
import { VenturePlanPanel } from "@/components/ventures/venture-plan";
import { VentureProjectionPanel } from "@/components/ventures/venture-projection";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import type { Venture } from "@/lib/ventures";
import {
  floorCountsSigned,
  raisedMoney,
  towardsItsFloor,
} from "@/lib/ventures";

/** Whether the day it was opened may still be put right: until its Settlement is approved on the months it ran. */
const mayPutOpenedRight = (venture: Venture) =>
  venture.state !== "settled" && !(venture.settlementApproved ?? false);

/**
 * How far an Open Venture has got towards the money it is waiting on: what has come in or, paid by the month, what
 * has been signed for, against the Floor it may not start buying below and the target it is looking for. The Floor is
 * marked on the bar, because that is the line the button to start buying waits on.
 */
const TowardsTheFloor = ({ venture }: { venture: Venture }) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  return (
    <Section title={t("ventures.page.raising")}>
      <div className="flex flex-col gap-2">
        {/* Drawn for the eye; the line under it says the same in words, Floor and all, for everyone. */}
        <RaisingBar
          floorMoney={venture.floorMoney}
          inMoney={towardsItsFloor(venture)}
          targetMoney={venture.targetCapitalMoney}
        />
        <div className="text-muted-foreground flex flex-wrap justify-between gap-2 text-sm tabular-nums">
          <span className="text-foreground font-medium">
            {floorCountsSigned(venture)
              ? t("ventures.page.signedSoFar", {
                  signed: asMoney(towardsItsFloor(venture)),
                })
              : t("ventures.page.raised", {
                  held: asMoney(raisedMoney(venture)),
                })}
          </span>
          <span>
            {t("ventures.page.floorAndTarget", {
              floor: asMoney(venture.floorMoney),
              target: asMoney(venture.targetCapitalMoney),
            })}
          </span>
        </div>
      </div>
    </Section>
  );
};

/**
 * Where its money is, beside the figures over the page: every line that took it there that those tiles do not already
 * say (`useFiguresOf` in the page's route) — so the two read as one statement rather than the same four figures twice.
 * Open, the tiles say what came in; running, the balance and what is left to keep with, and either what is left to buy
 * with or what the Farm is owed; over, what came in, what went out and what is left.
 */
const TheMoney = ({ venture }: { venture: Venture }) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const money = moneyOf(venture);
  const { state } = venture;
  const running = isRunning(state);
  const over = state === "settled" || state === "canceled";
  const lines: { key: string; label: string; money: number }[] = [
    ...(state === "open"
      ? []
      : [
          ...(running
            ? [
                {
                  key: "held",
                  label: t("ventures.held"),
                  money: raisedMoney(venture),
                },
              ]
            : []),
          {
            key: "spent",
            label: t("ventures.page.spent"),
            money: money.spentMoney,
          },
          ...(over
            ? []
            : [
                {
                  key: "paidOut",
                  label: t("ventures.page.paidOut"),
                  money: money.paidOutMoney,
                },
              ]),
        ]),
    ...(state === "open"
      ? [
          {
            key: "balance",
            label: t("ventures.balance"),
            money: money.balanceMoney,
          },
        ]
      : []),
    // Shown over the page once buying has closed; while it buys, the tiles show what is left to buy with instead.
    ...(state === "buying" && money.owedTheFarmMoney > 0
      ? [
          {
            key: "owedTheFarm",
            label: t("ventures.owedTheFarm"),
            money: money.owedTheFarmMoney,
          },
        ]
      : []),
    ...(money.openFloatMoney === 0
      ? []
      : [
          {
            key: "float",
            label: t("ventures.openFloat"),
            money: money.openFloatMoney,
          },
        ]),
    ...(Math.round(money.prepaidMoney) === 0
      ? []
      : [
          {
            key: "prepaid",
            label: t("ventures.prepay.held"),
            money: money.prepaidMoney,
          },
        ]),
    ...(money.reimbursedMoney === 0
      ? []
      : [
          {
            key: "reimbursed",
            label: t("ventures.reimbursedSoFar"),
            money: money.reimbursedMoney,
          },
        ]),
    ...(money.advancedMoney === 0
      ? []
      : [
          {
            key: "advanced",
            label: t("ventures.owedToYou"),
            money: money.advancedMoney,
          },
        ]),
  ];
  if (lines.length === 0) {
    return null;
  }
  return (
    <Section title={t("ventures.page.money")}>
      <div className="flex flex-col divide-y text-sm">
        {lines.map((one) => (
          <Line className="py-2" key={one.key} label={one.label}>
            {asMoney(one.money)}
          </Line>
        ))}
      </div>
    </Section>
  );
};

/**
 * The terms it was opened on, each under its own name: what a Unit costs and how many there are, the two
 * budgets, the Floor and the day it is decided by, the selling window and the day the Wind-up Period ends.
 * The list's card could only say them in one line, run together; here there is room to read them.
 */
const TheTerms = ({ venture }: { venture: Venture }) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const day = (on: string) => formatDate(startOfFarmDay(on), language, "date");
  return (
    <Section title={t("ventures.page.terms")}>
      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        <FigureTerm size="sm" label={t("ventures.units")}>
          {t("ventures.unitsAt", {
            units: formatNumber(venture.units, language),
            price: asMoney(venture.unitPriceMoney),
          })}
        </FigureTerm>
        <FigureTerm size="sm" label={t("ventures.target")}>
          {asMoney(venture.targetCapitalMoney)}
        </FigureTerm>
        {/* A Venture read before it could be paid by the month is one paid before buying. */}
        <PaidForByTerms
          paidFor={{
            unitPriceMoney: venture.unitPriceMoney,
            monthly: venture.monthly ?? null,
          }}
        />
        <FigureTerm size="sm" label={t("ventures.page.cattleBudget")}>
          {asMoney(venture.cattleBudgetMoney)}
        </FigureTerm>
        <FigureTerm size="sm" label={t("ventures.page.runningBudget")}>
          {asMoney(venture.runningBudgetMoney)}
        </FigureTerm>
        <FigureTerm size="sm" label={t("ventures.floor")}>
          {asMoney(venture.floorMoney)}
        </FigureTerm>
        {/* Missing from an answer cached before the day was asked. */}
        {venture.openedOn ? (
          <FigureTerm size="sm" label={t("ventures.openedOn")}>
            <span className="flex items-center gap-1">
              {day(venture.openedOn)}
              {mayPutOpenedRight(venture) ? (
                <CorrectOpenedOn venture={venture} />
              ) : null}
            </span>
          </FigureTerm>
        ) : null}
        <FigureTerm size="sm" label={t("ventures.decideBy")}>
          {day(venture.decideBy)}
        </FigureTerm>
        <FigureTerm size="sm" label={t("ventures.window")}>
          {`${day(venture.targetWindow.start)} – ${day(venture.targetWindow.end)}`}
        </FigureTerm>
        {venture.windUpEndsOn ? (
          <FigureTerm size="sm" label={t("ventures.windUpEnds")}>
            {day(venture.windUpEndsOn)}
          </FigureTerm>
        ) : null}
      </dl>
      {venture.canceledReason ? (
        <p className="text-muted-foreground border-t pt-3 text-sm">
          {venture.canceledReason}
        </p>
      ) : null}
    </Section>
  );
};

/** A record page on a desk: what the Venture is doing in two-thirds, the facts about it in the third beside (Polaris,
 *  Fiori's object page; the Investor's own page). On a phone and a tablet the third follows the two-thirds. */
const RecordColumns = ({
  main,
  side,
}: {
  main: ReactNode;
  side: ReactNode;
}) => (
  <div className="grid items-start gap-4 lg:grid-cols-3">
    <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">{main}</div>
    <div className="flex min-w-0 flex-col gap-4">{side}</div>
  </div>
);

/**
 * A Venture read whole. While it is Open: how near it is to starting, whether Investors are shown it, and its Venture
 * Account first, since that is where Investors pay; then its money, terms, plan and what the plan says it makes. Once
 * it is buying: how it is doing first — what it is projected to make, what it has returned, and its plan against what
 * happened — then its money and terms, the plan itself, and the account that carries its buying, refunds and payouts.
 */
export const VentureOverview = ({ venture }: { venture: Venture }) => {
  if (venture.state === "open") {
    return (
      <RecordColumns
        main={
          <>
            <TowardsTheFloor venture={venture} />
            <VenturePaymentsPanel venture={venture} />
            <VentureReturnsPanel ventureId={venture.id} />
            <VenturePlanPanel venture={venture} />
            <VentureProjectionPanel venture={venture} />
          </>
        }
        side={
          <>
            <InThePortal venture={venture} />
            <VentureAccountPanel venture={venture} />
            <TheMoney venture={venture} />
            <TheTerms venture={venture} />
          </>
        }
      />
    );
  }
  return (
    <RecordColumns
      main={
        <>
          <VentureProjectionPanel venture={venture} />
          <VenturePaymentsPanel venture={venture} />
          <VentureReturnsPanel ventureId={venture.id} />
          <PlanAgainstActual venture={venture} />
          <VenturePlanPanel venture={venture} />
        </>
      }
      side={
        <>
          <TheMoney venture={venture} />
          <TheTerms venture={venture} />
          <VentureAccountPanel venture={venture} />
        </>
      }
    />
  );
};
