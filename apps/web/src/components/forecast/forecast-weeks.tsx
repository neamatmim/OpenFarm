import { comesIn, startOfFarmDay } from "@OpenFarm/domain";
import { formatDate } from "@OpenFarm/i18n";
import { cn } from "@OpenFarm/ui/lib/utils";

import type { Forecast } from "@/components/forecast/forecast-words";
import { KIND_WORD } from "@/components/forecast/forecast-words";
import { Section } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";

type Week = Forecast["weeks"][number];

/** What a week's money is of, one way: each kind with its sum, and the bills and promises it is made of on their days. */
const OneWay = ({ week, way }: { week: Week; way: "in" | "out" }) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const kinds = week.byKind.filter(
    (one) => comesIn(one.kind) === (way === "in")
  );
  return (
    <div className="flex flex-col gap-2">
      <p className="text-muted-foreground text-sm">
        {t(way === "in" ? "forecast.comesIn" : "forecast.goesOut")}
      </p>
      {kinds.length === 0 ? (
        <p className="text-sm">{t("forecast.nothing")}</p>
      ) : (
        <ul className="flex flex-col gap-2 text-sm">
          {kinds.map((one) => (
            <li className="flex flex-col gap-0.5" key={one.kind}>
              <span className="flex justify-between gap-3 font-medium">
                <span>{t(KIND_WORD[one.kind])}</span>
                <span className="tabular-nums">{asMoney(one.amountMoney)}</span>
              </span>
              {week.dated
                .filter((each) => each.kind === one.kind)
                .map((each, index) => (
                  <span
                    className="text-muted-foreground flex justify-between gap-3"
                    // oxlint-disable-next-line no-array-index-key -- one buyer may owe the same twice on one day
                    key={index}
                  >
                    <span className="min-w-0 truncate">
                      {[
                        formatDate(
                          startOfFarmDay(each.day),
                          language,
                          "dayMonth"
                        ),
                        language === "en"
                          ? (each.nameEn ?? each.nameBn)
                          : each.nameBn,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    <span className="tabular-nums">
                      {asMoney(each.amountMoney)}
                    </span>
                  </span>
                ))}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

/** One week: its days, what comes and goes, and what that leaves — opened, what each is made of. */
const WeekRow = ({ week, most }: { week: Week; most: number }) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const short = week.endMoney < 0;
  const share = Math.round((Math.abs(week.endMoney) / most) * 100);
  const day = (at: string) =>
    formatDate(startOfFarmDay(at), language, "dayMonth");
  return (
    <details className="group border-b last:border-b-0">
      <summary className="hover:bg-muted/50 focus-visible:ring-ring grid cursor-pointer list-none grid-cols-2 items-center gap-x-4 gap-y-1 rounded-md px-2 py-3 outline-none focus-visible:ring-2 md:grid-cols-[14rem_9rem_9rem_1fr]">
        <span className="col-span-2 font-medium md:col-span-1">
          {day(week.from)} – {day(week.to)}
        </span>
        <span className="text-success text-sm tabular-nums">
          + {asMoney(week.inMoney)}
        </span>
        <span className="text-sm tabular-nums">− {asMoney(week.outMoney)}</span>
        <span className="col-span-2 flex flex-col gap-1 md:col-span-1">
          <span
            className={cn(
              "flex justify-between gap-2 font-semibold tabular-nums",
              short && "text-danger"
            )}
          >
            <span className="text-muted-foreground text-sm font-normal">
              {t("forecast.leaves")}
            </span>
            {asMoney(week.endMoney)}
          </span>
          <span aria-hidden className="bg-muted h-1.5 rounded-full">
            <span
              className={cn(
                "block h-full rounded-full",
                short ? "bg-danger" : "bg-success"
              )}
              style={{ width: `${share}%` }}
            />
          </span>
        </span>
      </summary>
      <div className="grid gap-6 px-2 pt-2 pb-5 md:grid-cols-2">
        <OneWay way="in" week={week} />
        <OneWay way="out" week={week} />
      </div>
    </details>
  );
};

/** The weeks ahead, one after another, each with what is left at its end beside the others'. */
export const ForecastWeeks = ({ forecast }: { forecast: Forecast }) => {
  const { t } = useLanguage();
  const most = Math.max(
    1,
    ...forecast.weeks.map((week) => Math.abs(week.endMoney))
  );
  return (
    <Section description={t("forecast.weeksHint")} title={t("forecast.weeks")}>
      <div className="flex flex-col">
        {forecast.weeks.map((week) => (
          <WeekRow key={week.from} most={most} week={week} />
        ))}
      </div>
    </Section>
  );
};
