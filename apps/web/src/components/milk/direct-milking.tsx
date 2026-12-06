import type { DirectMilking as Session } from "@OpenFarm/domain";
import { farmDayOf } from "@OpenFarm/domain";
import type { Language, MessageKey } from "@OpenFarm/i18n";
import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Milk } from "lucide-react";
import { useState } from "react";

import { Loaded, Notice } from "@/components/page";
import { FormField, FormSheet, NativeSelect } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useDirectPens } from "@/lib/direct-pens";
import { queueDirect, sendOrKeep } from "@/lib/record-offline";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

import type { MilkingTyped } from "./direct-milking-model";
import {
  NOTHING_TYPED,
  cowsAddUpTo,
  cowsOf,
  isWhole,
  tankOf,
} from "./direct-milking-model";

type Seen = Awaited<ReturnType<typeof orpc.directEntry.milkingSession.call>>;

/** Which Pen, which day and which milking. */
interface Asked {
  penId: string;
  day: string;
  session: Session;
}

const said = (words: { bn: string; en?: string | null }, language: Language) =>
  language === "en" ? (words.en ?? words.bn) : words.bn;

/** Why a session may not be written here, in words, or nothing where it may. */
const whyNot = (seen: Seen): MessageKey | null => {
  if (seen.held === "milking_work_open") {
    return "direct.milk.playbookOpen";
  }
  if (seen.held) {
    return "direct.milk.milkedAlready";
  }
  if (seen.notCome) {
    return "direct.milk.notCome";
  }
  if (seen.beyondReach) {
    return "direct.beyondReach";
  }
  return seen.cows.length === 0 ? "direct.milk.none" : null;
};

/** Which Pen, day and milking to write. */
const WhichSession = ({
  asked,
  onAsk,
}: {
  asked: Asked;
  onAsk: (asked: Asked) => void;
}) => {
  const { t } = useLanguage();
  const [typed, setTyped] = useState(asked);
  const pens = useDirectPens();
  return (
    <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end">
      <FormField id="milk-direct-pen" label={t("late.pen")}>
        <NativeSelect
          id="milk-direct-pen"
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
      <FormField id="milk-direct-day" label={t("direct.milk.day")}>
        <Input
          id="milk-direct-day"
          max={farmDayOf(new Date())}
          onChange={(event) => setTyped({ ...typed, day: event.target.value })}
          type="date"
          value={typed.day}
        />
      </FormField>
      <FormField id="milk-direct-session" label={t("direct.milk.session")}>
        <NativeSelect
          id="milk-direct-session"
          onChange={(event) =>
            setTyped({ ...typed, session: event.target.value as Session })
          }
          value={typed.session}
        >
          <option value="morning">{t("direct.milk.morning")}</option>
          <option value="evening">{t("direct.milk.evening")}</option>
        </NativeSelect>
      </FormField>
      <Button
        disabled={typed.penId === "" || typed.day === ""}
        onClick={() => onAsk(typed)}
        type="button"
        variant="outline"
      >
        {t("direct.milk.show")}
      </Button>
    </div>
  );
};

/** Each cow that stood there in milk: her liters, or why she was passed. */
const Cows = ({
  seen,
  typed,
  onTyped,
}: {
  seen: Seen;
  typed: MilkingTyped;
  onTyped: (typed: MilkingTyped) => void;
}) => {
  const { t, language } = useLanguage();
  return (
    <ul className="flex flex-col">
      {seen.cows.map((cow) => {
        const liters = typed.liters[cow.id] ?? "";
        const box = `milk-direct-${cow.id}`;
        return (
          <li
            className="flex flex-wrap items-end gap-3 border-b py-2 last:border-b-0"
            key={cow.id}
          >
            <span className="min-w-24 pb-2 text-sm font-medium tabular-nums">
              {cow.tagNumber}
            </span>
            <FormField id={box} label={t("direct.milk.liters")}>
              <Input
                className="h-8 w-24"
                id={box}
                inputMode="decimal"
                min={0}
                onChange={(event) =>
                  onTyped({
                    ...typed,
                    liters: { ...typed.liters, [cow.id]: event.target.value },
                  })
                }
                step="0.1"
                type="number"
                value={liters}
              />
            </FormField>
            {liters.trim() === "" ? (
              <FormField id={`${box}-why`} label={t("direct.milk.why")}>
                <NativeSelect
                  id={`${box}-why`}
                  onChange={(event) =>
                    onTyped({
                      ...typed,
                      why: { ...typed.why, [cow.id]: event.target.value },
                    })
                  }
                  value={typed.why[cow.id] ?? seen.skipReasons[0]?.bn ?? ""}
                >
                  {seen.skipReasons.map((reason) => (
                    <option key={reason.bn} value={reason.bn}>
                      {said(reason, language)}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
};

/** The tank: what the cows add up to, until something else is typed. */
const Tank = ({
  seen,
  typed,
  onTyped,
}: {
  seen: Seen;
  typed: MilkingTyped;
  onTyped: (typed: MilkingTyped) => void;
}) => {
  const { t, language } = useLanguage();
  return (
    <FormField
      hint={t("direct.milk.tankHint", {
        liters: formatNumber(cowsAddUpTo(seen.cows, typed), language),
      })}
      id="milk-direct-tank"
      label={t("direct.milk.tank")}
    >
      <Input
        className="w-32"
        id="milk-direct-tank"
        inputMode="decimal"
        min={0}
        onChange={(event) => onTyped({ ...typed, tank: event.target.value })}
        step="0.1"
        type="number"
        value={tankOf(seen.cows, typed)}
      />
    </FormField>
  );
};

/** The sheet: which Pen, day and milking, then each cow and the tank. */
const DirectMilkingSheet = ({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t } = useLanguage();
  const refusedSay = useRefused();
  const queryClient = useQueryClient();
  const [asked, setAsked] = useState<Asked | null>(null);
  const [typed, setTyped] = useState<MilkingTyped>(NOTHING_TYPED);
  const [sending, setSending] = useState(false);
  const seen = useQuery({
    ...orpc.directEntry.milkingSession.queryOptions({
      input: {
        penId: asked?.penId ?? "",
        day: asked?.day ?? "",
        session: asked?.session ?? "morning",
      },
    }),
    enabled: open && asked !== null,
  });
  const why = seen.data ? whyNot(seen.data) : null;
  const ready =
    seen.data !== undefined && why === null && isWhole(seen.data.cows, typed);
  const send = async () => {
    if (!(asked && seen.data)) {
      return;
    }
    setSending(true);
    const milked = {
      ...asked,
      cows: cowsOf(seen.data.cows, typed),
      tankLiters: Number(tankOf(seen.data.cows, typed)),
    };
    let how: "sent" | "kept" | null = null;
    try {
      // No signal in the milking shed: kept on the phone under the id it is sent under, and taken by the farm once.
      how = await sendOrKeep({
        online: navigator.onLine,
        send: (entryId) =>
          orpc.directEntry.writeMilking.call({ ...milked, entryId }),
        keep: (entryId) => queueDirect("direct_milking", milked, entryId),
      });
    } catch (error) {
      refusedSay(error);
    }
    setSending(false);
    if (how) {
      toast.success(t(how === "sent" ? "direct.milk.written" : "direct.kept"));
      setTyped(NOTHING_TYPED);
      await queryClient.invalidateQueries();
    }
  };
  return (
    <FormSheet
      description={t("direct.milk.hint")}
      onOpenChange={onOpenChange}
      onSubmit={send}
      open={open}
      pending={sending}
      ready={ready}
      submitLabel={t("direct.milk.write")}
      title={t("direct.milk.title")}
      wide
    >
      <WhichSession
        asked={
          asked ?? { penId: "", day: farmDayOf(new Date()), session: "morning" }
        }
        onAsk={(next) => {
          setAsked(next);
          setTyped(NOTHING_TYPED);
        }}
      />
      {asked ? (
        <Loaded query={seen}>
          {seen.data && why ? <Notice title={t(why)} tone="info" /> : null}
          {seen.data && why === null ? (
            <>
              <Cows onTyped={setTyped} seen={seen.data} typed={typed} />
              <Tank onTyped={setTyped} seen={seen.data} typed={typed} />
            </>
          ) : null}
        </Loaded>
      ) : null}
    </FormSheet>
  );
};

/**
 * Milking written directly (the Owner, 2026-12-06): a Pen's morning or evening without the Playbook — each cow that
 * stood there in milk, and the tank. The Owner's and the Manager's.
 */
export const DirectMilking = () => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} type="button" variant="outline">
        <Milk aria-hidden data-icon="inline-start" />
        {t("direct.milk.write")}
      </Button>
      <DirectMilkingSheet onOpenChange={setOpen} open={open} />
    </>
  );
};
