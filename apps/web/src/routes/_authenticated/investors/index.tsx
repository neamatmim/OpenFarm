import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { BadgeCheck, IdCard, Search, Users } from "lucide-react";
import { useState } from "react";

import { ApplicationsSection } from "@/components/investors/applications";
import { DetailsFormAct } from "@/components/investors/details-form";
import { ErasureAnswer, ErasuresSection } from "@/components/investors/erasure";
import { InvestorSheet } from "@/components/investors/investor-sheet";
import type { Investor } from "@/components/investors/investor-types";
import { matching } from "@/components/investors/investor-types";
import { InvestorsTable } from "@/components/investors/investors-table";
import type { PortalStanding } from "@/components/investors/portal-access";
import {
  STANDING,
  portalInUse,
  standingOf,
} from "@/components/investors/portal-access";
import { SumsToRingSection } from "@/components/investors/sums-to-ring";
import {
  EmptyState,
  Loaded,
  Notice,
  Page,
  PageHeader,
  Section,
  TableSkeleton,
} from "@/components/page";
import type { Figure } from "@/components/page-kit";
import { FilterBar, NativeSelect, SummaryFigures } from "@/components/page-kit";
import { NotesWaitingNotice } from "@/components/ventures/venture-pay-in-notes";
import { useLanguage } from "@/i18n/language-provider";
import { onlyFor } from "@/lib/guard";
import { sumsByInvestor } from "@/lib/sums-to-ring";
import { orpc } from "@/utils/orpc";

/** What the list answers, with how the farm stands against the cap it may not go past. */
type InvestorList = Awaited<ReturnType<typeof orpc.investors.list.call>>;

/**
 * The three figures the Investors are read by: how many are counted against the cap, how many Units they
 * hold between them across the Ventures still running, and how many names the farm has on file at all.
 *
 * Standing and names on file are different counts on purpose — somebody who joined one Venture that has
 * since settled is still on file and no longer counted — and the page says both rather than letting the
 * one number stand for the other.
 */
const useInvestorFigures = (list: InvestorList | undefined): Figure[] => {
  const { t, language } = useLanguage();
  const people = list?.people ?? [];
  const units = people.reduce((sum, one) => sum + one.unitsHeld, 0);
  const loading = <Skeleton className="h-8 w-20" />;
  return [
    {
      label: t("investors.inARun"),
      value: list
        ? t("investors.ofTheCap", {
            standing: formatNumber(list.standing, language),
            cap: formatNumber(list.cap, language),
          })
        : loading,
      // Where the second number comes from, said before the warning is: below the warning line nothing else
      // on the page explains it.
      hint: t("investors.capHint"),
      icon: BadgeCheck,
      tone: list?.nearingTheCap ? "warning" : "neutral",
    },
    {
      label: t("investors.unitsHeld"),
      value: list ? formatNumber(units, language) : loading,
      icon: IdCard,
    },
    {
      label: t("investors.recordedCount"),
      value: list ? formatNumber(people.length, language) : loading,
      icon: Users,
    },
  ];
};

/** The list narrowed to one portal standing, each with how many stand there, so the Owner finds who wants a new
 *  code without reading every row. */
const PortalFilter = ({
  people,
  value,
  onChange,
}: {
  people: Investor[];
  value: PortalStanding | "";
  onChange: (standing: PortalStanding | "") => void;
}) => {
  const { t, language } = useLanguage();
  const standings = Object.keys(STANDING) as PortalStanding[];
  return (
    <NativeSelect
      aria-label={t("portal.column")}
      className="sm:w-56"
      onChange={(event) =>
        onChange(standings.find((one) => one === event.target.value) ?? "")
      }
      value={value}
    >
      <option value="">{t("portal.anyStanding")}</option>
      {standings.map((one) => (
        <option key={one} value={one}>
          {`${t(STANDING[one].word)} · ${formatNumber(
            people.filter((person) => standingOf(person) === one).length,
            language
          )}`}
        </option>
      ))}
    </NativeSelect>
  );
};

/**
 * The people whose money is in the farm's Ventures. The Owner's alone: who trusted her with money, and how
 * much, is not the Manager's business. The count against the cap sits at the top, because twenty people in
 * one business for gain is a company, and the farm is not one.
 */
const InvestorsPage = () => {
  const { t, language } = useLanguage();
  const [recording, setRecording] = useState(false);
  const [looking, setLooking] = useState("");
  const investors = useQuery(orpc.investors.list.queryOptions());
  const sums = useQuery(orpc.investors.monthlySums.queryOptions());
  const byInvestor = sums.data ? sumsByInvestor(sums.data.rows) : undefined;
  const people = investors.data?.people ?? [];
  const counted = investors.data;
  const figures = useInvestorFigures(counted);
  const [standing, setStanding] = useState<PortalStanding | "">("");
  const showPortal = portalInUse(counted?.portalOpen ?? false, people);
  const shown = people.filter(
    (one) =>
      matching(one, looking) &&
      (!showPortal || standing === "" || standingOf(one) === standing)
  );
  return (
    <Page>
      <PageHeader
        actions={
          <>
            {/* The blank to fill in with somebody at the first meeting, beside the sheet it is typed into. */}
            <DetailsFormAct />
            <Button onClick={() => setRecording(true)} type="button">
              <Users aria-hidden data-icon="inline-start" />
              {t("investors.record")}
            </Button>
          </>
        }
        description={t("investors.subtitle")}
        title={t("investors.title")}
      />
      <SummaryFigures figures={figures} />
      {/* Somebody she sent a link to has applied, and waits for her answer (ADR 0034). Missing from an answer kept from
          before Applications: off. */}
      <ApplicationsSection taking={counted?.applicationsOpen ?? false} />
      {/* What Investors say they have sent, waiting for the Owner to find in the Venture Accounts (ADR 0018). */}
      <NotesWaitingNotice />
      {/* Whom to ring this month about their Monthly Sums, missed first: the Owner's to call (2026-10-02). */}
      <SumsToRingSection sums={sums.data} />
      {counted?.nearingTheCap ? (
        <Notice
          title={t("investors.nearingTheCap", {
            standing: formatNumber(counted.standing, language),
            cap: formatNumber(counted.cap, language),
          })}
          tone="warning"
        >
          {t("investors.capWhy")}
        </Notice>
      ) : null}
      <Loaded query={investors} skeleton={<TableSkeleton />}>
        {people.length === 0 ? (
          <EmptyState icon={Users} title={t("investors.none")} />
        ) : (
          <Section id="investors-list">
            <FilterBar className="border-b pb-4">
              <div className="relative sm:min-w-64 sm:flex-1">
                <Search
                  aria-hidden
                  className="text-muted-foreground pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2"
                />
                <Input
                  aria-label={t("investors.search")}
                  className="ps-9"
                  onChange={(event) => setLooking(event.target.value)}
                  placeholder={t("investors.search")}
                  type="search"
                  value={looking}
                />
              </div>
              {showPortal ? (
                <PortalFilter
                  onChange={setStanding}
                  people={people}
                  value={standing}
                />
              ) : null}
            </FilterBar>
            {shown.length === 0 ? (
              <EmptyState bare icon={Search} title={t("investors.noneFound")} />
            ) : (
              <InvestorsTable
                investors={shown}
                showPortal={showPortal}
                sums={byInvestor}
              />
            )}
          </Section>
        )}
      </Loaded>
      {/* Whom the farm has erased because they asked, and the answer to send the last of them (ADR 0050). */}
      <ErasuresSection />
      <ErasureAnswer />
      {/* What invited Investors see is set with the farm's settings, once; the way there stays where they are listed. */}
      <p className="text-muted-foreground text-sm">
        <Link
          className="text-foreground font-medium underline-offset-4 hover:underline"
          to="/farm/portal"
        >
          {t("investors.whatTheySee")} →
        </Link>
      </p>
      <InvestorSheet onOpenChange={setRecording} open={recording} />
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/investors/")({
  /** The Owner's alone: nobody else is shown a screen that would only refuse them. */
  beforeLoad: onlyFor("owner"),
  component: InvestorsPage,
});
