import type { CalendarKind } from "@OpenFarm/domain";
import {
  CALENDAR_KINDS,
  daysOfMonth,
  farmDayOf,
  hasHappened,
  startOfFarmDay,
} from "@OpenFarm/domain";
import type { MessageKey } from "@OpenFarm/i18n";
import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CalendarDays } from "lucide-react";
import { useState } from "react";

import { MonthStepper } from "@/components/month-stepper";
import { EmptyState, Loaded } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { orpc } from "@/utils/orpc";

type Event = Awaited<ReturnType<typeof orpc.breeding.calendar.call>>[number];

/** Each kind's word, and its color: what is to be done bright, what has happened quiet. */
const KINDS: Record<CalendarKind, { word: MessageKey; tone: string }> = {
  calving: {
    word: "calendar.calving",
    tone: "bg-danger-surface text-danger border-danger/25",
  },
  calving_prep: {
    word: "calendar.calvingPrep",
    tone: "bg-warning-surface text-warning border-warning/30",
  },
  dry_off: {
    word: "calendar.dryOff",
    tone: "bg-warning-surface text-warning border-warning/30",
  },
  pregnancy_check: {
    word: "calendar.pregnancyCheck",
    tone: "bg-info-surface text-info border-info/25",
  },
  return_heat: {
    word: "calendar.returnHeat",
    tone: "bg-success-surface text-success border-success/25",
  },
  first_heat: {
    word: "calendar.firstHeat",
    tone: "bg-success-surface text-success border-success/25",
  },
  first_service: {
    word: "calendar.firstService",
    tone: "bg-success-surface text-success border-success/25",
  },
  served: { word: "calendar.served", tone: "text-muted-foreground" },
  calved: { word: "calendar.calved", tone: "text-muted-foreground" },
};

/** The week as Bangladesh keeps it, from Saturday: how many days into it a farm day falls. */
const intoTheWeek = (day: string): number =>
  (new Date(`${day}T00:00:00Z`).getUTCDay() + 1) % 7;

/** The names of the week's days, from Saturday. */
const useWeekdays = (): string[] => {
  const { language } = useLanguage();
  const name = new Intl.DateTimeFormat(language === "bn" ? "bn-BD" : "en-GB", {
    weekday: "short",
    timeZone: "UTC",
  });
  // The 3rd of January 1970 was a Saturday.
  return Array.from({ length: 7 }, (_, index) =>
    name.format(new Date(Date.UTC(1970, 0, 3 + index)))
  );
};

/** One cow's day: her tag and what falls on it, the way to her page. */
const EventChip = ({ event, late }: { event: Event; late: boolean }) => {
  const { t } = useLanguage();
  const its = KINDS[event.kind];
  return (
    <Link
      className={cn(
        "focus-visible:ring-ring flex flex-col rounded border px-1.5 py-1 text-xs outline-none hover:underline focus-visible:ring-2",
        its.tone,
        late && "ring-danger/60 ring-1"
      )}
      params={{ tagNumber: event.tagNumber }}
      title={[event.penName, late ? t("calendar.late") : null]
        .filter(Boolean)
        .join(" · ")}
      to="/animals/$tagNumber"
    >
      <span className="font-mono font-semibold">{event.tagNumber}</span>
      <span>{t(its.word)}</span>
    </Link>
  );
};

/** One day's square: at a desk one of the month's, on a phone a line of its own, and there only where something falls on it. */
const DaySquare = ({
  day,
  events,
  today,
}: {
  day: string;
  events: readonly Event[];
  today: string;
}) => {
  const { language } = useLanguage();
  const isToday = day === today;
  return (
    <li
      className={cn(
        "bg-card min-h-24 flex-col gap-1 border p-1.5",
        events.length === 0 && !isToday ? "hidden md:flex" : "flex",
        isToday && "border-primary ring-primary/40 ring-1"
      )}
      // The first of the month falls where its week has it.
      style={
        day.endsWith("-01")
          ? { gridColumnStart: intoTheWeek(day) + 1 }
          : undefined
      }
    >
      <span
        className={cn(
          "text-sm tabular-nums",
          isToday ? "text-primary font-semibold" : "text-muted-foreground"
        )}
      >
        <span className="md:hidden">
          {formatDate(startOfFarmDay(day), language, "dayMonth")}
        </span>
        <span className="hidden md:inline">
          {formatNumber(Number(day.slice(8)), language)}
        </span>
      </span>
      {events.map((event) => (
        <EventChip
          event={event}
          key={`${event.tagNumber}-${event.kind}`}
          late={day < today && !hasHappened(event.kind)}
        />
      ))}
    </li>
  );
};

/**
 * A month of the herd's breeding: which cows are to be looked at for heat, checked, dried off, made ready and calved, and on
 * which days, with what has happened among them. Each is worked out from what is recorded of her, so a service written today
 * is on it today.
 */
export const BreedingCalendar = () => {
  const { t, language } = useLanguage();
  const today = farmDayOf(new Date());
  const [month, setMonth] = useState(today.slice(0, 7));
  const weekdays = useWeekdays();
  const calendar = useQuery(
    orpc.breeding.calendar.queryOptions({ input: { month } })
  );
  const events = calendar.data ?? [];
  const counts = CALENDAR_KINDS.map((kind) => ({
    kind,
    count: events.filter((one) => one.kind === kind).length,
  })).filter((one) => one.count > 0);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthStepper month={month} onMonth={setMonth} />
        <ul className="flex flex-wrap gap-1.5 text-xs">
          {counts.map((one) => (
            <li
              className={cn("rounded border px-2 py-1", KINDS[one.kind].tone)}
              key={one.kind}
            >
              {t(KINDS[one.kind].word)} {formatNumber(one.count, language)}
            </li>
          ))}
        </ul>
      </div>
      <Loaded
        query={calendar}
        skeleton={<Skeleton className="h-96 rounded-xl" />}
      >
        {events.length === 0 ? (
          <EmptyState
            description={t("calendar.noneHint")}
            icon={CalendarDays}
            title={t("calendar.none")}
          />
        ) : (
          <div className="flex flex-col gap-1">
            <div
              aria-hidden
              className="text-muted-foreground hidden grid-cols-7 text-center text-xs md:grid"
            >
              {weekdays.map((name) => (
                <span key={name}>{name}</span>
              ))}
            </div>
            <ol className="flex flex-col gap-2 md:grid md:grid-cols-7 md:gap-0">
              {daysOfMonth(month).map((day) => (
                <DaySquare
                  day={day}
                  events={events.filter((one) => one.day === day)}
                  key={day}
                  today={today}
                />
              ))}
            </ol>
          </div>
        )}
      </Loaded>
      <p className="text-muted-foreground text-sm">{t("calendar.hint")}</p>
    </div>
  );
};
