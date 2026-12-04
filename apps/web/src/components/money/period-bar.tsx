import { useQuery } from "@tanstack/react-query";

import { SegmentedControl } from "@/components/page";
import { PeriodFilter } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import type { Period } from "@/lib/money-period";
import { financialYears, lastMonth, thisMonth } from "@/lib/money-period";
import { orpc } from "@/utils/orpc";

/** Two periods side by side, each a press away, the one that is the page's drawn chosen. */
const TwoPeriods = ({
  name,
  label,
  period,
  periods,
  onPeriod,
}: {
  name: string;
  label: string;
  period: Period;
  periods: readonly { value: "this" | "last"; label: string; period: Period }[];
  onPeriod: (period: Period) => void;
}) => (
  <SegmentedControl<"this" | "last" | "">
    label={label}
    name={name}
    onChange={(value) => {
      const chosen = periods.find((one) => one.value === value);
      if (chosen) {
        onPeriod(chosen.period);
      }
    }}
    options={periods}
    value={
      periods.find(
        (one) => one.period.from === period.from && one.period.to === period.to
      )?.value ?? ""
    }
  />
);

/**
 * The period the whole money page reads — its figures, its register, its costs and the accountant's export — as two
 * days side by side, on a phone as much as at a desk, so the figures below them are never far from the dates they are
 * for. This month and the last are a press away, and so are this financial year up to today and the whole of the last,
 * as the farm's years run (ADR 0017) — a Transition Year at its own length. Each says so while it is the period.
 */
export const PeriodBar = ({
  period,
  onPeriod,
}: {
  period: Period;
  onPeriod: (period: Partial<Period>) => void;
}) => {
  const { t } = useLanguage();
  const years = useQuery(orpc.financialYears.list.queryOptions());
  const its = years.data ? financialYears(years.data) : null;
  return (
    <PeriodFilter
      from={period.from}
      fromLabel={t("dispatch.from")}
      label={t("money.period")}
      onFrom={(from) => onPeriod({ from })}
      onTo={(to) => onPeriod({ to })}
      to={period.to}
      toLabel={t("dispatch.to")}
    >
      <TwoPeriods
        label={t("money.months")}
        name="money-month"
        onPeriod={onPeriod}
        period={period}
        periods={[
          { value: "this", label: t("money.thisMonth"), period: thisMonth() },
          { value: "last", label: t("money.lastMonth"), period: lastMonth() },
        ]}
      />
      {its ? (
        <TwoPeriods
          label={t("settings.section.years")}
          name="money-year"
          onPeriod={onPeriod}
          period={period}
          periods={[
            {
              value: "this",
              label: t("money.thisFinancialYear"),
              period: its.current,
            },
            {
              value: "last",
              label: t("money.lastFinancialYear"),
              period: its.previous,
            },
          ]}
        />
      ) : null}
    </PeriodFilter>
  );
};
