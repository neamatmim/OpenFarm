import { buttonVariants } from "@OpenFarm/ui/components/button";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Activity, CalendarDays, ListX, Snowflake } from "lucide-react";

import { BreedingCalendar } from "@/components/fertility/breeding-calendar";
import {
  CowsSinceCalving,
  DryOffFigures,
  FertilityByMonth,
  FertilityFigures,
} from "@/components/fertility/fertility";
import { HeiferGrowth } from "@/components/fertility/heifer-growth";
import { SemenTab } from "@/components/fertility/semen-tab";
import { useIsOwner } from "@/components/money";
import { Notice, Page, PageHeader } from "@/components/page";
import { PageTabs } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { onlyFor } from "@/lib/guard";
import { TAB_SWITCH } from "@/lib/path-tabs";
import { orpc } from "@/utils/orpc";

/** The herd's figures: the year's, each cow since she calved, the heifers, the dry periods and the months. */
const HerdFigures = () => {
  const { t } = useLanguage();
  const fertility = useQuery(orpc.breeding.fertility.queryOptions());
  if (!fertility.data) {
    return fertility.isError ? (
      <Notice title={t("common.loadFailed")} tone="danger" />
    ) : (
      <>
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <FertilityFigures year={fertility.data.year} />
      <CowsSinceCalving cows={fertility.data.cows} />
      <HeiferGrowth />
      <DryOffFigures dryOffs={fertility.data.dryOffs} />
      <FertilityByMonth months={fertility.data.months} />
    </div>
  );
};

type FertilityTab = "herd" | "calendar" | "semen";

const TABS: readonly FertilityTab[] = ["calendar", "semen"];

/**
 * How quickly the farm's cows get back in calf: the year's calving interval, days open, calving to first service, the
 * share of Attempts that took and age at first calving against what DLS asks; the same month by month; and each cow
 * since she last calved, the longest open first. Beside it the month's days for each cow, and the straws the farm keeps.
 * For those who breed the herd — the Owner, the Manager and the Vet.
 */
const FertilityPage = () => {
  const { t } = useLanguage();
  const isOwner = useIsOwner();
  const navigate = useNavigate({ from: Route.fullPath });
  const { tab = "herd" } = Route.useSearch();
  return (
    <Page>
      <PageHeader
        actions={
          // The cull list is the Owner's, off the sidebar since 2026-12-02: reached from here.
          isOwner ? (
            <Link
              className={buttonVariants({ variant: "outline" })}
              to="/cull-list"
            >
              <ListX aria-hidden data-icon="inline-start" />
              {t("nav.culling")}
            </Link>
          ) : null
        }
        description={t("fertility.subtitle")}
        title={t("nav.fertility")}
      />
      <PageTabs
        onChange={(value) =>
          navigate({
            ...TAB_SWITCH,
            search: value === "herd" ? {} : { tab: value },
          })
        }
        tabs={[
          {
            value: "herd",
            label: t("fertility.tab.herd"),
            icon: Activity,
            content: <HerdFigures />,
          },
          {
            value: "calendar",
            label: t("fertility.tab.calendar"),
            icon: CalendarDays,
            content: <BreedingCalendar />,
          },
          {
            value: "semen",
            label: t("fertility.tab.semen"),
            icon: Snowflake,
            content: <SemenTab />,
          },
        ]}
        value={tab}
      />
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/fertility")({
  beforeLoad: onlyFor("vetOrRunsTheFarm", { visitors: false }),
  component: FertilityPage,
  /** Which tab, kept in the address so the page comes back as it was left; the herd's figures are the page itself. */
  validateSearch: (search: Record<string, unknown>): { tab?: FertilityTab } => {
    const tab = TABS.find((one) => one === search.tab);
    return tab ? { tab } : {};
  },
});
