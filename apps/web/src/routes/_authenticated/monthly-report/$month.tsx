import { cropsDidAnything } from "@OpenFarm/domain";
import { formatDate } from "@OpenFarm/i18n";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import {
  ChangedAfterClosing,
  MonthClosing,
} from "@/components/months/month-closing";
import {
  TheMonthAsCsv,
  LeftOut,
  MoneyBy,
  MonthPart,
  MonthPicker,
  PrintTheMonth,
  SideResultsTable,
  VenturesThatRan,
  useMonthLines,
  useOneMonth,
} from "@/components/months/one-month";
import type { KeptFigures, OneMonth } from "@/components/months/one-month";
import {
  BackLink,
  FoldedSection,
  Notice,
  Page,
  PageHeader,
  Section,
  StatusBadge,
} from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { onlyFor } from "@/lib/guard";
import { financialYearNamed, isAMonth, saidMonth } from "@/lib/months";
import { sayWhy, wordOf } from "@/lib/saying";

/** The refusal this page meets: a month in the address that has not begun. */
const REFUSALS = { month_not_begun: "months.one.notBegun" } as const;

/** The month's parts, once its figures are here: the month at a glance, money, the dairy, the fattening side, the
 *  overheads, what each Side came to after them, the cash, what buyers owed, the store, the capital and what it made,
 *  what they leave out, and the Ventures that kept their own accounts beside it. */
const TheMonth = ({ one }: { one: OneMonth }) => {
  const { t, language } = useLanguage();
  const lines = useMonthLines(one.figures, one.figuresBefore);
  // An answer kept on the phone from before the management figures holds none of them: drawn without those parts.
  const kept: KeptFigures = one.figures;
  // Money that moved the cash and was neither income nor cost (ADR 0027); an answer kept from before it has none.
  const outside =
    (one.moneyBy as Partial<OneMonth["moneyBy"]>).outsideTheResults ?? [];
  const at = { month: one.month, before: one.before };
  return (
    <>
      {kept.results && kept.atEnd ? (
        <Section
          description={t("months.one.glanceHint")}
          title={t("months.one.glance")}
        >
          <MonthPart {...at} lines={lines.glance} />
        </Section>
      ) : null}
      <FoldedSection
        description={t("months.one.moneyHint")}
        title={t("months.one.money")}
      >
        <MonthPart {...at} lines={lines.money} />
        <div className="grid gap-6 lg:grid-cols-2">
          <MoneyBy
            heading={t("months.one.byCategory")}
            rows={one.moneyBy.category.map((row) => ({
              key: row.nameBn,
              name: language === "en" ? (row.nameEn ?? row.nameBn) : row.nameBn,
              inMoney: row.inMoney,
              outMoney: row.outMoney,
            }))}
          />
          <MoneyBy
            heading={t("months.one.bySide")}
            rows={one.moneyBy.side.map((row) => ({
              key: row.side ?? "farm",
              name:
                row.side === null
                  ? t("months.one.wholeFarm")
                  : t(`animals.side.${row.side}`),
              inMoney: row.inMoney,
              outMoney: row.outMoney,
            }))}
          />
          {outside.length > 0 ? (
            <MoneyBy
              heading={t("months.one.outsideTheResults")}
              rows={outside.map((row) => ({
                key: row.nameBn,
                name:
                  language === "en" ? (row.nameEn ?? row.nameBn) : row.nameBn,
                inMoney: row.inMoney,
                outMoney: row.outMoney,
              }))}
            />
          ) : null}
        </div>
      </FoldedSection>
      <FoldedSection
        description={t("months.one.dairyHint")}
        title={t("months.one.dairy")}
      >
        <MonthPart {...at} lines={lines.dairy} />
      </FoldedSection>
      <FoldedSection
        description={t("months.one.fatteningHint")}
        title={t("months.one.fattening")}
      >
        <MonthPart {...at} lines={lines.fattening} />
      </FoldedSection>
      <FoldedSection
        description={t("months.one.overheadsHint")}
        title={t("months.one.overheads")}
      >
        <MonthPart {...at} lines={lines.overheads} />
      </FoldedSection>
      {lines.crops.length > 0 ? (
        <FoldedSection
          description={t("months.one.cropsHint")}
          title={t("months.one.crops")}
        >
          <MonthPart {...at} lines={lines.crops} />
        </FoldedSection>
      ) : null}
      {kept.results ? (
        <Section
          description={t("months.one.resultsHint")}
          title={t("months.one.results")}
        >
          <SideResultsTable crops={kept.crops} results={kept.results} />
          {cropsDidAnything(kept.crops) ? (
            <p className="text-muted-foreground text-sm">
              {t("months.one.cropsInResults")}
            </p>
          ) : null}
        </Section>
      ) : null}
      {kept.cashFlow ? (
        <FoldedSection
          description={t("months.one.cashFlowHint")}
          title={t("months.one.cashFlow")}
        >
          <MonthPart {...at} lines={lines.cashFlow} />
        </FoldedSection>
      ) : null}
      {kept.atEnd ? (
        <Section
          description={t("months.one.cashHint")}
          title={t("months.one.cash")}
        >
          <MonthPart {...at} lines={lines.cash} />
        </Section>
      ) : null}
      {kept.atEnd ? (
        <FoldedSection
          description={t("months.one.receivablesHint")}
          title={t("months.one.receivables")}
        >
          <MonthPart {...at} lines={lines.receivables} />
        </FoldedSection>
      ) : null}
      {lines.owedToSuppliers.length > 0 ? (
        <FoldedSection
          description={t("months.one.owedToSuppliersHint")}
          title={t("months.one.owedToSuppliersByAge")}
        >
          <MonthPart {...at} lines={lines.owedToSuppliers} />
        </FoldedSection>
      ) : null}
      {kept.atEnd ? (
        <FoldedSection
          description={t("months.one.storeHint")}
          title={t("months.one.store")}
        >
          <MonthPart {...at} lines={lines.store} />
        </FoldedSection>
      ) : null}
      {kept.atEnd ? (
        <FoldedSection
          description={t("months.one.capitalHint")}
          title={t("months.one.capital")}
        >
          <MonthPart {...at} lines={lines.capital} />
        </FoldedSection>
      ) : null}
      {kept.monthsReturn ? (
        <FoldedSection
          description={t("months.one.monthsReturnHint")}
          title={t("months.one.monthsReturn")}
        >
          <MonthPart {...at} lines={lines.monthsReturn} />
        </FoldedSection>
      ) : null}
      <LeftOut figures={one.figures} />
      {/* An answer kept on the phone from before months were closed says nothing of it: nothing drawn. */}
      <ChangedAfterClosing changes={one.changedAfterClosing ?? []} />
      <FoldedSection title={t("months.one.venturesTitle")}>
        <VenturesThatRan month={one.month} ventures={one.ventures} />
      </FoldedSection>
    </>
  );
};

/**
 * One month of the farm, for the Owner: the monthly report's figures for it beside the month before's — the Farm's own
 * money, by Category and by Side as the accountant adds it, the dairy, the fattening side and the overheads — what they
 * leave out, and the Ventures that ran in it, each keeping its own accounts. Picked from the months the farm has kept.
 */
const MonthPage = () => {
  const { t, language } = useLanguage();
  const { month } = Route.useParams();
  // The financial year the report was read in, so going back finds it as it was left.
  const { year } = Route.useSearch();
  const navigate = useNavigate();
  const one = useOneMonth(month, isAMonth(month));
  const header = (
    <>
      <BackLink
        search={year === undefined ? {} : { year }}
        to="/monthly-report"
      >
        {t("nav.months")}
      </BackLink>
      <PageHeader
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {one.data ? (
              <>
                <PrintTheMonth month={month} />
                <TheMonthAsCsv month={month} />
              </>
            ) : null}
            <MonthPicker
              chosen={month}
              months={one.data?.monthsKept ?? []}
              onChoose={(chosen) =>
                navigate({
                  params: { month: chosen },
                  search: year === undefined ? {} : { year },
                  to: "/monthly-report/$month",
                })
              }
            />
          </div>
        }

        description={t("months.one.subtitle")}
        title={
          <span className="flex flex-wrap items-center gap-2">
            {t("months.one.title", { month: saidMonth(month, language) })}
            {one.data?.soFar ? (
              <StatusBadge tone="info">
                {t("months.one.soFarTo", {
                  day: formatDate(new Date(), language),
                })}
              </StatusBadge>
            ) : null}
          </span>
        }
      />
    </>
  );
  if (!isAMonth(month)) {
    return (
      <Page>
        {header}
        <Notice title={t("months.one.noSuchMonth")} tone="danger" />
      </Page>
    );
  }
  if (!one.data) {
    return (
      <Page>
        {header}
        {one.isError ? (
          <Notice
            title={
              wordOf(one.error) === null
                ? t("common.loadFailed")
                : sayWhy(one.error, t, REFUSALS)
            }
            tone="danger"
          />
        ) : (
          <Skeleton className="h-96 rounded-xl" />
        )}
      </Page>
    );
  }
  return (
    <Page>
      {header}
      {one.data.closing ? <MonthClosing closing={one.data.closing} /> : null}
      <TheMonth one={one.data} />
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/monthly-report/$month")({
  beforeLoad: onlyFor("owner"),
  // The financial year the report was read in, carried there and back; nothing for the last twelve months.
  validateSearch: (search: Record<string, unknown>): { year?: string } => {
    const year = financialYearNamed(search.year);
    return year === undefined ? {} : { year };
  },
  component: MonthPage,
});
