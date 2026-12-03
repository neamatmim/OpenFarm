import { farmDayOf, startOfFarmDay } from "@OpenFarm/domain";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Landmark } from "lucide-react";
import { useState } from "react";

import { OutingField } from "@/components/money/outing-field";
import { FormField, FormSheet, NativeSelect } from "@/components/page-kit";
import { WhoseHandField } from "@/components/whose-hand";
import { useLanguage } from "@/i18n/language-provider";
import { useSaveKey } from "@/lib/save-key";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

/** The bank unnamed, as it is chosen while the farm has listed no bank account of its own. */
const BANK = "bank";

/**
 * Cash drawn out of one of the Farm's own accounts into a hand — the Owner's, or a Manager's going to the livestock
 * market with it — with its check or slip (the Owner, 2026-12-04): a Handover, earned and spent by nobody. Drawn for an
 * outing, it is that outing's Float, as cash handed over for it is.
 */
const DrawCashSheet = ({
  myId,
  open,
  onOpenChange,
}: {
  myId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t } = useLanguage();
  const once = useSaveKey();
  const today = farmDayOf(new Date());
  const accounts = useQuery(orpc.farmAccounts.list.queryOptions());
  const listed = (accounts.data ?? []).filter((one) => !one.retired);
  // The farm asks which bank account once it has one open to name.
  const plainBank = !listed.some((one) => one.kind === "bank");
  // A bank account before a mobile money number: a sum for the livestock market is a check more often than not.
  const drawn = [
    ...listed.filter((one) => one.kind === "bank"),
    ...listed.filter((one) => one.kind !== "bank"),
  ];
  const [chosen, setChosen] = useState("");
  const from = chosen || (drawn[0]?.id ?? BANK);
  const [heldBy, setHeldBy] = useState("");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [day, setDay] = useState(today);
  const [tripId, setTripId] = useState("");
  const [note, setNote] = useState("");
  const draw = useMutation(
    orpc.cash.handOver.mutationOptions({
      onSuccess: () => {
        once.saved();
        toast.success(t("cash.drawn"));
        onOpenChange(false);
      },
      onError: once.refused,
    })
  );
  return (
    <FormSheet
      description={t("cash.drawHint")}
      onOpenChange={onOpenChange}
      onSubmit={() =>
        draw.mutate({
          key: once.key,
          from: from === BANK ? { bank: true } : { farmAccountId: from },
          to: { userId: heldBy || myId },
          amountMoney: Number(amount),
          reference: reference.trim(),
          ...(note.trim() ? { note: note.trim() } : {}),
          ...(tripId ? { buyingTripId: tripId } : {}),
          // Today is now, as the farm writes it; an earlier day is that farm day's start.
          ...(day === today ? {} : { handedAt: startOfFarmDay(day) }),
        })
      }
      open={open}
      pending={draw.isPending}
      ready={
        accounts.isSuccess && Number(amount) > 0 && reference.trim() !== ""
      }
      submitLabel={t("common.save")}
      title={t("cash.draw")}
    >
      <FormField id="draw-from" label={t("cash.drawFrom")}>
        <NativeSelect
          id="draw-from"
          onChange={(event) => setChosen(event.target.value)}
          value={from}
        >
          {drawn.map((one) => (
            <option key={one.id} value={one.id}>
              {one.name} · {one.number.slice(-4)}
            </option>
          ))}
          {plainBank ? <option value={BANK}>{t("cash.bank")}</option> : null}
        </NativeSelect>
      </FormField>
      <WhoseHandField
        id="draw-hand"
        label={t("cash.drawInto")}
        onChange={setHeldBy}
        value={heldBy}
      />
      <OutingField
        id="draw-trip"
        onAmount={setAmount}
        onTrip={setTripId}
        tripId={tripId}
      />
      <FormField id="draw-amount" label={t("cash.amount")}>
        <Input
          id="draw-amount"
          inputMode="numeric"
          min={0}
          onChange={(event) => setAmount(event.target.value)}
          required
          type="number"
          value={amount}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="draw-slip" label={t("cash.drawSlip")}>
          <Input
            id="draw-slip"
            maxLength={80}
            onChange={(event) => setReference(event.target.value)}
            required
            value={reference}
          />
        </FormField>
        <FormField id="draw-day" label={t("cash.drawDay")}>
          <Input
            id="draw-day"
            max={today}
            onChange={(event) => setDay(event.target.value || today)}
            type="date"
            value={day}
          />
        </FormField>
      </div>
      <FormField id="draw-note" label={t("cash.note")}>
        <Input
          id="draw-note"
          maxLength={300}
          onChange={(event) => setNote(event.target.value)}
          value={note}
        />
      </FormField>
    </FormSheet>
  );
};

/** The way to it, the Owner's alone: the farm lets nobody else draw its cash. */
export const DrawCash = ({ myId }: { myId: string }) => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} type="button" variant="outline">
        <Landmark aria-hidden data-icon="inline-start" />
        {t("cash.draw")}
      </Button>
      {/* Mounted afresh each time, so one draw's sum is never the start of the next. */}
      <DrawCashSheet
        key={open ? "open" : "shut"}
        myId={myId}
        onOpenChange={setOpen}
        open={open}
      />
    </>
  );
};
