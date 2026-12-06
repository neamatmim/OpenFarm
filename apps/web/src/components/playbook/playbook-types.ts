import type { SopContent } from "@OpenFarm/domain";
import type { Language } from "@OpenFarm/i18n";
import { formatDate, timeInDigits } from "@OpenFarm/i18n";

import type { useLanguage } from "@/i18n/language-provider";
import {
  happeningTriggers,
  scheduleEveryOtherWeek,
  scheduleFirstOfTheMonth,
  scheduleMonths,
  scheduleTimes,
  scheduleWeekdays,
} from "@/lib/sop-draft";
import type { HappeningTrigger } from "@/lib/sop-draft";
import type { orpc } from "@/utils/orpc";

/** A month's name in the reader's language: the middle of it in any year says it. */
export const monthNamed = (month: number, language: Language) =>
  formatDate(new Date(Date.UTC(2026, month - 1, 15)), language, "month");

/** A procedure in the Playbook, with the Version in force. */
export type Sop = Awaited<ReturnType<typeof orpc.sops.list.call>>[number];

/** A change somebody proposed to a procedure, waiting for the Owner. */
export type Proposal = Awaited<
  ReturnType<typeof orpc.sops.proposals.list.call>
>[number];

type Translate = ReturnType<typeof useLanguage>["t"];

/** What a procedure's Version in force says, where it has one. */
export const contentOf = (sop: Sop): SopContent | undefined =>
  sop.currentVersion?.content as SopContent | undefined;

/** Nothing raises it — no time of day and nothing that happens — so the Manager raises it the day the farm does it. */
export const raisedByHand = (content: SopContent): boolean =>
  scheduleTimes(content).length === 0 &&
  happeningTriggers(content).length === 0;

/** A thing that happens, in the farm's words for it. */
const happeningWord = (happening: HappeningTrigger, t: Translate): string => {
  switch (happening.kind) {
    case "event": {
      return t(`event.${happening.event}`);
    }
    case "state": {
      return t(`state.${happening.state}`);
    }
    case "prescription": {
      return t("sop.trigger.prescription");
    }
    case "notifiable_disease": {
      return t("sop.trigger.notifiable");
    }
    case "before_calving": {
      return t(`calvingLead.${happening.lead}`);
    }
    case "every_months": {
      return t("sop.trigger.monthsSaid", { months: happening.months });
    }
    case "license_renewal": {
      return t("sop.trigger.licenseRenewal");
    }
    default: {
      return t("sop.trigger.registrationRenewal");
    }
  }
};

/**
 * When a procedure's work comes up, in a few words each: its times of day with the days they fall on, and each thing
 * that happens that raises it. Nothing at all is work raised by hand.
 */
export const whenWords = (
  content: Pick<SopContent, "triggers">,
  t: Translate,
  language: Language
): string[] => {
  const words: string[] = [];
  const times = scheduleTimes(content).map((at) => timeInDigits(at, language));
  if (times.length > 0) {
    const days = scheduleWeekdays(content)
      .map((day) => t(`sop.weekday.${day}` as "sop.weekday.0"))
      .join(", ");
    let fortnightly = scheduleEveryOtherWeek(content)
      ? ` · ${t("sop.everyOtherWeek")}`
      : "";
    if (scheduleFirstOfTheMonth(content)) {
      fortnightly = ` · ${t("sop.firstOfTheMonth")}`;
    }
    const months = scheduleMonths(content)
      .map((month) => monthNamed(month, language))
      .join(", ");
    const when = days
      ? `${times.join(", ")} · ${days}${fortnightly}`
      : times.join(", ");
    words.push(months ? `${when} · ${months}` : when);
  }
  for (const happening of happeningTriggers(content)) {
    words.push(happeningWord(happening, t));
  }
  // Once each: a cow looked at on each of her first five days after calving is five triggers on one happening.
  return [...new Set(words)];
};
