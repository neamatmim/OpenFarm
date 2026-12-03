import { hasEnded } from "@OpenFarm/domain";
import type { MessageKey } from "@OpenFarm/i18n";
import { formatNumber } from "@OpenFarm/i18n";
import { Button, buttonVariants } from "@OpenFarm/ui/components/button";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRightLeft,
  Banknote,
  CircleAlert,
  FileSignature,
  Handshake,
  Scale,
  Wallet,
  XCircle,
} from "lucide-react";
import { useState } from "react";

import {
  EmptyState,
  Loaded,
  Page,
  PageHeader,
  Section,
  TableSkeleton,
} from "@/components/page";
import type { Figure } from "@/components/page-kit";
import { PageTabs, SummaryFigures } from "@/components/page-kit";
import { InternalSaleSheet } from "@/components/ventures/internal-sale-sheet";
import { OpenVentureSheet } from "@/components/ventures/open-venture-sheet";
import { useVentureActs } from "@/components/ventures/use-venture-acts";
import type { VentureActs } from "@/components/ventures/venture-card";
import { VenturesTable } from "@/components/ventures/ventures-table";
import { useLanguage } from "@/i18n/language-provider";
import { onlyFor } from "@/lib/guard";
import { useMoney } from "@/lib/money";
import { lastMonth } from "@/lib/months";
import { TAB_SWITCH } from "@/lib/path-tabs";
import type { Venture } from "@/lib/ventures";
import { raisedMoney, venturesNeedingHer } from "@/lib/ventures";
import { orpc } from "@/utils/orpc";

const TABS = ["running", "settled", "canceled"] as const;
type Tab = (typeof TABS)[number];

/**
 * Which tab a Venture belongs on: the runs still on, the ones whose books are shut, and the ones that
 * never started.
 *
 * Deliberately not the domain's `isRunning`, which is about a Venture that is spending — this tab
 * counts an Open one too, because a Venture taking capital is very much the Owner's business. The two
 * differ by exactly that state, and each says so, which is the part that used to be left unsaid.
 */
const tabOf = (venture: Venture): Tab =>
  hasEnded(venture.state) ? venture.state : "running";

/**
 * The four figures the Ventures are read by: how many runs are on, what their Investors have put in, what
 * their accounts should be holding, and how many of them want the Owner today.
 *
 * All four are of the runs on the Running tab alone. A settled Venture's capital was paid back out
 * months ago, and adding it to what the farm is holding would say the accounts hold money that has gone.
 */
const useVentureFigures = (
  ventures: Venture[] | undefined,
  /** How many want her, worked out once by the page; whether the list is narrowed to them, and how to narrow or
   *  widen it. */
  needs: { count: number; shown: boolean; toggle: () => void }
): Figure[] => {
  const { t, language } = useLanguage();
  // Everything the Running tab holds, Open runs included: a tile that counts four while the tab under it
  // draws five is a page arguing with itself, and an Open Venture's capital is in the account already.
  const running = (ventures ?? []).filter((one) => tabOf(one) === "running");
  const held = running.reduce((sum, one) => sum + raisedMoney(one), 0);
  const balance = running.reduce(
    (sum, one) => sum + (one.balanceMoney ?? 0),
    0
  );
  const needHer = needs.count;
  const loading = <Skeleton className="h-8 w-24" />;
  const asMoney = useMoney();
  return [
    {
      label: t("ventures.figure.running"),
      value: ventures ? formatNumber(running.length, language) : loading,
      icon: Handshake,
    },
    {
      label: t("ventures.figure.held"),
      value: ventures ? asMoney(held) : loading,
      icon: Banknote,
    },
    {
      label: t("ventures.figure.balance"),
      value: ventures ? asMoney(balance) : loading,
      icon: Wallet,
    },
    {
      label: t("ventures.figure.needsYou"),
      value: ventures ? formatNumber(needHer, language) : loading,
      icon: CircleAlert,
      tone: needHer > 0 ? "warning" : "neutral",
      // Opens the list of them, whatever tab they are on; tapped again, the tabs come back.
      onSelect: needs.toggle,
      selected: needs.shown,
    },
  ];
};

/** What an empty tab says: that there are none, and what would put one there — under the tab's own mark. */
interface Empty {
  icon: LucideIcon;
  title: MessageKey;
  hint: MessageKey;
}

/** The Ventures on one tab, as a table where there is room and as cards on a phone; an empty tab in the same card
 *  a full one draws, so the page does not change shape between tabs. */
const VentureList = ({
  ventures,
  acts,
  empty,
}: {
  ventures: Venture[];
  acts: VentureActs;
  empty: Empty;
}) => {
  const { t } = useLanguage();
  if (ventures.length === 0) {
    return (
      <Section>
        <EmptyState
          bare
          description={t(empty.hint)}
          icon={empty.icon}
          title={t(empty.title)}
        />
      </Section>
    );
  }
  return (
    <Section>
      <VenturesTable
        acts={acts}
        lastMonthOver={lastMonth()}
        ventures={ventures}
      />
    </Section>
  );
};

/**
 * The Ventures the farm is running: what each is after, what it holds, and when it means to sell. The
 * Owner's alone — a Venture is money between her and the people who trusted her with it.
 *
 * Tabbed by where a run stands, because a farm that has run Ventures for a few seasons has more settled
 * ones than live ones, and the live ones are what she came for. The tab is kept in the address, so the
 * page comes back as it was left.
 */
const VenturesPage = () => {
  const { t } = useLanguage();
  const [opening, setOpening] = useState(false);
  const [sellingInternally, setSellingInternally] = useState(false);
  const { tab = "running", needs = false } = Route.useSearch();
  const navigate = useNavigate();
  const ventures = useQuery(orpc.ventures.list.queryOptions());
  const all = ventures.data ?? [];
  const on = (which: Tab) => all.filter((one) => tabOf(one) === which);
  const wanting = new Set(venturesNeedingHer(all).map((one) => one.id));
  const anyVenture = all.length !== 0;
  const figures = useVentureFigures(ventures.data, {
    count: wanting.size,
    shown: needs,
    toggle: () =>
      navigate({
        ...TAB_SWITCH,
        search: needs ? {} : { needs: true },
        to: "/ventures",
      }),
  });
  const { acts, sheets } = useVentureActs();
  return (
    <Page>
      <PageHeader
        actions={
          <>
            {/* The wording every Venture's papers are printed from, kept with the farm's settings. */}
            <Link
              className={buttonVariants({ variant: "ghost" })}
              to="/farm/agreement-templates"
            >
              <FileSignature aria-hidden data-icon="inline-start" />
              {t("nav.templates")}
            </Link>
            <Button
              onClick={() => setSellingInternally(true)}
              type="button"
              variant="outline"
            >
              <ArrowRightLeft aria-hidden data-icon="inline-start" />
              {t("ventures.sellInternally")}
            </Button>
            <Button onClick={() => setOpening(true)} type="button">
              <Handshake aria-hidden data-icon="inline-start" />
              {t("ventures.open")}
            </Button>
          </>
        }
        description={
          <>
            {t("ventures.subtitle")}{" "}
            <Link
              className="text-primary underline-offset-4 hover:underline"
              to="/ventures/guide"
            >
              {t("ventures.guide.link")}
            </Link>
          </>
        }
        title={t("ventures.title")}
      />
      <SummaryFigures figures={figures} />
      <Loaded query={ventures} skeleton={<TableSkeleton />}>
        {all.length === 0 ? (
          <EmptyState icon={Handshake} title={t("ventures.none")} />
        ) : null}
        {/* Every Venture that wants her, whichever tab it would be on: a settled one may still owe a payout. */}
        {anyVenture && needs ? (
          <VentureList
            acts={acts}
            empty={{
              icon: CircleAlert,
              title: "ventures.noneNeedYou",
              hint: "ventures.noneNeedYouHint",
            }}
            ventures={all.filter((one) => wanting.has(one.id))}
          />
        ) : null}
        {anyVenture && !needs ? (
          <PageTabs
            onChange={(value) =>
              navigate({
                ...TAB_SWITCH,
                search: value === "running" ? {} : { tab: value },
                to: "/ventures",
              })
            }
            tabs={[
              {
                value: "running",
                label: t("ventures.tab.running"),
                icon: Handshake,
                content: (
                  <VentureList
                    acts={acts}
                    empty={{
                      icon: Handshake,
                      title: "ventures.noneRunning",
                      hint: "ventures.noneRunningHint",
                    }}
                    ventures={on("running")}
                  />
                ),
              },
              {
                value: "settled",
                label: t("ventures.state.settled"),
                icon: Scale,
                content: (
                  <VentureList
                    acts={acts}
                    empty={{
                      icon: Scale,
                      title: "ventures.noneSettled",
                      hint: "ventures.noneSettledHint",
                    }}
                    ventures={on("settled")}
                  />
                ),
              },
              {
                value: "canceled",
                label: t("ventures.state.canceled"),
                icon: XCircle,
                content: (
                  <VentureList
                    acts={acts}
                    empty={{
                      icon: XCircle,
                      title: "ventures.noneCalledOff",
                      hint: "ventures.noneCalledOffHint",
                    }}
                    ventures={on("canceled")}
                  />
                ),
              },
            ]}
            value={tab}
          />
        ) : null}
      </Loaded>
      <OpenVentureSheet onOpenChange={setOpening} open={opening} />
      <InternalSaleSheet
        onOpenChange={setSellingInternally}
        open={sellingInternally}
      />
      {sheets}
    </Page>
  );
};

/** What the address may say about this page: which tab she is reading, or only the Ventures that want her. */
interface VenturesSearch {
  tab?: Tab;
  needs?: boolean;
}

export const Route = createFileRoute("/_authenticated/ventures/")({
  /** The Owner's alone: nobody else is shown a screen that would only refuse them. */
  beforeLoad: onlyFor("owner"),
  component: VenturesPage,
  validateSearch: (search: Record<string, unknown>): VenturesSearch => {
    const said: VenturesSearch = {};
    if (TABS.includes(search.tab as Tab) && search.tab !== "running") {
      said.tab = search.tab as Tab;
    }
    if (search.needs === true || search.needs === "true") {
      said.needs = true;
    }
    return said;
  },
});
