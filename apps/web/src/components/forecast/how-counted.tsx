import { comesIn } from "@OpenFarm/domain";

import type { Forecast } from "@/components/forecast/forecast-words";
import { KIND_WORD } from "@/components/forecast/forecast-words";
import { Section } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";

/** What the weeks were worked from: the pace of each thing that comes and goes every day, and what is not counted at all. */
export const HowCounted = ({ forecast }: { forecast: Forecast }) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const { overdueMoney, reservedNoDayMoney, accountsNotReadNames } =
    forecast.leftOut;
  const left = [
    overdueMoney > 0
      ? t("forecast.left.overdue", { amount: asMoney(overdueMoney) })
      : null,
    reservedNoDayMoney > 0
      ? t("forecast.left.reserved", { amount: asMoney(reservedNoDayMoney) })
      : null,
    accountsNotReadNames.length > 0
      ? t("forecast.left.accounts", { names: accountsNotReadNames.join(", ") })
      : null,
    t("forecast.left.cattle"),
  ].filter((line) => line !== null);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Section
        description={
          forecast.paceOverDays === null
            ? t("forecast.noPace")
            : t("forecast.paceHint", {
                days: forecast.paceOverDays,
              })
        }
        title={t("forecast.pace")}
      >
        <ul className="flex flex-col gap-2 text-sm">
          {forecast.pace.map((one) => (
            <li className="flex justify-between gap-3" key={one.kind}>
              <span>
                {t(KIND_WORD[one.kind])}
                {one.atOnce < 1 && one.afterDays > 0 ? (
                  <span className="text-muted-foreground">
                    {" · "}
                    {t("forecast.laterBy", { days: one.afterDays })}
                  </span>
                ) : null}
              </span>
              <span className="tabular-nums">
                {comesIn(one.kind) ? "+" : "−"}{" "}
                {t("forecast.aDay", { amount: asMoney(one.perDayMoney) })}
              </span>
            </li>
          ))}
        </ul>
      </Section>
      <Section title={t("forecast.left")}>
        <ul className="flex list-disc flex-col gap-1 ps-5 text-sm">
          {left.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Section>
    </div>
  );
};
