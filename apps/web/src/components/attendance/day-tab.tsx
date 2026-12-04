import type { AttendanceMark } from "@OpenFarm/domain";
import { addDays, farmDayOf } from "@OpenFarm/domain";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, CheckCheck, Users } from "lucide-react";
import { useState } from "react";

import type { EarnersDay } from "@/components/attendance/attendance-words";
import { MARKS } from "@/components/attendance/attendance-words";
import { EmptyState, Loaded } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

/** What is typed of one person's day, over how it stands. */
interface Typed {
  mark?: AttendanceMark | null;
  dayMoney?: string;
  note?: string;
}

const markOf = (one: EarnersDay, typed: Typed | undefined) =>
  typed?.mark === undefined ? one.mark : typed.mark;

/** One person's day: four marks, pressed again to take one back; what the day paid, for one paid by it; and a word of why
 *  they did not come. */
const PersonRow = ({
  one,
  typed,
  onType,
  leaveOnly,
}: {
  one: EarnersDay;
  typed: Typed | undefined;
  onType: (patch: Typed) => void;
  /** A day to come: only leave may be given. */
  leaveOnly: boolean;
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const mark = markOf(one, typed);
  const worked = mark === "present" || mark === "half";
  return (
    <li className="flex flex-col gap-3 py-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 flex-col">
        <span className="font-medium">{one.name}</span>
        <span className="text-muted-foreground text-sm">
          {[
            one.work,
            t(one.paidBy === "day" ? "attendance.aDay" : "attendance.aMonth", {
              amount: asMoney(one.rateMoney),
            }),
            one.wagePaid ? t("attendance.wagePaid") : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </div>
      <div className="flex flex-col gap-2 lg:items-end">
        <fieldset
          aria-label={one.name}
          className="grid grid-cols-4 gap-1.5 sm:w-96"
        >
          {MARKS.map((each) => {
            const chosen = mark === each.mark;
            return (
              <button
                aria-pressed={chosen}
                className={cn(
                  "focus-visible:ring-ring min-h-10 rounded-md border px-1 text-sm transition-colors outline-none focus-visible:ring-2 disabled:opacity-50",
                  chosen
                    ? cn(each.tone, "font-semibold")
                    : "hover:bg-muted text-muted-foreground"
                )}
                disabled={one.wagePaid || (leaveOnly && each.mark !== "off")}
                key={each.mark}
                onClick={() => onType({ mark: chosen ? null : each.mark })}
                type="button"
              >
                {t(each.word)}
              </button>
            );
          })}
        </fieldset>
        {worked && one.paidBy === "day" ? (
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">
              {t("attendance.dayPays")}
            </span>
            <Input
              className="h-9 w-28"
              disabled={one.wagePaid}
              inputMode="decimal"
              min={0}
              onChange={(event) => onType({ dayMoney: event.target.value })}
              step="0.01"
              type="number"
              value={typed?.dayMoney ?? String(one.dayMoney ?? one.rateMoney)}
            />
          </label>
        ) : null}
        {mark === "off" || mark === "absent" ? (
          <Input
            aria-label={t("attendance.whyOf", { name: one.name })}
            className="h-9 sm:w-96"
            disabled={one.wagePaid}
            maxLength={300}
            onChange={(event) => onType({ note: event.target.value })}
            placeholder={t("attendance.why")}
            value={typed?.note ?? one.note ?? ""}
          />
        ) : null}
      </div>
    </li>
  );
};

/** What the sheet sends: only those touched, each as it now reads. */
const markSent = (one: EarnersDay, typed: Typed) => {
  const mark = markOf(one, typed);
  const money = Number(typed.dayMoney);
  return {
    wageEarnerId: one.id,
    mark,
    ...(one.paidBy === "day" && typed.dayMoney !== undefined && money > 0
      ? { dayMoney: money }
      : {}),
    ...(typed.note === undefined ? {} : { note: typed.note.trim() || null }),
  };
};

/** One day's people, marked and saved together. */
const TheDay = ({ day, people }: { day: string; people: EarnersDay[] }) => {
  const { t } = useLanguage();
  const refused = useRefused();
  const [typed, setTyped] = useState<Record<string, Typed>>({});
  const save = useMutation(
    orpc.attendance.mark.mutationOptions({
      onError: refused,
      onSuccess: () => {
        toast.success(t("attendance.saved"));
        setTyped({});
      },
    })
  );
  const leaveOnly = day > farmDayOf(new Date());
  const type = (id: string, patch: Typed) =>
    setTyped((all) => ({ ...all, [id]: { ...all[id], ...patch } }));
  const unmarked = people.filter(
    (one) => !one.wagePaid && markOf(one, typed[one.id]) === null
  );
  const someToMark = unmarked.length > 0 && !leaveOnly;
  const touched = people.filter((one) => typed[one.id] !== undefined);
  return (
    <div className="surface flex flex-col p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <p className="text-muted-foreground text-sm">
          {unmarked.length > 0
            ? t("attendance.unmarked", { count: unmarked.length })
            : t(
                touched.length > 0
                  ? "attendance.notSavedYet"
                  : "attendance.allMarked"
              )}
        </p>
        {someToMark ? (
          <Button
            onClick={() =>
              setTyped((all) => ({
                ...all,
                ...Object.fromEntries(
                  unmarked.map((one) => [
                    one.id,
                    { ...all[one.id], mark: "present" as const },
                  ])
                ),
              }))
            }
            size="sm"
            type="button"
            variant="outline"
          >
            <CheckCheck aria-hidden data-icon="inline-start" />
            {t("attendance.restPresent")}
          </Button>
        ) : null}
      </div>
      <ul className="divide-border divide-y">
        {people.map((one) => (
          <PersonRow
            key={one.id}
            leaveOnly={leaveOnly}
            one={one}
            onType={(patch) => type(one.id, patch)}
            typed={typed[one.id]}
          />
        ))}
      </ul>
      <div className="flex justify-end border-t pt-4">
        <Button
          disabled={touched.length === 0 || save.isPending}
          onClick={() =>
            save.mutate({
              day,
              marks: touched.map((one) => markSent(one, typed[one.id] ?? {})),
            })
          }
          type="button"
        >
          {t("attendance.save")}
        </Button>
      </div>
    </div>
  );
};

/** One day after another: who came, who came for half of it, who was off and who did not come. */
export const DayTab = ({ onPeople }: { onPeople: () => void }) => {
  const { t } = useLanguage();
  const [day, setDay] = useState(() => farmDayOf(new Date()));
  const people = useQuery(orpc.attendance.day.queryOptions({ input: { day } }));
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Button
          aria-label={t("attendance.dayBefore")}
          onClick={() => setDay(addDays(day, -1))}
          size="icon"
          type="button"
          variant="outline"
        >
          <ChevronLeft aria-hidden />
        </Button>
        <Input
          aria-label={t("attendance.whichDay")}
          className="w-44"
          onChange={(event) => {
            if (event.target.value) {
              setDay(event.target.value);
            }
          }}
          type="date"
          value={day}
        />
        <Button
          aria-label={t("attendance.dayAfter")}
          onClick={() => setDay(addDays(day, 1))}
          size="icon"
          type="button"
          variant="outline"
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>
      <Loaded
        query={people}
        skeleton={<Skeleton className="h-64 rounded-xl" />}
      >
        {(people.data ?? []).length === 0 ? (
          <EmptyState
            action={
              <Button onClick={onPeople} type="button">
                {t("attendance.addPeople")}
              </Button>
            }
            description={t("attendance.nobodyHint")}
            icon={Users}
            title={t("attendance.nobody")}
          />
        ) : (
          <TheDay day={day} key={day} people={people.data ?? []} />
        )}
      </Loaded>
    </div>
  );
};
