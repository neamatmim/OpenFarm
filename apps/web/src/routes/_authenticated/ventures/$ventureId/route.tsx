import { startOfFarmDay } from "@OpenFarm/domain";
import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { buttonVariants } from "@OpenFarm/ui/components/button";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowRightLeft,
  Banknote,
  Beef,
  CalendarClock,
  Handshake,
  LayoutDashboard,
  PiggyBank,
  Receipt,
  ScrollText,
  Target,
  Users,
  Wallet,
  Wheat,
  CalendarDays,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { BackLink, EmptyState, Page, PageHeader } from "@/components/page";
import type { Figure, RowAction } from "@/components/page-kit";
import { HeaderMenu, PageTabs, SummaryFigures } from "@/components/page-kit";
import { InternalSaleSheet } from "@/components/ventures/internal-sale-sheet";
import { KeepByMonth } from "@/components/ventures/keep-by-month";
import { StageTrack } from "@/components/ventures/stage-track";
import { useVentureActs } from "@/components/ventures/use-venture-acts";
import { VentureAnimals } from "@/components/ventures/venture-animals";
import {
  CardBadges,
  PrimaryActs,
  WhatStopsHer,
  actsInTheMenu,
  moneyOf,
} from "@/components/ventures/venture-card";
import { GuideToThisStage } from "@/components/ventures/venture-guide";
import { VentureInvestors } from "@/components/ventures/venture-investors";
import { VentureMoney } from "@/components/ventures/venture-money";
import { VentureOverview } from "@/components/ventures/venture-overview";
import { VenturePayInNotes } from "@/components/ventures/venture-pay-in-notes";
import { VentureRequests } from "@/components/ventures/venture-requests";
import { useLanguage } from "@/i18n/language-provider";
import { onlyFor } from "@/lib/guard";
import { useMoney } from "@/lib/money";
import { lastMonth } from "@/lib/months";
import { TAB_SWITCH, useTabOfPath } from "@/lib/path-tabs";
import type { Venture } from "@/lib/ventures";
import {
  cattleMoneyShort,
  floorCountsSigned,
  raisedMoney,
  shortOfFloor,
  towardsItsFloor,
} from "@/lib/ventures";
import { orpc } from "@/utils/orpc";

const TABS = ["overview", "investors", "animals", "money"] as const;
type Tab = (typeof TABS)[number];

/** Each tab at its own address, the first at the Venture's own. */
const TAB_PATHS = {
  overview: "/ventures/$ventureId",
  investors: "/ventures/$ventureId/investors",
  animals: "/ventures/$ventureId/animals",
  money: "/ventures/$ventureId/money",
} as const satisfies Record<Tab, string>;

/**
 * The four figures one Venture is read by, chosen by where it stands.
 *
 * Open, it is read against the money it is waiting on: what has come in, how far it still is from its Floor,
 * who has signed, and the day it has to be decided by. Running, against what it holds and what is left of each
 * budget, and how many animals it is keeping. Over, against what came in and what went back out.
 */
const useFiguresOf = (venture: Venture): Figure[] => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const money = moneyOf(venture);
  if (venture.state === "open") {
    const short = shortOfFloor(venture);
    const floor = asMoney(venture.floorMoney);
    // Paid by the month the Floor is met by signatures, with the cattle money perhaps still to come: said in those
    // words, and not green until that money is in, because a plain "reached" beside nothing held reads as a promise.
    const bySigning = floorCountsSigned(venture);
    const cattleShort = cattleMoneyShort(venture);
    const waitsOnCattle = short <= 0 && cattleShort > 0;
    let floorValue = asMoney(short);
    if (short <= 0) {
      floorValue = t(
        bySigning ? "ventures.page.floorMetBySigning" : "ventures.page.floorMet"
      );
    }
    return [
      {
        label: t("ventures.held"),
        value: asMoney(raisedMoney(venture)),
        hint: t("ventures.page.ofTarget", {
          target: asMoney(venture.targetCapitalMoney),
        }),
        icon: Banknote,
      },
      {
        label: t("ventures.page.toTheFloor"),
        value: floorValue,
        hint: (
          <>
            {bySigning
              ? t("ventures.page.signedOfTheFloor", {
                  signed: asMoney(towardsItsFloor(venture)),
                  floor,
                })
              : t("ventures.ofTheFloor", { floor })}
            {/* The Floor met with Cattle Parts still to come: buying may start without them, and a tile that only says
                "reached" would hide that it starts short (ADR 0036). */}
            {waitsOnCattle ? (
              <span className="text-warning block">
                {t("ventures.page.cattlePartsStillToCome", {
                  amount: asMoney(cattleShort),
                })}
              </span>
            ) : null}
          </>
        ),
        hintOnPhone: waitsOnCattle,
        icon: Target,
        tone: short > 0 || cattleShort > 0 ? "warning" : "success",
      },
      {
        label: t("ventures.signedFor"),
        value: t("ventures.page.unitsOf", {
          taken: formatNumber(money.signedFor.units, language),
          units: formatNumber(venture.units, language),
        }),
        hint: t("ventures.page.people", {
          people: formatNumber(money.signedFor.people, language),
        }),
        icon: Users,
      },
      {
        label: t("ventures.decideBy"),
        value: formatDate(startOfFarmDay(venture.decideBy), language, "date"),
        icon: CalendarClock,
      },
    ];
  }
  if (venture.state === "settled" || venture.state === "canceled") {
    return [
      {
        label: t("ventures.held"),
        value: asMoney(venture.capitalInMoney),
        icon: Banknote,
      },
      {
        label: t("ventures.page.paidOut"),
        value: asMoney(money.paidOutMoney),
        icon: Handshake,
      },
      {
        label: t("ventures.balance"),
        value: asMoney(money.balanceMoney),
        icon: Wallet,
      },
    ];
  }
  return [
    {
      label: t("ventures.balance"),
      value: asMoney(money.balanceMoney),
      icon: Wallet,
    },
    // While it buys, what is left to buy with; once buying has closed that is nothing for good, and what the
    // Venture owes the Farm for keeping its animals is the figure waiting on the Owner (a Reimbursement).
    venture.state === "buying"
      ? {
          label: t("ventures.page.cattleLeft"),
          value: asMoney(money.cattleBudgetHeldMoney),
          icon: PiggyBank,
        }
      : {
          // Below nothing, the Farm holds more of its money ahead than it is owed.
          label: t(
            Math.round(money.owedTheFarmMoney) < 0
              ? "ventures.prepay.heldOver"
              : "ventures.owedTheFarm"
          ),
          value: asMoney(Math.abs(money.owedTheFarmMoney)),
          icon: Receipt,
          tone: money.owedTheFarmMoney > 0 ? "warning" : "neutral",
        },
    {
      label: t("ventures.page.runningLeft"),
      value: asMoney(money.runningBudgetHeldMoney),
      icon: Wheat,
      tone: venture.runningBudgetLow ? "warning" : "neutral",
    },
    {
      label: t("ventures.page.animalsStanding"),
      value: formatNumber(venture.animalsStanding ?? 0, language),
      icon: Beef,
    },
  ];
};

/** One Venture, read whole: where it is on its road, what stands in its way, and its money, people and animals. */
const TheVenture = ({
  venture,
  tab,
  reimburse,
}: {
  venture: Venture;
  tab: Tab;
  reimburse?: string;
}) => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { acts, sheets } = useVentureActs();
  // Come from a notice that a month's Reimbursement is due: its sheet opens on that month, once.
  const opened = useRef<string | null>(null);
  useEffect(() => {
    if (reimburse && opened.current !== reimburse) {
      opened.current = reimburse;
      acts.reimburse(venture, reimburse);
    }
  }, [acts, reimburse, venture]);
  const figures = useFiguresOf(venture);
  const [movingIn, setMovingIn] = useState(false);
  // A run buying or fattening may take a bull on from the Farm or another run: offered here with this one chosen.
  const takesAnimals =
    venture.state === "buying" || venture.state === "fattening";
  const menu: RowAction[] = [
    ...actsInTheMenu(venture, acts, t),
    ...(takesAnimals
      ? [
          {
            label: t("ventures.sellInternally"),
            icon: ArrowRightLeft,
            handleSelect: () => setMovingIn(true),
          },
        ]
      : []),
  ];
  return (
    <Page>
      <BackLink to="/ventures">{t("nav.ventures")}</BackLink>
      <PageHeader
        actions={
          <>
            <Link
              className={buttonVariants({ variant: "outline" })}
              params={{ ventureId: venture.id }}
              to="/ventures/$ventureId/months"
            >
              <CalendarDays aria-hidden data-icon="inline-start" />
              {t("ventures.month.open")}
            </Link>
            <PrimaryActs acts={acts} venture={venture} />
            <HeaderMenu
              actions={menu}
              label={t("ventures.moreFor", { venture: venture.name })}
            />
          </>
        }
        meta={<CardBadges lastMonthOver={lastMonth()} venture={venture} />}
        title={venture.name}
      />
      <div className="flex flex-col gap-2">
        <StageTrack state={venture.state} />
        <div className="[&_p]:text-left">
          <WhatStopsHer venture={venture} />
        </div>
        <GuideToThisStage state={venture.state} />
      </div>
      <SummaryFigures figures={figures} />
      <PageTabs
        onChange={(value) =>
          navigate({
            params: { ventureId: venture.id },
            ...TAB_SWITCH,
            search: {},
            to: TAB_PATHS[value],
          })
        }
        tabs={[
          {
            value: "overview",
            label: t("ventures.page.tab.overview"),
            icon: LayoutDashboard,
            content: <VentureOverview venture={venture} />,
          },
          {
            value: "investors",
            label: t("ventures.page.tab.investors"),
            icon: Users,
            content: (
              <div className="flex flex-col gap-4">
                <VentureInvestors acts={acts} venture={venture} />
                <VenturePayInNotes venture={venture} />
                <VentureRequests venture={venture} />
              </div>
            ),
          },
          {
            value: "animals",
            label: t("ventures.page.tab.animals"),
            icon: Beef,
            content: <VentureAnimals venture={venture} />,
          },
          {
            value: "money",
            label: t("ventures.movements"),
            icon: ScrollText,
            content: (
              <div className="flex flex-col gap-4">
                <VentureMoney venture={venture} />
                <KeepByMonth ventureId={venture.id} />
              </div>
            ),
          },
        ]}
        value={tab}
      />
      {sheets}
      <InternalSaleSheet
        key={venture.id}
        onOpenChange={setMovingIn}
        open={movingIn}
        startWith={{ toVentureId: venture.id }}
      />
    </Page>
  );
};

/**
 * One Venture's own page — the one the list's name and the Owner's own page lead to, where there is room to
 * read it whole rather than in a sheet over the list. Read off the same list the Ventures page is, so the two
 * cannot disagree about it; an address naming a Venture the list does not hold opens nothing but a way back.
 */
const VenturePage = () => {
  const { t } = useLanguage();
  const { ventureId } = Route.useParams();
  const { reimburse } = Route.useSearch();
  const tab = useTabOfPath(TAB_PATHS, { ventureId }) ?? "overview";
  const ventures = useQuery(orpc.ventures.list.queryOptions());
  if (ventures.isPending) {
    return (
      <Page>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 rounded-xl" />
      </Page>
    );
  }
  const venture = (ventures.data ?? []).find((one) => one.id === ventureId);
  if (!venture) {
    return (
      <Page>
        <EmptyState
          action={
            <Link
              className={buttonVariants({ variant: "outline" })}
              to="/ventures"
            >
              {t("ventures.page.back")}
            </Link>
          }
          icon={Handshake}
          title={t("ventures.page.notFound")}
        />
      </Page>
    );
  }
  return <TheVenture reimburse={reimburse} tab={tab} venture={venture} />;
};

/** What the address may say about this page, beyond its tab. */
interface VentureSearch {
  /** A month whose Reimbursement a notice said is due, "YYYY-MM": the page opens its sheet on it. */
  reimburse?: string;
}

const A_MONTH = /^\d{4}-\d{2}$/u;

export const Route = createFileRoute("/_authenticated/ventures/$ventureId")({
  /** The Owner's alone, as every Venture is. */
  beforeLoad: onlyFor("owner"),
  component: VenturePage,
  validateSearch: (search: Record<string, unknown>): VentureSearch =>
    typeof search.reimburse === "string" && A_MONTH.test(search.reimburse)
      ? { reimburse: search.reimburse }
      : {},
});
