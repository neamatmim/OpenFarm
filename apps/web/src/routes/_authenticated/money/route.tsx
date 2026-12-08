import type { MessageKey } from "@OpenFarm/i18n";
import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { cn } from "@OpenFarm/ui/lib/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Link,
  createFileRoute,
  redirect,
  useNavigate,
} from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  BookOpen,
  Calculator,
  CalendarDays,
  Coins,
  Eye,
  HandCoins,
  Hourglass,
  PieChart,
  Plus,
  Scale,
  Users,
} from "lucide-react";
import { useState } from "react";

import { AccountantExport } from "@/components/accountant-export";
import { CostsBySide } from "@/components/costs";
import { EnterMoneySheet } from "@/components/money-entry";
import { AtAGlance } from "@/components/money/at-a-glance";
import { CashTab } from "@/components/money/cash-tab";
import { PeriodBar } from "@/components/money/period-bar";
import { ReceivableTab } from "@/components/money/receivable-tab";
import type { MoneyList } from "@/components/money/register";
import { RegisterTab } from "@/components/money/register";
import { SupplierPaymentPlanner } from "@/components/money/supplier-payment-planner";
import { WageDrawsTab } from "@/components/money/wage-draws";
import { WageRunSheet } from "@/components/money/wage-run-sheet";
import { Notice, Page, PageHeader } from "@/components/page";
import type { Figure, PageTab, TabGroup } from "@/components/page-kit";
import { GroupedTabs, SummaryFigures } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import type { WriteSearch } from "@/lib/asked-to-write";
import { useWriting, writeSearchOf } from "@/lib/asked-to-write";
import { wordedRefusal } from "@/lib/correction-refusal";
import { useMoney } from "@/lib/money";
import type { Period } from "@/lib/money-period";
import { thisMonth } from "@/lib/money-period";
import { readsThePeriod } from "@/lib/money-tabs";
import type { MoneyTab as Tab } from "@/lib/money-tabs";
import { moneyTotals, totalsPartial } from "@/lib/money-totals";
import { TAB_SWITCH, useTabOfPath } from "@/lib/path-tabs";
import type { Whose } from "@/lib/register-filters";
import { NO_FILTERS, filtersAsked, isNarrowed } from "@/lib/register-filters";
import { useSettled } from "@/lib/settled";
import { orpc } from "@/utils/orpc";

/** Each tab at its own address, the first at the page's own. */
const TAB_PATHS = {
  register: "/money",
  glance: "/money/at-a-glance",
  cash: "/money/cash",
  draws: "/money/wage-draws",
  receivable: "/money/receivables",
  supplierPayments: "/money/supplier-payments",
  costs: "/money/costs",
  accountant: "/money/accountant",
} as const satisfies Record<Tab, string>;

/** Which group each tab is in (the Owner, 2026-12-02): the book of what moved, what is owed either way, and the
 *  reports drawn from it. Every tab keeps its own address. */
const GROUPS = [
  {
    value: "book",
    label: "money.group.book",
    icon: BookOpen,
    tabs: ["register", "glance", "cash", "draws"],
  },
  {
    value: "owed",
    label: "money.group.owed",
    icon: HandCoins,
    tabs: ["receivable", "supplierPayments"],
  },
  {
    value: "reports",
    label: "money.group.reports",
    icon: PieChart,
    tabs: ["costs", "accountant"],
  },
] as const satisfies readonly {
  value: string;
  label: MessageKey;
  icon: LucideIcon;
  tabs: readonly Tab[];
}[];

type Group = (typeof GROUPS)[number]["value"];

/** One of the page's tabs, and one of its groups. */
type MoneyPageTab = PageTab<Tab>;
type MoneyGroup = TabGroup<Group, Tab>;

/** The page's tabs in their groups, each group holding those of its tabs this reader is shown. */
const moneyGroups = (
  t: (key: MessageKey) => string,
  tabs: MoneyPageTab[]
): MoneyGroup[] =>
  GROUPS.map((group) => ({
    value: group.value,
    label: t(group.label),
    icon: group.icon,
    tabs: group.tabs.flatMap((value) =>
      tabs.filter((one) => one.value === value)
    ),
  }));

/** The four figures a period's money is judged by: what came in, what went out, what that leaves, and how much waits
 *  for the Owner — the farm's own totals, from every entry in the period however many the register shows. */
const useMoneyFigures = (
  list: MoneyList | undefined,
  narrowed: boolean,
  /** Whose money the figures are, where not the Farm's own alone: one Venture's, or the Farm's among every purse. */
  whoseSaid: string | null
): Figure[] => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const {
    inMoney: moneyIn,
    outMoney: moneyOut,
    awaiting,
  } = moneyTotals(list ?? { events: [] });
  const net = moneyIn - moneyOut;
  // Always said, so the tiles are as tall either way and the list under them stays where it is.
  const ofWhat = narrowed
    ? t("money.ofNarrowed")
    : (whoseSaid ?? t("money.ofPeriod"));
  const partial = list && totalsPartial(list) ? t("money.shownOnly") : ofWhat;
  // As tall as the figure it stands for.
  const loading = <Skeleton className="h-7 w-28 md:h-9" />;
  return [
    {
      label: t("money.totalIn"),
      value: list ? asMoney(moneyIn) : loading,
      hint: partial,
      icon: ArrowDownLeft,
      tone: "success",
    },
    {
      label: t("money.totalOut"),
      value: list ? asMoney(moneyOut) : loading,
      hint: partial,
      icon: ArrowUpRight,
    },
    {
      label: t("money.net"),
      value: list ? asMoney(net) : loading,
      hint: partial,
      icon: Scale,
      tone: net < 0 ? "danger" : "neutral",
    },
    {
      label: t("money.awaitingCount"),
      value: list ? formatNumber(awaiting, language) : loading,
      hint: partial,
      icon: Hourglass,
      tone: awaiting > 0 ? "warning" : "neutral",
    },
  ];
};

/**
 * The period the page reads: the one the address names — the home sends the Owner to the money waiting for her, however
 * old — or this month up to today, until another is chosen.
 */
const usePeriod = () => {
  const named = Route.useSearch();
  const [period, setPeriod] = useState<Period>(() => ({
    ...thisMonth(),
    ...(named.from ? { from: named.from } : {}),
    ...(named.to ? { to: named.to } : {}),
  }));
  return {
    period,
    handlePeriod: (chosen: Partial<Period>) =>
      setPeriod((now) => ({ ...now, ...chosen })),
  };
};

/** The period at the head of each tab that reads it, and what its money comes to — under the tabs, which so stay where
 *  they are from one to the next. */
const PeriodAndFigures = ({
  period,
  onPeriod,
  money,
  narrowed = false,
  whoseSaid = null,
}: {
  period: Period;
  onPeriod: (period: Partial<Period>) => void;
  money: {
    data: MoneyList | undefined;
    isError: boolean;
    isPlaceholderData: boolean;
    error: unknown;
  };
  /** Whether the money is narrowed to some of the period's. */
  narrowed?: boolean;
  /** Whose money the figures are, where not the Farm's own alone. */
  whoseSaid?: string | null;
}) => {
  const { t } = useLanguage();
  const figures = useMoneyFigures(money.data, narrowed, whoseSaid);
  return (
    <div className="flex flex-col gap-4">
      <PeriodBar onPeriod={onPeriod} period={period} />
      {/* Only where the totals are the rows' sum: a year has more entries than the register is sent, and the farm
          totals them all. The register says for itself that it is cut short. */}
      {money.data && totalsPartial(money.data) ? (
        <Notice title={t("money.partialTotals")} tone="info">
          {t("money.partialHint")}
        </Notice>
      ) : null}
      {money.isError ? (
        <Notice
          title={wordedRefusal(money.error, t) ?? t("common.error")}
          tone="danger"
        />
      ) : null}
      <div
        aria-busy={money.isPlaceholderData}
        className={cn(
          "transition-opacity",
          money.isPlaceholderData && "opacity-60"
        )}
      >
        <SummaryFigures figures={figures} />
      </div>
      <VenturesApart ventures={money.data?.venturesApart ?? []} />
    </div>
  );
};

/** What the figures are of, said where they are not the Farm's own alone: one Venture's, or the Farm's among them all. */
const useWhoseSaid = (whose: Whose | undefined, isOwner: boolean) => {
  const { t } = useLanguage();
  const ventures = useQuery({
    ...orpc.ventures.list.queryOptions(),
    enabled: isOwner && whose?.kind === "venture",
  });
  if (whose?.kind === "all") {
    return t("money.ofFarmAmongAll");
  }
  if (whose?.kind === "venture") {
    const named = ventures.data?.find((one) => one.id === whose.ventureId);
    // Said as a Venture's while its name is on its way, never as the Farm's own.
    return named
      ? t("money.ofVenture", { venture: named.name })
      : t("money.ofAVenture");
  }
  return null;
};

/**
 * Each Venture's money in the period, where every purse is read at once: beside the Farm's own figures and never added to
 * them — a Venture's money is its Investors', and a sum of the two would be nobody's. Each leads to its Venture's page.
 */
const VenturesApart = ({
  ventures,
}: {
  ventures: NonNullable<MoneyList["venturesApart"]>;
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  if (ventures.length === 0) {
    return null;
  }
  return (
    <div className="surface flex flex-col gap-2 p-4">
      <p className="text-sm font-medium">{t("money.venturesApart")}</p>
      <ul className="flex flex-col gap-1 text-sm">
        {ventures.map((one) => (
          <li
            className="flex flex-wrap items-baseline justify-between gap-x-4"
            key={one.ventureId}
          >
            <Link
              className="text-primary underline-offset-4 hover:underline"
              params={{ ventureId: one.ventureId }}
              to="/ventures/$ventureId/money"
            >
              {one.name}
            </Link>
            <span className="text-muted-foreground tabular-nums">
              {t("money.ventureInOut", {
                in: asMoney(one.inMoney),
                out: asMoney(one.outMoney),
              })}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground text-xs">
        {t("money.venturesApartHint")}
      </p>
    </div>
  );
};

/** Every purse now, side by side and never added: the Owner's alone, as a Venture's money is. */
const glanceTab = (
  t: (key: MessageKey) => string,
  isOwner: boolean
): MoneyPageTab[] =>
  isOwner
    ? [
        {
          value: "glance",
          label: t("glance.tab"),
          icon: Eye,
          content: <AtAGlance />,
        },
      ]
    : [];

/** Money that has waited for the Owner since before the period shown, and the way to it. */
const WaitingBefore = ({
  since,
  onShow,
}: {
  since: string;
  onShow: (since: string) => void;
}) => {
  const { t } = useLanguage();
  return (
    <Notice
      action={
        <Button
          onClick={() => onShow(since)}
          size="sm"
          type="button"
          variant="outline"
        >
          {t("common.view")}
        </Button>
      }
      title={t("money.waitingBefore")}
      tone="warning"
    />
  );
};

/**
 * The farm's money in a period, by what somebody came to it for: the register of every taka in and out — and, for the
 * Owner, what waits for their approval — what each Side cost, the accountant's export, and the Categories money is
 * entered under. Money entered by hand is one button away from every tab, and the period and its figures stand at the
 * head of the tabs that read it (`readsThePeriod`). The tab is kept in the address, so a page comes back as it was left.
 */
const MoneyPage = () => {
  const { t } = useLanguage();
  const navigate = useNavigate({ from: Route.fullPath });
  const tab = useTabOfPath(TAB_PATHS) ?? "register";
  const me = useQuery(orpc.people.me.queryOptions());
  const { period, handlePeriod } = usePeriod();
  const { from, to } = period;
  const { write } = Route.useSearch();
  const entering = useWriting(write, () =>
    navigate({ replace: true, search: {}, to: TAB_PATHS[tab] })
  );
  const [payingWages, setPayingWages] = useState(false);
  const [filters, setFilters] = useState(NO_FILTERS);
  const search = useSettled(filters.search);
  // Narrowed for the register alone: what each Side cost and the accountant's export are of the whole period.
  const narrowing =
    tab === "register" ? filtersAsked({ ...filters, search }) : {};
  const money = useQuery({
    ...orpc.money.list.queryOptions({
      input: { from, to, ...narrowing },
    }),
    // What was shown stays until the farm answers, so the page does not empty and refill at each choice.
    placeholderData: keepPreviousData,
    // Read only under a tab that reads the period. The count of money waiting comes with it, so on another tab it is the
    // last read of it this visit, or none until the register is opened.
    enabled: readsThePeriod(tab),
  });
  const isOwner = me.data?.roles.includes("owner") ?? false;
  const entersMoney = isOwner || (me.data?.roles.includes("manager") ?? false);
  // Everything waiting, whatever the period: money waiting since last month is not out of sight in this one. An answer kept
  // from before the farm said so has only its period's.
  const waiting = money.data?.waiting ?? {
    count: moneyTotals(money.data ?? { events: [] }).awaiting,
    since: null,
  };
  const whoseSaid = useWhoseSaid(
    tab === "register" ? filters.whose : undefined,
    isOwner
  );
  const figures = (
    <PeriodAndFigures
      money={money}
      narrowed={tab === "register" && isNarrowed({ ...filters, search })}
      onPeriod={handlePeriod}
      period={period}
      whoseSaid={whoseSaid}
    />
  );

  return (
    <Page>
      <PageHeader
        actions={
          entersMoney ? (
            <>
              <Button
                onClick={() => setPayingWages(true)}
                type="button"
                variant="outline"
              >
                <Users aria-hidden data-icon="inline-start" />
                {t("wageRun.open")}
              </Button>
              <Button onClick={() => entering.handleOpen(true)} type="button">
                <Plus aria-hidden data-icon="inline-start" />
                {t("byHand.title")}
              </Button>
            </>
          ) : null
        }
        description={t("money.subtitle")}
        title={t("nav.money")}
      />

      <GroupedTabs
        groups={moneyGroups(t, [
          {
            value: "register",
            label: t("money.register"),
            icon: BookOpen,
            // Money waiting is the Owner's to approve, so it asks for their attention alone.
            count: isOwner ? waiting.count : undefined,
            content: (
              <div className="flex flex-col gap-4">
                {figures}
                {isOwner && waiting.since !== null && waiting.since < from ? (
                  <WaitingBefore
                    onShow={(since) => {
                      handlePeriod({ from: since, to: thisMonth().to });
                      setFilters({ ...NO_FILTERS, status: "awaiting" });
                    }}
                    since={waiting.since}
                  />
                ) : null}
                <RegisterTab
                  asking={{ from, to, ...narrowing }}
                  entersMoney={entersMoney}
                  filters={filters}
                  isOwner={isOwner}
                  money={money}
                  onFilters={setFilters}
                />
              </div>
            ),
          },
          ...glanceTab(t, isOwner),
          {
            value: "cash",
            label: t("cash.tab"),
            icon: Banknote,
            content: <CashTab isOwner={isOwner} myId={me.data?.id} />,
          },
          {
            value: "draws",
            label: t("wageDraw.tab"),
            icon: Coins,
            content: <WageDrawsTab />,
          },
          {
            value: "receivable",
            label: t("receivable.tab"),
            icon: HandCoins,
            content: <ReceivableTab />,
          },
          {
            value: "supplierPayments",
            label: t("payables.tab"),
            icon: CalendarDays,
            content: <SupplierPaymentPlanner owner={isOwner} />,
          },
          {
            value: "costs",
            label: t("costs.bySide"),
            icon: PieChart,
            content: (
              <div className="flex flex-col gap-4">
                {figures}
                <CostsBySide from={from} to={to} />
              </div>
            ),
          },
          {
            value: "accountant",
            label: t("accountant.title"),
            icon: Calculator,
            content: (
              <div className="flex flex-col gap-4">
                {figures}
                <AccountantExport from={from} to={to} />
              </div>
            ),
          },
        ])}
        onChange={(value) => navigate({ ...TAB_SWITCH, to: TAB_PATHS[value] })}
        value={tab}
      />

      {entersMoney ? (
        <>
          <EnterMoneySheet
            onOpenChange={entering.handleOpen}
            open={entering.open}
          />
          <WageRunSheet onOpenChange={setPayingWages} open={payingWages} />
        </>
      ) : null}
    </Page>
  );
};

/** A farm day the address may name, or nothing. */
const FARM_DAY = /^\d{4}-\d{2}-\d{2}$/u;
const dayOr = (value: unknown) =>
  typeof value === "string" && FARM_DAY.test(value) ? value : undefined;

/** The period the address may open the money on. */
interface MoneySearch extends WriteSearch {
  from?: string;
  to?: string;
}

export const Route = createFileRoute("/_authenticated/money")({
  validateSearch: (search: Record<string, unknown>): MoneySearch => {
    const from = dayOr(search.from);
    const to = dayOr(search.to);
    return {
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      ...writeSearchOf(search),
    };
  },
  beforeLoad: ({ context }) => {
    // Barn Staff never see money, and the Vet's is on the Vet's own screen.
    const { roles } = context.me;
    if (!(roles.includes("owner") || roles.includes("manager"))) {
      throw redirect({ to: "/" });
    }
  },
  component: MoneyPage,
});
