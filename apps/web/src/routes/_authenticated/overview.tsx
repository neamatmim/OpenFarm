import { farmDayOf } from "@OpenFarm/domain";
import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { CircleCheck, Hourglass, Milk, Tractor, Wallet } from "lucide-react";

import { DataFreshness } from "@/components/data-freshness";
import type { FreshnessRead } from "@/components/data-freshness";
import {
  FeedPurchaseAttention,
  purchasesNeedingAttention,
} from "@/components/feed/feed-purchase-attention";
import { SupplierAttention } from "@/components/feed/supplier-attention";
import {
  FatteningPanel,
  FeedPanel,
  HerdPanel,
  MoneyMonth,
  OpenWords,
  useMoney,
} from "@/components/home/farm-panels";
import { LossesPanel } from "@/components/home/losses-panel";
import { MilkWeek } from "@/components/home/milk-week";
import {
  anythingWaiting,
  decisionsWaiting,
  moneyAwaitingCount,
  moneyAwaitingTotal,
} from "@/components/home/owner-counts";
import { FarmToday, NeedsYouTabs } from "@/components/home/owner-queue";
import { MORE_LINK } from "@/components/home/queue";
import {
  DECISION_KINDS,
  FARM_TODAY_KINDS,
} from "@/components/home/queue-kinds";
import type {
  DecisionKind,
  FarmTodayKind,
} from "@/components/home/queue-kinds";
import { SetupLeft } from "@/components/home/setup-left";
import {
  PriceToFollowAttention,
  useLatePriceToFollow,
} from "@/components/milk/buyer-statements";
import {
  EmptyState,
  Notice,
  Page,
  PageHeader,
  Section,
  StatusBadge,
} from "@/components/page";
import type { Figure } from "@/components/page-kit";
import { SummaryFigures } from "@/components/page-kit";
import { useLanguage, useT } from "@/i18n/language-provider";
import { onlyFor } from "@/lib/guard";
import { thisMonth } from "@/lib/money-period";
import { moneyTotals } from "@/lib/money-totals";
import { TAB_SWITCH } from "@/lib/path-tabs";
import { venturesNeedingHer } from "@/lib/ventures";
import { orpc } from "@/utils/orpc";

type OwnerAnswer = Awaited<ReturnType<typeof orpc.overview.get.call>>;

const DAY_MS = 24 * 60 * 60 * 1000;

/** A figure still waiting for its list. */
const loading = <Skeleton className="h-8 w-28" />;

/** The milk figure: today's tank, read against yesterday — a whole day, where today may be half of one — and the
 *  week's average. */
const useMilkFigure = (tiles: OwnerAnswer["tiles"]): Figure => {
  const { t, language } = useLanguage();
  const now = new Date();
  const yesterday = farmDayOf(new Date(now.getTime() - DAY_MS));
  const yesterdays = tiles.days.find((one) => one.day === yesterday);
  const average = formatNumber(tiles.averageBulk, language, {
    maximumFractionDigits: 1,
  });
  const comparison = yesterdays
    ? t("owner.milkHint", {
        yesterday: formatNumber(yesterdays.liters, language),
        average,
      })
    : t("owner.average", { liters: average });
  return {
    label: t("owner.bulkToday"),
    value: tiles.milkRecordedToday ? (
      <>
        {t("owner.liters", { liters: formatNumber(tiles.bulkToday, language) })}
        <span className="text-muted-foreground mt-1 block text-xs font-normal">
          {t("owner.milkSoFar")}
        </span>
      </>
    ) : (
      t("owner.noRecord")
    ),
    hint: comparison,
    icon: Milk,
  };
};

/** The four figures the Owner judges the farm by: the milk, the Farm's own money now with what the month's cash came to,
 *  the herd, and the money waiting on their word. Each is worked out from what was recorded; those from other lists
 *  wait for them without holding up the rest. */
const useFarmFigures = (
  data: OwnerAnswer
): { figures: Figure[]; reads: FreshnessRead[] } => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const milk = useMilkFigure(data.tiles);
  const money = useQuery(orpc.money.list.queryOptions({ input: thisMonth() }));
  const own = useQuery(orpc.cash.farmsOwnNow.queryOptions());
  const animals = useQuery(
    orpc.animals.list.queryOptions({ input: { includeExited: false } })
  );
  const totals = moneyTotals(money.data ?? { events: [] });
  const sum = (direction: "in" | "out") =>
    direction === "in" ? totals.inMoney : totals.outMoney;
  const net = sum("in") - sum("out");
  const herd = animals.data ?? [];
  const awaiting = moneyAwaitingCount(data.needsYou);
  // A way to the hands and accounts it is made of.
  const ownMoney = own.data ? (
    <Link className={FIGURE_LINK} to="/money/cash">
      {asMoney(own.data.farmsOwnMoney)}
    </Link>
  ) : undefined;
  const notRead = own.data?.accountsNotReadNames ?? [];
  const figures: Figure[] = [
    milk,
    {
      label: t("owner.farmsOwnNow"),
      value: ownMoney ?? loading,
      hint:
        money.data || notRead.length > 0 ? (
          <OwnMoneyHint
            aheadMoney={own.data?.venturesAheadMoney}
            monthNet={money.data ? asMoney(net) : undefined}
            notRead={notRead}
          />
        ) : undefined,
      // An account counting nothing is said on a phone too: without it the figure reads as all the farm has.
      hintOnPhone: notRead.length > 0,
      icon: Wallet,
      tone: notRead.length > 0 ? "warning" : "neutral",
    },
    {
      label: t("owner.herd"),
      value: animals.data ? formatNumber(herd.length, language) : loading,
      hint: animals.data
        ? t("owner.bySide", {
            dairy: formatNumber(
              herd.filter((one) => one.side === "dairy").length,
              language
            ),
            fattening: formatNumber(
              herd.filter((one) => one.side === "fattening").length,
              language
            ),
          })
        : undefined,
      icon: Tractor,
    },
    {
      label: t("money.awaitingCount"),
      value: (
        // From the Farm's own oldest entry waiting, so what this counts is on the page it opens.
        <Link
          className={FIGURE_LINK}
          search={
            data.needsYou.moneyAwaitingAll?.farmsOldestOn
              ? {
                  from: data.needsYou.moneyAwaitingAll.farmsOldestOn,
                  to: farmDayOf(new Date()),
                }
              : {}
          }
          to="/money"
        >
          {asMoney(moneyAwaitingTotal(data.needsYou))}
        </Link>
      ),
      hint: t("owner.entries", { count: formatNumber(awaiting, language) }),
      icon: Hourglass,
      tone: awaiting > 0 ? "warning" : "neutral",
    },
  ];
  return { figures, reads: [money, own, animals] };
};

/** Under the Farm's own money: what this month's cash in less out came to — a cash figure, never a result — and any
 *  Farm Account not yet read, which counts nothing until it is. */
const OwnMoneyHint = ({
  aheadMoney = 0,
  monthNet,
  notRead,
}: {
  /** What the Farm holds ahead of the Ventures' money: counted above, and theirs until used. None from an answer kept
   *  from before it was said. */
  aheadMoney?: number;
  monthNet: string | undefined;
  notRead: readonly string[];
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  return (
    <>
      {monthNet ? t("owner.monthNet", { net: monthNet }) : null}
      {Math.round(aheadMoney) > 0 ? (
        <span className="block">
          {t("owner.farmsOwnAhead", { amount: asMoney(aheadMoney) })}
        </span>
      ) : null}
      {notRead.length > 0 ? (
        <span className="text-warning block">
          {t("owner.accountsNotRead", { names: notRead.join(", ") })}
        </span>
      ) : null}
    </>
  );
};

/** A figure that is a way to the list it counts. */
const FIGURE_LINK =
  "focus-visible:ring-ring rounded-md underline-offset-4 outline-none hover:underline focus-visible:ring-2";

/**
 * The Owner's home: the figures the farm is judged by, then what only the Owner can settle — and below it the farm
 * going about its day — and beside them the week's milk, the month's money, the herd, the fattening side and the store,
 * each a way into its own page.
 *
 * An empty list of decisions means the farm is fine, and that is the whole point of it — a screen that always has
 * something on it is a screen that stops meaning anything. Nothing here is typed by anybody: every figure is worked out
 * from what was recorded.
 */
const OwnerHome = () => {
  const t = useT();
  const home = useQuery(orpc.overview.get.queryOptions());

  // Cached first, error second. A phone with no signal has the farm as it last knew it,
  // and a screen that throws that away to show the word "error" has taken away the only
  // thing it had — the page keeps the time of its last answer beside its title.
  if (!home.data) {
    return (
      <Page>
        <PageHeader title={t("nav.farm")} />
        {home.isError ? (
          <Notice title={t("common.loadFailed")} tone="danger" />
        ) : (
          <Skeleton className="h-64 rounded-xl" />
        )}
      </Page>
    );
  }
  return <OwnerDay data={home.data} read={home} />;
};

/** The week's milk, with what the week averages and what today could not send to the tank. */
const MilkPanel = ({ tiles }: { tiles: OwnerAnswer["tiles"] }) => {
  const { t, language } = useLanguage();
  return (
    <Section
      action={
        <Link className={MORE_LINK} to="/milk">
          <OpenWords />
        </Link>
      }
      title={t("owner.weekTitle")}
    >
      <MilkWeek average={tiles.averageBulk} days={tiles.days} />
      <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        <span className="flex items-center gap-2">
          <span
            aria-hidden
            className="border-foreground/50 w-5 border-t border-dashed"
          />
          {t("owner.average", {
            liters: formatNumber(tiles.averageBulk, language, {
              maximumFractionDigits: 1,
            }),
          })}
        </span>
        <span className={tiles.discardToday > 0 ? "text-warning" : undefined}>
          {t("owner.discardToday")}:{" "}
          {tiles.milkRecordedToday
            ? t("owner.liters", {
                liters: formatNumber(tiles.discardToday, language),
              })
            : t("owner.noRecord")}
        </span>
      </div>
    </Section>
  );
};

/**
 * The green word, said only when the farm has actually been asked everything it is said about.
 *
 * Its own component rather than a condition written inline where it is used: the guard against
 * untranslated JSX text reads whatever sits between one tag and the next as text, so a boolean operator
 * there — or a comment explaining one — fails the suite.
 */
const AllFine = ({ shown }: { shown: boolean }) => {
  const { t } = useLanguage();
  return shown ? (
    <StatusBadge tone="success">{t("owner.allFine")}</StatusBadge>
  ) : null;
};

/** The Owner's day once the farm has answered. */
const OwnerDay = ({
  data,
  read,
}: {
  data: OwnerAnswer;
  read: FreshnessRead;
}) => {
  const { t, language } = useLanguage();
  const { needsYou, tiles } = data;
  const { figures, reads } = useFarmFigures(data);
  const { needs, onFarm } = Route.useSearch();
  const navigate = Route.useNavigate();
  // Asked here rather than folded into `overview.get`, because whether a Wind-up Period has run out is
  // worked out where it is read — a cached `true` would tell her a run is over on the strength of a
  // date that has since moved. Owner-only already, and a farm with no Venture gets an empty list.
  const ventures = useQuery(orpc.ventures.list.queryOptions());
  const purchases = useQuery(orpc.feedPurchasing.list.queryOptions());
  const suppliers = useQuery(orpc.suppliers.list.queryOptions());
  const troubled = venturesNeedingHer(ventures.data);
  // Counted into the badge, so "all fine" cannot be said over a Venture that is not — and not claimed
  // at all while the answer is still coming or did not come. An empty list is an answer; no answer is
  // not, and a green "everything is fine" resting on a request that failed is the worst of the three.
  const heardAboutVentures = ventures.isSuccess;
  // The badge counts her decisions; "all fine" is said only when nothing at all waits — a missing animal, a store to
  // count or Receivable overdue is no decision of hers, but the farm is not all fine while one waits.
  const purchaseAttention = purchasesNeedingAttention(purchases.data ?? []);
  const supplierAttention =
    suppliers.data?.filter((row) => row.overdueMoney > 0).length ?? 0;
  // Milk left too long with its price to follow is not "all fine" either: its buyer's statement is late.
  const priceToFollow = useLatePriceToFollow();
  const waiting =
    decisionsWaiting(needsYou) + troubled.length + purchaseAttention;
  const allFine =
    anythingWaiting(needsYou) +
      troubled.length +
      purchaseAttention +
      supplierAttention +
      priceToFollow.late.length ===
      0 &&
    heardAboutVentures &&
    purchases.isSuccess &&
    suppliers.isSuccess &&
    priceToFollow.heard;

  return (
    <Page>
      {/* No button to the money here: it is in the sidebar and the bottom bar, and the figure of what waits on
          her is a link to it. */}
      <PageHeader
        description={t("owner.subtitle")}
        eyebrow={formatDate(new Date(), language, "date")}
        freshness={
          <DataFreshness reads={[read, ventures, purchases, ...reads]} />
        }
        meta={
          waiting > 0 ? (
            <StatusBadge tone="warning">
              {t("owner.waitingCount", {
                count: formatNumber(waiting, language),
              })}
            </StatusBadge>
          ) : (
            <AllFine shown={allFine} />
          )
        }
        title={t("nav.farm")}
      />

      <SetupLeft reader="owner" />
      <SummaryFigures figures={figures} />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Section id="needs-you" title={t("owner.needsYou")}>
            {/* What waits on her outside the decisions — feed to buy, a supplier overdue, milk still unpriced — said
                here with them rather than as banners over the page (the Owner, 2026-12-02); each draws nothing when
                nothing waits. */}
            <FeedPurchaseAttention />
            <SupplierAttention />
            <PriceToFollowAttention />
            {allFine ? (
              <EmptyState
                bare
                description={t("owner.allFineHint")}
                icon={CircleCheck}
                title={t("owner.allFine")}
              />
            ) : (
              <NeedsYouTabs
                chosen={needs}
                needsYou={needsYou}
                onChoose={(kind) =>
                  navigate({
                    ...TAB_SWITCH,
                    search: (was) => ({ ...was, needs: kind }),
                  })
                }
                ventures={troubled}
              />
            )}
          </Section>
          <Section
            description={t("owner.onTheFarmHint")}
            title={t("owner.onTheFarm")}
          >
            <FarmToday
              chosen={onFarm}
              needsYou={needsYou}
              onChoose={(kind) =>
                navigate({
                  ...TAB_SWITCH,
                  search: (was) => ({ ...was, onFarm: kind }),
                })
              }
              tiles={tiles}
            />
          </Section>
          <MoneyMonth />
        </div>

        <div className="grid min-w-0 grid-cols-1 items-start gap-6 md:grid-cols-2 xl:grid-cols-1">
          <MilkPanel tiles={tiles} />
          <HerdPanel
            bornDead={tiles.bornDead}
            culled={tiles.culled}
            died={tiles.died}
            lostYear={tiles.lostYear}
          />
          <LossesPanel />
          <FatteningPanel />
          <FeedPanel />
        </div>
      </div>
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/overview")({
  beforeLoad: onlyFor("owner"),
  component: OwnerHome,
  // Which kind of decision the Owner was reading, and which part of the farm's day, so the page comes back as it was
  // left — the two tabs each keep their own.
  validateSearch: (
    search: Record<string, unknown>
  ): { needs?: DecisionKind; onFarm?: FarmTodayKind } => ({
    ...(DECISION_KINDS.includes(search.needs as DecisionKind)
      ? { needs: search.needs as DecisionKind }
      : {}),
    ...(FARM_TODAY_KINDS.includes(search.onFarm as FarmTodayKind)
      ? { onFarm: search.onFarm as FarmTodayKind }
      : {}),
  }),
});
