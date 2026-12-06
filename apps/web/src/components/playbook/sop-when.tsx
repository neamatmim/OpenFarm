import type { SopContent, TriggerKind } from "@OpenFarm/domain";
import {
  CALVING_LEADS,
  FARM_EVENTS,
  HEAT,
  LIVE_STATES,
  SERVICE,
} from "@OpenFarm/domain";
import { timeInDigits } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Checkbox } from "@OpenFarm/ui/components/checkbox";
import { cn } from "@OpenFarm/ui/lib/utils";
import { Clock, Plus, Trash2, Zap } from "lucide-react";
import type { ReactNode } from "react";

import { Chip, SUBHEADING, Section } from "@/components/page";
import { FormField, InsetPanel, NativeSelect } from "@/components/page-kit";
import { FigureBox } from "@/components/playbook/figure-box";
import { ListInput } from "@/components/playbook/list-input";
import { monthNamed } from "@/components/playbook/playbook-types";
import { useLanguage, useT } from "@/i18n/language-provider";
import { timeOf } from "@/lib/course-times";
import type { HappeningTrigger } from "@/lib/sop-draft";
import {
  emptyHappening,
  happeningTriggers,
  scheduleEveryOtherWeek,
  scheduleFirstOfTheMonth,
  scheduleMonths,
  scheduleTimes,
  scheduleWeekdays,
  splitList,
  withEveryOtherWeek,
  withFirstOfTheMonth,
  withScheduleMonths,
  withHappeningTriggers,
  withScheduleTimes,
  withScheduleWeekdays,
} from "@/lib/sop-draft";

/** A Campaign Interval chosen fresh starts at the standard Campaigns' four months. */
const STARTING_MONTHS = 4;

/** A happening whose work the farm times by its own Parameters rather than days on the Trigger. */
const farmTimed = (happening: HappeningTrigger): boolean =>
  happening.kind === "before_calving" ||
  (happening.kind === "event" &&
    (happening.event === HEAT || happening.event === SERVICE));

/** The same trigger, as another kind of thing that raises work — keeping the days-after
 *  count where the new kind has one to keep. */
const ofKind = (
  kind: TriggerKind,
  happening: HappeningTrigger
): HappeningTrigger => {
  if (kind === "prescription") {
    return { kind: "prescription" };
  }
  if (kind === "notifiable_disease") {
    return { kind: "notifiable_disease" };
  }
  if (kind === "before_calving") {
    return { kind: "before_calving", lead: "dry_off" };
  }
  if (kind === "registration_renewal") {
    return { kind: "registration_renewal" };
  }
  if (kind === "license_renewal") {
    return { kind: "license_renewal" };
  }
  if (kind === "every_months") {
    return { kind: "every_months", months: STARTING_MONTHS };
  }
  const offsetDays =
    "offsetDays" in happening ? happening.offsetDays : undefined;
  return kind === "event"
    ? { kind: "event", event: "move", offsetDays }
    : { kind: "state", state: "dry", offsetDays };
};

/** A quiet line beside a trigger, saying what there is not to choose. */
const Aside = ({ children }: { children: ReactNode }) => (
  <p className="text-muted-foreground self-center text-sm">{children}</p>
);

/** What exactly one trigger waits for: which happening, which State, which calving lead, and how many days after. */
const TriggerDetail = ({
  happening,
  index,
  onChange,
}: {
  happening: HappeningTrigger;
  index: number;
  onChange: (next: HappeningTrigger) => void;
}) => {
  const t = useT();
  return (
    <>
      {happening.kind === "before_calving" ? (
        <NativeSelect
          aria-label={t("sop.trigger.beforeCalving")}
          className="sm:w-auto"
          onChange={(e) =>
            onChange({ ...happening, lead: e.target.value as never })
          }
          value={happening.lead}
        >
          {CALVING_LEADS.map((lead) => (
            <option key={lead} value={lead}>
              {t(`calvingLead.${lead}`)}
            </option>
          ))}
        </NativeSelect>
      ) : null}
      {happening.kind === "prescription" ? (
        // A Prescription says when its own doses fall due, so there is nothing here to
        // choose and nothing to count days from.
        <Aside>{t("sop.trigger.perDose")}</Aside>
      ) : null}
      {happening.kind === "notifiable_disease" ? (
        // Due the moment the Diagnosis is made: the Act says without delay.
        <Aside>{t("sop.trigger.withoutDelay")}</Aside>
      ) : null}
      {happening.kind === "event" ? (
        <NativeSelect
          aria-label={t("sop.trigger.event")}
          className="sm:w-auto"
          onChange={(e) =>
            onChange({ ...happening, event: e.target.value as never })
          }
          value={happening.event}
        >
          {FARM_EVENTS.map((event) => (
            <option key={event} value={event}>
              {t(`event.${event}`)}
            </option>
          ))}
        </NativeSelect>
      ) : null}
      {happening.kind === "state" ? (
        <NativeSelect
          aria-label={t("sop.trigger.state")}
          className="sm:w-auto"
          onChange={(e) =>
            onChange({ ...happening, state: e.target.value as never })
          }
          value={happening.state}
        >
          {LIVE_STATES.map((state) => (
            <option key={state} value={state}>
              {t(`state.${state}`)}
            </option>
          ))}
        </NativeSelect>
      ) : null}
      {happening.kind === "every_months" ? (
        <div className="flex items-center gap-2">
          <label
            className="text-muted-foreground text-sm whitespace-nowrap"
            htmlFor={`months-${index}`}
          >
            {t("sop.trigger.months")}
          </label>
          <FigureBox
            className="w-24"
            id={`months-${index}`}
            // Emptied, it is no number yet, which the Playbook names a problem rather than taking as nought.
            onFigure={(months) =>
              onChange({ ...happening, months: months ?? Number.NaN })
            }
            value={happening.months}
          />
        </div>
      ) : null}
      {farmTimed(happening) ? (
        // A Heat's and a Service's work — and calving work — are timed by the farm's own
        // Parameters, and the Playbook refuses a number of days here, so it does not offer one.
        <Aside>{t("sop.trigger.farmTimed")}</Aside>
      ) : null}
      {(happening.kind === "event" || happening.kind === "state") &&
      !farmTimed(happening) ? (
        <div className="flex items-center gap-2">
          <label
            className="text-muted-foreground text-sm whitespace-nowrap"
            htmlFor={`after-${index}`}
          >
            {t("sop.trigger.after")}
          </label>
          <FigureBox
            className="w-24"
            id={`after-${index}`}
            onFigure={(offsetDays) => onChange({ ...happening, offsetDays })}
            value={happening.offsetDays}
          />
        </div>
      ) : null}
    </>
  );
};

/** What raises this work besides the clock: a Move, an arrival, a cow reaching a State, or a
 *  Prescription — one dose of which is one piece of work. Only what the farm actually records
 *  can be picked, because a Trigger nobody writes is work that never arrives. */
const TriggerFields = ({
  content,
  onChange,
}: {
  content: SopContent;
  onChange: (next: SopContent) => void;
}) => {
  const t = useT();
  const happenings = happeningTriggers(content);
  const replace = (index: number, next: HappeningTrigger | null) =>
    onChange(
      withHappeningTriggers(
        content,
        next === null
          ? happenings.filter((_, at) => at !== index)
          : happenings.map((current, at) => (at === index ? next : current))
      )
    );

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 flex items-center gap-2 text-sm font-semibold">
        <Zap aria-hidden className="text-muted-foreground size-4" />
        {t("sop.triggers")}
      </legend>
      {content.triggers.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {t("sop.trigger.byHand")}
        </p>
      ) : null}
      {happenings.map((happening, index) => (
        // A row on the triggers' panel, not a second panel inside it.
        <div
          className="bg-background flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:flex-wrap sm:items-center"
          key={`${happening.kind}-${index}`}
        >
          <NativeSelect
            aria-label={t("sop.triggers")}
            className="sm:w-auto"
            onChange={(e) =>
              replace(index, ofKind(e.target.value as TriggerKind, happening))
            }
            value={happening.kind}
          >
            <option value="event">{t("sop.trigger.event")}</option>
            <option value="state">{t("sop.trigger.state")}</option>
            <option value="prescription">
              {t("sop.trigger.prescription")}
            </option>
            <option value="notifiable_disease">
              {t("sop.trigger.notifiable")}
            </option>
            <option value="before_calving">
              {t("sop.trigger.beforeCalving")}
            </option>
            <option value="registration_renewal">
              {t("sop.trigger.registrationRenewal")}
            </option>
            <option value="license_renewal">
              {t("sop.trigger.licenseRenewal")}
            </option>
            <option value="every_months">{t("sop.trigger.everyMonths")}</option>
          </NativeSelect>
          <TriggerDetail
            happening={happening}
            index={index}
            onChange={(next) => replace(index, next)}
          />
          <Button
            aria-label={t("sop.trigger.removeNumber", { number: index + 1 })}
            className="text-danger self-end sm:ml-auto sm:self-center"
            onClick={() => replace(index, null)}
            size="icon"
            type="button"
            variant="ghost"
          >
            <Trash2 aria-hidden />
          </Button>
        </div>
      ))}
      <Button
        className="self-start"
        onClick={() =>
          onChange(
            withHappeningTriggers(content, [...happenings, emptyHappening()])
          )
        }
        type="button"
        variant="outline"
      >
        <Plus aria-hidden data-icon="inline-start" />
        {t("sop.trigger.add")}
      </Button>
    </fieldset>
  );
};

/** The months of the year, January first, as the farm's schedule numbers them. */
const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

/** Which months of the year the scheduled work keeps to — every month when none is ticked: the pre-monsoon
 *  vaccinations, the year's tests (the Owner, 2026-12-06). */
const ScheduleMonths = ({
  content,
  onChange,
}: {
  content: SopContent;
  onChange: (content: SopContent) => void;
}) => {
  const { t, language } = useLanguage();
  const months = scheduleMonths(content);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm font-medium">{t("sop.months")}</legend>
      <div className="flex flex-wrap gap-2">
        {MONTHS.map((month) => {
          const on = months.includes(month);
          return (
            <Chip
              chosen={on}
              key={month}
              label={monthNamed(month, language)}
              onChoose={() =>
                onChange(
                  withScheduleMonths(
                    content,
                    on ? months.filter((m) => m !== month) : [...months, month]
                  )
                )
              }
            />
          );
        })}
      </div>
      <p className="text-muted-foreground text-xs">
        {months.length === 0 ? t("sop.everyMonth") : t("sop.inTheseMonths")}
      </p>
    </fieldset>
  );
};

/** The days of the week, Sunday first, as the farm's schedule numbers them. */
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

/** Which days the scheduled work falls on — every day when none is ticked — and whether only every other week. */
const ScheduleDays = ({
  content,
  onChange,
}: {
  content: SopContent;
  onChange: (content: SopContent) => void;
}) => {
  const t = useT();
  const days = scheduleWeekdays(content);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm font-medium">{t("sop.days")}</legend>
      <div className="flex flex-wrap gap-2">
        {WEEKDAYS.map((day) => {
          const on = days.includes(day);
          return (
            <Chip
              chosen={on}
              key={day}
              label={t(`sop.weekday.${day}`)}
              onChoose={() =>
                onChange(
                  withScheduleWeekdays(
                    content,
                    on ? days.filter((d) => d !== day) : [...days, day]
                  )
                )
              }
            />
          );
        })}
      </div>
      <p className="text-muted-foreground text-xs">
        {days.length === 0 ? t("sop.everyDay") : t("sop.onTheseDays")}
      </p>
      {days.length > 0 ? (
        <label className="inline-flex min-h-11 items-center gap-2 text-sm md:min-h-0">
          <Checkbox
            checked={scheduleEveryOtherWeek(content)}
            onCheckedChange={(checked) =>
              onChange(withEveryOtherWeek(content, checked === true))
            }
          />
          {t("sop.everyOtherWeek")}
        </label>
      ) : null}
      {days.length > 0 ? (
        <label className="inline-flex min-h-11 items-center gap-2 text-sm md:min-h-0">
          <Checkbox
            checked={scheduleFirstOfTheMonth(content)}
            onCheckedChange={(checked) =>
              onChange(withFirstOfTheMonth(content, checked === true))
            }
          />
          {t("sop.firstOfTheMonth")}
        </label>
      ) : null}
    </fieldset>
  );
};

/**
 * When the procedure's work comes up: on the clock — its times of day and the days they fall on — and when something
 * the farm records happens. Neither, and it is work the Manager raises on the day.
 */
export const WhenSection = ({
  content,
  onChange,
}: {
  content: SopContent;
  onChange: (content: SopContent) => void;
}) => {
  const { t, language } = useLanguage();
  return (
    <Section
      description={t("sop.editor.whenHint")}
      id="sop-when"
      title={t("sop.editor.when")}
    >
      <InsetPanel className="flex flex-col gap-4">
        <h3 className={cn("flex items-center gap-2", SUBHEADING)}>
          <Clock aria-hidden className="text-muted-foreground size-4" />
          {t("sop.editor.clock")}
        </h3>
        <FormField
          className="sm:max-w-sm"
          hint={t("sop.timesHelp")}
          id="times"
          label={t("sop.times")}
        >
          <ListInput
            id="times"
            onTyped={(typed) =>
              onChange(
                withScheduleTimes(
                  content,
                  // Bangla digits as the Bangla help shows them, and an hour without its nought; anything that is not a
                  // time stays as typed, for publishing to name.
                  splitList(typed).map((part) => timeOf(part) ?? part)
                )
              )
            }
            placeholder={t("sop.timesHelp")}
            // In the reader's digits, as they type them: "০৫:০০" stays as typed rather than turning into "05:00".
            shown={scheduleTimes(content)
              .map((time) => timeInDigits(time, language))
              .join(", ")}
          />
        </FormField>
        <ScheduleDays content={content} onChange={onChange} />
        <ScheduleMonths content={content} onChange={onChange} />
        <div className="flex min-h-11 items-start gap-2 text-sm md:min-h-0">
          <Checkbox
            checked={content.wholeFarm === true}
            className="mt-0.5"
            id="sop-whole-farm"
            onCheckedChange={(checked) =>
              onChange({
                ...content,
                wholeFarm: checked === true ? true : undefined,
              })
            }
          />
          <label className="flex flex-col gap-0.5" htmlFor="sop-whole-farm">
            {t("sop.wholeFarm")}
            <span className="text-muted-foreground text-xs">
              {t("sop.wholeFarmHint")}
            </span>
          </label>
        </div>
      </InsetPanel>
      <InsetPanel>
        <TriggerFields content={content} onChange={onChange} />
      </InsetPanel>
    </Section>
  );
};
