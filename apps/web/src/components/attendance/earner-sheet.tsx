import { farmDayOf, monthBefore } from "@OpenFarm/domain";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { SideField } from "@/components/money/side-field";
import type { SideChoice } from "@/components/money/side-field";
import { FormField, FormSheet, NativeSelect } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

export type Earner = Awaited<
  ReturnType<typeof orpc.attendance.people.call>
>[number];

/** From when a changed wage by the month is paid: this month, last month, or always, the old one having been wrong. */
type RateFrom = "this" | "last" | "always";

const monthSaid = (from: RateFrom): string | null => {
  const thisMonth = farmDayOf(new Date()).slice(0, 7);
  if (from === "always") {
    return null;
  }
  return from === "this" ? thisMonth : monthBefore(thisMonth);
};

/** What the form starts with. */
const typedOf = (earner: Earner | undefined) => ({
  name: earner?.name ?? "",
  phone: "",
  work: earner?.work ?? "",
  side: (earner?.side ?? "") as SideChoice,
  paidBy: earner?.paidBy ?? ("month" as const),
  rate: earner ? String(earner.rateMoney) : "",
  daysOff: String(earner?.paidDaysOff ?? ""),
  startedOn: earner?.startedOn ?? farmDayOf(new Date()),
  leftOn: earner?.leftOn ?? "",
  /** Which month a changed wage is paid from. */
  rateFrom: "this" as RateFrom,
});

type Typed = ReturnType<typeof typedOf>;

const termsSent = (typed: Typed) => ({
  work: typed.work.trim() || null,
  side: typed.side || null,
  paidBy: typed.paidBy,
  rateMoney: Number(typed.rate),
  paidDaysOff:
    typed.paidBy === "month" && typed.daysOff.trim() !== ""
      ? Number(typed.daysOff)
      : null,
  startedOn: typed.startedOn,
});

/** Somebody the farm pays put on the list, or what was agreed with them put right. */
export const EarnerSheet = ({
  earner,
  onClose,
}: {
  earner?: Earner;
  onClose: () => void;
}) => {
  const { t } = useLanguage();
  const refused = useRefused();
  const [typed, setTyped] = useState(() => typedOf(earner));
  const set = (patch: Partial<Typed>) =>
    setTyped((now) => ({ ...now, ...patch }));
  const known = useQuery({
    ...orpc.money.wagePeople.queryOptions(),
    enabled: earner === undefined,
  });
  const saved = () => {
    toast.success(t("attendance.personSaved"));
    onClose();
  };
  const add = useMutation(
    orpc.attendance.add.mutationOptions({ onError: refused, onSuccess: saved })
  );
  const change = useMutation(
    orpc.attendance.change.mutationOptions({
      onError: refused,
      onSuccess: saved,
    })
  );
  const monthly = typed.paidBy === "month";
  const wageChanged =
    monthly &&
    earner?.paidBy === "month" &&
    Number(typed.rate) !== earner.rateMoney;
  return (
    <FormSheet
      description={t("attendance.personHint")}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      onSubmit={() =>
        earner
          ? change.mutate({
              id: earner.id,
              ...termsSent(typed),
              leftOn: typed.leftOn || null,
              rateFromMonth: wageChanged ? monthSaid(typed.rateFrom) : null,
            })
          : add.mutate({
              people: [
                {
                  name: typed.name.trim(),
                  phone: typed.phone.trim() || undefined,
                  ...termsSent(typed),
                },
              ],
            })
      }
      open
      pending={add.isPending || change.isPending}
      ready={
        typed.name.trim() !== "" &&
        Number(typed.rate) > 0 &&
        typed.startedOn !== ""
      }
      submitLabel={t(earner ? "attendance.saveIt" : "attendance.addPerson")}
      title={earner ? earner.name : t("attendance.addPerson")}
    >
      {earner ? null : (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="earner-name" label={t("attendance.name")}>
            <Input
              autoComplete="off"
              id="earner-name"
              list="earner-names"
              maxLength={120}
              onChange={(event) => set({ name: event.target.value })}
              required
              value={typed.name}
            />
            <datalist id="earner-names">
              {(known.data ?? []).map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </datalist>
          </FormField>
          <FormField id="earner-phone" label={t("attendance.phone")}>
            <Input
              autoComplete="off"
              id="earner-phone"
              inputMode="tel"
              maxLength={20}
              onChange={(event) => set({ phone: event.target.value })}
              value={typed.phone}
            />
          </FormField>
        </div>
      )}
      <FormField id="earner-work" label={t("attendance.work")}>
        <Input
          autoComplete="off"
          id="earner-work"
          maxLength={120}
          onChange={(event) => set({ work: event.target.value })}
          placeholder={t("attendance.workLike")}
          value={typed.work}
        />
      </FormField>
      <SideField
        id="earner-side"
        onChange={(side) => set({ side })}
        value={typed.side}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="earner-paid-by" label={t("attendance.paidBy")}>
          <NativeSelect
            id="earner-paid-by"
            onChange={(event) =>
              set({ paidBy: event.target.value === "day" ? "day" : "month" })
            }
            value={typed.paidBy}
          >
            <option value="month">{t("attendance.byMonth")}</option>
            <option value="day">{t("attendance.byDay")}</option>
          </NativeSelect>
        </FormField>
        <FormField
          id="earner-rate"
          label={t(monthly ? "attendance.monthRate" : "attendance.dayRate")}
        >
          <Input
            id="earner-rate"
            inputMode="decimal"
            min={0}
            onChange={(event) => set({ rate: event.target.value })}
            required
            step="0.01"
            type="number"
            value={typed.rate}
          />
        </FormField>
      </div>
      {wageChanged ? (
        <FormField
          hint={t("attendance.rateFromHint")}
          id="earner-rate-from"
          label={t("attendance.rateFrom")}
        >
          <NativeSelect
            id="earner-rate-from"
            onChange={(event) =>
              set({ rateFrom: event.target.value as RateFrom })
            }
            value={typed.rateFrom}
          >
            <option value="this">{t("attendance.rateFromThis")}</option>
            <option value="last">{t("attendance.rateFromLast")}</option>
            <option value="always">{t("attendance.rateFromAlways")}</option>
          </NativeSelect>
        </FormField>
      ) : null}
      {monthly ? (
        <FormField
          hint={t("attendance.daysOffHint")}
          id="earner-days-off"
          label={t("attendance.daysOff")}
        >
          <Input
            id="earner-days-off"
            inputMode="numeric"
            max={31}
            min={0}
            onChange={(event) => set({ daysOff: event.target.value })}
            step="1"
            type="number"
            value={typed.daysOff}
          />
        </FormField>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="earner-started" label={t("attendance.startedOn")}>
          <Input
            id="earner-started"
            onChange={(event) => set({ startedOn: event.target.value })}
            required
            type="date"
            value={typed.startedOn}
          />
        </FormField>
        {earner ? (
          <FormField
            hint={t("attendance.leftHint")}
            id="earner-left"
            label={t("attendance.leftOn")}
          >
            <Input
              id="earner-left"
              min={typed.startedOn}
              onChange={(event) => set({ leftOn: event.target.value })}
              type="date"
              value={typed.leftOn}
            />
          </FormField>
        ) : null}
      </div>
    </FormSheet>
  );
};
