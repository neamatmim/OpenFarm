import type { PaymentMethod } from "@OpenFarm/domain";
import { farmDayOf } from "@OpenFarm/domain";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

import { HowPaid } from "@/components/how-paid";
import { FormField, FormSheet } from "@/components/page-kit";
import { accountSent, NO_ACCOUNT } from "@/components/payment-method";
import type { Reservation } from "@/components/sale/herd-options";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { useRefused } from "@/lib/refused";
import { useSaveKey } from "@/lib/save-key";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

/** What the sheet is for: more earnest money, some given back, or the whole Reservation called off. */
export type EarnestAct = "taken" | "returned" | "calledOff";

const WORDS = {
  taken: { title: "reserve.takeMore", hint: "reserve.takeMoreHint" },
  returned: { title: "reserve.giveBack", hint: "reserve.giveBackHint" },
  calledOff: { title: "reserve.callOff", hint: "reserve.callOffHint" },
} as const;

/**
 * Earnest money as it comes and goes back after the Reservation was written, and the Reservation called off: with why, and
 * what the buyer is given back there and then. What is not given back is still his, and stays on the list.
 */
export const EarnestSheet = ({
  act,
  reservation,
  onClose,
}: {
  act: EarnestAct;
  reservation: Reservation;
  onClose: () => void;
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const refused = useRefused();
  const once = useSaveKey();
  const today = farmDayOf(new Date());
  const held = reservation.heldMoney;
  const [amount, setAmount] = useState(
    act === "taken" || held === 0 ? "" : String(held)
  );
  const [movedOn, setMovedOn] = useState(today);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [account, setAccount] = useState(NO_ACCOUNT);
  const [heldBy, setHeldBy] = useState("");
  const [why, setWhy] = useState("");
  const saved = () => {
    toast.success(t("reserve.saved"));
    onClose();
  };
  const move = useMutation(
    orpc.reservations.moveEarnest.mutationOptions({
      onError: once.refused,
      onSuccess: () => {
        once.saved();
        saved();
      },
    })
  );
  const callOff = useMutation(
    orpc.reservations.callOff.mutationOptions({
      onError: refused,
      onSuccess: saved,
    })
  );
  const money = Number(amount);
  const sum = {
    amountMoney: money,
    movedOn,
    paymentMethod: method,
    ...accountSent(method, account),
    ...(method === "cash" && heldBy ? { heldBy } : {}),
  };
  const asksMoney = act !== "calledOff" || held > 0;
  return (
    <FormSheet
      description={t(WORDS[act].hint)}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      onSubmit={() => {
        if (act === "calledOff") {
          callOff.mutate({
            id: reservation.id,
            reason: why.trim(),
            ...(money > 0 ? { returned: sum } : {}),
          });
          return;
        }
        move.mutate({
          key: once.key,
          reservationId: reservation.id,
          kind: act,
          ...sum,
          note: why.trim() || undefined,
        });
      }}
      open
      pending={move.isPending || callOff.isPending}
      ready={act === "calledOff" ? why.trim() !== "" && money >= 0 : money > 0}
      submitLabel={t(WORDS[act].title)}
      title={`${t(WORDS[act].title)} — ${reservation.buyer.name}`}
    >
      {act === "calledOff" ? (
        <FormField id="earnest-why" label={t("reserve.why")}>
          <Input
            id="earnest-why"
            maxLength={300}
            onChange={(event) => setWhy(event.target.value)}
            required
            value={why}
          />
        </FormField>
      ) : null}
      {asksMoney ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              hint={
                act === "taken"
                  ? undefined
                  : t("reserve.heldNow", { amount: asMoney(held) })
              }
              id="earnest-amount"
              label={t(
                act === "taken" ? "reserve.earnestAmount" : "reserve.givenBack"
              )}
            >
              <Input
                id="earnest-amount"
                inputMode="decimal"
                max={act === "taken" ? undefined : held}
                min={0}
                onChange={(event) => setAmount(event.target.value)}
                required={act !== "calledOff"}
                step="0.01"
                type="number"
                value={amount}
              />
            </FormField>
            <FormField id="earnest-day" label={t("reserve.movedOn")}>
              <Input
                id="earnest-day"
                max={today}
                onChange={(event) => setMovedOn(event.target.value)}
                required
                type="date"
                value={movedOn}
              />
            </FormField>
          </div>
          {money > 0 ? (
            <HowPaid
              account={account}
              heldBy={heldBy}
              id="earnest"
              onAccount={setAccount}
              onHeldBy={setHeldBy}
              onMethod={setMethod}
              paymentMethod={method}
            />
          ) : null}
        </>
      ) : null}
      {act === "calledOff" ? null : (
        <FormField id="earnest-why" label={t("held.note")}>
          <Input
            id="earnest-why"
            maxLength={300}
            onChange={(event) => setWhy(event.target.value)}
            value={why}
          />
        </FormField>
      )}
    </FormSheet>
  );
};
