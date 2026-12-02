import type { PaymentMethod } from "@OpenFarm/domain";
import { shrinkOf, underMeatWithdrawal } from "@OpenFarm/domain";
import type { MessageKey } from "@OpenFarm/i18n";
import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import { History, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { useId, useState } from "react";

import { NewPersonDialog } from "@/components/counterparties/new-person-dialog";
import { NumberNotHis } from "@/components/counterparties/number-not-his";
import { PersonPicker } from "@/components/counterparties/person-picker";
import { PhoneBelongsTo } from "@/components/counterparties/phone-belongs-to";
import { useConfirmReady } from "@/components/fattening/confirm-ready";
import { fitOnFrom } from "@/components/fattening/fattening-types";
import { Notice, SECTION_TITLE } from "@/components/page";
import {
  FormField,
  FormSheet,
  NativeSelect,
  WorkedOut,
} from "@/components/page-kit";
import type { AccountTyped } from "@/components/payment-method";
import {
  accountSent,
  NO_ACCOUNT,
  PaymentMethodField,
} from "@/components/payment-method";
import { ReceivableFields, BuyerOwes } from "@/components/receivable-fields";
import { useShrinkWords } from "@/components/sale/shrink-words";
import { SearchablePicker } from "@/components/searchable-picker";
import { WhoseHandField } from "@/components/whose-hand";
import { useLanguage } from "@/i18n/language-provider";
import { fieldOfMoment, momentOfField } from "@/lib/farm-moment";
import { usePenNames } from "@/lib/pen-names";
import type { ReceivableTyped } from "@/lib/receivable";
import { NO_RECEIVABLE, receivableSent, somethingPaid } from "@/lib/receivable";
import { useRefused } from "@/lib/refused";
import { saleStillMissing } from "@/lib/sale-missing";
import { toast } from "@/lib/toast";
import { skipsThePreSaleCheck } from "@/lib/way-to-sell";
import { orpc } from "@/utils/orpc";

/** The broker's fee as the Sale takes it: whole taka, and nothing sent where none was typed — or on answers a phone
 *  kept from before the fee was asked. */
const brokerSent = (answers: SaleAnswers): { brokerMoney?: number } => {
  const typed = Number(answers.brokerMoney ?? "");
  return typed > 0 ? { brokerMoney: Math.round(typed) } : {};
};

/** What is typed into the sheet, before it is a Sale. */
export interface SaleAnswers {
  tagNumber: string;
  buyerName: string;
  /** The buyer chosen from the farm's list, where he was: that man, whatever the name box says. */
  buyerId: string;
  buyerAddress: string;
  buyerPhone: string;
  priceMoney: string;
  weightKg: string;
  destination: string;
  vehicle: string;
  driver: string;
  note: string;
  paymentMethod: PaymentMethod;
  /** Whose hand took the cash, where the Owner names another's; empty for the writer's own. */
  heldBy: string;
  /** Which Farm Account mobile money or bank money went into, and its transaction ID. */
  account: AccountTyped;
  /** Whether the buyer still owes some of it, what he paid now, and the day he promised. */
  receivable: ReceivableTyped;
  /** What the broker at the livestock market took for this sale, where one was used; empty where none was. */
  brokerMoney: string;
  /** When she left, in a date-and-time box: a Sale written up the next morning keeps its own day. Empty for now. */
  soldAt: string;
}

export const NOTHING_TYPED: SaleAnswers = {
  tagNumber: "",
  buyerName: "",
  buyerId: "",
  buyerAddress: "",
  buyerPhone: "",
  priceMoney: "",
  weightKg: "",
  destination: "",
  vehicle: "",
  driver: "",
  note: "",
  paymentMethod: "cash",
  heldBy: "",
  account: NO_ACCOUNT,
  receivable: NO_RECEIVABLE,
  brokerMoney: "",
  soldAt: "",
};

/** A part of the sheet with a name, and — for the buyer — the button that fills it in from the last sale. */
const SheetPart = ({
  title,
  action,
  children,
}: {
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) => {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-4 border-t pt-5 first:border-t-0 first:pt-0"
    >
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
        <h3 className={SECTION_TITLE} id={id}>
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
};

/** The last buyer and lorry of the day, one button away. Nothing at all on a day the farm has
 *  sold nothing: yesterday's buyer is a different market. */
const LastBuyerOfTheDay = ({
  onUse,
}: {
  onUse: (patch: Partial<SaleAnswers>) => void;
}) => {
  const { t } = useLanguage();
  const last = useQuery(orpc.sales.lastToday.queryOptions());
  const sale = last.data ?? null;
  if (!sale) {
    return null;
  }
  return (
    <Button
      onClick={() =>
        onUse({
          buyerName: sale.buyerName,
          buyerId: "",
          buyerAddress: sale.buyerAddress ?? "",
          buyerPhone: sale.buyerPhone ?? "",
          destination: sale.destination,
          vehicle: sale.vehicle,
          driver: sale.driver,
        })
      }
      size="sm"
      type="button"
      variant="outline"
    >
      <History aria-hidden data-icon="inline-start" />
      {t("sale.again")}
    </Button>
  );
};

/**
 * Which animal: one of those confirmed Ready and clear of her days, from the list — or, for a dairy cow going to a
 * butcher, who is never Ready for Sale, chosen from the rest of the herd the farm would sell today.
 */
const AnimalPart = ({
  answers,
  onEdit,
}: {
  answers: SaleAnswers;
  onEdit: (patch: Partial<SaleAnswers>) => void;
}) => {
  const { t } = useLanguage();
  const [byTag, setByTag] = useState(false);
  // Asked of the farm, not filtered here: the phone cannot see a withdrawal, and a beast
  // confirmed Ready last week and treated on Thursday would sit in this list looking sellable.
  const sellable = useQuery(orpc.sales.sellable.queryOptions());
  const ready = sellable.data ?? [];
  const listed = ready.some((row) => row.tagNumber === answers.tagNumber);
  const typing =
    byTag || ready.length === 0 || (answers.tagNumber !== "" && !listed);
  // Any other animal the farm would sell today: still here, and out of her meat withdrawal — chosen from the herd,
  // not typed, so a cull going to the butcher is picked by her Pen and her State rather than a tag from memory.
  const herd = useQuery({
    ...orpc.animals.list.queryOptions({ input: {} }),
    enabled: typing,
  });
  const penNames = usePenNames(typing);
  // One being fattened, picked by her tag, was never confirmed Ready, so her Pre-sale check was never raised: said, and
  // the yes offered here — warned, not refused, as a Dairy cull for the butcher is never Ready and is sold as she is.
  const chosen = typing
    ? herd.data?.find((her) => her.tagNumber === answers.tagNumber)
    : undefined;
  const confirmReady = useConfirmReady(() => setByTag(false));
  const now = new Date();
  const others = (herd.data ?? [])
    .filter((her) => !underMeatWithdrawal(her, now))
    .map((her) => ({
      value: her.tagNumber,
      label: her.tagNumber,
      detail: [
        her.penId ? penNames.get(her.penId) : undefined,
        t(`state.${her.state}` as MessageKey),
      ]
        .filter(Boolean)
        .join(" · "),
    }));
  return (
    <SheetPart title={t("sale.groupAnimal")}>
      {ready.length === 0 ? (
        <Notice title={t("sale.noneReady")} tone="info" />
      ) : null}
      <FormField id="sale-animal" label={t("sale.animal")}>
        {typing ? (
          <SearchablePicker
            ofTags
            empty={t("sale.noneToSell")}
            id="sale-animal"
            loading={herd.isPending}
            onChange={(tagNumber) => onEdit({ tagNumber })}
            options={others}
            placeholder={t("picker.findAnimal")}
            value={answers.tagNumber}
          />
        ) : (
          <NativeSelect
            id="sale-animal"
            onChange={(event) => onEdit({ tagNumber: event.target.value })}
            required
            value={answers.tagNumber}
          >
            <option value="">—</option>
            {ready.map((row) => (
              <option key={row.id} value={row.tagNumber}>
                {row.tagNumber} · {row.penName}
              </option>
            ))}
          </NativeSelect>
        )}
      </FormField>
      {chosen && skipsThePreSaleCheck(chosen) ? (
        <Notice
          action={
            <Button
              disabled={confirmReady.isPending}
              onClick={() =>
                confirmReady.mutate({ tagNumber: chosen.tagNumber })
              }
              size="sm"
              type="button"
              variant="outline"
            >
              {t("sale.confirmFirst")}
            </Button>
          }
          title={t("sale.notReadyYet", { tag: chosen.tagNumber })}
          tone="warning"
        />
      ) : null}
      {ready.length === 0 ? null : (
        <Button
          className="w-fit px-0"
          onClick={() => {
            setByTag(!typing);
            onEdit({ tagNumber: "" });
          }}
          type="button"
          variant="link"
        >
          {t(typing ? "sale.fromList" : "sale.otherAnimal")}
        </Button>
      )}
      <FormField
        hint={t("sale.soldAtHint")}
        id="sale-sold-at"
        label={t("sale.soldAt")}
      >
        <Input
          id="sale-sold-at"
          max={fieldOfMoment(new Date().toISOString())}
          onChange={(event) => onEdit({ soldAt: event.target.value })}
          type="datetime-local"
          value={answers.soldAt}
        />
      </FormField>
    </SheetPart>
  );
};

/** What a kilo fetched, worked out as the price and weight are typed. */
const PerKg = ({ answers }: { answers: SaleAnswers }) => {
  const { t, language } = useLanguage();
  const price = Number(answers.priceMoney);
  const weight = Number(answers.weightKg);
  if (!(price > 0 && weight > 0)) {
    return null;
  }
  return (
    <WorkedOut>
      {t("intake.perKg", {
        amount: formatNumber(
          Math.round((price / weight) * 100) / 100,
          language
        ),
      })}
    </WorkedOut>
  );
};

/** One text box of the sheet, labeled. */
const TextField = ({
  id,
  label,
  value,
  onChange,
  maxLength,
  required = false,
  hint,
  inputMode,
  type,
  step,
}: {
  id: string;
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
  required?: boolean;
  hint?: ReactNode;
  inputMode?: "decimal" | "numeric" | "tel";
  type?: "number";
  step?: string;
}) => (
  <FormField hint={hint} id={id} label={label}>
    <Input
      autoComplete="off"
      id={id}
      inputMode={inputMode}
      maxLength={maxLength}
      min={type === "number" ? 0 : undefined}
      onChange={(event) => onChange(event.target.value)}
      required={required}
      step={step}
      type={type}
      value={value}
    />
  </FormField>
);

/** What she last weighed and when, and — once the day's weight is typed — the Shrink since. */
const useLastWeighedWords = (
  last: { kg: number; at: Date | string } | null,
  todayKg: number
): string | undefined => {
  const { t, language } = useLanguage();
  const shrinkWords = useShrinkWords();
  if (!last) {
    return undefined;
  }
  const weighed = t("sale.lastWeighedOn", {
    kg: formatNumber(last.kg, language),
    day: formatDate(new Date(last.at), language, "date"),
  });
  const shrink =
    todayKg > 0
      ? shrinkOf({
          lastKg: last.kg,
          lastAt: new Date(last.at),
          saleKg: todayKg,
          saleAt: new Date(),
        })
      : null;
  return shrink ? `${weighed} · ${shrinkWords(shrink)}` : weighed;
};

/** A buyer written down here, his name spelled once and right: the sale fills itself in with him. */
const NewBuyer = ({
  onAdded,
}: {
  onAdded: (patch: {
    buyerName: string;
    buyerId: string;
    buyerAddress: string;
    buyerPhone: string;
  }) => void;
}) => {
  const { t } = useLanguage();
  const [adding, setAdding] = useState(false);
  return (
    <>
      <Button
        className="self-start"
        onClick={() => setAdding(true)}
        size="sm"
        type="button"
        variant="outline"
      >
        <Plus aria-hidden data-icon="inline-start" />
        {t("counterparties.newBuyer")}
      </Button>
      <NewPersonDialog
        onAdded={(person) =>
          onAdded({
            buyerName: person.name,
            buyerId: person.id,
            buyerAddress: person.address ?? "",
            buyerPhone: person.phone ?? "",
          })
        }
        onOpenChange={setAdding}
        open={adding}
        who="buyer"
      />
    </>
  );
};

/**
 * Selling an animal, on Eid morning, on a phone, in a sheet beside the day's sales.
 *
 * The answers belong to the page rather than the sheet: once a sale is recorded the sheet closes, but the buyer and
 * the lorry stay typed — the next beast is usually his too — and the last buyer and lorry of the day are one button
 * away besides. At Eid several beasts go to one man in one morning, and asking for his name, his address, his lorry
 * and his driver five times is how a farm ends up with five spellings of one man.
 */
export const SaleSheet = ({
  open,
  onOpenChange,
  answers,
  onAnswers,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  answers: SaleAnswers;
  onAnswers: (answers: SaleAnswers) => void;
}) => {
  const { t, language } = useLanguage();
  const refused = useRefused();
  // The kinds of account the farm lists an open one of: only those are asked for, as the farm itself asks.
  const accounts = useQuery({
    ...orpc.farmAccounts.list.queryOptions(),
    enabled: open,
  });
  const accountKindsOpen = new Set(
    (accounts.data ?? []).filter((one) => !one.retired).map((one) => one.kind)
  );
  const missing = saleStillMissing(answers, accountKindsOpen);
  const edit = (patch: Partial<SaleAnswers>) =>
    onAnswers({ ...answers, ...patch });
  // What the chosen animal last weighed, beside the box for what she weighs today: a figure to check the scale
  // against, never typed in for it — the price is struck on the day's weight. Any animal by her tag, a cull too, and
  // what she has lost since, as soon as the day's weight is typed.
  const tagTyped = answers.tagNumber.trim();
  const last = useQuery({
    ...orpc.sales.lastWeighed.queryOptions({ input: { tagNumber: tagTyped } }),
    enabled: open && tagTyped !== "",
  });
  const lastWeighed = useLastWeighedWords(
    last.data ?? null,
    Number(answers.weightKg)
  );

  const record = useMutation(
    orpc.sales.record.mutationOptions({
      onSuccess: ({ tagNumber }) => {
        toast.success(t("sale.done", { tag: tagNumber }));
        // The buyer and the lorry stay typed: the next beast is usually his too. What he owed on this one does not:
        // whether he pays for the next is the next handshake.
        onAnswers({
          ...answers,
          tagNumber: "",
          weightKg: "",
          priceMoney: "",
          receivable: NO_RECEIVABLE,
          brokerMoney: "",
        });
        onOpenChange(false);
      },
      onError: (error) => {
        const fitOn = fitOnFrom(error);
        if (!fitOn) {
          // In the reader's own words: a Venture's bull refused on credit, a promise before she left.
          refused(error);
          return;
        }
        toast.error(
          t("ready.underWithdrawal", {
            when: formatDate(new Date(fitOn), language, "date"),
          })
        );
      },
    })
  );

  return (
    <FormSheet
      description={t("sale.sheetDescription")}
      onOpenChange={onOpenChange}
      onSubmit={() =>
        record.mutate({
          tagNumber: answers.tagNumber,
          buyer: {
            ...(answers.buyerId ? { id: answers.buyerId } : {}),
            name: answers.buyerName,
            address: answers.buyerAddress || undefined,
            phone: answers.buyerPhone || undefined,
          },
          priceMoney: Number(answers.priceMoney),
          weightKg: Number(answers.weightKg),
          destination: answers.destination,
          vehicle: answers.vehicle,
          driver: answers.driver,
          note: answers.note || undefined,
          paymentMethod: answers.paymentMethod,
          ...accountSent(answers.paymentMethod, answers.account),
          ...(answers.paymentMethod === "cash" && answers.heldBy
            ? { heldBy: answers.heldBy }
            : {}),
          ...receivableSent(answers.receivable),
          ...brokerSent(answers),
          // Read as the farm's day and time, not the phone's (lib/farm-moment); the Withdrawal gate is asked about it.
          ...(answers.soldAt
            ? { soldAt: new Date(momentOfField(answers.soldAt)) }
            : {}),
        })
      }
      open={open}
      pending={record.isPending}
      missing={missing && { said: t(missing.said), at: missing.at }}
      ready={missing === null}
      submitLabel={t("sale.record")}
      title={t("sale.title")}
      wide
    >
      <AnimalPart answers={answers} onEdit={edit} />

      <SheetPart
        action={<LastBuyerOfTheDay onUse={edit} />}
        title={t("sale.groupBuyer")}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-2">
            <FormField id="sale-buyer" label={t("sale.buyerName")}>
              <PersonPicker
                as="buyer"
                chosenId={answers.buyerId}
                id="sale-buyer"
                name={answers.buyerName}
                onChoose={(him) =>
                  edit({
                    buyerName: him.name,
                    buyerId: him.id,
                    buyerAddress: answers.buyerAddress || (him.address ?? ""),
                    buyerPhone: answers.buyerPhone || (him.phone ?? ""),
                  })
                }
                // Typed over, the man chosen is let go: the name is what stands now.
                onType={(buyerName) => edit({ buyerName, buyerId: "" })}
                required
              />
            </FormField>
            <BuyerOwes name={answers.buyerName} />
            <NewBuyer onAdded={edit} />
          </div>
          <TextField
            id="sale-address"
            label={t("sale.buyerAddress")}
            maxLength={200}
            onChange={(buyerAddress) => edit({ buyerAddress })}
            value={answers.buyerAddress}
          />
          <TextField
            id="sale-phone"
            inputMode="tel"
            label={t("sale.buyerPhone")}
            maxLength={20}
            onChange={(buyerPhone) => edit({ buyerPhone })}
            value={answers.buyerPhone}
          />
        </div>
        <PhoneBelongsTo
          name={answers.buyerName}
          onUse={(him) =>
            edit({
              buyerName: him.name,
              buyerId: him.id,
              buyerAddress: answers.buyerAddress || (him.address ?? ""),
            })
          }
          phone={answers.buyerPhone}
        />
        <NumberNotHis chosenId={answers.buyerId} phone={answers.buyerPhone} />
      </SheetPart>

      <SheetPart title={t("sale.groupPrice")}>
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField
            id="sale-price"
            inputMode="numeric"
            label={t("sale.price")}
            onChange={(priceMoney) => edit({ priceMoney })}
            required
            type="number"
            value={answers.priceMoney}
          />
          <TextField
            hint={lastWeighed}
            id="sale-weight"
            inputMode="decimal"
            label={t("sale.weight")}
            onChange={(weightKg) => edit({ weightKg })}
            required
            step="0.1"
            type="number"
            value={answers.weightKg}
          />
          <TextField
            hint={t("sale.brokerHint")}
            id="sale-broker"
            inputMode="numeric"
            label={t("sale.broker")}
            onChange={(brokerMoney) => edit({ brokerMoney })}
            type="number"
            value={answers.brokerMoney ?? ""}
          />
        </div>
        <PerKg answers={answers} />
        <ReceivableFields
          idPrefix="sale-receivable"
          onType={(patch) =>
            edit({ receivable: { ...answers.receivable, ...patch } })
          }
          promiseRequired
          typed={answers.receivable}
          worthMoney={Number(answers.priceMoney)}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          {somethingPaid(answers.receivable) ? (
            <PaymentMethodField
              account={{
                typed: answers.account,
                onChange: (account) => edit({ account }),
              }}
              id="sale-paid-by"
              onChange={(paymentMethod) => edit({ paymentMethod })}
              row
              value={answers.paymentMethod}
            />
          ) : null}
          {somethingPaid(answers.receivable) &&
          answers.paymentMethod === "cash" ? (
            <WhoseHandField
              id="sale-whose-hand"
              onChange={(heldBy) => edit({ heldBy })}
              value={answers.heldBy}
            />
          ) : null}
        </div>
      </SheetPart>

      <SheetPart title={t("sale.groupTransport")}>
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField
            id="sale-destination"
            label={t("sale.destination")}
            maxLength={200}
            onChange={(destination) => edit({ destination })}
            required
            value={answers.destination}
          />
          <TextField
            id="sale-vehicle"
            label={t("sale.vehicle")}
            maxLength={60}
            onChange={(vehicle) => edit({ vehicle })}
            required
            value={answers.vehicle}
          />
          <TextField
            id="sale-driver"
            label={t("sale.driver")}
            maxLength={120}
            onChange={(driver) => edit({ driver })}
            required
            value={answers.driver}
          />
        </div>
        <TextField
          hint={t("sale.noteWhy")}
          id="sale-note"
          label={t("sale.note")}
          maxLength={300}
          onChange={(note) => edit({ note })}
          value={answers.note}
        />
      </SheetPart>
    </FormSheet>
  );
};
