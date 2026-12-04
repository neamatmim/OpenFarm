import type { PaymentMethod } from "@OpenFarm/domain";
import { agreedMoney, metTogether, roundMoney } from "@OpenFarm/domain";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { HowPaid } from "@/components/how-paid";
import { Notice } from "@/components/page";
import { FormField, FormSheet, WorkedOut } from "@/components/page-kit";
import type { AccountTyped } from "@/components/payment-method";
import { accountSent, NO_ACCOUNT } from "@/components/payment-method";
import { ReceivableFields } from "@/components/receivable-fields";
import type { Reservation } from "@/components/sale/herd-options";
import {
  promisedNow,
  useHerdOptions,
  useKg,
} from "@/components/sale/herd-options";
import type { BuyerTyped, TransportTyped } from "@/components/sale/sheet-parts";
import {
  BuyerFields,
  NO_BUYER,
  SheetPart,
  TextField,
  TransportFields,
  buyerSent,
} from "@/components/sale/sheet-parts";
import { SearchableMultiPicker } from "@/components/searchable-picker";
import { useLanguage } from "@/i18n/language-provider";
import { fieldOfMoment, momentOfField } from "@/lib/farm-moment";
import { useMoney } from "@/lib/money";
import type { ReceivableTyped } from "@/lib/receivable";
import {
  NO_RECEIVABLE,
  receivableComplete,
  receivableSent,
  somethingPaid,
} from "@/lib/receivable";
import { useRefused } from "@/lib/refused";
import { useSaveKey } from "@/lib/save-key";
import { wordOf } from "@/lib/saying";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

/** Of several, which one the farm will not let go: said by her tag. */
const WHICH_ONE = { meat_withdrawal: "reserve.oneHeldByADose" } as const;

/** One animal going: her price — worked out from the day's weight where she was promised by the kilo, until it is typed. */
interface GoingTyped {
  tagNumber: string;
  weight: string;
  /** Typed over; nothing while the one agreed stands. */
  price: string | null;
}

type Promised = Reservation["animals"][number];

/** What she goes for as the line stands: what was typed, or else what was agreed at the weight typed. */
const priceOf = (line: GoingTyped, promised: Promised | undefined): number => {
  if (line.price !== null) {
    return Number(line.price);
  }
  return promised
    ? (agreedMoney(promised, Number(line.weight) || null) ?? 0)
    : 0;
};

const GoingLine = ({
  line,
  promised,
  onEdit,
}: {
  line: GoingTyped;
  promised: Promised | undefined;
  onEdit: (patch: Partial<GoingTyped>) => void;
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const asKg = useKg();
  const last = useQuery(
    orpc.sales.lastWeighed.queryOptions({
      input: { tagNumber: line.tagNumber },
    })
  );
  const price = priceOf(line, promised);
  const id = `together-${line.tagNumber}`;
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-3">
      <span className="flex flex-wrap items-baseline gap-2">
        <span className="font-mono font-medium">{line.tagNumber}</span>
        {promised?.perKgMoney ? (
          <span className="text-muted-foreground text-sm">
            {t("reserve.atPerKg", { amount: asMoney(promised.perKgMoney) })}
          </span>
        ) : null}
      </span>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          hint={
            last.data
              ? t("reserve.lastWeight", { kg: asKg(last.data.kg) })
              : undefined
          }
          id={`${id}-weight`}
          inputMode="decimal"
          label={t("sale.weight")}
          onChange={(weight) => onEdit({ weight })}
          required
          step="0.1"
          type="number"
          value={line.weight}
        />
        <TextField
          id={`${id}-price`}
          inputMode="numeric"
          label={t("sale.price")}
          onChange={(typed) => onEdit({ price: typed })}
          required
          type="number"
          value={line.price ?? (price > 0 ? String(price) : "")}
        />
      </div>
    </div>
  );
};

const going = (tagNumber: string): GoingTyped => ({
  tagNumber,
  weight: "",
  price: null,
});

/** How money changed hands, as the sheet holds it. */
interface PaidTyped {
  method: PaymentMethod;
  account: AccountTyped;
  heldBy: string;
}

const IN_CASH: PaidTyped = { method: "cash", account: NO_ACCOUNT, heldBy: "" };

const paidSent = (typed: PaidTyped) => ({
  paymentMethod: typed.method,
  ...accountSent(typed.method, typed.account),
  ...(typed.method === "cash" && typed.heldBy ? { heldBy: typed.heldBy } : {}),
});

const PaidHow = ({
  id,
  typed,
  onEdit,
}: {
  id: string;
  typed: PaidTyped;
  onEdit: (patch: Partial<PaidTyped>) => void;
}) => (
  <HowPaid
    account={typed.account}
    heldBy={typed.heldBy}
    id={id}
    onAccount={(account) => onEdit({ account })}
    onHeldBy={(heldBy) => onEdit({ heldBy })}
    onMethod={(method) => onEdit({ method })}
    paymentMethod={typed.method}
  />
);

/** What the animals come to, what of it was paid ahead, and what is left to pay. */
const sumsOf = (
  animals: readonly { tagNumber: string; priceMoney: number }[],
  promised: ReadonlyMap<string, Promised>,
  heldMoney: number,
  /** What to take of it, typed over; nothing for all that is held, or all they come to. */
  earnestTyped: string | null
) => {
  const total = roundMoney(
    animals.reduce((sum, one) => sum + one.priceMoney, 0)
  );
  const ofThePromised = animals
    .filter((one) => promised.has(one.tagNumber))
    .reduce((sum, one) => sum + one.priceMoney, 0);
  const most = Math.min(heldMoney, roundMoney(ofThePromised));
  const earnest = earnestTyped === null ? most : Number(earnestTyped);
  const met = metTogether(
    animals.map((one) => ({
      priceMoney: one.priceMoney,
      isAVentures: promised.get(one.tagNumber)?.isAVentures ?? false,
      isReserved: promised.has(one.tagNumber),
    })),
    { earnestMoney: earnest }
  );
  return {
    total,
    most,
    earnest,
    toPay: roundMoney(total - earnest),
    /** Whether any of what the farm holds is put towards a Venture's animal: it is handed on to her account. */
    meetsAVentures:
      !("refusal" in met) &&
      met.some(
        (one, index) =>
          one.earnestMoney > 0 &&
          (promised.get(animals[index]?.tagNumber ?? "")?.isAVentures ?? false)
      ),
  };
};

/** Whether enough is said of them to be sold: a weight and a price each, what is paid, and what carries them. */
const mayGo = ({
  animals,
  sums,
  owed,
  transport,
}: {
  animals: readonly { weightKg: number; priceMoney: number }[];
  sums: ReturnType<typeof sumsOf>;
  owed: ReceivableTyped;
  transport: TransportTyped;
}): boolean =>
  sums.earnest <= sums.most &&
  animals.length > 0 &&
  animals.every((one) => one.weightKg > 0 && one.priceMoney > 0) &&
  receivableComplete(owed, sums.toPay, true) &&
  Object.values(transport).every((one) => one.trim() !== "");

const WhatItComesTo = ({
  sums,
  heldMoney,
  earnestTyped,
  onEarnest,
}: {
  sums: ReturnType<typeof sumsOf>;
  heldMoney: number;
  earnestTyped: string | null;
  onEarnest: (typed: string) => void;
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  return (
    <>
      {sums.total > 0 ? (
        <WorkedOut>
          {t("reserve.total", { amount: asMoney(sums.total) })}
        </WorkedOut>
      ) : null}
      {heldMoney > 0 ? (
        <FormField
          hint={t("reserve.earnestLeft", {
            amount: asMoney(heldMoney - sums.earnest),
          })}
          id="together-earnest"
          label={t("reserve.earnestUsed")}
        >
          <Input
            id="together-earnest"
            inputMode="decimal"
            max={sums.most}
            min={0}
            onChange={(event) => onEarnest(event.target.value)}
            step="0.01"
            type="number"
            value={earnestTyped ?? String(sums.most)}
          />
        </FormField>
      ) : null}
      {sums.earnest > 0 ? (
        <WorkedOut>
          {t("reserve.toPay", { amount: asMoney(sums.toPay) })}
        </WorkedOut>
      ) : null}
    </>
  );
};

/**
 * Several animals going to one buyer in one go, or those promised to him handed over: each her own weight and price, and the
 * buyer, the lorry and the money said once. What he paid ahead comes off what he pays now; what he leaves owing is said as
 * any sale's is.
 */
export const HandOverSheet = ({
  reservation,
  reservations,
  onClose,
}: {
  reservation?: Reservation;
  reservations: readonly Reservation[];
  onClose: () => void;
}) => {
  const { t } = useLanguage();
  const once = useSaveKey();
  const refused = useRefused(WHICH_ONE);
  const promised = new Map(
    (reservation?.animals ?? [])
      .filter((one) => one.promised)
      .map((one) => [one.tagNumber, one])
  );
  const [lines, setLines] = useState(() => [...promised.keys()].map(going));
  const [buyer, setBuyer] = useState<BuyerTyped>(NO_BUYER);
  const [transport, setTransport] = useState<TransportTyped>({
    destination: reservation?.buyer.address ?? "",
    vehicle: "",
    driver: "",
  });
  const [note, setNote] = useState("");
  const [soldAt, setSoldAt] = useState("");
  const [owed, setOwed] = useState<ReceivableTyped>(NO_RECEIVABLE);
  const [paid, setPaid] = useState(IN_CASH);
  const [handedOn, setHandedOn] = useState(IN_CASH);
  /** Typed over; nothing while all that is held, or all they come to, is used. */
  const [earnestTyped, setEarnestTyped] = useState<string | null>(null);
  const elsewhere = new Set(
    [...promisedNow(reservations)]
      .filter(([, its]) => its.id !== reservation?.id)
      .map(([tag]) => tag)
  );
  const herd = useHerdOptions(elsewhere);
  const animals = lines.map((line) => ({
    tagNumber: line.tagNumber,
    weightKg: Number(line.weight),
    priceMoney: priceOf(line, promised.get(line.tagNumber)),
  }));
  const sums = sumsOf(
    animals,
    promised,
    reservation?.heldMoney ?? 0,
    earnestTyped
  );
  const { earnest, toPay } = sums;
  const passesOn = paid.method !== "cash" && sums.meetsAVentures;
  const record = useMutation(
    orpc.sales.recordTogether.mutationOptions({
      onError: (error) =>
        (wordOf(error) === "saved_otherwise" ? once.refused : refused)(error),
      onSuccess: () => {
        once.saved();
        toast.success(t("reserve.soldTogether", { count: animals.length }));
        onClose();
      },
    })
  );
  const ready =
    (reservation !== undefined || buyer.buyerName.trim() !== "") &&
    mayGo({ animals, sums, owed, transport });
  return (
    <FormSheet
      description={t(
        reservation ? "reserve.handOverSheetHint" : "reserve.togetherHint"
      )}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      onSubmit={() =>
        record.mutate({
          key: once.key,
          animals,
          buyer: reservation
            ? { id: reservation.buyer.id, name: reservation.buyer.name }
            : buyerSent(buyer),
          ...transport,
          note: note.trim() || undefined,
          ...(soldAt ? { soldAt: new Date(momentOfField(soldAt)) } : {}),
          ...paidSent(paid),
          ...receivableSent(owed),
          ...(earnest > 0 ? { earnestMoney: earnest } : {}),
          ...(passesOn ? { earnestPassedOn: paidSent(handedOn) } : {}),
        })
      }
      open
      pending={record.isPending}
      ready={ready}
      submitLabel={t(reservation ? "reserve.handOver" : "reserve.together")}
      title={
        reservation
          ? t("reserve.handOverTo", { name: reservation.buyer.name })
          : t("reserve.together")
      }
      wide
    >
      <SheetPart title={t("reserve.animals")}>
        <SearchableMultiPicker
          empty={t("sale.noneToSell")}
          id="together-animals"
          loading={herd.loading}
          ofTags
          onChange={(tags) =>
            setLines((all) =>
              tags.map(
                (tag) => all.find((one) => one.tagNumber === tag) ?? going(tag)
              )
            )
          }
          options={herd.options}
          placeholder={t("picker.findAnimal")}
          values={lines.map((one) => one.tagNumber)}
        />
        {lines.map((line) => {
          const its = promised.get(line.tagNumber);
          return (
            <div className="flex flex-col gap-2" key={line.tagNumber}>
              <GoingLine
                line={line}
                onEdit={(patch) =>
                  setLines((all) =>
                    all.map((one) =>
                      one.tagNumber === line.tagNumber
                        ? { ...one, ...patch }
                        : one
                    )
                  )
                }
                promised={its}
              />
              {its && !its.ready ? (
                <Notice
                  title={t("reserve.notReady", { tag: line.tagNumber })}
                  tone="warning"
                />
              ) : null}
            </div>
          );
        })}
        <FormField
          hint={t("sale.soldAtHint")}
          id="together-sold-at"
          label={t("sale.soldAt")}
        >
          <Input
            id="together-sold-at"
            max={fieldOfMoment(new Date().toISOString())}
            onChange={(event) => setSoldAt(event.target.value)}
            type="datetime-local"
            value={soldAt}
          />
        </FormField>
      </SheetPart>
      {reservation ? null : (
        <SheetPart title={t("sale.groupBuyer")}>
          <BuyerFields
            idPrefix="together"
            onEdit={(patch) => setBuyer((now) => ({ ...now, ...patch }))}
            typed={buyer}
          />
        </SheetPart>
      )}
      <SheetPart title={t("reserve.money")}>
        <WhatItComesTo
          earnestTyped={earnestTyped}
          heldMoney={reservation?.heldMoney ?? 0}
          onEarnest={setEarnestTyped}
          sums={sums}
        />
        <ReceivableFields
          idPrefix="together-receivable"
          onType={(patch) => setOwed((now) => ({ ...now, ...patch }))}
          promiseRequired
          typed={owed}
          worthMoney={toPay}
        />
        {somethingPaid(owed) && toPay > 0 ? (
          <PaidHow
            id="together"
            onEdit={(patch) => setPaid((now) => ({ ...now, ...patch }))}
            typed={paid}
          />
        ) : null}
        {passesOn ? (
          <div className="flex flex-col gap-3">
            <Notice title={t("reserve.passOn")} tone="info" />
            <PaidHow
              id="together-passed-on"
              onEdit={(patch) => setHandedOn((now) => ({ ...now, ...patch }))}
              typed={handedOn}
            />
          </div>
        ) : null}
      </SheetPart>
      <SheetPart title={t("sale.groupTransport")}>
        <TransportFields
          idPrefix="together"
          onEdit={(patch) => setTransport((now) => ({ ...now, ...patch }))}
          typed={transport}
        />
        <TextField
          id="together-note"
          label={t("sale.note")}
          maxLength={300}
          onChange={setNote}
          value={note}
        />
      </SheetPart>
    </FormSheet>
  );
};
