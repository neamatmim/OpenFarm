import type { PaymentMethod } from "@OpenFarm/domain";
import { farmDayOf } from "@OpenFarm/domain";
import {
  currencySign,
  formatDate,
  formatDigits,
  formatNumber,
} from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@OpenFarm/ui/components/dialog";
import { Input } from "@OpenFarm/ui/components/input";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ReceiptText } from "lucide-react";
import { useState } from "react";

import {
  CorrectionAnswer,
  CorrectionChoice,
  CorrectionDialog,
  useCorrecting,
} from "@/components/correction-dialog";
import { CropField, useCropsToName } from "@/components/crops/crop-field";
import { HowPaid } from "@/components/how-paid";
import { CategoryPicker } from "@/components/money/category-picker";
import {
  LookAlikeNotice,
  MoneyPersonField,
  NewPersonDetails,
  useIsANewPerson,
} from "@/components/money/money-person";
import { ChargedToField, SideField } from "@/components/money/side-field";
import type { SideChoice } from "@/components/money/side-field";
import { WageDrawsNote } from "@/components/money/wage-draws";
import { Notice } from "@/components/page";
import {
  ConfirmDialog,
  FormField,
  FormSheet,
  NativeSelect,
  WorkedOut,
} from "@/components/page-kit";
import type { AccountTyped } from "@/components/payment-method";
import { accountSent, NO_ACCOUNT } from "@/components/payment-method";
import { PhotoField } from "@/components/photo-field";
import { ReceivableFields } from "@/components/receivable-fields";
import { useLanguage } from "@/i18n/language-provider";
import {
  chargedToAnswer,
  chargedToSent,
  chargedToShown,
  EVERY_OWNER,
  FARMS_OWN,
} from "@/lib/charged-to";
import type { ChargedToChoice } from "@/lib/charged-to";
import { amount, note, optionalChoice, voiding } from "@/lib/correcting";
import { useMoney } from "@/lib/money";
import type { Photo } from "@/lib/photo";
import {
  NO_RECEIVABLE,
  receivableComplete,
  somethingPaid,
} from "@/lib/receivable";
import { useRefused } from "@/lib/refused";
import { useSaveKey } from "@/lib/save-key";
import { toast } from "@/lib/toast";
import { isANewName } from "@/lib/wage-run";
import { orpc } from "@/utils/orpc";

/** Takes a receipt photo, shrunk on the phone before it goes. */
const ReceiptField = ({
  id,
  onChange,
}: {
  id: string;
  onChange: (receipt: Photo | null) => void;
}) => {
  const { t } = useLanguage();
  const [chosen, setChosen] = useState(false);
  return (
    <FormField id={id} label={t("byHand.receipt")}>
      <PhotoField
        chosen={chosen}
        id={id}
        onPhoto={(photo) => {
          setChosen(photo !== null);
          onChange(photo);
        }}
        takeLabel="byHand.receiptTake"
      />
    </FormField>
  );
};

const NOTHING_TYPED = {
  categoryId: "",
  amount: "",
  counterparty: "",
  /** Somebody new's mobile and area, asked of nobody the farm has. */
  phone: "",
  place: "",
  wageMonth: "",
  note: "",
};

/** The entry as it will read in the register, worked out as it is typed: which way, and the taka grouped. */
const EntrySummary = ({
  direction,
  typedAmount,
}: {
  direction: "in" | "out";
  typedAmount: string;
}) => {
  const { t, language } = useLanguage();
  const entered = Number(typedAmount);
  if (!(entered > 0)) {
    return null;
  }
  return (
    <WorkedOut>
      {t(direction === "in" ? "byHand.in" : "byHand.out")} · {currencySign()}
      {formatNumber(entered, language)}
    </WorkedOut>
  );
};

/** The years a wage may be written for: this one and the two before, newest first. */
const WAGE_YEARS = 3;

/**
 * The month a wage pays for, as a month and a year chosen from lists. A browser's own month field draws dashes where a
 * month should be and speaks no Bangla; the Manager picks the month by its name instead. Stored as YYYY-MM.
 */
export const WageMonth = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) => {
  const { t, language } = useLanguage();
  const thisYear = Number(farmDayOf(new Date()).slice(0, 4));
  const [chosenYear = "", month = ""] = value.split("-");
  // The year is kept while no month is chosen yet, so picking the year first is not undone by picking the month.
  const [year, setYear] = useState(chosenYear || String(thisYear));
  const years = Array.from(
    { length: WAGE_YEARS },
    (_, back) => thisYear - back
  );
  const monthName = new Intl.DateTimeFormat(
    language === "bn" ? "bn-BD" : "en-GB",
    { month: "long", timeZone: "UTC" }
  );
  const pick = (nextYear: string, nextMonth: string) =>
    onChange(nextYear && nextMonth ? `${nextYear}-${nextMonth}` : "");
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">
        {t("byHand.wageMonth")}
      </legend>
      <div className="grid grid-cols-[1fr_7rem] gap-2">
        <NativeSelect
          aria-label={t("byHand.wageMonthName")}
          onChange={(event) => pick(year, event.target.value)}
          required
          value={month}
        >
          <option value="">{t("byHand.pickMonth")}</option>
          {Array.from({ length: 12 }, (_, index) => {
            const number = String(index + 1).padStart(2, "0");
            return (
              <option key={number} value={number}>
                {monthName.format(new Date(Date.UTC(2000, index, 1)))}
              </option>
            );
          })}
        </NativeSelect>
        <NativeSelect
          aria-label={t("byHand.wageYear")}
          onChange={(event) => {
            setYear(event.target.value);
            pick(event.target.value, month);
          }}
          value={year}
        >
          {years.map((one) => (
            <option key={one} value={String(one)}>
              {formatDigits(one, language)}
            </option>
          ))}
        </NativeSelect>
      </div>
    </fieldset>
  );
};

/** What the sheet may open with already filled: the Category, who, and a wage's month. */
export type EnterMoneyStart = Partial<
  Pick<
    typeof NOTHING_TYPED,
    "categoryId" | "counterparty" | "wageMonth" | "amount"
  >
> & {
  /** The Crop it is of, where it is written from a Crop's own page. */
  cropId?: string;
};

/** The entry the farm says this one looks like a second of, as it said it. */
interface LooksLike {
  name: string | null;
  amountMoney: number;
  day: string;
  categoryBn: string | null;
  categoryEn: string | null;
  recordedByName: string | null;
}

/** What the farm refused with, when it was that this looks entered already; nothing for any other refusal. */
const looksLike = (error: unknown): LooksLike | null => {
  const data = (
    error as { data?: { refusal?: unknown; match?: LooksLike } } | null
  )?.data;
  return data?.refusal === "looks_entered_already" && data.match
    ? data.match
    : null;
};

/**
 * Money that looks entered already, asked about before it is kept: the earlier entry, who wrote it, and whether this
 * really is a second — which the Owner hears of, when anybody else saves it again.
 */
const LooksEnteredDialog = ({
  twin,
  pending,
  onOpenChange,
  onSaveAgain,
}: {
  twin: LooksLike | null;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onSaveAgain: () => void;
}) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const me = useQuery(orpc.people.me.queryOptions());
  const theOwnerIsTold = !(me.data?.roles.includes("owner") ?? false);
  const category =
    language === "en"
      ? (twin?.categoryEn ?? twin?.categoryBn)
      : twin?.categoryBn;
  return (
    <ConfirmDialog
      confirmLabel={t("byHand.saveAgain")}
      description={
        twin ? (
          <>
            {t("byHand.looksEnteredSaid", {
              by: twin.recordedByName ?? t("byHand.somebody"),
              amount: asMoney(twin.amountMoney),
              name: twin.name ?? "",
              day: formatDate(new Date(twin.day), language, "date"),
              category: category ?? "",
            })}{" "}
            {theOwnerIsTold
              ? t("byHand.looksEnteredTold")
              : t("byHand.looksEnteredAsk")}
          </>
        ) : null
      }
      onConfirm={onSaveAgain}
      onOpenChange={onOpenChange}
      open={twin !== null}
      pending={pending}
      title={t("byHand.looksEntered")}
    />
  );
};

/**
 * Who money went to or came from, chosen from the farm's people or typed (`MoneyPersonField`) — and for a wage, whose
 * wage, chosen from everybody paid before and the farm's own people, so "Rahim Mia" is not a second Rahim. A name
 * nobody has is still typed.
 */
const WhoField = ({
  isWage,
  categoryId,
  value,
  onChange,
  people,
}: {
  isWage: boolean;
  categoryId: string;
  value: string;
  onChange: (value: string) => void;
  people: readonly string[] | undefined;
}) => {
  const { t } = useLanguage();
  return (
    <FormField
      className={isWage ? undefined : "sm:col-span-2"}
      id="entry-who"
      label={t(isWage ? "byHand.wagePerson" : "byHand.counterparty")}
    >
      {isWage ? (
        <>
          <Input
            autoComplete="off"
            id="entry-who"
            list="entry-who-people"
            onChange={(event) => onChange(event.target.value)}
            required
            value={value}
          />
          <datalist id="entry-who-people">
            {(people ?? []).map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </datalist>
        </>
      ) : (
        <MoneyPersonField
          categoryId={categoryId}
          id="entry-who"
          onChange={onChange}
          value={value}
        />
      )}
    </FormField>
  );
};

/** Said under a wage whose person nobody paid before is written as: a new person, or another spelling of one paid? */
const NewPersonNotice = ({
  name,
  people,
}: {
  name: string;
  people: readonly string[] | undefined;
}) => {
  const { t } = useLanguage();
  return people && isANewName(name, people) ? (
    <Notice title={t("byHand.newPerson")} tone="info" />
  ) : null;
};

/**
 * What is said and asked under the person: for a wage, whether the name is somebody paid before and what draws come off
 * it; for anybody else, a name that looks like one the farm has, and somebody new's mobile and area.
 */
const AboutWho = ({
  isWage,
  isNew,
  typed,
  wagePeople,
  onPatch,
}: {
  isWage: boolean;
  isNew: boolean;
  typed: typeof NOTHING_TYPED;
  wagePeople: readonly string[] | undefined;
  onPatch: (some: Partial<typeof NOTHING_TYPED>) => void;
}) =>
  isWage ? (
    <>
      <NewPersonNotice name={typed.counterparty} people={wagePeople} />
      <WageDrawsNote
        name={typed.counterparty}
        wageMoney={Number(typed.amount)}
      />
    </>
  ) : (
    <>
      <LookAlikeNotice name={typed.counterparty} />
      {isNew ? (
        <NewPersonDetails
          name={typed.counterparty}
          onType={onPatch}
          onUse={(name) =>
            onPatch({ counterparty: name, phone: "", place: "" })
          }
          typed={typed}
        />
      ) : null}
    </>
  );

/** One entry as the sheet sends it, as far as a sale left owing reads it. */
interface Sending {
  categoryId: string;
  amountMoney: number;
  occurredOn: string;
  counterparty: { name: string };
  paymentMethod: PaymentMethod;
  farmAccountId?: string;
  reference?: string;
  heldBy?: string;
  note?: string;
  side?: "dairy" | "fattening";
  cropId?: string;
  receipt?: Photo;
}

/**
 * Anything sold but cattle and milk may be left owing as they may — manure, empty sacks: money coming in that is the farm's
 * income. What he paid there and then is money; the rest stands in his Receivable.
 */
const useCreditSale = (
  chosen:
    | { direction: "in" | "out"; outsideTheResults?: boolean | undefined }
    | undefined,
  worthMoney: number,
  onSold: () => void
) => {
  const { t } = useLanguage();
  const once = useSaveKey();
  const [typed, setTyped] = useState(NO_RECEIVABLE);
  const selling = useMutation(
    orpc.receivables.sellOnCredit.mutationOptions({
      onSuccess: () => {
        once.saved();
        setTyped(NO_RECEIVABLE);
        onSold();
        toast.success(t("byHand.soldOnCredit"));
      },
      onError: once.refused,
    })
  );
  const offered =
    chosen?.direction === "in" && chosen.outsideTheResults !== true;
  const owed = offered && typed.owed;
  const nothingPaid = owed && !somethingPaid(typed);
  return {
    offered,
    owed,
    nothingPaid,
    typed,
    handleType: (patch: Partial<typeof typed>) =>
      setTyped((current) => ({ ...current, ...patch })),
    ready:
      !owed ||
      (receivableComplete(typed, worthMoney, false) &&
        Number(typed.paidNow) < worthMoney),
    pending: selling.isPending,
    sell: (sending: Sending) =>
      selling.mutate({
        key: once.key,
        buyer: sending.counterparty,
        categoryId: sending.categoryId,
        worthMoney: sending.amountMoney,
        paidNowMoney: Number(typed.paidNow),
        soldOn: sending.occurredOn,
        promisedBy: typed.promisedBy || undefined,
        paymentMethod: sending.paymentMethod,
        farmAccountId: sending.farmAccountId,
        reference: sending.reference,
        heldBy: sending.heldBy,
        side: sending.side,
        cropId: sending.cropId,
        note: sending.note,
        receipt: nothingPaid ? undefined : sending.receipt,
      }),
  };
};

/** Whether some of it is left owing, asked only of what may be. */
const LeftOwing = ({
  onCredit,
  worthMoney,
}: {
  onCredit: ReturnType<typeof useCreditSale>;
  worthMoney: number;
}) =>
  onCredit.offered ? (
    <ReceivableFields
      idPrefix="entry"
      onType={onCredit.handleType}
      promiseRequired={false}
      typed={onCredit.typed}
      worthMoney={worthMoney}
    />
  ) : null;

/** The Category the sheet is on: the one chosen, or — from a Crop's own page, until one is — what most of a Crop's costs are.
 *  None otherwise: it is somebody's to say. */
const openingCategory = <T extends { id: string; key: string | null }>(
  usable: readonly T[],
  chosenId: string,
  fromACrop: boolean
): T | undefined =>
  usable.find((one) =>
    chosenId === "" && fromACrop
      ? one.key === "crop_inputs"
      : one.id === chosenId
  );

/** What the sheet starts with: the Crop it is written from, if any, and its boxes. */
const startOf = ({ cropId = "", ...typed }: EnterMoneyStart = {}) => ({
  startingCrop: cropId,
  startTyped: { ...NOTHING_TYPED, ...typed },
});

/** Who the money was with, as sent: somebody new with the mobile and area typed for him, where they were. */
const personSent = (
  typed: { counterparty: string; phone: string; place: string },
  isNew: boolean
) => {
  const phone = isNew ? typed.phone.trim() : "";
  const address = isNew ? typed.place.trim() : "";
  return {
    name: typed.counterparty.trim(),
    ...(phone ? { phone } : {}),
    ...(address ? { address } : {}),
  };
};

/** Whether money under the Category chosen is a wage, and whether it may be a Crop's: no wage is, nor money that is no cost
 *  or income at all. */
const kindOf = (
  chosen:
    | { key: string | null; outsideTheResults?: boolean | undefined }
    | undefined
) => {
  const isWage = chosen?.key === "wages";
  return {
    isWage,
    mayBeACrops: !isWage && chosen?.outsideTheResults !== true,
  };
};

/** Whose it is as the sheet keeps it: the Side or the Crop chosen, whose animals of the Side money charged to the animals
 *  is split across, and what of them is sent. */
const useWhoseItWas = (startingCrop: string, open: boolean) => {
  const crops = useCropsToName();
  const [side, setSide] = useState<SideChoice>("");
  const [cropId, setCropId] = useState(startingCrop);
  const [chargedTo, setChargedTo] = useState<ChargedToChoice>(EVERY_OWNER);
  // The runs with animals to charge, as the Manager may read them: nothing about their money.
  const running = useQuery({
    ...orpc.ventures.running.queryOptions(),
    enabled: open,
  });
  return {
    crops,
    side,
    cropId,
    chargedTo,
    ventures: (running.data ?? []).map((one) => ({
      id: one.id,
      name: one.name,
    })),
    handleSide: (to: SideChoice) => {
      setSide(to);
      setChargedTo(EVERY_OWNER);
    },
    handleCrop: setCropId,
    handleChargedTo: setChargedTo,
    startAnother: () => {
      setSide("");
      setCropId(startingCrop);
      setChargedTo(EVERY_OWNER);
    },
    sent: (mayBeACrops: boolean, chargesTheAnimals: boolean) => ({
      side: side || undefined,
      cropId: (mayBeACrops && side === "" && cropId) || undefined,
      chargedTo:
        side !== "" && chargesTheAnimals ? chargedToSent(chargedTo) : undefined,
    }),
  };
};

/** Whose it was: a Side's, a Crop's, or the whole farm's. One or the other, so a Side chosen leaves no Crop to ask, and a
 *  Crop chosen no Side. */
const WhoseItWas = ({
  whose: { side, cropId, crops, handleSide, handleCrop },
  mayBeACrops,
}: {
  whose: ReturnType<typeof useWhoseItWas>;
  mayBeACrops: boolean;
}) => (
  <>
    {mayBeACrops && cropId !== "" ? null : (
      <SideField id="entry-side" onChange={handleSide} value={side} />
    )}
    {mayBeACrops && side === "" ? (
      <CropField
        crops={crops}
        id="entry-crop"
        onChange={handleCrop}
        value={cropId}
      />
    ) : null}
  </>
);

/** Whose animals of the Side it is charged to: asked only of money split across the animals of a Side, while some Venture
 *  keeps animals beside the Farm's. */
const ChargedToAsked = ({
  whose,
  chargesTheAnimals,
}: {
  whose: ReturnType<typeof useWhoseItWas>;
  chargesTheAnimals: boolean;
}) =>
  whose.side !== "" && chargesTheAnimals && whose.ventures.length > 0 ? (
    <ChargedToField
      id="entry-charged-to"
      onChange={whose.handleChargedTo}
      value={whose.chargedTo}
      ventures={whose.ventures}
    />
  ) : null;

/**
 * Money no record catches, entered by hand by the Manager in a sheet beside the register: how much, the day, the
 * Category, who with, how it was paid, a note, and a photo of the receipt. A wage names the month it pays for. What is
 * typed stays when the sheet is closed without entering it; a receipt photo is taken again.
 *
 * Opened from something that says what is missing — a Monthly Cost not entered, a wage — it starts with that filled.
 */
export const EnterMoneySheet = ({
  open,
  onOpenChange,
  startWith,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  startWith?: EnterMoneyStart;
}) => {
  const { t } = useLanguage();
  const onError = useRefused();
  // Asked only once the sheet opens: a page that keeps the sheet ready — the money page, the day's page — reads nothing
  // for it until somebody enters money.
  const categories = useQuery({
    ...orpc.money.categories.list.queryOptions(),
    enabled: open,
  });
  const { startingCrop, startTyped } = startOf(startWith);
  const [typed, setTyped] = useState(startTyped);
  const whose = useWhoseItWas(startingCrop, open);
  const [occurredOn, setOccurredOn] = useState(() => farmDayOf(new Date()));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [account, setAccount] = useState<AccountTyped>(NO_ACCOUNT);
  const [receipt, setReceipt] = useState<Photo | null>(null);
  // Whose hand the cash is in, where the Owner writes up somebody else's: hers where nothing is chosen.
  const [heldBy, setHeldBy] = useState("");
  const usable = (categories.data ?? []).filter(
    (one) => one.enterable && !one.retiredAt
  );
  const chosen = openingCategory(usable, typed.categoryId, startingCrop !== "");
  const { isWage, mayBeACrops } = kindOf(chosen);
  // A wage's person is the farm's own; anybody else new is asked his mobile and area.
  const isNew = useIsANewPerson(typed.counterparty) && !isWage;
  // Asked only of a wage: no other money names a person from the farm's list.
  const wagePeople = useQuery({
    ...orpc.money.wagePeople.queryOptions(),
    enabled: open && isWage,
  });
  const handleOpenChange = (opening: boolean) => {
    if (!opening) {
      // The file box is drawn afresh next time, so the photo it held goes with it.
      setReceipt(null);
    }
    onOpenChange(opening);
  };
  const [twin, setTwin] = useState<LooksLike | null>(null);
  const startAnother = () => {
    // The next entry is another one: its Side, how it was paid, the account and its transaction ID and its day are
    // its own to say, never the last one's carried over — only the Category is kept, for a run of the same kind.
    setTyped({ ...NOTHING_TYPED, categoryId: typed.categoryId });
    setOccurredOn(farmDayOf(new Date()));
    setPaymentMethod("cash");
    setAccount(NO_ACCOUNT);
    whose.startAnother();
    setHeldBy("");
    setTwin(null);
    handleOpenChange(false);
  };
  const onCredit = useCreditSale(chosen, Number(typed.amount), startAnother);
  const enter = useMutation(
    orpc.money.enter.mutationOptions({
      onSuccess: () => {
        startAnother();
        toast.success(t("byHand.entered"));
      },
      onError: (error) => {
        const earlier = looksLike(error);
        if (earlier) {
          setTwin(earlier);
          return;
        }
        onError(error);
      },
    })
  );
  const entry = (sameAgain: boolean) =>
    chosen
      ? {
          categoryId: chosen.id,
          amountMoney: Number(typed.amount),
          occurredOn,
          counterparty: personSent(typed, isNew),
          paymentMethod,
          ...accountSent(paymentMethod, account),
          ...(paymentMethod === "cash" && heldBy ? { heldBy } : {}),
          note: typed.note.trim() || undefined,
          wageMonth: isWage ? typed.wageMonth : undefined,
          ...whose.sent(mayBeACrops, chosen.chargedToAnimals),
          receipt: receipt ?? undefined,
          ...(sameAgain ? { sameAgain } : {}),
        }
      : null;
  const patch = (some: Partial<typeof NOTHING_TYPED>) =>
    setTyped((current) => ({ ...current, ...some }));
  const set = (key: keyof typeof NOTHING_TYPED) => (value: string) =>
    setTyped((current) => ({ ...current, [key]: value }));
  const complete =
    chosen !== undefined &&
    Number(typed.amount) > 0 &&
    typed.counterparty.trim() !== "" &&
    (!isWage || typed.wageMonth !== "") &&
    onCredit.ready;

  return (
    <FormSheet
      description={t("byHand.hint")}
      onOpenChange={handleOpenChange}
      onSubmit={() => {
        const sending = entry(false);
        if (sending && onCredit.owed) {
          onCredit.sell(sending);
          return;
        }
        if (sending) {
          enter.mutate(sending);
        }
      }}
      open={open}
      pending={enter.isPending || onCredit.pending}
      ready={complete}
      submitLabel={t("byHand.save")}
      title={t("byHand.title")}
      wide
    >
      {categories.data ? (
        <CategoryPicker
          categories={usable}
          chosen={chosen}
          onChoose={set("categoryId")}
        />
      ) : null}
      {chosen ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="entry-amount" label={t("byHand.amount")}>
              <Input
                id="entry-amount"
                inputMode="numeric"
                min={0}
                onChange={(event) => set("amount")(event.target.value)}
                required
                type="number"
                value={typed.amount}
              />
            </FormField>
            <FormField id="entry-on" label={t("byHand.on")}>
              <Input
                id="entry-on"
                onChange={(event) => setOccurredOn(event.target.value)}
                required
                type="date"
                value={occurredOn}
              />
            </FormField>
          </div>
          <EntrySummary
            direction={chosen.direction === "in" ? "in" : "out"}
            // What comes in today: of a sale left owing, what he paid there and then.
            typedAmount={onCredit.owed ? onCredit.typed.paidNow : typed.amount}
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <WhoField
              categoryId={chosen.id}
              isWage={isWage}
              onChange={set("counterparty")}
              people={wagePeople.data}
              value={typed.counterparty}
            />
            {isWage ? (
              <WageMonth onChange={set("wageMonth")} value={typed.wageMonth} />
            ) : null}
            <WhoseItWas mayBeACrops={mayBeACrops} whose={whose} />
          </div>
          <ChargedToAsked
            chargesTheAnimals={chosen.chargedToAnimals}
            whose={whose}
          />
          <AboutWho
            isNew={isNew}
            isWage={isWage}
            onPatch={patch}
            typed={typed}
            wagePeople={wagePeople.data}
          />

          <LeftOwing onCredit={onCredit} worthMoney={Number(typed.amount)} />
          {/* Left wholly owing, no money changed hands: there is no way it was paid to ask for, nor a slip of it. */}
          {onCredit.nothingPaid ? null : (
            <HowPaid
              account={account}
              direction={chosen?.direction}
              heldBy={heldBy}
              id="entry"
              onAccount={setAccount}
              onHeldBy={setHeldBy}
              onMethod={setPaymentMethod}
              paymentMethod={paymentMethod}
            />
          )}

          <FormField id="entry-note" label={t("byHand.note")}>
            <Input
              id="entry-note"
              maxLength={300}
              onChange={(event) => set("note")(event.target.value)}
              value={typed.note}
            />
          </FormField>
          {onCredit.nothingPaid ? null : (
            <ReceiptField id="entry-receipt" onChange={setReceipt} />
          )}
        </>
      ) : null}
      {categories.data ? null : <Skeleton className="h-64 rounded-xl" />}
      <LooksEnteredDialog
        onOpenChange={(opening) => {
          if (!opening) {
            setTwin(null);
          }
        }}
        onSaveAgain={() => {
          const sending = entry(true);
          if (sending) {
            enter.mutate(sending);
          }
        }}
        pending={enter.isPending}
        twin={twin}
      />
    </FormSheet>
  );
};

/** Shows the photo of a Money Event's receipt over the page, fetched only when somebody asks to see it. */
export const ReceiptLink = ({ id }: { id: string }) => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const receipt = useQuery({
    ...orpc.money.receipt.queryOptions({ input: { id } }),
    enabled: open,
  });
  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        size="sm"
        type="button"
        variant="ghost"
      >
        <ReceiptText aria-hidden data-icon="inline-start" />
        {t("byHand.showReceipt")}
      </Button>
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent className="sm:max-w-xl" closeLabel={t("common.close")}>
          <DialogHeader>
            <DialogTitle>{t("byHand.receipt")}</DialogTitle>
          </DialogHeader>
          {receipt.data ? (
            <img
              alt={t("byHand.receipt")}
              className="max-h-[70vh] w-full rounded-lg object-contain"
              src={`data:${receipt.data.contentType};base64,${receipt.data.data}`}
            />
          ) : (
            <Skeleton className="h-72 rounded-xl" />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

/** The runs a Herd Cost may be put right onto: those keeping animals, and the one it is on now whatever it has become. */
const useVenturesToCharge = (
  entered: {
    chargedTo: { ventureId: string | null } | null;
    chargedVentureName: string | null;
  },
  asked: boolean
) => {
  const running = useQuery({
    ...orpc.ventures.running.queryOptions(),
    enabled: asked,
  });
  const ventures = (running.data ?? []).map((one) => ({
    id: one.id,
    name: one.name,
  }));
  const onNow = entered.chargedTo?.ventureId;
  return onNow && !ventures.some((one) => one.id === onNow)
    ? [...ventures, { id: onNow, name: entered.chargedVentureName ?? "" }]
    : ventures;
};

/** The Side it belongs to, and whose animals of that Side it is charged to where its Category is the animals', put right. */
const SideAndWhose = ({
  correcting,
  chargedToAnimals,
  chargedToNow,
  ventures,
}: {
  correcting: ReturnType<typeof useCorrecting>;
  chargedToAnimals: boolean;
  /** Whose animals it is charged to now, as the choice shows it: put back when the Side is taken away, which lets it go. */
  chargedToNow: string;
  ventures: readonly { id: string; name: string }[];
}) => {
  const { t } = useLanguage();
  const onASide = (correcting.typed.side ?? "") !== "";
  return (
    <>
      <CorrectionChoice
        label={t("byHand.side")}
        onChange={(value) => {
          correcting.set("side", value);
          if (value === "") {
            correcting.set("chargedTo", chargedToNow);
          }
        }}
        options={[
          { value: "dairy", label: t("animals.side.dairy") },
          { value: "fattening", label: t("animals.side.fattening") },
        ]}
        unchosen={t("byHand.wholeFarm")}
        value={correcting.typed.side ?? ""}
      />
      {chargedToAnimals && onASide ? (
        <CorrectionChoice
          label={t("byHand.chargedTo")}
          onChange={(value) => correcting.set("chargedTo", value)}
          options={[
            { value: FARMS_OWN, label: t("byHand.chargedToFarm") },
            ...ventures.map((one) => ({
              value: one.id,
              label: t("byHand.chargedToVenture", { name: one.name }),
            })),
          ]}
          unchosen={t("byHand.chargedToAll")}
          value={correcting.typed.chargedTo ?? EVERY_OWNER}
        />
      ) : null}
    </>
  );
};

/**
 * Puts right money entered by hand: the amount, the note, the Side and whose animals of it, a receipt that came later —
 * with the reason, as any Correction. What it went to or came from, and its Category, stay; entering it again says that.
 */
export const CorrectEntered = ({
  entered,
}: {
  entered: {
    id: string;
    amountMoney: number;
    note: string | null;
    side: "dairy" | "fattening" | null;
    chargedToAnimals: boolean;
    chargedTo: { ventureId: string | null } | null;
    chargedVentureName: string | null;
  };
}) => {
  const { t } = useLanguage();
  const correcting = useCorrecting({
    voided: voiding(),
    amountMoney: amount(entered.amountMoney),
    note: note(entered.note),
    side: optionalChoice(entered.side),
    chargedTo: chargedToAnswer(entered.chargedTo),
  });
  const ventures = useVenturesToCharge(entered, entered.chargedToAnimals);
  // A receipt that came later changes no figure, and is a Correction all the same.
  const [receipt, setReceipt] = useState<Photo | null>(null);
  const correct = useMutation(orpc.money.correctEntered.mutationOptions({}));
  return (
    <CorrectionDialog
      onOpen={() => {
        correcting.handleOpen();
        setReceipt(null);
      }}
      onSave={async (reason) => {
        await correct.mutateAsync({
          id: entered.id,
          changes: correcting.changes(),
          receipt: receipt ?? undefined,
          reason,
        });
      }}
      ready={correcting.changed || receipt !== null}
      title={t("byHand.correct")}
      trigger={t("byHand.correct")}
    >
      <CorrectionAnswer
        inputMode="numeric"
        label={t("byHand.amount")}
        onChange={(value) => correcting.set("amountMoney", value)}
        type="number"
        value={correcting.typed.amountMoney ?? ""}
      />
      <CorrectionAnswer
        label={t("byHand.note")}
        onChange={(value) => correcting.set("note", value)}
        value={correcting.typed.note ?? ""}
      />
      <SideAndWhose
        chargedToAnimals={entered.chargedToAnimals}
        chargedToNow={chargedToShown(entered.chargedTo)}
        correcting={correcting}
        ventures={ventures}
      />
      <ReceiptField
        id={`correct-receipt-${entered.id}`}
        onChange={setReceipt}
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
