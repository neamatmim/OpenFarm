import { tagNumberAsWritten } from "@OpenFarm/domain";
import { buttonVariants } from "@OpenFarm/ui/components/button";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import {
  Link,
  createFileRoute,
  useNavigate,
  redirect,
} from "@tanstack/react-router";
import {
  Baby,
  CloudOff,
  FileText,
  LayoutList,
  Scale,
  SearchX,
  Stethoscope,
  Wheat,
} from "lucide-react";
import { useState } from "react";

import { AnimalActs } from "@/components/animal/animal-acts";
import { AnimalProfile } from "@/components/animal/animal-profile";
import type { AnimalAct } from "@/components/animal/animal-types";
import { useAnimalPowers } from "@/components/animal/animal-types";
import { BreedingTab, hasBreeding } from "@/components/animal/breeding-tab";
import { FeedingPlanTab } from "@/components/animal/feeding-plan-tab";
import { HealthTab } from "@/components/animal/health-tab";
import {
  MoneyPapersTab,
  hasMoneyOrPapers,
} from "@/components/animal/money-papers-tab";
import { OverviewTab } from "@/components/animal/overview-tab";
import { WeightMovesTab } from "@/components/animal/weight-moves-tab";
import { DataFreshness } from "@/components/data-freshness";
import { BackLink, EmptyState, Page } from "@/components/page";
import type { PageTab } from "@/components/page-kit";
import { PageTabs } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { TAB_SWITCH, useTabOfPath } from "@/lib/path-tabs";
import { orpc } from "@/utils/orpc";

/** Whether the farm answered that there is none. */
const saysThereIsNone = (error: unknown): boolean =>
  (error as { code?: unknown } | null)?.code === "NOT_FOUND";

const TABS = [
  "overview",
  "breeding",
  "health",
  "weight",
  "feeding",
  "money",
] as const;
type Tab = (typeof TABS)[number];

/** Each tab at its own address, the first at her page's own. */
const TAB_PATHS = {
  overview: "/animals/$tagNumber",
  breeding: "/animals/$tagNumber/breeding",
  health: "/animals/$tagNumber/health",
  weight: "/animals/$tagNumber/weigh-ins",
  feeding: "/animals/$tagNumber/feeding-plan",
  money: "/animals/$tagNumber/money",
} as const satisfies Record<Tab, string>;

/**
 * One animal's page, by what somebody came to her for: her head says who she is and what holds her, with what was seen
 * of her and a move a thumb away; her tabs hold her at a glance, her breeding, her health, her weight and moves, and
 * her money and papers. Every record-keeping act opens in its own dialog, offered only to a Role the farm lets do it.
 * Each tab has an address of its own, so her page comes back as it was left.
 */
const AnimalPage = () => {
  const { tagNumber } = Route.useParams();
  const tab = useTabOfPath(TAB_PATHS, { tagNumber }) ?? "overview";
  const navigate = useNavigate({ from: Route.fullPath });
  const { t } = useLanguage();
  const [act, setAct] = useState<AnimalAct | null>(null);

  const animal = useQuery(
    orpc.animals.get.queryOptions({ input: { tagNumber } })
  );
  const powers = useAnimalPowers(animal.data);

  if (animal.isError && !animal.data) {
    // Only the farm can say there is no such animal. Not reached, all that is known is that her page is not on the phone.
    const notThere = saysThereIsNone(animal.error);
    return (
      <Page>
        <EmptyState
          action={
            <Link
              className={buttonVariants({ variant: "outline" })}
              to="/animals"
            >
              {t("nav.animals")}
            </Link>
          }
          description={notThere ? undefined : t("common.notKeptHint")}
          icon={notThere ? SearchX : CloudOff}
          title={t(notThere ? "animals.notFound" : "common.notKept")}
        />
      </Page>
    );
  }
  if (!animal.data) {
    return (
      <Page>
        <Skeleton className="h-36 rounded-xl" />
        <Skeleton className="h-11 rounded-lg md:h-9" />
        <Skeleton className="h-64 rounded-xl" />
      </Page>
    );
  }

  const detail = animal.data;
  const tabs: PageTab<Tab>[] = [
    {
      value: "overview",
      label: t("animals.tab.overview"),
      icon: LayoutList,
      content: <OverviewTab detail={detail} onAct={setAct} powers={powers} />,
    },
  ];
  // A fattening steer has no breeding to read; a heifer with none yet still has the tab her record will fill.
  if (detail.side === "dairy" || hasBreeding(detail, powers)) {
    tabs.push({
      value: "breeding",
      label: t("animals.tab.breeding"),
      icon: Baby,
      content: <BreedingTab detail={detail} onAct={setAct} powers={powers} />,
    });
  }
  tabs.push(
    {
      value: "health",
      label: t("animals.tab.health"),
      icon: Stethoscope,
      content: <HealthTab detail={detail} powers={powers} />,
    },
    {
      value: "weight",
      label: t("animals.tab.weight"),
      icon: Scale,
      content: <WeightMovesTab detail={detail} powers={powers} />,
    }
  );
  if (detail.side === "fattening" && powers.runsTheFarm) {
    tabs.push({
      value: "feeding",
      label: t("feedPlan.title"),
      icon: Wheat,
      content: <FeedingPlanTab animal={detail} />,
    });
  }
  if (hasMoneyOrPapers(detail, powers)) {
    tabs.push({
      value: "money",
      label: powers.runsTheFarm ? t("animals.tab.money") : t("animals.papers"),
      icon: FileText,
      content: <MoneyPapersTab detail={detail} powers={powers} />,
    });
  }
  // A tab kept in an address this reader has no such tab for comes back as her overview.
  const shown = tabs.some((one) => one.value === tab) ? tab : "overview";

  return (
    <Page>
      <BackLink to="/animals">{t("nav.animals")}</BackLink>

      <div className="flex flex-col gap-3">
        <AnimalProfile detail={detail} onAct={setAct} powers={powers} />
        <DataFreshness reads={[animal]} />
      </div>

      <PageTabs
        onChange={(value) =>
          navigate({
            params: { tagNumber },
            ...TAB_SWITCH,
            to: TAB_PATHS[value],
          })
        }
        tabs={tabs}
        value={shown}
      />

      <AnimalActs
        act={act}
        detail={detail}
        movePens={powers.movePens}
        onClose={() => setAct(null)}
      />
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/animals/$tagNumber")({
  /** One address for her: a Tag Number written as the farm writes it, and the server reads `d-12`, `D12` and `ডি-১২`
   *  all as `D-0012` — so an address typed any of those ways is sent, for good, to the one the farm writes. */
  beforeLoad: ({ location, params }) => {
    const written = tagNumberAsWritten(params.tagNumber);
    if (written !== params.tagNumber) {
      throw redirect({
        href: location.href.replace(
          encodeURIComponent(params.tagNumber),
          encodeURIComponent(written)
        ),
        statusCode: 308,
      });
    }
  },
  component: AnimalPage,
});
