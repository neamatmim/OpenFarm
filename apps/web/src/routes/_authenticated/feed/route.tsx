import { farmDayOf } from "@OpenFarm/domain";
import type { MessageKey } from "@OpenFarm/i18n";
import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  Blend,
  ClipboardList,
  CalendarDays,
  Coins,
  CookingPot,
  HandCoins,
  Leaf,
  PackagePlus,
  ShoppingCart,
  TriangleAlert,
  Truck,
  Utensils,
  Warehouse,
  Wheat,
} from "lucide-react";
import { useState } from "react";

import { DirectCount } from "@/components/counts/direct-count";
import { DirectFeeding } from "@/components/feed/direct-feeding";
import { ProductsTab } from "@/components/feed/farm-products";
import { ArrivalsTab, CountsTab } from "@/components/feed/feed-history";
import { ItemsTab } from "@/components/feed/feed-items";
import { LeftoversTab } from "@/components/feed/feed-leftovers";
import { MakingsTab } from "@/components/feed/feed-makings";
import { FeedPurchasesTab } from "@/components/feed/feed-purchases";
import { RationsTab } from "@/components/feed/feed-rations";
import { StockTab } from "@/components/feed/feed-stock";
import type {
  Arrival,
  FeedItemRow,
  RationRow,
  StockLine,
} from "@/components/feed/feed-types";
import { valueOf } from "@/components/feed/feed-types";
import { FeedingPlansTab } from "@/components/feed/feeding-plans";
import { MonthlyEstimateTab } from "@/components/feed/monthly-estimate";
import { ReceiveFeedEntry } from "@/components/feed/receive-feed-entry";
import { SoldTab } from "@/components/feed/store-sale";
import { SuppliersTab } from "@/components/feed/suppliers";
import { Loaded, Page, PageHeader } from "@/components/page";
import type { Figure, PageTab, TabGroup } from "@/components/page-kit";
import { GroupedTabs, SummaryFigures } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import type { WriteSearch } from "@/lib/asked-to-write";
import { useWriting, writeSearchOf } from "@/lib/asked-to-write";
import { feedsInUse, shortFeedLines } from "@/lib/feed-shortages";
import { onlyFor } from "@/lib/guard";
import { useMoney } from "@/lib/money";
import { isAMonth } from "@/lib/months";
import { TAB_SWITCH, useTabOfPath } from "@/lib/path-tabs";
import { orpc } from "@/utils/orpc";

const TABS = [
  "stock",
  "sold",
  "products",
  "estimate",
  "planning",
  "purchases",
  "suppliers",
  "feedIn",
  "made",
  "counts",
  "leftovers",
  "rations",
  "items",
] as const;
type Tab = (typeof TABS)[number];

/** Each tab at its own address, the first at the page's own. */
const TAB_PATHS = {
  stock: "/feed",
  sold: "/feed/sold",
  products: "/feed/products",
  estimate: "/feed/monthly-estimate",
  planning: "/feed/feeding-plans",
  purchases: "/feed/purchases",
  suppliers: "/feed/suppliers",
  feedIn: "/feed/feed-in",
  made: "/feed/made",
  counts: "/feed/stock-counts",
  leftovers: "/feed/leftovers",
  rations: "/feed/rations",
  items: "/feed/items",
} as const satisfies Record<Tab, string>;

/** Which group each tab is in, by what somebody came to do (the Owner, 2026-12-02): the store as it stands, buying
 *  feed in, planning what is fed, and the rations and what they are made of. Every tab keeps its own address. */
const GROUPS = [
  {
    value: "store",
    label: "feed.group.store",
    icon: Warehouse,
    tabs: ["stock", "sold", "products", "counts", "leftovers"],
  },
  {
    value: "buying",
    label: "feed.group.buying",
    icon: ShoppingCart,
    tabs: ["purchases", "feedIn", "suppliers"],
  },
  {
    value: "planning",
    label: "feed.group.planning",
    icon: CalendarDays,
    tabs: ["estimate", "planning"],
  },
  {
    value: "rations",
    label: "feed.group.rations",
    icon: Utensils,
    tabs: ["rations", "made", "items"],
  },
] as const satisfies readonly {
  value: string;
  label: MessageKey;
  icon: LucideIcon;
  tabs: readonly Tab[];
}[];

type Group = (typeof GROUPS)[number]["value"];

/** One of the page's tabs, and one of its groups. */
type FeedTab = PageTab<Tab>;
type FeedGroup = TabGroup<Group, Tab>;

/** The page's tabs in their groups, each group holding those of its tabs this reader is shown. */
const feedGroups = (
  t: (key: MessageKey) => string,
  tabs: FeedTab[]
): FeedGroup[] =>
  GROUPS.map((group) => ({
    value: group.value,
    label: t(group.label),
    icon: group.icon,
    tabs: group.tabs.flatMap((value) =>
      tabs.filter((one) => one.value === value)
    ),
  }));

/** The four figures the store is judged by: how many Feed Items it holds, how many are Running Low, what it is worth,
 *  and what feed was bought this month. */
const useStoreFigures = (
  lines: StockLine[],
  arrivals: Arrival[],
  fed: ReadonlySet<string>
): Figure[] => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const live = lines.filter((line) => !line.retiredAt);
  const short = shortFeedLines(lines, fed).length;
  const worth = live.reduce((sum, line) => sum + (valueOf(line) ?? 0), 0);
  const month = farmDayOf(new Date()).slice(0, 7);
  // Bought, not cut: a Harvest carries what its fodder is worth, which nobody paid.
  const bought = arrivals.filter(
    (one) =>
      one.kind === "purchase" &&
      one.priceMoney !== null &&
      farmDayOf(new Date(one.receivedOn)).slice(0, 7) === month
  );
  const spent = bought.reduce((sum, one) => sum + (one.priceMoney ?? 0), 0);
  return [
    {
      label: t("feed.kpi.items"),
      value: formatNumber(live.length, language),
      hint: t("feed.kpi.itemsHint"),
      icon: Warehouse,
    },
    {
      label: t("feed.kpi.low"),
      value: formatNumber(short, language),
      hint: t("feed.kpi.lowHint"),
      icon: TriangleAlert,
      tone: short > 0 ? "warning" : "neutral",
    },
    {
      label: t("feed.kpi.value"),
      value: asMoney(worth),
      hint: t("feed.kpi.valueHint"),
      icon: Coins,
    },
    {
      label: t("feed.kpi.bought"),
      value: asMoney(spent),
      hint: t("feed.kpi.boughtHint", {
        count: formatNumber(bought.length, language),
      }),
      icon: ShoppingCart,
    },
  ];
};

/** Feed that came in being written: from the page's own button, from one feed's row with it chosen, or because the address
 *  asked for it. */
const useReceiving = (asked: boolean | undefined, onAnswered: () => void) => {
  const [of, setOf] = useState<{ feedItemId?: string } | null>(null);
  const writing = useWriting(asked, onAnswered);
  return {
    feedItemId: of?.feedItemId,
    open: of !== null || writing.open,
    handleReceive: setOf,
    handleDone: () => {
      setOf(null);
      writing.handleOpen(false);
    },
  };
};

/**
 * The store and what feeds from it, by what somebody came to do: see what is in the store, look back at what came in
 * or what a count found, put Pens on Rations, or keep the list of Feed Items. Feed coming in is one button away from
 * every tab. Each tab has an address of its own, so a page comes back as it was left.
 */
const FeedPage = () => {
  const { t } = useLanguage();
  const navigate = useNavigate({ from: Route.fullPath });
  const tab = useTabOfPath(TAB_PATHS) ?? "stock";
  const { feedMonth, feedBasis, feedScenario, write } = Route.useSearch();
  const shownMonth = feedMonth ?? farmDayOf(new Date()).slice(0, 7);
  const receiving = useReceiving(write, () =>
    navigate({
      replace: true,
      search: (now) => ({ ...now, write: undefined }),
      to: TAB_PATHS[tab],
    })
  );

  const me = useQuery(orpc.people.me.queryOptions());
  const sheds = useQuery(orpc.sheds.list.queryOptions());
  const items = useQuery(orpc.feed.items.list.queryOptions());
  const rations = useQuery(orpc.feed.rations.list.queryOptions());
  const stock = useQuery(orpc.stock.onHand.queryOptions());
  const arrivals = useQuery(orpc.stock.feedIn.queryOptions({ input: {} }));
  const adjustments = useQuery(
    orpc.stock.adjustments.queryOptions({ input: {} })
  );

  // The store is the Manager's to keep, and the Owner's, who may do anything the Manager does.
  const mayRecord =
    me.data?.roles.some((role) => role === "owner" || role === "manager") ??
    false;
  // A list cached before bags had a size has none: nothing is bought by the bag until it is said again.
  const feedItems: FeedItemRow[] = (items.data ?? []).map((item) => ({
    ...item,
    bagSizeKg: item.bagSizeKg ?? null,
  }));
  const lines = stock.data ?? [];
  const pens = (sheds.data ?? []).flatMap((shed) =>
    shed.pens.map((pen) => ({ id: pen.id, name: `${shed.name} / ${pen.name}` }))
  );
  const fed = feedsInUse((rations.data ?? []) as RationRow[]);
  const figures = useStoreFigures(lines, arrivals.data ?? [], fed);

  return (
    <Page>
      <PageHeader
        actions={
          mayRecord ? (
            <>
              <DirectFeeding />
              <DirectCount kind="stockCount" />
              <Button onClick={() => receiving.handleReceive({})} type="button">
                <PackagePlus aria-hidden data-icon="inline-start" />
                {t("stock.recordArrival")}
              </Button>
            </>
          ) : null
        }
        description={t("feed.subtitle")}
        title={t("nav.feed")}
      />

      <Loaded query={stock}>
        <Loaded query={rations}>
          <SummaryFigures figures={figures} />
        </Loaded>
      </Loaded>

      <GroupedTabs
        onChange={(value) =>
          navigate({
            ...TAB_SWITCH,
            to: TAB_PATHS[value],
            search: (previous) => previous,
          })
        }
        groups={feedGroups(t, [
          {
            value: "stock",
            label: t("feed.tab.stock"),
            icon: Warehouse,
            count: shortFeedLines(lines, fed).length,
            content: (
              <Loaded query={stock}>
                <StockTab
                  lines={lines}
                  mayRecord={mayRecord}
                  onReceive={(feedItemId) =>
                    receiving.handleReceive({ feedItemId })
                  }
                />
              </Loaded>
            ),
          },
          {
            value: "sold",
            label: t("feed.tab.sold"),
            icon: HandCoins,
            content: <SoldTab />,
          },
          {
            value: "products",
            label: t("feed.tab.products"),
            icon: Leaf,
            content: <ProductsTab />,
          },
          {
            value: "estimate",
            label: t("feed.tab.estimate"),
            icon: CalendarDays,
            content: (
              <MonthlyEstimateTab
                basis={feedBasis ?? "rations"}
                month={shownMonth}
                onBasis={(basis) =>
                  navigate({
                    ...TAB_SWITCH,
                    to: TAB_PATHS.estimate,
                    search: (previous) => ({ ...previous, feedBasis: basis }),
                  })
                }
                onMonth={(month) =>
                  navigate({
                    ...TAB_SWITCH,
                    to: TAB_PATHS.estimate,
                    search: (previous) => ({ ...previous, feedMonth: month }),
                  })
                }
              />
            ),
          },
          {
            value: "planning",
            label: t("feedPlan.farmTitle"),
            icon: Wheat,
            content: (
              <FeedingPlansTab
                month={shownMonth}
                scenario={feedScenario}
                onMonth={(month) =>
                  navigate({
                    ...TAB_SWITCH,
                    to: TAB_PATHS.planning,
                    search: (previous) => ({ ...previous, feedMonth: month }),
                  })
                }
                onScenario={(scenario) =>
                  navigate({
                    ...TAB_SWITCH,
                    to: TAB_PATHS.planning,
                    search: (previous) => ({
                      ...previous,
                      feedScenario: scenario,
                    }),
                  })
                }
              />
            ),
          },
          {
            value: "purchases",
            label: t("purchasing.title"),
            icon: ShoppingCart,
            content: <FeedPurchasesTab items={feedItems} />,
          },
          {
            value: "suppliers",
            label: t("suppliers.title"),
            icon: Truck,
            content: <SuppliersTab />,
          },
          {
            value: "feedIn",
            label: t("feed.tab.feedIn"),
            icon: Truck,
            content: (
              <Loaded query={arrivals}>
                <ArrivalsTab
                  arrivals={arrivals.data ?? []}
                  items={feedItems}
                  mayCorrect={mayRecord}
                />
              </Loaded>
            ),
          },
          {
            value: "made",
            label: t("feed.tab.made"),
            icon: Blend,
            content: (
              <Loaded query={stock}>
                <MakingsTab
                  items={feedItems}
                  mayRecord={mayRecord}
                  stock={lines}
                />
              </Loaded>
            ),
          },
          {
            value: "counts",
            label: t("feed.tab.counts"),
            icon: ClipboardList,
            content: (
              <Loaded query={adjustments}>
                <CountsTab
                  adjustments={adjustments.data ?? []}
                  items={feedItems}
                />
              </Loaded>
            ),
          },
          // What the feed left in the trough cost, so the Owner's and the Manager's, as the farm's money is.
          ...(mayRecord
            ? [
                {
                  value: "leftovers" as const,
                  label: t("feed.tab.leftovers"),
                  icon: CookingPot,
                  content: <LeftoversTab />,
                },
              ]
            : []),
          {
            value: "rations",
            label: t("feed.tab.rations"),
            icon: Utensils,
            content: (
              <Loaded query={rations}>
                <RationsTab
                  items={feedItems}
                  mayEdit={mayRecord}
                  pens={pens}
                  rations={(rations.data ?? []) as RationRow[]}
                />
              </Loaded>
            ),
          },
          {
            value: "items",
            label: t("feed.tab.items"),
            icon: Wheat,
            content: (
              <Loaded query={items}>
                <ItemsTab items={feedItems} />
              </Loaded>
            ),
          },
        ])}
        value={tab}
      />

      {mayRecord ? (
        <ReceiveFeedEntry
          feedItemId={receiving.feedItemId}
          items={feedItems}
          key={receiving.feedItemId ?? "any"}
          onOpenChange={(open) => {
            if (!open) {
              receiving.handleDone();
            }
          }}
          open={receiving.open}
        />
      ) : null}
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/feed")({
  validateSearch: (
    search: Record<string, unknown>
  ): {
    feedMonth?: string;
    feedBasis?: "rations" | "recent";
    feedScenario?: "slow" | "expected" | "fast";
  } & WriteSearch => ({
    ...writeSearchOf(search),
    feedMonth: isAMonth(search.feedMonth) ? search.feedMonth : undefined,
    feedScenario:
      search.feedScenario === "slow" ||
      search.feedScenario === "expected" ||
      search.feedScenario === "fast"
        ? search.feedScenario
        : undefined,
    feedBasis:
      search.feedBasis === "rations" || search.feedBasis === "recent"
        ? search.feedBasis
        : undefined,
  }),
  /** For those who run the farm: the Owner and the Farm Managers. */
  beforeLoad: onlyFor("runsTheFarm"),
  component: FeedPage,
});
