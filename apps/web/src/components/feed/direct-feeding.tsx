import { farmDayOf, feedUnitWord, startOfFarmDay } from "@OpenFarm/domain";
import type { Language, MessageKey } from "@OpenFarm/i18n";
import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Checkbox } from "@OpenFarm/ui/components/checkbox";
import { Input } from "@OpenFarm/ui/components/input";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Utensils } from "lucide-react";
import { useState } from "react";

import { Loaded, Notice } from "@/components/page";
import { FormField, FormSheet, NativeSelect } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { figuresOf, refusalKeyOf } from "@/lib/correction-refusal";
import { useDirectPens, useDirectReach } from "@/lib/direct-pens";
import { answeredOrGoOn, SAVING_PATIENCE_MS } from "@/lib/patience";
import { pinAnswerOf } from "@/lib/pin-answer";
import { keptEntryId, queueDirect } from "@/lib/record-offline";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

import type { DayTyped } from "./direct-feeding-model";
import { isWhole, linesOf, typedAtFirst } from "./direct-feeding-model";

type Day = Awaited<
  ReturnType<typeof orpc.directEntry.feedingDays.call>
>[number];
type Refused = Awaited<
  ReturnType<typeof orpc.directEntry.writeFeeding.call>
>["refused"][number];

/** A farm day's noon, from its start: the day a date names, wherever the reader is. */
const NOON_MS = 12 * 60 * 60 * 1000;

/** How many days go to the farm in one send: a month goes in two. */
const AT_ONCE = 20;

const named = (
  line: { nameBn: string; nameEn: string | null },
  language: Language
) => (language === "en" ? (line.nameEn ?? line.nameBn) : line.nameBn);

/** Which Pen and which days, as the sheet starts: today alone. */
interface Asked {
  penId: string;
  from: string;
  to: string;
}

const today = (): Asked => {
  const day = farmDayOf(new Date());
  return { penId: "", from: day, to: day };
};

/** Why a day stands as it does where it may not be written here. */
const HELD_WORDS: Record<string, MessageKey> = {
  fed_that_day_already: "direct.feed.fedAlready",
  feeding_work_open: "direct.feed.playbookOpen",
};

/** Which Pen and which days to write. */
const WhichDays = ({
  asked,
  onAsk,
}: {
  asked: Asked;
  onAsk: (asked: Asked) => void;
}) => {
  const { minDay } = useDirectReach();
  const { t } = useLanguage();
  const [typed, setTyped] = useState(asked);
  const pens = useDirectPens();
  return (
    <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end">
      <FormField id="direct-pen" label={t("late.pen")}>
        <NativeSelect
          id="direct-pen"
          onChange={(event) =>
            setTyped({ ...typed, penId: event.target.value })
          }
          value={typed.penId}
        >
          <option value="">{t("direct.feed.choosePen")}</option>
          {pens.map((one) => (
            <option key={one.id} value={one.id}>
              {one.name}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      <FormField id="direct-from" label={t("late.from")}>
        <Input
          id="direct-from"
          max={typed.to}
          min={minDay}
          onChange={(event) => setTyped({ ...typed, from: event.target.value })}
          type="date"
          value={typed.from}
        />
      </FormField>
      <FormField id="direct-to" label={t("late.to")}>
        <Input
          id="direct-to"
          max={farmDayOf(new Date())}
          min={minDay}
          onChange={(event) => setTyped({ ...typed, to: event.target.value })}
          type="date"
          value={typed.to}
        />
      </FormField>
      <Button
        disabled={typed.penId === "" || typed.from === "" || typed.to === ""}
        onClick={() => onAsk(typed)}
        type="button"
        variant="outline"
      >
        {t("direct.feed.show")}
      </Button>
    </div>
  );
};

/** Why a day cannot be written here, in words, or nothing where it can. */
const whyNotWords = (
  day: Day,
  t: (key: MessageKey) => string,
  beyond: MessageKey
): string | null => {
  if (day.held) {
    return t(HELD_WORDS[day.held] ?? "direct.feed.fedAlready");
  }
  if (day.beyondReach) {
    return t(beyond);
  }
  return day.onRation ? null : t("direct.feed.noRation");
};

/** One day's line: whether it is written, the animals that stood there, and each Feed Item's figure. */
const DayLine = ({
  day,
  typed,
  onTyped,
  refused,
}: {
  day: Day;
  typed: DayTyped;
  onTyped: (typed: DayTyped) => void;
  refused: Refused | undefined;
}) => {
  const { t, language } = useLanguage();
  const id = `direct-on-${day.day}`;
  const { beyond } = useDirectReach();
  const whyNot = whyNotWords(day, t, beyond);
  return (
    <li
      className={cn(
        "flex flex-col gap-2 border-b py-3 last:border-b-0",
        !typed.on && "opacity-60",
        (refused || !isWhole(day, typed)) && "bg-destructive/5"
      )}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label
          className="inline-flex min-w-56 items-center gap-2 text-sm font-medium"
          htmlFor={id}
        >
          <Checkbox
            checked={typed.on}
            disabled={whyNot !== null}
            id={id}
            onCheckedChange={(checked) =>
              onTyped({ ...typed, on: checked === true })
            }
          />
          {formatDate(
            new Date(startOfFarmDay(day.day).getTime() + NOON_MS),
            language,
            "date"
          )}
          <span className="text-muted-foreground font-normal">
            {` · ${t("direct.feed.animals", { count: formatNumber(day.animals, language) })}`}
          </span>
        </label>
        {whyNot === null
          ? day.lines.map((line) => {
              const box = `direct-${day.day}-${line.feedItemId}`;
              return (
                <label
                  className="flex flex-col gap-1 text-xs"
                  htmlFor={box}
                  key={line.feedItemId}
                >
                  <span className="text-muted-foreground">
                    {`${named(line, language)} (${feedUnitWord(line.unit, language)})`}
                  </span>
                  <Input
                    className="h-8 w-24"
                    id={box}
                    inputMode="decimal"
                    min={0}
                    onChange={(event) =>
                      onTyped({
                        ...typed,
                        kg: {
                          ...typed.kg,
                          [line.feedItemId]: event.target.value,
                        },
                      })
                    }
                    step="0.1"
                    type="number"
                    value={typed.kg[line.feedItemId] ?? ""}
                  />
                </label>
              );
            })
          : null}
      </div>
      {whyNot ? (
        <p className="text-muted-foreground text-xs">{whyNot}</p>
      ) : null}
      {refused ? (
        <p className="text-destructive text-xs">
          {t(refusalKeyOf(refused.refusal), figuresOf(refused))}
        </p>
      ) : null}
    </li>
  );
};

/**
 * One handful of a Pen's days: sent when the farm answers, each day under the id it would be kept under, and kept on the
 * phone when it does not — a shed with no signal, or bars and no data — to go when the phone is back in range. Sent and
 * kept, a day is taken by the farm once.
 */
const sendDays = async (
  penId: string,
  part: { day: string; lines: { feedItemId: string; givenKg: number }[] }[]
): Promise<{ written: string[]; refused: Refused[]; kept: number }> => {
  const withIds = part.map((one) => ({ ...one, entryId: keptEntryId() }));
  const keepAll = async () => {
    for (const { entryId, ...one } of withIds) {
      // oxlint-disable-next-line no-await-in-loop -- one after another, each the next in the phone's own count
      await queueDirect("direct_feeding", { penId, ...one }, entryId);
    }
    return { written: [], refused: [], kept: withIds.length };
  };
  if (!navigator.onLine) {
    return keepAll();
  }
  try {
    const result = await answeredOrGoOn(
      () => orpc.directEntry.writeFeeding.call({ penId, days: withIds }),
      SAVING_PATIENCE_MS
    );
    return { ...result, kept: 0 };
  } catch (error) {
    if (pinAnswerOf(error) !== "no_signal") {
      throw error;
    }
    return keepAll();
  }
};

/** The sheet: which Pen and days, then each day's feed, sent a handful of days at a time. */
const DirectFeedingSheet = ({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t, language } = useLanguage();
  const refusedSay = useRefused();
  const queryClient = useQueryClient();
  const [asked, setAsked] = useState<Asked | null>(null);
  const [typed, setTyped] = useState<Record<string, DayTyped>>({});
  const [refused, setRefused] = useState<Map<string, Refused>>(new Map());
  const [sending, setSending] = useState(false);
  const days = useQuery({
    ...orpc.directEntry.feedingDays.queryOptions({
      input: {
        penId: asked?.penId ?? "",
        from: asked?.from ?? "",
        to: asked?.to ?? "",
      },
    }),
    enabled: open && asked !== null,
  });
  const typedOf = (day: Day) => typed[day.day] ?? typedAtFirst(day);
  const toSend = (days.data ?? []).filter((day) => typedOf(day).on);
  const ready =
    toSend.length > 0 && toSend.every((day) => isWhole(day, typedOf(day)));
  const send = async () => {
    if (!asked) {
      return;
    }
    setSending(true);
    const notWritten = new Map<string, Refused>();
    let written = 0;
    let kept = 0;
    try {
      for (let start = 0; start < toSend.length; start += AT_ONCE) {
        const part = toSend.slice(start, start + AT_ONCE);
        // oxlint-disable-next-line no-await-in-loop -- one handful after another, so a month is never one long wait
        const result = await sendDays(
          asked.penId,
          part.map((day) => ({
            day: day.day,
            lines: linesOf(day, typedOf(day)),
          }))
        );
        written += result.written.length;
        kept += result.kept;
        for (const one of result.refused) {
          notWritten.set(one.day, one);
        }
      }
    } catch (error) {
      refusedSay(error);
    }
    setSending(false);
    setRefused(notWritten);
    await queryClient.invalidateQueries();
    if (written > 0) {
      toast.success(
        t("direct.feed.written", { count: formatNumber(written, language) })
      );
    }
    if (kept > 0) {
      toast.success(
        t("direct.feed.kept", { count: formatNumber(kept, language) })
      );
    }
    if (notWritten.size === 0 && written + kept > 0) {
      setTyped({});
    }
  };
  return (
    <FormSheet
      description={t("direct.feed.hint")}
      full
      onOpenChange={onOpenChange}
      onSubmit={send}
      open={open}
      pending={sending}
      ready={ready}
      submitLabel={t("direct.feed.send", {
        count: formatNumber(toSend.length, language),
      })}
      title={t("direct.feed.title")}
    >
      <WhichDays
        asked={asked ?? today()}
        onAsk={(next) => {
          setAsked(next);
          setTyped({});
          setRefused(new Map());
        }}
      />
      {asked ? (
        <Loaded query={days}>
          {(days.data ?? []).length === 0 ? (
            <Notice title={t("direct.feed.none")} tone="info" />
          ) : (
            <ul className="flex flex-col">
              {(days.data ?? []).map((day) => (
                <DayLine
                  day={day}
                  key={day.day}
                  onTyped={(next) =>
                    setTyped((before) => ({ ...before, [day.day]: next }))
                  }
                  refused={refused.get(day.day)}
                  typed={typedOf(day)}
                />
              ))}
            </ul>
          )}
        </Loaded>
      ) : null}
    </FormSheet>
  );
};

/**
 * Feeding written directly (the Owner, 2026-12-06): what a Pen was fed each day, without the Playbook — a day or a month
 * at once, each day on its own date. The Owner's and the Manager's.
 */
export const DirectFeeding = () => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} type="button" variant="outline">
        <Utensils aria-hidden data-icon="inline-start" />
        {t("direct.feed.write")}
      </Button>
      <DirectFeedingSheet onOpenChange={setOpen} open={open} />
    </>
  );
};
