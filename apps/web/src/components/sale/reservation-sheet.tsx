import type { PaymentMethod } from "@OpenFarm/domain";
import { agreedMoney, farmDayOf } from "@OpenFarm/domain";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useState } from "react";

import { HowPaid } from "@/components/how-paid";
import {
  FormField,
  FormSheet,
  NativeSelect,
  WorkedOut,
} from "@/components/page-kit";
import type { AccountTyped } from "@/components/payment-method";
import { accountSent, NO_ACCOUNT } from "@/components/payment-method";
import type { Reservation } from "@/components/sale/herd-options";
import {
  promisedNow,
  useHerdOptions,
  useKg,
} from "@/components/sale/herd-options";
import type { BuyerTyped } from "@/components/sale/sheet-parts";
import {
  BuyerFields,
  NO_BUYER,
  SheetPart,
  buyerSent,
} from "@/components/sale/sheet-parts";
import { SearchableMultiPicker } from "@/components/searchable-picker";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { useRefused } from "@/lib/refused";
import { useSaveKey } from "@/lib/save-key";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

/** One animal as the form promises her: at a price for her, or a rate a kilo. */
interface LineTyped {
  tagNumber: string;
  by: "head" | "kg";
  amount: string;
}

const lineSent = (line: LineTyped) => ({
  tagNumber: line.tagNumber,
  priceMoney: line.by === "head" ? Number(line.amount) : null,
  perKgMoney: line.by === "kg" ? Number(line.amount) : null,
});

const linesOf = (reservation: Reservation | undefined): LineTyped[] =>
  (reservation?.animals ?? [])
    .filter((one) => one.promised)
    .map((one) => ({
      tagNumber: one.tagNumber,
      by: one.perKgMoney === null ? "head" : "kg",
      amount: String(one.priceMoney ?? one.perKgMoney ?? ""),
    }));

/** What they come to together: said only where each has a price, since one by the kilo comes to what she weighs that day. */
const totalOf = (lines: readonly LineTyped[]): number =>
  lines.every((one) => one.by === "head")
    ? lines.reduce((sum, one) => sum + Number(one.amount), 0)
    : 0;

/** One animal's line: what was agreed for her, what that comes to at her last weight, and the way to take her off. */
const PromisedLine = ({
  line,
  onEdit,
  onTakeOff,
}: {
  line: LineTyped;
  onEdit: (patch: Partial<LineTyped>) => void;
  onTakeOff: () => void;
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const asKg = useKg();
  const last = useQuery(
    orpc.sales.lastWeighed.queryOptions({
      input: { tagNumber: line.tagNumber },
    })
  );
  const kg = last.data?.kg ?? null;
  const comesTo =
    line.by === "kg" && Number(line.amount) > 0
      ? agreedMoney({ priceMoney: null, perKgMoney: Number(line.amount) }, kg)
      : null;
  const id = `reserve-${line.tagNumber}`;
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex flex-wrap items-baseline gap-2">
          <span className="font-mono font-medium">{line.tagNumber}</span>
          {kg === null ? null : (
            <span className="text-muted-foreground text-sm">
              {t("reserve.lastWeight", { kg: asKg(kg) })}
            </span>
          )}
        </span>
        <Button
          aria-label={t("reserve.takeOff", { tag: line.tagNumber })}
          onClick={onTakeOff}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <X aria-hidden />
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id={`${id}-by`} label={t("reserve.howPriced")}>
          <NativeSelect
            id={`${id}-by`}
            onChange={(event) =>
              onEdit({ by: event.target.value === "kg" ? "kg" : "head" })
            }
            value={line.by}
          >
            <option value="head">{t("reserve.byHead")}</option>
            <option value="kg">{t("reserve.byKg")}</option>
          </NativeSelect>
        </FormField>
        <FormField
          id={`${id}-amount`}
          label={t(line.by === "kg" ? "reserve.perKg" : "reserve.price")}
        >
          <Input
            id={`${id}-amount`}
            inputMode="decimal"
            min={0}
            onChange={(event) => onEdit({ amount: event.target.value })}
            required
            step="0.01"
            type="number"
            value={line.amount}
          />
        </FormField>
      </div>
      {comesTo === null ? null : (
        <WorkedOut>
          {t("reserve.comesTo", { amount: asMoney(comesTo) })}
        </WorkedOut>
      )}
    </div>
  );
};

/** What he paid ahead, as it is typed: nothing sent where nothing was. */
interface EarnestTyped {
  amount: string;
  method: PaymentMethod;
  account: AccountTyped;
  heldBy: string;
}

const NO_EARNEST: EarnestTyped = {
  amount: "",
  method: "cash",
  account: NO_ACCOUNT,
  heldBy: "",
};

const earnestSent = (typed: EarnestTyped) =>
  Number(typed.amount) > 0
    ? {
        earnest: {
          amountMoney: Number(typed.amount),
          paymentMethod: typed.method,
          ...accountSent(typed.method, typed.account),
          ...(typed.method === "cash" && typed.heldBy
            ? { heldBy: typed.heldBy }
            : {}),
        },
      }
    : {};

/** What he paid ahead as he chose them, and how. */
const EarnestPart = ({
  typed,
  onEdit,
}: {
  typed: EarnestTyped;
  onEdit: (patch: Partial<EarnestTyped>) => void;
}) => {
  const { t } = useLanguage();
  return (
    <SheetPart title={t("reserve.earnest")}>
      <FormField
        hint={t("reserve.earnestHint")}
        id="reserve-earnest"
        label={t("reserve.earnestAmount")}
      >
        <Input
          id="reserve-earnest"
          inputMode="decimal"
          min={0}
          onChange={(event) => onEdit({ amount: event.target.value })}
          step="0.01"
          type="number"
          value={typed.amount}
        />
      </FormField>
      {Number(typed.amount) > 0 ? (
        <HowPaid
          account={typed.account}
          heldBy={typed.heldBy}
          id="reserve-earnest"
          onAccount={(account) => onEdit({ account })}
          onHeldBy={(heldBy) => onEdit({ heldBy })}
          onMethod={(method) => onEdit({ method })}
          paymentMethod={typed.method}
        />
      ) : null}
    </SheetPart>
  );
};

/** Promises animals to a buyer, with what he paid ahead — or puts right which, for how much and by when. */
export const ReservationSheet = ({
  reservation,
  reservations,
  onClose,
}: {
  reservation?: Reservation;
  reservations: readonly Reservation[];
  onClose: () => void;
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const refused = useRefused();
  const once = useSaveKey();
  const today = farmDayOf(new Date());
  const [buyer, setBuyer] = useState<BuyerTyped>(NO_BUYER);
  const [lines, setLines] = useState(() => linesOf(reservation));
  const [reservedOn, setReservedOn] = useState(today);
  const [handOverOn, setHandOverOn] = useState(reservation?.handOverOn ?? "");
  const [note, setNote] = useState(reservation?.note ?? "");
  const [earnest, setEarnest] = useState(NO_EARNEST);
  const saved = () => {
    toast.success(t("reserve.saved"));
    onClose();
  };
  const create = useMutation(
    orpc.reservations.create.mutationOptions({
      onError: once.refused,
      onSuccess: () => {
        once.saved();
        saved();
      },
    })
  );
  const change = useMutation(
    orpc.reservations.change.mutationOptions({
      onError: refused,
      onSuccess: saved,
    })
  );
  // Promised to somebody already, she is nobody else's; those on this one may be taken off and put back.
  const elsewhere = new Set(
    [...promisedNow(reservations)]
      .filter(([, its]) => its.id !== reservation?.id)
      .map(([tag]) => tag)
  );
  const herd = useHerdOptions(elsewhere);
  const total = totalOf(lines);
  const edit = (tagNumber: string, patch: Partial<LineTyped>) =>
    setLines((all) =>
      all.map((one) =>
        one.tagNumber === tagNumber ? { ...one, ...patch } : one
      )
    );
  const priced = lines.every((one) => Number(one.amount) > 0);
  const said = {
    handOverOn: handOverOn || null,
    note: note.trim() || null,
    animals: lines.map(lineSent),
  };
  return (
    <FormSheet
      description={t("reserve.sheetHint")}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      onSubmit={() =>
        reservation
          ? change.mutate({ id: reservation.id, ...said })
          : create.mutate({
              key: once.key,
              buyer: buyerSent(buyer),
              reservedOn,
              ...said,
              ...earnestSent(earnest),
            })
      }
      open
      pending={create.isPending || change.isPending}
      ready={
        lines.length > 0 &&
        priced &&
        (reservation !== undefined || buyer.buyerName.trim() !== "")
      }
      submitLabel={t(reservation ? "reserve.saveIt" : "reserve.take")}
      title={
        reservation
          ? t("reserve.editOf", { name: reservation.buyer.name })
          : t("reserve.take")
      }
      wide
    >
      {reservation ? null : (
        <SheetPart title={t("sale.groupBuyer")}>
          <BuyerFields
            idPrefix="reserve"
            onEdit={(patch) => setBuyer((now) => ({ ...now, ...patch }))}
            typed={buyer}
          />
        </SheetPart>
      )}
      <SheetPart title={t("reserve.animals")}>
        <SearchableMultiPicker
          empty={t("sale.noneToSell")}
          id="reserve-animals"
          loading={herd.loading}
          ofTags
          onChange={(tags) =>
            setLines((all) =>
              tags.map(
                (tagNumber) =>
                  all.find((one) => one.tagNumber === tagNumber) ?? {
                    tagNumber,
                    // Agreed the same way as the one before her: a farm sells by the head or by the kilo.
                    by: all.at(-1)?.by ?? "head",
                    amount:
                      all.at(-1)?.by === "kg" ? (all.at(-1)?.amount ?? "") : "",
                  }
              )
            )
          }
          options={herd.options}
          placeholder={t("picker.findAnimal")}
          values={lines.map((one) => one.tagNumber)}
        />
        {lines.map((line) => (
          <PromisedLine
            key={line.tagNumber}
            line={line}
            onEdit={(patch) => edit(line.tagNumber, patch)}
            onTakeOff={() =>
              setLines((all) =>
                all.filter((one) => one.tagNumber !== line.tagNumber)
              )
            }
          />
        ))}
        {total > 0 && lines.length > 1 ? (
          <WorkedOut>
            {t("reserve.total", { amount: asMoney(total) })}
          </WorkedOut>
        ) : null}
      </SheetPart>
      <SheetPart title={t("reserve.when")}>
        <div className="grid gap-4 sm:grid-cols-2">
          {reservation ? null : (
            <FormField id="reserve-on" label={t("reserve.reservedOn")}>
              <Input
                id="reserve-on"
                max={today}
                onChange={(event) => setReservedOn(event.target.value)}
                required
                type="date"
                value={reservedOn}
              />
            </FormField>
          )}
          <FormField
            hint={t("reserve.handOverHint")}
            id="reserve-hand-over"
            label={t("reserve.handOverOn")}
          >
            <Input
              id="reserve-hand-over"
              min={reservation?.reservedOn ?? reservedOn}
              onChange={(event) => setHandOverOn(event.target.value)}
              type="date"
              value={handOverOn}
            />
          </FormField>
        </div>
        <FormField id="reserve-note" label={t("held.note")}>
          <Input
            id="reserve-note"
            maxLength={300}
            onChange={(event) => setNote(event.target.value)}
            value={note}
          />
        </FormField>
      </SheetPart>
      {reservation ? null : (
        <EarnestPart
          onEdit={(patch) => setEarnest((now) => ({ ...now, ...patch }))}
          typed={earnest}
        />
      )}
    </FormSheet>
  );
};
