import { daysOfMonth, farmDayOf, monthBefore } from "@OpenFarm/domain";
import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, HandCoins, Users } from "lucide-react";
import { useState } from "react";

import type { EarnersMonth } from "@/components/attendance/attendance-words";
import { MARKS } from "@/components/attendance/attendance-words";
import { DrawSheet } from "@/components/money/wage-draws";
import { WageRunSheet } from "@/components/money/wage-run-sheet";
import { EmptyState, Loaded, StatusBadge } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { saidMonth } from "@/lib/months";
import { orpc } from "@/utils/orpc";

/** The month after one, "YYYY-MM". */
const monthAfter = (month: string): string => {
  const [year = 0, at = 0] = month.split("-").map(Number);
  return at === 12
    ? `${year + 1}-01`
    : `${year}-${String(at + 1).padStart(2, "0")}`;
};

/** The month as a strip of days, each with its letter: at a glance who was away and when. */
const DaysStrip = ({ one, month }: { one: EarnersMonth; month: string }) => {
  const { t, language } = useLanguage();
  const marked = new Map(one.days.map((each) => [each.day, each]));
  return (
    <ol className="flex flex-wrap gap-1">
      {daysOfMonth(month).map((day) => {
        const its = marked.get(day);
        const said = MARKS.find((each) => each.mark === its?.mark);
        const number = formatNumber(Number(day.slice(8)), language);
        return (
          <li
            className={cn(
              "flex h-10 w-8 flex-col items-center justify-center rounded border text-xs",
              said ? said.tone : "text-muted-foreground border-dashed"
            )}
            key={day}
            title={[
              formatDate(new Date(`${day}T06:00:00Z`), language, "date"),
              said ? t(said.word) : t("attendance.notMarked"),
              its?.note,
            ]
              .filter(Boolean)
              .join(" · ")}
          >
            <span className="opacity-70">{number}</span>
            <span className="font-semibold">{said ? t(said.letter) : ""}</span>
          </li>
        );
      })}
    </ol>
  );
};

const Figure = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between gap-2 sm:flex-col sm:justify-start">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="font-medium tabular-nums">{value}</dd>
  </div>
);

const PersonMonth = ({
  one,
  month,
  onPay,
}: {
  one: EarnersMonth;
  month: string;
  onPay: (one: EarnersMonth) => void;
}) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const days = (count: number) =>
    t("attendance.days", { amount: formatNumber(count, language) });
  const left = Math.max(0, one.wageMoney - one.drawnMoney);
  return (
    <article className="surface flex flex-col gap-4 p-4 md:p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col">
          <h3 className="font-semibold">{one.name}</h3>
          <p className="text-muted-foreground text-sm">
            {[
              one.work,
              t(
                one.paidBy === "day" ? "attendance.aDay" : "attendance.aMonth",
                { amount: asMoney(one.rateMoney) }
              ),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        {one.wagePaid ? (
          <StatusBadge tone="success">{t("attendance.wagePaid")}</StatusBadge>
        ) : (
          <Button
            onClick={() => onPay(one)}
            size="sm"
            type="button"
            variant="outline"
          >
            <HandCoins aria-hidden data-icon="inline-start" />
            {t("attendance.payAhead")}
          </Button>
        )}
      </header>
      <DaysStrip month={month} one={one} />
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-5">
        <Figure label={t("attendance.worked")} value={days(one.daysWorked)} />
        <Figure
          label={t("attendance.notWorked")}
          value={days(one.daysNotWorked)}
        />
        <Figure label={t("attendance.wage")} value={asMoney(one.wageMoney)} />
        <Figure label={t("attendance.drawn")} value={asMoney(one.drawnMoney)} />
        <Figure
          label={t(
            // A monthly wage is whole from the first: said as the month's end while it is going.
            one.paidBy === "month" &&
              month === farmDayOf(new Date()).slice(0, 7)
              ? "attendance.toPayAtTheEnd"
              : "attendance.toPay"
          )}
          value={one.wagePaid ? asMoney(0) : asMoney(left)}
        />
      </dl>
      {one.cutMoney > 0 || one.unmarked > 0 ? (
        <p className="text-muted-foreground text-sm">
          {[
            one.cutMoney > 0
              ? t("attendance.cut", { amount: asMoney(one.cutMoney) })
              : null,
            one.unmarked > 0
              ? t("attendance.daysUnmarked", { count: one.unmarked })
              : null,
          ]
            .filter(Boolean)
            .join(" ")}
        </p>
      ) : null}
    </article>
  );
};

/** A month of everybody's days, the wage each comes to, and the ways to pay it: something ahead now, or the month's at once. */
export const MonthTab = ({ onPeople }: { onPeople: () => void }) => {
  const { t, language } = useLanguage();
  const thisMonth = farmDayOf(new Date()).slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [paying, setPaying] = useState(false);
  const [ahead, setAhead] = useState<EarnersMonth | null>(null);
  const people = useQuery(
    orpc.attendance.month.queryOptions({ input: { month } })
  );
  const rows = people.data ?? [];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            aria-label={t("attendance.monthBefore")}
            onClick={() => setMonth(monthBefore(`${month}-01`))}
            size="icon"
            type="button"
            variant="outline"
          >
            <ChevronLeft aria-hidden />
          </Button>
          <span className="min-w-36 text-center font-medium">
            {saidMonth(month, language)}
          </span>
          <Button
            aria-label={t("attendance.monthAfter")}
            disabled={month >= thisMonth}
            onClick={() => setMonth(monthAfter(month))}
            size="icon"
            type="button"
            variant="outline"
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
        {rows.some((one) => !one.wagePaid) ? (
          <Button onClick={() => setPaying(true)} type="button">
            <Users aria-hidden data-icon="inline-start" />
            {t("wageRun.open")}
          </Button>
        ) : null}
      </div>
      <Loaded
        query={people}
        skeleton={<Skeleton className="h-64 rounded-xl" />}
      >
        {rows.length === 0 ? (
          <EmptyState
            action={
              <Button onClick={onPeople} type="button">
                {t("attendance.addPeople")}
              </Button>
            }
            description={t("attendance.nobodyHint")}
            icon={Users}
            title={t("attendance.nobodyInMonth")}
          />
        ) : (
          rows.map((one) => (
            <PersonMonth
              key={one.id}
              month={month}
              one={one}
              onPay={setAhead}
            />
          ))
        )}
      </Loaded>
      {paying ? (
        <WageRunSheet month={month} onOpenChange={setPaying} open />
      ) : null}
      {ahead ? (
        <DrawSheet
          onOpenChange={(open) => {
            if (!open) {
              setAhead(null);
            }
          }}
          open
          startWith={{ name: ahead.name, side: ahead.side ?? "" }}
        />
      ) : null}
    </div>
  );
};
