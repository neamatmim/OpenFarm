import type { DirectCount as Kind } from "@OpenFarm/domain";
import { farmDayOf, farmTimeOf, feedUnitWord } from "@OpenFarm/domain";
import type { Language, MessageKey } from "@OpenFarm/i18n";
import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { LucideIcon } from "lucide-react";
import { Banknote, ClipboardCheck, Pill, Tally5 } from "lucide-react";
import { useState } from "react";

import { Loaded, Notice } from "@/components/page";
import { FormField, FormSheet } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { refusalKeyOf } from "@/lib/correction-refusal";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

import type { Typed } from "./direct-count-model";
import {
  countLinesOf,
  headsOf,
  headsWhole,
  isCash,
  isCounted,
  unexplainedIn,
} from "./direct-count-model";

type Look = Awaited<ReturnType<typeof orpc.directEntry.countLook.call>>;
type HeadsRefused = Awaited<
  ReturnType<typeof orpc.directEntry.writeHeadCounts.call>
>["refused"];

const ICONS: Record<Kind, LucideIcon> = {
  stockCount: ClipboardCheck,
  medicineCount: Pill,
  headCount: Tally5,
  cashCount: Banknote,
};

const named = (
  line: { nameBn: string; nameEn: string | null },
  language: Language
) => (language === "en" ? (line.nameEn ?? line.nameBn) : line.nameBn);

/** When it was counted, as the sheet starts: now. */
interface When {
  day: string;
  time: string;
}

const now = (): When => {
  const at = new Date();
  return { day: farmDayOf(at), time: farmTimeOf(at) };
};

/** Why the count may not be written here, in words, or nothing where it may. */
const whyNot = (look: Look): MessageKey | null => {
  if (look.notCome) {
    return "direct.count.notCome";
  }
  if (look.beyondReach) {
    return "late.beyondReach";
  }
  return look.workOpen ? "direct.count.playbookOpen" : null;
};

/** The day and the time the count was made. */
const WhenCounted = ({
  when,
  onWhen,
}: {
  when: When;
  onWhen: (when: When) => void;
}) => {
  const { t } = useLanguage();
  return (
    <div className="grid grid-cols-2 gap-3">
      <FormField id="count-direct-day" label={t("direct.count.day")}>
        <Input
          id="count-direct-day"
          max={farmDayOf(new Date())}
          onChange={(event) => onWhen({ ...when, day: event.target.value })}
          type="date"
          value={when.day}
        />
      </FormField>
      <FormField id="count-direct-time" label={t("direct.count.time")}>
        <Input
          id="count-direct-time"
          onChange={(event) => onWhen({ ...when, time: event.target.value })}
          type="time"
          value={when.time}
        />
      </FormField>
    </div>
  );
};

/**
 * Every Feed Item or medicine the farm keeps: a box for what is really there, and one for why where it differs. What
 * the farm thinks it holds is never shown — a count that can see the answer copies it.
 */
const Items = ({
  kind,
  look,
  counted,
  reasons,
  unexplained,
  onCounted,
  onReason,
}: {
  kind: Kind;
  look: Look;
  counted: Typed;
  reasons: Typed;
  unexplained: readonly string[];
  onCounted: (counted: Typed) => void;
  onReason: (reasons: Typed) => void;
}) => {
  const { t, language } = useLanguage();
  if (look.items.length === 0) {
    return <Notice title={t("direct.count.nothing")} tone="info" />;
  }
  return (
    <ul className="flex flex-col">
      {look.items.map((item) => {
        const name = named(item, language);
        const unit =
          kind === "medicineCount"
            ? t("direct.count.dose")
            : feedUnitWord(item.unit, language);
        return (
          <li
            className={cn(
              "grid grid-cols-1 gap-2 border-b py-2 last:border-b-0 sm:grid-cols-[2fr_1fr_2fr] sm:items-center",
              unexplained.includes(item.id) && "bg-destructive/5"
            )}
            key={item.id}
          >
            <span className="text-sm font-medium">
              {name}{" "}
              <span className="text-muted-foreground font-normal">
                ({unit})
              </span>
            </span>
            <Input
              aria-label={`${name} ${t("work.counted")}`}
              inputMode="decimal"
              min={0}
              onChange={(event) =>
                onCounted({ ...counted, [item.id]: event.target.value })
              }
              placeholder={t("work.counted")}
              step={kind === "medicineCount" ? "1" : "0.1"}
              type="number"
              value={counted[item.id] ?? ""}
            />
            <Input
              aria-label={`${name} ${t("work.countReason")}`}
              onChange={(event) =>
                onReason({ ...reasons, [item.id]: event.target.value })
              }
              placeholder={t("work.countReason")}
              value={reasons[item.id] ?? ""}
            />
          </li>
        );
      })}
    </ul>
  );
};

/** Each Pen: how many stood in it, or that the Playbook's count is open there; and any that was not written. */
const Pens = ({
  look,
  pens,
  typed,
  refused,
  onTyped,
}: {
  look: Look;
  pens: { id: string; name: string }[];
  typed: Typed;
  refused: HeadsRefused;
  onTyped: (typed: Typed) => void;
}) => {
  const { t } = useLanguage();
  return (
    <ul className="flex flex-col">
      {pens.map((pen) => {
        const box = `count-direct-${pen.id}`;
        const notWritten = refused.find((one) => one.penId === pen.id);
        return (
          <li
            className={cn(
              "flex flex-wrap items-center justify-between gap-3 border-b py-2 last:border-b-0",
              notWritten && "bg-destructive/5"
            )}
            key={pen.id}
          >
            <label className="text-sm font-medium" htmlFor={box}>
              {pen.name}
            </label>
            {look.openPenIds.includes(pen.id) ? (
              <span className="text-muted-foreground text-sm">
                {t("direct.count.penOpen")}
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <Input
                  className="h-8 w-24"
                  id={box}
                  inputMode="numeric"
                  min={0}
                  onChange={(event) =>
                    onTyped({ ...typed, [pen.id]: event.target.value })
                  }
                  step="1"
                  type="number"
                  value={typed[pen.id] ?? ""}
                />
                <span className="text-muted-foreground text-sm">
                  {t("direct.count.head")}
                </span>
              </span>
            )}
            {notWritten ? (
              <p className="text-destructive w-full text-xs">
                {t(refusalKeyOf(notWritten.refusal))}
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
};

/** The cash in the writer's own hand, and why where it may be over or short. */
const Cash = ({
  typed,
  onTyped,
}: {
  typed: { counted: string; note: string };
  onTyped: (typed: { counted: string; note: string }) => void;
}) => {
  const { t } = useLanguage();
  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
      <FormField id="count-direct-cash" label={t("direct.count.cash")}>
        <Input
          id="count-direct-cash"
          inputMode="decimal"
          min={0}
          onChange={(event) =>
            onTyped({ ...typed, counted: event.target.value })
          }
          type="number"
          value={typed.counted}
        />
      </FormField>
      <FormField id="count-direct-note" label={t("direct.count.note")}>
        <Input
          id="count-direct-note"
          onChange={(event) => onTyped({ ...typed, note: event.target.value })}
          value={typed.note}
        />
      </FormField>
    </div>
  );
};

const NO_CASH = { counted: "", note: "" };

/** What the sheet holds as typed, and how it is sent. */
const useCountSheet = (
  kind: Kind,
  when: When,
  look: Look | undefined,
  pens: { id: string; name: string }[],
  onWritten: () => void
) => {
  const { t, language } = useLanguage();
  const refusedSay = useRefused();
  const queryClient = useQueryClient();
  const [counted, setCounted] = useState<Typed>({});
  const [reasons, setReasons] = useState<Typed>({});
  const [cash, setCash] = useState(NO_CASH);
  const [unexplained, setUnexplained] = useState<string[]>([]);
  const [refused, setRefused] = useState<HeadsRefused>([]);
  const [sending, setSending] = useState(false);
  const why = look ? whyNot(look) : null;
  const items = look?.items ?? [];
  const whole = {
    stockCount: isCounted(items, counted),
    medicineCount: isCounted(items, counted),
    headCount: headsWhole(pens, counted),
    cashCount: isCash(cash.counted),
  }[kind];
  const reset = () => {
    setCounted({});
    setReasons({});
    setCash(NO_CASH);
    setUnexplained([]);
    setRefused([]);
  };
  const sendOne = async () => {
    const lines = countLinesOf(items, counted, reasons);
    if (kind === "stockCount") {
      await orpc.directEntry.writeStockCount.call({
        ...when,
        counts: lines.map(({ id, ...line }) => ({ feedItemId: id, ...line })),
      });
    } else if (kind === "medicineCount") {
      await orpc.directEntry.writeMedicineCount.call({
        ...when,
        medicineCounts: lines.map(({ id, ...line }) => ({
          drugProductId: id,
          ...line,
        })),
      });
    } else {
      const note = cash.note.trim();
      await orpc.directEntry.writeCashCount.call({
        ...when,
        counted: Number(cash.counted),
        ...(note ? { note } : {}),
      });
    }
    toast.success(t("direct.count.written"));
    return true;
  };
  const sendHeads = async () => {
    const result = await orpc.directEntry.writeHeadCounts.call({
      ...when,
      pens: headsOf(pens, counted, look?.openPenIds ?? []),
    });
    if (result.written.length > 0) {
      toast.success(
        t("direct.count.pensWritten", {
          count: formatNumber(result.written.length, language),
        })
      );
    }
    setRefused(result.refused);
    return result.refused.length === 0;
  };
  const send = async () => {
    setSending(true);
    let done = false;
    try {
      done = await (kind === "headCount" ? sendHeads() : sendOne());
    } catch (error) {
      setUnexplained(unexplainedIn(error));
      refusedSay(error);
    }
    setSending(false);
    await queryClient.invalidateQueries();
    if (done) {
      reset();
      onWritten();
    }
  };
  return {
    counted,
    handleCounted: setCounted,
    reasons,
    handleReasons: setReasons,
    cash,
    handleCash: setCash,
    unexplained,
    refused,
    sending,
    why,
    ready: look !== undefined && why === null && whole,
    handleSend: send,
    reset,
  };
};

/** The sheet: when it was counted, then what was counted. */
const DirectCountSheet = ({
  kind,
  open,
  onOpenChange,
}: {
  kind: Kind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t } = useLanguage();
  const [when, setWhen] = useState<When>(now);
  // A sheet opened again is a count made now, not when the page was first opened: the morning's page, the evening's count.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setWhen(now());
    }
  }
  const sheds = useQuery({
    ...orpc.sheds.list.queryOptions(),
    enabled: open && kind === "headCount",
  });
  const pens = (sheds.data ?? []).flatMap((shed) =>
    shed.pens.map((pen) => ({ id: pen.id, name: `${shed.name} / ${pen.name}` }))
  );
  const look = useQuery({
    ...orpc.directEntry.countLook.queryOptions({ input: { kind, ...when } }),
    enabled: open && when.day !== "" && when.time !== "",
  });
  const sheet = useCountSheet(kind, when, look.data, pens, () =>
    onOpenChange(false)
  );
  return (
    <FormSheet
      description={t(`direct.count.${kind}Hint`)}
      onOpenChange={onOpenChange}
      onSubmit={sheet.handleSend}
      open={open}
      pending={sheet.sending}
      ready={sheet.ready}
      submitLabel={t(`direct.count.${kind}`)}
      title={t(`direct.count.${kind}`)}
      wide
    >
      <WhenCounted
        onWhen={(next) => {
          setWhen(next);
          sheet.reset();
        }}
        when={when}
      />
      <Loaded query={look}>
        {look.data && sheet.why ? (
          <Notice title={t(sheet.why)} tone="info" />
        ) : null}
        {look.data && sheet.why === null ? (
          <>
            {kind === "stockCount" || kind === "medicineCount" ? (
              <Items
                counted={sheet.counted}
                kind={kind}
                look={look.data}
                onCounted={sheet.handleCounted}
                onReason={sheet.handleReasons}
                reasons={sheet.reasons}
                unexplained={sheet.unexplained}
              />
            ) : null}
            {kind === "headCount" ? (
              <Loaded query={sheds}>
                <Pens
                  look={look.data}
                  onTyped={sheet.handleCounted}
                  pens={pens}
                  refused={sheet.refused}
                  typed={sheet.counted}
                />
              </Loaded>
            ) : null}
            {kind === "cashCount" ? (
              <Cash onTyped={sheet.handleCash} typed={sheet.cash} />
            ) : null}
          </>
        ) : null}
      </Loaded>
    </FormSheet>
  );
};

/**
 * A count written directly (the Owner, 2026-12-06): the store, the medicine, the Pens' head or the cash in hand,
 * without the Playbook — at the moment it was made, blind. The Owner's and the Manager's.
 */
export const DirectCount = ({ kind }: { kind: Kind }) => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const Icon = ICONS[kind];
  return (
    <>
      <Button onClick={() => setOpen(true)} type="button" variant="outline">
        <Icon aria-hidden data-icon="inline-start" />
        {t(`direct.count.${kind}`)}
      </Button>
      <DirectCountSheet kind={kind} onOpenChange={setOpen} open={open} />
    </>
  );
};
