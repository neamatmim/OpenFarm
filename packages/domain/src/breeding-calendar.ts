import type { PregnancyCheckResult } from "./breeding";
import {
  RETURN_HEAT_FROM_DAYS,
  attemptOf,
  attemptsThatBegin,
} from "./breeding";
import { farmDayOf } from "./farm-clock";
import { addDays } from "./fattening";

// The **Breeding Calendar** (ADR 0049): each cow's next days — to be looked at for heat, checked, dried off, moved and calved —
// worked out from what is recorded of her, on the farm's own days for each.

/** What falls on a day: two that have happened, and the rest to come. */
export const CALENDAR_KINDS = [
  "calving",
  "calving_prep",
  "dry_off",
  "pregnancy_check",
  "return_heat",
  "first_heat",
  "first_service",
  "served",
  "calved",
] as const;
export type CalendarKind = (typeof CALENDAR_KINDS)[number];

const HAPPENED: ReadonlySet<CalendarKind> = new Set<CalendarKind>([
  "served",
  "calved",
]);

/** Whether a kind is of something that has happened, rather than something to do. */
export const hasHappened = (kind: CalendarKind): boolean => HAPPENED.has(kind);

/** The farm's own days for each. */
export interface CalendarDays {
  pregnancyCheckAfterDays: number;
  dryOffLeadDays: number;
  calvingPrepLeadDays: number;
  heatWatchAfterCalvingDays: number;
  firstServiceMonths: number;
  deshiFirstServiceMonths: number;
}

/** What is recorded of one of the farm's cows or heifers. */
export interface CowOnCalendar {
  id: string;
  state: string;
  bornAt: Date | null;
  deshi: boolean;
  expectedCalvingAt: Date | null;
  lastCalvedAt: Date | null;
  calvedAt: readonly Date[];
  heats: readonly Date[];
  services: readonly { id: string; servedAt: Date }[];
  checks: readonly {
    serviceId: string;
    result: PregnancyCheckResult;
    checkedAt: Date;
  }[];
}

export interface CalendarEvent {
  day: string;
  kind: CalendarKind;
}

/** A farm day so many months after another, kept to the month's last day. */
const monthsAfter = (day: string, months: number): string => {
  const index =
    Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1 + months;
  const month = `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
  const last = Number(
    addDays(`${addDays(`${month}-01`, 32).slice(0, 7)}-01`, -1).slice(8)
  );
  return `${month}-${String(Math.min(Number(day.slice(8)), last)).padStart(2, "0")}`;
};

/** A carrying cow's days: dried off where she is still milked, ready to calve, and calving. */
const carryingDays = (
  her: CowOnCalendar,
  expected: Date,
  days: CalendarDays
): CalendarEvent[] => {
  const calving = farmDayOf(expected);
  return [
    ...(her.state === "milking"
      ? [
          {
            day: addDays(calving, 0 - days.dryOffLeadDays),
            kind: "dry_off" as const,
          },
        ]
      : []),
    {
      day: addDays(calving, 0 - days.calvingPrepLeadDays),
      kind: "calving_prep",
    },
    { day: calving, kind: "calving" },
  ];
};

/** An open cow's days: after a service nobody has answered, back in heat and then checked; with none, the day she is first
 *  looked at for heat; and a heifer never served, the day she is old enough. */
const openDays = (her: CowOnCalendar, days: CalendarDays): CalendarEvent[] => {
  const since = (at: Date) =>
    her.lastCalvedAt === null || at > her.lastCalvedAt;
  const services = her.services
    .filter((one) => since(one.servedAt))
    .map((one) => ({ ...one, animalId: her.id }));
  const attempt = attemptsThatBegin(services).at(-1);
  if (attempt) {
    const answered = her.checks.some(
      (one) => attemptOf(services, one.serviceId)?.id === attempt.id
    );
    const cameBack = her.heats.some((at) => at > attempt.servedAt);
    const served = farmDayOf(attempt.servedAt);
    return answered || cameBack
      ? []
      : [
          { day: addDays(served, RETURN_HEAT_FROM_DAYS), kind: "return_heat" },
          {
            day: addDays(served, days.pregnancyCheckAfterDays),
            kind: "pregnancy_check",
          },
        ];
  }
  if (her.lastCalvedAt) {
    return her.heats.some(since)
      ? []
      : [
          {
            day: addDays(
              farmDayOf(her.lastCalvedAt),
              days.heatWatchAfterCalvingDays
            ),
            kind: "first_heat",
          },
        ];
  }
  return her.state === "heifer" && her.bornAt
    ? [
        {
          day: monthsAfter(
            farmDayOf(her.bornAt),
            her.deshi ? days.deshiFirstServiceMonths : days.firstServiceMonths
          ),
          kind: "first_service",
        },
      ]
    : [];
};

/** One cow's days between two, both of them among: what has happened, and what is to come. */
export const calendarOf = (
  her: CowOnCalendar,
  days: CalendarDays,
  { from, to }: { from: string; to: string }
): CalendarEvent[] =>
  [
    ...attemptsThatBegin(
      her.services.map((one) => ({ ...one, animalId: her.id }))
    ).map((one) => ({
      day: farmDayOf(one.servedAt),
      kind: "served" as const,
    })),
    ...her.calvedAt.map((at) => ({
      day: farmDayOf(at),
      kind: "calved" as const,
    })),
    ...(her.expectedCalvingAt
      ? carryingDays(her, her.expectedCalvingAt, days)
      : openDays(her, days)),
  ]
    .filter((one) => one.day >= from && one.day <= to)
    .toSorted(
      (a, b) =>
        a.day.localeCompare(b.day) ||
        CALENDAR_KINDS.indexOf(a.kind) - CALENDAR_KINDS.indexOf(b.kind)
    );
