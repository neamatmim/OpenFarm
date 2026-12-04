import type { ReceivableKind, PaymentMethod } from "@OpenFarm/domain";
import { farmDayOf } from "@OpenFarm/domain";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

import { OwedForField } from "@/components/money/owed-for-field";
import { FormField, FormSheet } from "@/components/page-kit";
import type { AccountTyped } from "@/components/payment-method";
import {
  accountSent,
  NO_ACCOUNT,
  PaymentMethodField,
} from "@/components/payment-method";
import { WhoseHandField } from "@/components/whose-hand";
import { useLanguage } from "@/i18n/language-provider";
import { owedForOf, owedForValue } from "@/lib/owed-for";
import { useSaveKey } from "@/lib/save-key";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

/** Who is paying and for what, when the sheet is opened from his row. */
export interface PaymentFor {
  buyer: string;
  kind: ReceivableKind;
  /** What else it is, where it is neither cattle nor milk. */
  categoryId: string | null;
}

/**
 * A buyer paying towards his Receivable: how much, for his cattle or his milk, the day it came and how. It clears his oldest
 * Receivable first; more than he owes is taken only with a note saying why.
 */
export const ReceivablePaymentSheet = ({
  paying,
  onClose,
}: {
  paying: PaymentFor | null;
  onClose: () => void;
}) => {
  const { t } = useLanguage();
  const once = useSaveKey();
  const [paidFor, setPaidFor] = useState(() =>
    owedForValue(paying?.kind ?? "cattle", paying?.categoryId ?? null)
  );
  const [amount, setAmount] = useState("");
  const [paidOn, setPaidOn] = useState(() => farmDayOf(new Date()));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [account, setAccount] = useState<AccountTyped>(NO_ACCOUNT);
  const [heldBy, setHeldBy] = useState("");
  const [note, setNote] = useState("");
  const pay = useMutation(
    orpc.receivables.pay.mutationOptions({
      onSuccess: () => {
        once.saved();
        toast.success(t("receivable.recorded"));
        setAmount("");
        setNote("");
        onClose();
      },
      onError: once.refused,
    })
  );
  const figure = Number(amount);
  const ready = paying !== null && amount.trim() !== "" && figure > 0;
  return (
    <FormSheet
      description={t("receivable.paymentDescription")}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      onSubmit={() => {
        if (paying) {
          pay.mutate({
            key: once.key,
            buyer: paying.buyer,
            ...owedForOf(paidFor),
            amountMoney: figure,
            paidOn,
            paymentMethod,
            ...accountSent(paymentMethod, account),
            ...(paymentMethod === "cash" && heldBy ? { heldBy } : {}),
            note: note.trim() || undefined,
          });
        }
      }}
      open={paying !== null}
      pending={pay.isPending}
      ready={ready}
      submitLabel={t("receivable.record")}
      title={t("receivable.paymentTitle")}
    >
      <FormField id="receivable-buyer" label={t("receivable.buyer")}>
        <Input disabled id="receivable-buyer" value={paying?.buyer ?? ""} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <OwedForField
          id="receivable-kind"
          onChange={setPaidFor}
          value={paidFor}
        />
        <FormField id="receivable-amount" label={t("receivable.amount")}>
          <Input
            autoComplete="off"
            id="receivable-amount"
            inputMode="numeric"
            min={0}
            onChange={(event) => setAmount(event.target.value)}
            required
            type="number"
            value={amount}
          />
        </FormField>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="receivable-paid-on" label={t("receivable.paidOn")}>
          <Input
            id="receivable-paid-on"
            onChange={(event) => setPaidOn(event.target.value)}
            required
            type="date"
            value={paidOn}
          />
        </FormField>
        <PaymentMethodField
          account={{ typed: account, onChange: setAccount }}
          id="receivable-paid-by"
          onChange={setPaymentMethod}
          value={paymentMethod}
        />
        {paymentMethod === "cash" ? (
          <WhoseHandField
            id="receivable-whose-hand"
            onChange={setHeldBy}
            value={heldBy}
          />
        ) : null}
      </div>
      <FormField
        hint={t("receivable.noteHint")}
        id="receivable-note"
        label={t("receivable.note")}
      >
        <Input
          autoComplete="off"
          id="receivable-note"
          maxLength={300}
          onChange={(event) => setNote(event.target.value)}
          value={note}
        />
      </FormField>
    </FormSheet>
  );
};
