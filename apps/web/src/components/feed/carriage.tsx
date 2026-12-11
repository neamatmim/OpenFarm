import type { PaymentMethod } from "@OpenFarm/domain";
import {
  carriageShares,
  farmDayOf,
  feedUnitEach,
  feedUnitWord,
  sameName,
} from "@OpenFarm/domain";
import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Checkbox } from "@OpenFarm/ui/components/checkbox";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation } from "@tanstack/react-query";
import { Truck } from "lucide-react";
import { useState } from "react";

import {
  CorrectionAnswer,
  CorrectionChoice,
  CorrectionDialog,
  useCorrecting,
} from "@/components/correction-dialog";
import { PersonPicker } from "@/components/counterparties/person-picker";
import { LookAlikeNotice } from "@/components/money/money-person";
import { FormField, FormSheet } from "@/components/page-kit";
import type { AccountTyped } from "@/components/payment-method";
import {
  NO_ACCOUNT,
  PaymentMethodField,
  accountSent,
} from "@/components/payment-method";
import { useLanguage } from "@/i18n/language-provider";
import { amount, day, voiding } from "@/lib/correcting";
import { useMoney } from "@/lib/money";
import { namesIn } from "@/lib/names-in";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

import type { Arrival } from "./feed-types";

/** What bringing feed here cost, as a form holds it while it is typed: how much, what for, who was paid and how. */
export interface CarriageDraft {
  amount: string;
  note: string;
  paidTo: string;
  /** The man chosen from the farm's people, while the box still says his name. */
  paidToId: string;
  paymentMethod: PaymentMethod;
  account: AccountTyped;
}

export const NO_CARRIAGE: CarriageDraft = {
  amount: "",
  note: "",
  paidTo: "",
  paidToId: "",
  paymentMethod: "cash",
  account: NO_ACCOUNT,
};

/** Whether a carriage typed says what the farm needs of it: a sum above nothing, and who was paid. */
export const carriageReady = (draft: CarriageDraft): boolean =>
  Number(draft.amount) > 0 && draft.paidTo.trim() !== "";

/** A carriage typed, as the farm takes it. */
export const carriageSent = (draft: CarriageDraft) => ({
  amountMoney: Number(draft.amount),
  note: draft.note.trim() || undefined,
  paidTo: {
    name: draft.paidTo.trim(),
    ...(draft.paidToId ? { id: draft.paidToId } : {}),
  },
  paymentMethod: draft.paymentMethod,
  ...accountSent(draft.paymentMethod, draft.account),
});

/**
 * What bringing feed here cost (the Owner, 2026-12-11): the sum, what it was for, who was paid — chosen from the farm's
 * people or named afresh — and how. Paid to them, never added to the seller's bill.
 */
export const CarriageFields = ({
  idPrefix,
  draft,
  onChange,
}: {
  idPrefix: string;
  draft: CarriageDraft;
  onChange: (draft: CarriageDraft) => void;
}) => {
  const { t } = useLanguage();
  const set = <K extends keyof CarriageDraft>(
    key: K,
    value: CarriageDraft[K]
  ) => onChange({ ...draft, [key]: value });
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField id={`${idPrefix}-amount`} label={t("carriage.amount")}>
          <Input
            id={`${idPrefix}-amount`}
            inputMode="decimal"
            min={0}
            onChange={(event) => set("amount", event.target.value)}
            required
            step="0.01"
            type="number"
            value={draft.amount}
          />
        </FormField>
        <FormField id={`${idPrefix}-note`} label={t("carriage.note")}>
          <Input
            autoComplete="off"
            id={`${idPrefix}-note`}
            maxLength={200}
            onChange={(event) => set("note", event.target.value)}
            placeholder={t("carriage.notePlaceholder")}
            value={draft.note}
          />
        </FormField>
        <FormField id={`${idPrefix}-paid-to`} label={t("carriage.paidTo")}>
          <PersonPicker
            as="money"
            chosenId={draft.paidToId}
            id={`${idPrefix}-paid-to`}
            name={draft.paidTo}
            onChoose={(him) =>
              onChange({ ...draft, paidTo: him.name, paidToId: him.id })
            }
            // Typed over, the man chosen is let go: the name is what stands now.
            onType={(name) =>
              onChange({
                ...draft,
                paidTo: name,
                paidToId: sameName(name, draft.paidTo) ? draft.paidToId : "",
              })
            }
            required
          />
        </FormField>
      </div>
      <LookAlikeNotice name={draft.paidTo} />
      <div className="grid gap-4 sm:grid-cols-3">
        <PaymentMethodField
          account={{
            typed: draft.account,
            onChange: (account) => set("account", account),
          }}
          id={`${idPrefix}-paid-by`}
          onChange={(method) => set("paymentMethod", method)}
          row
          value={draft.paymentMethod}
        />
      </div>
    </div>
  );
};

/** On the lot's own form: whether bringing it cost anything paid to somebody else, and if so, what. */
export const CarriageOnTheLot = ({
  on,
  onToggle,
  draft,
  onChange,
  idPrefix = "receive-carriage",
}: {
  idPrefix?: string;
  on: boolean;
  onToggle: (on: boolean) => void;
  draft: CarriageDraft;
  onChange: (draft: CarriageDraft) => void;
}) => {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col gap-3 rounded-md border p-3">
      <label
        className="flex items-start gap-2 text-sm font-medium"
        htmlFor={`${idPrefix}-on`}
      >
        <Checkbox
          checked={on}
          className="mt-0.5"
          id={`${idPrefix}-on`}
          onCheckedChange={(checked) => onToggle(checked === true)}
        />
        <span className="flex flex-col gap-0.5">
          {t("carriage.toggle")}
          <span className="text-muted-foreground text-xs font-normal">
            {t("carriage.toggleHint")}
          </span>
        </span>
      </label>
      {on ? (
        <CarriageFields draft={draft} idPrefix={idPrefix} onChange={onChange} />
      ) : null}
    </div>
  );
};

/** A Feed Carriage put right, or taken away: how much, the day it was paid, what it was for. */
const CarriageCorrection = ({
  carriage,
}: {
  carriage: Arrival["carriages"][number];
}) => {
  const { t } = useLanguage();
  const correcting = useCorrecting({
    voided: voiding(),
    amountMoney: amount(carriage.amountMoney),
    paidOn: day(carriage.paidOn),
  });
  const correct = useMutation(orpc.stock.correctCarriage.mutationOptions({}));
  return (
    <CorrectionDialog
      onOpen={correcting.handleOpen}
      onSave={async (reason) => {
        await correct.mutateAsync({
          id: carriage.id,
          reason,
          changes: correcting.changes(),
        });
      }}
      ready={correcting.changed}
      title={t("carriage.correct")}
    >
      <CorrectionAnswer
        inputMode="decimal"
        label={t("carriage.amount")}
        onChange={(value) => correcting.set("amountMoney", value)}
        type="number"
        value={correcting.typed.amountMoney ?? ""}
      />
      <CorrectionAnswer
        label={t("carriage.paidOn")}
        onChange={(value) => correcting.set("paidOn", value)}
        type="date"
        value={correcting.typed.paidOn ?? ""}
      />
      <CorrectionChoice
        label={t("correct.voidWhy")}
        onChange={(value) => correcting.set("voided", value)}
        options={[{ value: "void", label: t("correct.voidIt") }]}
        unchosen={t("correct.keep")}
        value={correcting.typed.voided ?? ""}
      />
    </CorrectionDialog>
  );
};

/**
 * What bringing a lot here cost, under its price: each carriage's share of it and who was paid — the whole fare where
 * the lorry brought other lots too — and what a unit of it came to with them.
 */
export const CarriageLines = ({
  arrival,
  mayCorrect,
}: {
  arrival: Arrival;
  mayCorrect: boolean;
}) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  // A phone may hold a list from before carriages were said: nothing to say on it.
  const carriages = arrival.carriages ?? [];
  if (carriages.length === 0 || arrival.priceMoney === null) {
    return null;
  }
  const carried = carriages.reduce((sum, one) => sum + one.shareMoney, 0);
  const landed =
    arrival.quantity > 0
      ? (arrival.priceMoney + carried) / arrival.quantity
      : null;
  return (
    <div className="flex flex-col gap-0.5 text-xs">
      {carriages.map((one) => (
        // Wrapped, never wider than its lot: a phone's card is narrow, and the whole fare and its person are long.
        <span
          className="text-muted-foreground flex flex-wrap items-center gap-x-2"
          key={one.id}
        >
          <span>
            <Truck aria-hidden className="mr-1 inline size-3 align-[-1px]" />
            {t("carriage.line", {
              amount: asMoney(one.shareMoney),
              person: one.paidTo,
            })}
            {one.lots > 1
              ? ` (${t("carriage.shared", {
                  amount: asMoney(one.amountMoney),
                  count: formatNumber(one.lots, language),
                })})`
              : null}
          </span>
          {mayCorrect ? <CarriageCorrection carriage={one} /> : null}
        </span>
      ))}
      {landed === null ? null : (
        <span className="font-medium">
          {t("carriage.landed", {
            amount: formatNumber(Math.round(landed * 100) / 100, language),
            unit: feedUnitEach(arrival.unit, language),
          })}
        </span>
      )}
    </div>
  );
};

/** Feed bought, as a carriage is shared over it. */
type Bought = Pick<
  Arrival,
  | "id"
  | "kind"
  | "nameBn"
  | "nameEn"
  | "quantity"
  | "unit"
  | "receivedOn"
  | "priceMoney"
>;

/**
 * What one lorry cost to bring (the Owner, 2026-12-11), written after its feed came in: the feed it brought, picked
 * from what was bought on that day, and the fare shared over them by how much of each came.
 */
export const CarriageSheet = ({
  lot,
  bought,
  open,
  onOpenChange,
}: {
  /** The lot it was opened from: picked to begin with, and its day the day asked about. */
  lot: Bought;
  /** Feed bought the farm has listed, to pick the lorry's other lots from. */
  bought: readonly Bought[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const refused = useRefused();
  const theDay = farmDayOf(new Date(lot.receivedOn));
  const [draft, setDraft] = useState(NO_CARRIAGE);
  const [picked, setPicked] = useState<readonly string[]>([lot.id]);
  const [paidOn, setPaidOn] = useState(theDay);
  // One id per filling-in of the sheet: a second tap is the same carriage.
  const [entryId, setEntryId] = useState(() => crypto.randomUUID());
  const sameDay = bought.filter(
    (one) =>
      one.kind === "purchase" &&
      one.priceMoney !== null &&
      farmDayOf(new Date(one.receivedOn)) === theDay
  );
  const lots = sameDay.some((one) => one.id === lot.id)
    ? sameDay
    : [lot, ...sameDay];
  const chosen = lots.filter((one) => picked.includes(one.id));
  const shares = new Map(
    carriageShares(Number(draft.amount) || 0, chosen).map((one) => [
      one.id,
      one.shareMoney,
    ])
  );
  const carry = useMutation(
    orpc.stock.carry.mutationOptions({
      onSuccess: () => {
        toast.success(t("carriage.recorded"));
        setDraft(NO_CARRIAGE);
        setEntryId(crypto.randomUUID());
        onOpenChange(false);
      },
      onError: refused,
    })
  );
  const ready = carriageReady(draft) && chosen.length > 0;
  return (
    <FormSheet
      description={t("carriage.description")}
      onOpenChange={onOpenChange}
      onSubmit={() => {
        if (!ready) {
          return;
        }
        carry.mutate({
          id: entryId,
          lotIds: chosen.map((one) => one.id),
          paidOn,
          ...carriageSent(draft),
        });
      }}
      open={open}
      pending={carry.isPending}
      ready={ready}
      submitLabel={t("carriage.save")}
      title={t("carriage.title")}
      wide
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">
          {t("carriage.lots")}
        </legend>
        {lots.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            {t("carriage.noLots")}
          </p>
        ) : (
          lots.map((one) => {
            const id = `carriage-lot-${one.id}`;
            const share = shares.get(one.id);
            return (
              <label
                className="flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm"
                htmlFor={id}
                key={one.id}
              >
                <span className="flex items-center gap-2">
                  <Checkbox
                    checked={picked.includes(one.id)}
                    id={id}
                    onCheckedChange={(on) =>
                      setPicked((was) =>
                        on === true
                          ? [...was, one.id]
                          : was.filter((other) => other !== one.id)
                      )
                    }
                  />
                  <span className="font-medium">
                    {namesIn(one, language).shown}
                  </span>
                  <span className="text-muted-foreground tabular-nums">
                    {formatNumber(one.quantity, language)}{" "}
                    {feedUnitWord(one.unit, language)}
                  </span>
                </span>
                {share !== undefined && Number(draft.amount) > 0 ? (
                  <span className="text-muted-foreground tabular-nums">
                    {t("carriage.shareIs", { amount: asMoney(share) })}
                  </span>
                ) : null}
              </label>
            );
          })
        )}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField id="carriage-paid-on" label={t("carriage.paidOn")}>
          <Input
            id="carriage-paid-on"
            max={farmDayOf(new Date())}
            onChange={(event) => setPaidOn(event.target.value)}
            required
            type="date"
            value={paidOn}
          />
        </FormField>
      </div>
      <CarriageFields draft={draft} idPrefix="carriage" onChange={setDraft} />
    </FormSheet>
  );
};

/** The press that opens a lot's carriage sheet, on its row beside putting it right. */
export const AddCarriage = ({ onPress }: { onPress: () => void }) => {
  const { t } = useLanguage();
  return (
    <Button
      aria-label={t("carriage.add")}
      onClick={onPress}
      size="icon-sm"
      title={t("carriage.add")}
      type="button"
      variant="ghost"
    >
      <Truck aria-hidden />
    </Button>
  );
};
