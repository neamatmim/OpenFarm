import type { PaymentMethod } from "@OpenFarm/domain";
import { farmDayOf } from "@OpenFarm/domain";
import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import { HandCoins, MinusCircle, PiggyBank, Undo2 } from "lucide-react";
import { useId, useState } from "react";

import {
  CorrectionDialog,
  useCorrecting,
} from "@/components/correction-dialog";
import { PersonPicker } from "@/components/counterparties/person-picker";
import { SaidDate } from "@/components/list-cells";
import { RecordList, RecordRow, Section } from "@/components/page";
import {
  FormDialog,
  FormField,
  FormSheet,
  NativeSelect,
} from "@/components/page-kit";
import {
  accountSent,
  NO_ACCOUNT,
  PaymentMethodField,
} from "@/components/payment-method";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { namesIn } from "@/lib/names-in";
import { useSaveKey } from "@/lib/save-key";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

import type { Invoice, SupplierDetails } from "./supplier-forms";

// What a supplier holds of the farm's, on the screens (ADR 0042): money given ahead, goods sent back and sums let off come
// to him, and go off his bills or back to the farm.

const today = () => farmDayOf(new Date());

/** How money came or went, as these forms keep it while it is typed. */
const useMoneyTyped = () => {
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [account, setAccount] = useState(NO_ACCOUNT);
  return {
    method,
    handleMethod: setMethod,
    account,
    handleAccount: setAccount,
    sent: () => ({ paymentMethod: method, ...accountSent(method, account) }),
  };
};

type MoneyTyped = ReturnType<typeof useMoneyTyped>;

const MoneyMethod = ({ id, money }: { id: string; money: MoneyTyped }) => (
  <PaymentMethodField
    account={{ typed: money.account, onChange: money.handleAccount }}
    id={id}
    onChange={money.handleMethod}
    value={money.method}
  />
);

/** A sum and its day, which every one of these forms asks. */
const SumAndDay = ({
  id,
  amount,
  day,
  most,
  onAmount,
  onDay,
}: {
  id: string;
  amount: string;
  day: string;
  most?: number;
  onAmount: (amount: string) => void;
  onDay: (day: string) => void;
}) => {
  const { t } = useLanguage();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField id={`${id}-amount`} label={t("held.amount")}>
        <Input
          id={`${id}-amount`}
          inputMode="decimal"
          max={most}
          min="0.01"
          onChange={(event) => onAmount(event.target.value)}
          required
          step="0.01"
          type="number"
          value={amount}
        />
      </FormField>
      <FormField id={`${id}-day`} label={t("held.day")}>
        <Input
          id={`${id}-day`}
          max={today()}
          onChange={(event) => onDay(event.target.value)}
          required
          type="date"
          value={day}
        />
      </FormField>
    </div>
  );
};

/** Money given a supplier ahead of the goods, and the button that asks: the Owner's. Beside his name he is already said;
 *  beside the list of bills he is chosen. */
export const AdvanceButton = ({
  name,
  usuallyFor,
}: {
  name?: string;
  /** What he is usually paid for, where his bills say: nothing for feed. */
  usuallyFor?: string | null;
}) => {
  const { t, language } = useLanguage();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState(name ?? "");
  const [categoryId, setCategoryId] = useState(usuallyFor ?? "");
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState(today);
  const [note, setNote] = useState("");
  const money = useMoneyTyped();
  const save = useSaveKey();
  const categories = useQuery({
    ...orpc.suppliers.billCategories.queryOptions(),
    enabled: open,
  });
  // What is charged to the animals is paid for once it is done: an advance would charge them for work nobody did.
  const offered = (categories.data ?? []).filter(
    (one) => !one.chargedToAnimals
  );
  const give = useMutation(
    orpc.suppliers.giveAdvance.mutationOptions({
      onError: save.refused,
      onSuccess: () => {
        save.saved();
        setAmount("");
        setNote("");
        setOpen(false);
        toast.success(t("held.advanceSaved"));
      },
    })
  );
  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        size={name ? "sm" : undefined}
        type="button"
        variant="outline"
      >
        <PiggyBank aria-hidden data-icon="inline-start" />
        {t("held.advance")}
      </Button>
      <FormSheet
        description={t("held.advanceHint")}
        onOpenChange={setOpen}
        onSubmit={() =>
          give.mutate({
            key: save.key,
            name: who.trim(),
            amountMoney: Number(amount),
            givenOn: day,
            ...(categoryId === "" ? {} : { categoryId }),
            ...(note.trim() === "" ? {} : { note: note.trim() }),
            ...money.sent(),
          })
        }
        open={open}
        pending={give.isPending}
        ready={who.trim() !== "" && Number(amount) > 0 && day !== ""}
        submitLabel={t("held.advance")}
        title={name ? `${t("held.advance")} · ${name}` : t("held.advance")}
      >
        {name ? null : (
          <FormField id={`${id}-who`} label={t("held.toWhom")}>
            <PersonPicker
              as="supplier"
              chosenId=""
              id={`${id}-who`}
              name={who}
              onChoose={(him) => setWho(him.name)}
              onType={setWho}
              required
            />
          </FormField>
        )}
        <FormField id={`${id}-for`} label={t("bills.for")}>
          <NativeSelect
            id={`${id}-for`}
            onChange={(event) => setCategoryId(event.target.value)}
            value={categoryId || (offered[0]?.id ?? "")}
          >
            {offered.map((one) => (
              <option key={one.id} value={one.id}>
                {namesIn(one, language).shown}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <SumAndDay
          amount={amount}
          day={day}
          id={id}
          onAmount={setAmount}
          onDay={setDay}
        />
        <MoneyMethod id={`${id}-method`} money={money} />
        <FormField id={`${id}-note`} label={t("held.note")}>
          <Input
            id={`${id}-note`}
            maxLength={300}
            onChange={(event) => setNote(event.target.value)}
            value={note}
          />
        </FormField>
      </FormSheet>
    </>
  );
};

type How = "kept" | "bill" | "money";

/** What becomes of a sum he comes to hold, as it is typed: his to keep for the next bill, off one now, or paid back. */
const useBecomes = (details: SupplierDetails, categoryId: string | null) => {
  const money = useMoneyTyped();
  const bills = details.invoices.filter(
    (one) => one.owingMoney > 0 && (one.categoryId ?? null) === categoryId
  );
  const [how, setHow] = useState<How>("kept");
  const [invoiceId, setInvoiceId] = useState("");
  const chosen = bills.find((one) => one.id === invoiceId) ?? bills[0];
  return {
    money,
    bills,
    how,
    setHow,
    chosen,
    setInvoiceId,
    sent: () => {
      if (how === "bill" && chosen) {
        return { how: "bill" as const, invoiceId: chosen.id };
      }
      return how === "money"
        ? { how: "money" as const, ...money.sent() }
        : { how: "kept" as const };
    },
  };
};

const BecomesFields = ({
  id,
  becomes,
}: {
  id: string;
  becomes: ReturnType<typeof useBecomes>;
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  return (
    <>
      <FormField id={`${id}-becomes`} label={t("held.becomes")}>
        <NativeSelect
          id={`${id}-becomes`}
          onChange={(event) => {
            const { value } = event.target;
            becomes.setHow(
              value === "bill" || value === "money" ? value : "kept"
            );
          }}
          value={becomes.how}
        >
          <option value="kept">{t("held.becomes.kept")}</option>
          {becomes.bills.length > 0 ? (
            <option value="bill">{t("held.becomes.bill")}</option>
          ) : null}
          <option value="money">{t("held.becomes.money")}</option>
        </NativeSelect>
      </FormField>
      {becomes.how === "bill" ? (
        <FormField id={`${id}-bill`} label={t("held.whichBill")}>
          <NativeSelect
            id={`${id}-bill`}
            onChange={(event) => becomes.setInvoiceId(event.target.value)}
            value={becomes.chosen?.id ?? ""}
          >
            {becomes.bills.map((one) => (
              <option key={one.id} value={one.id}>
                {one.number} · {asMoney(one.owingMoney)}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      ) : null}
      {becomes.how === "money" ? (
        <MoneyMethod id={`${id}-method`} money={becomes.money} />
      ) : null}
    </>
  );
};

/** One purchase as it is sent back: how much of it came, in what, and at what price. */
export interface SentBack {
  source: "feed" | "medicine";
  id: string;
  what: string;
  quantity: number;
  /** The feed's own unit; nothing for medicine, counted in doses. */
  unit: string | null;
  priceMoney: number;
  categoryId: string | null;
}

/** Feed or medicine sent back to whoever sold it, from its line among what was bought: how much, at what price — its part
 *  of what it cost, until another is typed — and what becomes of the money. */
export const SendBackButton = ({
  goods,
  details,
}: {
  goods: SentBack;
  details: SupplierDetails;
}) => {
  const { t } = useLanguage();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState("");
  const [typedAmount, setTypedAmount] = useState<string | null>(null);
  const [day, setDay] = useState(today);
  const becomes = useBecomes(details, goods.categoryId);
  const save = useSaveKey();
  const itsPart =
    Math.round((goods.priceMoney * Number(quantity) * 100) / goods.quantity) /
    100;
  const amount = typedAmount ?? (itsPart > 0 ? String(itsPart) : "");
  const send = useMutation(
    orpc.suppliers.sendBack.mutationOptions({
      onError: save.refused,
      onSuccess: () => {
        save.saved();
        setQuantity("");
        setTypedAmount(null);
        setOpen(false);
        toast.success(t("held.sentBackSaved"));
      },
    })
  );
  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        size="sm"
        type="button"
        variant="ghost"
      >
        <Undo2 aria-hidden data-icon="inline-start" />
        {t("held.sendBack")}
      </Button>
      <FormDialog
        description={t("held.sendBackHint")}
        onOpenChange={setOpen}
        onSubmit={() =>
          send.mutate({
            key: save.key,
            source: goods.source,
            id: goods.id,
            quantity: Number(quantity),
            amountMoney: Number(amount),
            sentOn: day,
            becomes: becomes.sent(),
          })
        }
        open={open}
        pending={send.isPending}
        ready={Number(quantity) > 0 && Number(amount) > 0 && day !== ""}
        submitLabel={t("held.sendBack")}
        title={`${t("held.sendBack")} · ${goods.what}`}
      >
        <FormField
          id={`${id}-quantity`}
          label={t("held.howMuch", {
            unit: goods.unit ?? t("held.doses"),
          })}
        >
          <Input
            id={`${id}-quantity`}
            inputMode="decimal"
            max={goods.quantity}
            min={0}
            onChange={(event) => setQuantity(event.target.value)}
            required
            step={goods.source === "feed" ? "0.1" : "1"}
            type="number"
            value={quantity}
          />
        </FormField>
        <SumAndDay
          amount={amount}
          day={day}
          id={id}
          most={goods.priceMoney}
          onAmount={setTypedAmount}
          onDay={setDay}
        />
        <BecomesFields becomes={becomes} id={id} />
      </FormDialog>
    </>
  );
};

/** A sum he let off — short weight he owned to, a price brought down after the bill. */
const LetOffButton = ({ details }: { details: SupplierDetails }) => {
  const { t } = useLanguage();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState(today);
  const [why, setWhy] = useState("");
  // What he let off is for what he sells: the kind of his latest bill, or feed.
  const categoryId = details.invoices[0]?.categoryId ?? null;
  const becomes = useBecomes(details, categoryId);
  const save = useSaveKey();
  const write = useMutation(
    orpc.suppliers.letOff.mutationOptions({
      onError: save.refused,
      onSuccess: () => {
        save.saved();
        setAmount("");
        setWhy("");
        setOpen(false);
        toast.success(t("held.letOffSaved"));
      },
    })
  );
  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        size="sm"
        type="button"
        variant="outline"
      >
        <MinusCircle aria-hidden data-icon="inline-start" />
        {t("held.letOff")}
      </Button>
      <FormDialog
        description={t("held.letOffHint")}
        onOpenChange={setOpen}
        onSubmit={() =>
          write.mutate({
            key: save.key,
            supplierId: details.supplier.id,
            ...(categoryId === null ? {} : { categoryId }),
            amountMoney: Number(amount),
            letOffOn: day,
            note: why.trim(),
            becomes: becomes.sent(),
          })
        }
        open={open}
        pending={write.isPending}
        ready={Number(amount) > 0 && day !== "" && why.trim() !== ""}
        submitLabel={t("held.letOff")}
        title={t("held.letOff")}
      >
        <SumAndDay
          amount={amount}
          day={day}
          id={id}
          onAmount={setAmount}
          onDay={setDay}
        />
        <FormField id={`${id}-why`} label={t("held.why")}>
          <Input
            id={`${id}-why`}
            maxLength={300}
            onChange={(event) => setWhy(event.target.value)}
            required
            value={why}
          />
        </FormField>
        <BecomesFields becomes={becomes} id={id} />
      </FormDialog>
    </>
  );
};

/** So much of what he holds gone: off a bill, where one is named, or paid back to the farm. */
const UseHeldButton = ({
  supplierId,
  categoryId,
  heldMoney,
  bill,
}: {
  supplierId: string;
  categoryId: string | null;
  heldMoney: number;
  bill?: Pick<Invoice, "id" | "number" | "owingMoney">;
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const id = useId();
  const most = bill ? Math.min(heldMoney, bill.owingMoney) : heldMoney;
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState(today);
  const money = useMoneyTyped();
  const save = useSaveKey();
  const label = t(bill ? "held.takeOff" : "held.paidBack");
  const going = useMutation(
    orpc.suppliers.takeHeld.mutationOptions({
      onError: save.refused,
      onSuccess: () => {
        save.saved();
        setOpen(false);
        toast.success(t(bill ? "held.takenOffSaved" : "held.paidBackSaved"));
      },
    })
  );
  return (
    <>
      <Button
        onClick={() => {
          // From what is held and owed now: a payment since the last time would leave an old figure past it.
          setAmount(String(most));
          setOpen(true);
        }}
        size="sm"
        type="button"
        variant="outline"
      >
        <HandCoins aria-hidden data-icon="inline-start" />
        {label}
      </Button>
      <FormDialog
        description={t("held.holds", { amount: asMoney(heldMoney) })}
        onOpenChange={setOpen}
        onSubmit={() =>
          going.mutate({
            key: save.key,
            supplierId,
            categoryId,
            amountMoney: Number(amount),
            usedOn: day,
            becomes: bill
              ? { how: "bill", invoiceId: bill.id }
              : { how: "money", ...money.sent() },
          })
        }
        open={open}
        pending={going.isPending}
        ready={Number(amount) > 0 && !(Number(amount) > most) && day !== ""}
        submitLabel={label}
        title={bill ? `${label} · ${bill.number}` : label}
      >
        <SumAndDay
          amount={amount}
          day={day}
          id={id}
          most={most}
          onAmount={setAmount}
          onDay={setDay}
        />
        {bill ? null : <MoneyMethod id={`${id}-method`} money={money} />}
      </FormDialog>
    </>
  );
};

/** On a bill still owing, what its supplier holds for the same thing taken off it: the Owner's, as paying it is. Nothing
 *  where he holds none. */
export const TakeOffThisBill = ({ invoice }: { invoice: Invoice }) => {
  const suppliers = useQuery(orpc.suppliers.list.queryOptions());
  const his = (suppliers.data ?? []).find(
    (one) => one.id === invoice.counterpartyId
  );
  const held = (his?.held ?? []).find(
    (one) => one.categoryId === (invoice.categoryId ?? null)
  );
  return held ? (
    <UseHeldButton
      bill={invoice}
      categoryId={held.categoryId}
      heldMoney={held.heldMoney}
      supplierId={invoice.counterpartyId}
    />
  ) : null;
};

/** A line of what he came to hold, or of what went, taken back by the Owner with why: it is written again if it was wrong. */
const TakeBack = ({ id, what }: { id: string; what: "came" | "gone" }) => {
  const { t } = useLanguage();
  const correcting = useCorrecting({});
  const changes = { voided: { from: false, to: true as const } };
  const held = useMutation(orpc.suppliers.voidHeld.mutationOptions({}));
  const gone = useMutation(orpc.suppliers.voidHeldUse.mutationOptions({}));
  return (
    <CorrectionDialog
      description={t("held.takeBackHint")}
      onOpen={correcting.handleOpen}
      onSave={async (reason) => {
        await (what === "came"
          ? held.mutateAsync({ id, reason, changes })
          : gone.mutateAsync({ id, reason, changes }));
      }}
      ready
      title={t("held.takeBack")}
      trigger={t("held.takeBack")}
    >
      {null}
    </CorrectionDialog>
  );
};

const KIND_WORD = {
  advance: "held.kind.advance",
  returned: "held.kind.returned",
  allowance: "held.kind.allowance",
} as const;

/** What went of it, said: off which bill, or back to the farm. */
const useGoneSaid = () => {
  const { t } = useLanguage();
  return (one: SupplierDetails["heldGone"][number]) =>
    one.invoice
      ? t("held.offBill", { number: one.invoice.number })
      : t("held.backToFarm");
};

/** What one supplier holds of the farm's, by what it is for, with what may be done about it and every sum that came to him
 *  or went. */
export const SupplierHeld = ({
  details,
  owner,
}: {
  details: SupplierDetails;
  owner: boolean;
}) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const goneSaid = useGoneSaid();
  const suppliers = useQuery(orpc.suppliers.list.queryOptions());
  const categories = useQuery(orpc.suppliers.billCategories.queryOptions());
  const held =
    (suppliers.data ?? []).find((one) => one.id === details.supplier.id)
      ?.held ?? [];
  const nameOf = (categoryId: string | null) => {
    const category = (categories.data ?? []).find((one) =>
      categoryId === null ? one.key === "feed_in" : one.id === categoryId
    );
    return category ? namesIn(category, language).shown : "";
  };
  // Both missing from an answer cached before a supplier could hold anything.
  const came = details.heldCame ?? [];
  const gone = details.heldGone ?? [];
  const lines = [
    ...came.map((one) => ({
      id: one.id,
      what: "came" as const,
      day: one.heldOn,
      title: one.goods?.what
        ? `${t(KIND_WORD[one.kind])} · ${namesIn(one.goods.what, language).shown} ${formatNumber(one.goods.quantity, language)} ${one.goods.unit ?? t("held.doses")}`
        : t(KIND_WORD[one.kind]),
      note: one.note,
      amount: asMoney(one.amountMoney),
    })),
    ...gone.map((one) => ({
      id: one.id,
      what: "gone" as const,
      day: one.usedOn,
      title: goneSaid(one),
      note: null,
      amount: asMoney(0 - one.amountMoney),
    })),
  ].toSorted((a, b) => b.day.localeCompare(a.day) || b.id.localeCompare(a.id));
  return (
    <Section
      action={
        <div className="flex flex-wrap gap-2">
          {owner ? (
            <AdvanceButton
              key={details.supplier.id}
              name={details.supplier.name}
              usuallyFor={details.invoices[0]?.categoryId}
            />
          ) : null}
          <LetOffButton details={details} />
        </div>
      }
      description={t("held.hint")}
      title={t("held.title")}
    >
      <div className="flex flex-col gap-4">
        {held.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t("held.none")}</p>
        ) : (
          held.map((one) => (
            <div
              className="flex flex-wrap items-center justify-between gap-3"
              key={one.categoryId ?? "feed"}
            >
              <span className="text-sm">
                {nameOf(one.categoryId)}:{" "}
                <span className="font-semibold tabular-nums">
                  {asMoney(one.heldMoney)}
                </span>
              </span>
              <UseHeldButton
                categoryId={one.categoryId}
                heldMoney={one.heldMoney}
                supplierId={details.supplier.id}
              />
            </div>
          ))
        )}
        {lines.length > 0 ? (
          <RecordList>
            {lines.map((one) => (
              <RecordRow
                key={one.id}
                meta={
                  <>
                    <SaidDate at={one.day} />
                    {one.note ? <span>{one.note}</span> : null}
                  </>
                }
                title={one.title}
                trailing={
                  <span className="flex flex-col items-end gap-0.5">
                    <span className="text-sm tabular-nums">{one.amount}</span>
                    {owner ? <TakeBack id={one.id} what={one.what} /> : null}
                  </span>
                }
              />
            ))}
          </RecordList>
        ) : null}
      </div>
    </Section>
  );
};
