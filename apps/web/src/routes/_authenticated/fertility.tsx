import { buttonVariants } from "@OpenFarm/ui/components/button";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ListX } from "lucide-react";

import {
  CowsSinceCalving,
  DryOffFigures,
  FertilityByMonth,
  FertilityFigures,
} from "@/components/fertility/fertility";
import { HeiferGrowth } from "@/components/fertility/heifer-growth";
import { useIsOwner } from "@/components/money";
import { Notice, Page, PageHeader } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { onlyFor } from "@/lib/guard";
import { orpc } from "@/utils/orpc";

/**
 * How quickly the farm's cows get back in calf: the year's calving interval, days open, calving to first service, the
 * share of Attempts that took and age at first calving against what DLS asks; the same month by month; and each cow
 * since she last calved, the longest open first. For those who breed the herd — the Owner, the Manager and the Vet.
 */
const FertilityPage = () => {
  const { t } = useLanguage();
  const isOwner = useIsOwner();
  const fertility = useQuery(orpc.breeding.fertility.queryOptions());
  const header = (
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
  );
  if (!fertility.data) {
    return (
      <Page>
        {header}
        {fertility.isError ? (
          <Notice title={t("common.loadFailed")} tone="danger" />
        ) : (
          <>
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </>
        )}
      </Page>
    );
  }
  return (
    <Page>
      {header}
      <FertilityFigures year={fertility.data.year} />
      <CowsSinceCalving cows={fertility.data.cows} />
      <HeiferGrowth />
      <DryOffFigures dryOffs={fertility.data.dryOffs} />
      <FertilityByMonth months={fertility.data.months} />
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/fertility")({
  beforeLoad: onlyFor("vetOrRunsTheFarm", { visitors: false }),
  component: FertilityPage,
});
