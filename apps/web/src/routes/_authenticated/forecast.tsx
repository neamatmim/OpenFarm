import { startOfFarmDay } from "@OpenFarm/domain";
import { formatDate } from "@OpenFarm/i18n";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, TrendingDown, Wallet } from "lucide-react";
import { useState } from "react";

import { ForecastWeeks } from "@/components/forecast/forecast-weeks";
import type { Forecast } from "@/components/forecast/forecast-words";
import { HowCounted } from "@/components/forecast/how-counted";
import { PlannedSection } from "@/components/forecast/planned-section";
import {
  Loaded,
  Notice,
  Page,
  PageHeader,
  SegmentedControl,
} from "@/components/page";
import { SummaryFigures } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { onlyFor } from "@/lib/guard";
import { useMoney } from "@/lib/money";
import { orpc } from "@/utils/orpc";

/** How far ahead it may be read. */
const AHEAD = ["4", "8", "13"] as const;
type Ahead = (typeof AHEAD)[number];

/** What there is now, the least there will be and when, and what is left at the end. */
const ForecastFigures = ({ forecast }: { forecast: Forecast }) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const day = (at: string) => formatDate(startOfFarmDay(at), language, "date");
  const { lowest, endMoney } = forecast;
  return (
    <SummaryFigures
      figures={[
        {
          label: t("forecast.now"),
          value: asMoney(forecast.openingMoney),
          hint: t("forecast.nowHint"),
          icon: Wallet,
        },
        {
          label: t("forecast.lowest"),
          value: asMoney(lowest.money),
          hint: day(lowest.day),
          icon: TrendingDown,
          tone: lowest.money < 0 ? "danger" : "neutral",
          lead: true,
        },
        {
          label: t("forecast.end"),
          value: asMoney(endMoney),
          hint: day(forecast.weeks.at(-1)?.to ?? forecast.today),
          icon: CalendarDays,
          tone: endMoney < 0 ? "danger" : "neutral",
        },
      ]}
    />
  );
};

/** The Farm's own money over the weeks ahead, for the Owner: whether it will be enough, and the week it will not (ADR 0048). */
const ForecastPage = () => {
  const { t, language } = useLanguage();
  const [ahead, setAhead] = useState<Ahead>("8");
  const forecast = useQuery(
    orpc.cashForecast.get.queryOptions({ input: { weeks: Number(ahead) } })
  );
  const read = forecast.data;
  return (
    <Page>
      <PageHeader
        actions={
          <SegmentedControl<Ahead>
            label={t("forecast.howFar")}
            name="forecast-ahead"
            onChange={setAhead}
            options={AHEAD.map((weeks) => ({
              value: weeks,
              label: t("forecast.ahead", { weeks: Number(weeks) }),
            }))}
            value={ahead}
          />
        }
        description={t("forecast.subtitle")}
        title={t("nav.forecast")}
      />
      <Loaded
        query={forecast}
        skeleton={<Skeleton className="h-96 rounded-xl" />}
      >
        {read ? (
          <>
            <ForecastFigures forecast={read} />
            {read.shortFrom ? (
              <Notice
                title={t("forecast.short", {
                  day: formatDate(
                    startOfFarmDay(read.shortFrom),
                    language,
                    "date"
                  ),
                })}
                tone="danger"
              >
                {t("forecast.shortHint")}
              </Notice>
            ) : null}
            <ForecastWeeks forecast={read} />
            <PlannedSection planned={read.planned} />
            <HowCounted forecast={read} />
          </>
        ) : null}
      </Loaded>
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/forecast")({
  beforeLoad: onlyFor("owner"),
  component: ForecastPage,
});
