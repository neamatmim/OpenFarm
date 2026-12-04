import type { PaymentMethod } from "@OpenFarm/domain";
import { farmDayOf } from "@OpenFarm/domain";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

import { HowPaid } from "@/components/how-paid";
import { FormField, FormSheet } from "@/components/page-kit";
import { accountSent, NO_ACCOUNT } from "@/components/payment-method";
import { useLanguage } from "@/i18n/language-provider";
import { useRefused } from "@/lib/refused";
import { useSaveKey } from "@/lib/save-key";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

export type Semen = Awaited<ReturnType<typeof orpc.semen.list.call>>[number];

/** A Semen put on the list, or put right: the number on its straws, what it is, and how few is too few. */
export const SemenSheet = ({
  semen,
  onClose,
}: {
  semen?: Semen;
  onClose: () => void;
}) => {
  const { t } = useLanguage();
  const refused = useRefused();
  const [code, setCode] = useState(semen?.code ?? "");
  const [about, setAbout] = useState(semen?.about ?? "");
  const [least, setLeast] = useState(String(semen?.keepAtLeast ?? ""));
  const saved = () => {
    toast.success(t("semen.saved"));
    onClose();
  };
  const add = useMutation(
    orpc.semen.add.mutationOptions({ onError: refused, onSuccess: saved })
  );
  const change = useMutation(
    orpc.semen.change.mutationOptions({ onError: refused, onSuccess: saved })
  );
  const said = {
    code: code.trim(),
    about: about.trim() || null,
    keepAtLeast: least.trim() === "" ? null : Number(least),
  };
  return (
    <FormSheet
      description={t("semen.sheetHint")}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      onSubmit={() =>
        semen ? change.mutate({ id: semen.id, ...said }) : add.mutate(said)
      }
      open
      pending={add.isPending || change.isPending}
      ready={said.code !== ""}
      submitLabel={t("semen.save")}
      title={t(semen ? "semen.edit" : "semen.add")}
    >
      <FormField
        hint={t("semen.codeHint")}
        id="semen-code"
        label={t("semen.code")}
      >
        <Input
          autoComplete="off"
          id="semen-code"
          maxLength={60}
          onChange={(event) => setCode(event.target.value)}
          required
          value={code}
        />
      </FormField>
      <FormField id="semen-about" label={t("semen.about")}>
        <Input
          autoComplete="off"
          id="semen-about"
          maxLength={200}
          onChange={(event) => setAbout(event.target.value)}
          placeholder={t("semen.aboutLike")}
          value={about}
        />
      </FormField>
      <FormField
        hint={t("semen.leastHint")}
        id="semen-least"
        label={t("semen.least")}
      >
        <Input
          id="semen-least"
          inputMode="numeric"
          min={0}
          onChange={(event) => setLeast(event.target.value)}
          step="1"
          type="number"
          value={least}
        />
      </FormField>
    </FormSheet>
  );
};

export type StrawAct = "bought" | "lost" | "counted";

const ACT_WORDS = {
  bought: { title: "semen.bought", straws: "semen.howMany" },
  lost: { title: "semen.lost", straws: "semen.howMany" },
  counted: { title: "semen.counted", straws: "semen.howManyThere" },
} as const;

/** Straws that came, were lost, or were counted. What came may be paid for there and then, and that is money out. */
export const StrawsSheet = ({
  act,
  semen,
  onClose,
}: {
  act: StrawAct;
  semen: Semen;
  onClose: () => void;
}) => {
  const { t } = useLanguage();
  const once = useSaveKey();
  const today = farmDayOf(new Date());
  const [straws, setStraws] = useState("");
  const [movedOn, setMovedOn] = useState(today);
  const [note, setNote] = useState("");
  const [price, setPrice] = useState("");
  const [seller, setSeller] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [account, setAccount] = useState(NO_ACCOUNT);
  const [heldBy, setHeldBy] = useState("");
  const move = useMutation(
    orpc.semen.move.mutationOptions({
      onError: once.refused,
      onSuccess: () => {
        once.saved();
        toast.success(t("semen.saved"));
        onClose();
      },
    })
  );
  const isPaid = act === "bought" && Number(price) > 0;
  const many = straws.trim() === "" ? Number.NaN : Number(straws);
  return (
    <FormSheet
      description={`${semen.code}${semen.about ? ` · ${semen.about}` : ""}`}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      onSubmit={() =>
        move.mutate({
          key: once.key,
          semenId: semen.id,
          kind: act,
          straws: many,
          movedOn,
          note: note.trim() || undefined,
          ...(isPaid
            ? {
                paid: {
                  seller: { name: seller.trim() },
                  priceMoney: Number(price),
                  paymentMethod: method,
                  ...accountSent(method, account),
                  ...(method === "cash" && heldBy ? { heldBy } : {}),
                },
              }
            : {}),
        })
      }
      open
      pending={move.isPending}
      ready={
        Number.isInteger(many) &&
        (act === "counted" ? many >= 0 : many >= 1) &&
        (!isPaid || seller.trim() !== "")
      }
      submitLabel={t("semen.save")}
      title={t(ACT_WORDS[act].title)}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="straws-many" label={t(ACT_WORDS[act].straws)}>
          <Input
            id="straws-many"
            inputMode="numeric"
            min={act === "counted" ? 0 : 1}
            onChange={(event) => setStraws(event.target.value)}
            required
            step="1"
            type="number"
            value={straws}
          />
        </FormField>
        <FormField id="straws-day" label={t("semen.day")}>
          <Input
            id="straws-day"
            max={today}
            onChange={(event) => setMovedOn(event.target.value)}
            required
            type="date"
            value={movedOn}
          />
        </FormField>
      </div>
      {act === "bought" ? (
        <FormField
          hint={t("semen.priceHint")}
          id="straws-price"
          label={t("semen.price")}
        >
          <Input
            id="straws-price"
            inputMode="decimal"
            min={0}
            onChange={(event) => setPrice(event.target.value)}
            step="0.01"
            type="number"
            value={price}
          />
        </FormField>
      ) : null}
      {isPaid ? (
        <>
          <FormField id="straws-seller" label={t("semen.seller")}>
            <Input
              autoComplete="off"
              id="straws-seller"
              maxLength={120}
              onChange={(event) => setSeller(event.target.value)}
              required
              value={seller}
            />
          </FormField>
          <HowPaid
            account={account}
            direction="out"
            heldBy={heldBy}
            id="straws"
            onAccount={setAccount}
            onHeldBy={setHeldBy}
            onMethod={setMethod}
            paymentMethod={method}
          />
        </>
      ) : null}
      <FormField id="straws-note" label={t("held.note")}>
        <Input
          id="straws-note"
          maxLength={300}
          onChange={(event) => setNote(event.target.value)}
          value={note}
        />
      </FormField>
    </FormSheet>
  );
};
