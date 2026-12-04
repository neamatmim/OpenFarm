import type { PaymentMethod } from "@OpenFarm/domain";
import { Button } from "@OpenFarm/ui/components/button";
import { Checkbox } from "@OpenFarm/ui/components/checkbox";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { ComponentProps } from "react";
import { useState } from "react";

import { NumberNotHis } from "@/components/counterparties/number-not-his";
import { PersonPicker } from "@/components/counterparties/person-picker";
import {
  ChoiceCard,
  FormField,
  FormSheet,
  MoreFields,
  WorkedOut,
} from "@/components/page-kit";
import type { AccountTyped } from "@/components/payment-method";
import {
  accountSent,
  NO_ACCOUNT,
  PaymentMethodField,
} from "@/components/payment-method";
import { ReceivableFields, BuyerOwes } from "@/components/receivable-fields";
import { useLanguage } from "@/i18n/language-provider";
import { dispatchMoneySent, dispatchProblem } from "@/lib/dispatch-validation";
import type { BuyerTyping, ChosenBuyer } from "@/lib/milk-buyer-terms";
import {
  afterChoosing,
  afterNaming,
  mayFollow,
  NOBODY_PICKED,
} from "@/lib/milk-buyer-terms";
import { somethingPaid } from "@/lib/receivable";
import { useSaveKey } from "@/lib/save-key";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

import { worthOf } from "./milk-types";

const NOTHING_TYPED = {
  dispatchedAt: "",
  liters: "",
  buyerName: "",
  // The buyer chosen from the farm's list, where he was: that man, whatever the name box says.
  buyerId: "",
  buyerAddress: "",
  buyerPhone: "",
  deliveryNote: "",
  price: "",
  fat: "",
  snf: "",
  note: "",
};

type Typed = typeof NOTHING_TYPED;

/** What is typed in the sheet, what is said of the money, and whose terms are in the boxes. */
type SheetTyping = BuyerTyping<Typed>;

/** The sheet as it opens: nothing typed, nothing said of the money, nobody's terms in the boxes. */
const SHEET_OPENS: SheetTyping = {
  ...NOBODY_PICKED,
  form: NOTHING_TYPED,
};

/** Typed over, the buyer chosen is let go: the name is what stands now. */
const letGo = (typing: SheetTyping): SheetTyping => ({
  ...typing,
  form: { ...typing.form, buyerId: "" },
});

/** Words typed into a box, or nothing when the box was left empty. */
const written = (value: string): string | undefined =>
  value.trim() || undefined;

/** A figure typed into a box, or nothing when the box was left empty. */
const typed = (value: string): number | undefined =>
  value.trim() === "" ? undefined : Number(value);

/** One box of the Dispatch, labeled, holding what was typed into it. */
const DispatchInput = ({
  name,
  label,
  draft,
  onType,
  ...props
}: {
  name: keyof Typed;
  label: string;
  draft: Typed;
  onType: (name: keyof Typed, value: string) => void;
} & Omit<
  ComponentProps<typeof Input>,
  "id" | "name" | "onChange" | "value"
>) => (
  <FormField id={`dispatch-${name}`} label={label}>
    <Input
      id={`dispatch-${name}`}
      onChange={(event) => onType(name, event.target.value)}
      value={draft[name]}
      {...props}
    />
  </FormField>
);

/** A figure box: decimals, on the phone's number pad. */
const FIGURE = { inputMode: "decimal", step: "0.01", type: "number" } as const;

/** What the milk comes to at the price typed, worked out as it is typed, as the collector's slip would say it. */
const Worth = ({ form }: { form: Typed }) => {
  const { t } = useLanguage();
  const liters = Number(form.liters);
  const price = Number(form.price);
  if (!(liters > 0 && price > 0)) {
    return null;
  }
  return (
    <WorkedOut>
      {t("dispatch.worth", {
        liters,
        price,
        amount: worthOf(liters, price),
      })}
    </WorkedOut>
  );
};

/** How many of those who took milk lately are a press away. */
const LATELY = 4;

/** Those who took the farm's milk lately, the last first, each a press away: most farms hand it to the same one or two. */
const LatelyTo = ({
  buyers,
  chosenId,
  onChoose,
}: {
  buyers: Awaited<ReturnType<typeof orpc.milk.buyers.call>>;
  chosenId: string;
  onChoose: (buyer: ChosenBuyer) => void;
}) => {
  const { t } = useLanguage();
  if (buyers.length === 0) {
    return null;
  }
  return (
    <fieldset className="flex flex-wrap gap-2">
      <legend className="mb-1.5 text-sm font-medium">
        {t("dispatch.lately")}
      </legend>
      {buyers.slice(0, LATELY).map((one) => (
        <Button
          aria-pressed={chosenId === one.counterpartyId}
          key={one.counterpartyId}
          onClick={() => onChoose({ ...one, id: one.counterpartyId })}
          type="button"
          variant={chosenId === one.counterpartyId ? "default" : "outline"}
        >
          {one.name}
        </Button>
      ))}
    </fieldset>
  );
};

/**
 * Milk handed over at the gate, in a sheet beside the page: to whom, how much, at what price and how it was paid, which is
 * all most days ask. What the collector measured, the delivery note, and the buyer's place and phone as the Safe Food Act
 * wants them written are folded under those, and a buyer the farm knows brings the last two with him. What is typed
 * stays when the sheet is closed without recording, so a buyer's phone looked up is not typed twice. A buyer the farm
 * has handed milk to before is offered as his name is typed, and once named whole his last price, address and phone, and
 * whether he takes his milk on credit, go into the boxes still free — a collection center that pays on its round is then
 * on credit, not booked as paid. Named otherwise, his terms go back out.
 */
export const DispatchSheet = ({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t } = useLanguage();
  const once = useSaveKey();
  // What is typed, what is said of the money, and whose terms are in the boxes: one state, so naming a buyer changes
  // all three together.
  const [typing, setTyping] = useState(SHEET_OPENS);
  const { form, receivable, filledFrom, priceToFollow } = typing;
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [account, setAccount] = useState<AccountTyped>(NO_ACCOUNT);
  const buyers = useQuery({
    ...orpc.milk.buyers.queryOptions(),
    enabled: open,
  });
  const known = buyers.data;
  // A name typed before the farm's buyers had answered, or still typed from the last time the sheet was open, is
  // asked again once they do: the answer seen last is kept, and a new one names the buyer as it is drawn.
  const [buyersSeen, setBuyersSeen] = useState(known);
  if (known !== buyersSeen) {
    setBuyersSeen(known);
    if (known) {
      setTyping((current) =>
        afterNaming(current, current.form.buyerName, known)
      );
    }
  }
  const record = useMutation(
    orpc.milk.dispatch.mutationOptions({
      onSuccess: () => {
        once.saved();
        setTyping(SHEET_OPENS);
        toast.success(t("dispatch.recorded"));
        onOpenChange(false);
      },
      onError: once.refused,
    })
  );
  const handleType = (name: keyof Typed, value: string) =>
    setTyping((current) =>
      name === "buyerName"
        ? letGo(afterNaming(current, value, known ?? []))
        : { ...current, form: { ...current.form, [name]: value } }
    );
  const worthMoney = worthOf(Number(form.liters), Number(form.price));
  const problem = dispatchProblem(form, receivable, worthMoney, priceToFollow);
  const box = { draft: form, onType: handleType };

  return (
    <FormSheet
      wide
      description={t("dispatch.sheetDescription")}
      onOpenChange={onOpenChange}
      onSubmit={() =>
        record.mutate({
          key: once.key,
          // Left empty, the milk is leaving now, by the farm's own clock.
          ...(form.dispatchedAt
            ? { dispatchedAt: new Date(form.dispatchedAt) }
            : {}),
          liters: Number(form.liters),
          buyer: {
            ...(form.buyerId ? { id: form.buyerId } : {}),
            name: form.buyerName,
            address: written(form.buyerAddress),
            phone: written(form.buyerPhone),
          },
          deliveryNote: written(form.deliveryNote),
          fatPercent: typed(form.fat),
          snfPercent: typed(form.snf),
          note: written(form.note),
          paymentMethod,
          ...(priceToFollow ? {} : accountSent(paymentMethod, account)),
          ...dispatchMoneySent({
            price: form.price,
            priceToFollow,
            receivable,
          }),
        })
      }
      open={open}
      pending={record.isPending}
      ready={problem === null}
      missing={problem ? { at: problem.at, said: t(problem.message) } : null}
      submitLabel={t("dispatch.save")}
      title={t("dispatch.recordAction")}
    >
      <div className="flex flex-col gap-2">
        <LatelyTo
          buyers={known ?? []}
          chosenId={form.buyerId}
          onChoose={(him) =>
            setTyping((current) => afterChoosing(current, him, known ?? []))
          }
        />
        <FormField id="dispatch-buyerName" label={t("dispatch.buyer")}>
          <PersonPicker
            as="buyer"
            chosenId={form.buyerId}
            id="dispatch-buyerName"
            name={form.buyerName}
            onChoose={(him) =>
              setTyping((current) => afterChoosing(current, him, known ?? []))
            }
            onType={(value) => handleType("buyerName", value)}
            required
          />
        </FormField>
        {filledFrom ? (
          <WorkedOut>
            {t(
              filledFrom.paysLater === true
                ? "dispatch.filledFromOnCredit"
                : "dispatch.filledFrom",
              { name: filledFrom.name }
            )}
          </WorkedOut>
        ) : null}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <DispatchInput
          {...box}
          {...FIGURE}
          label={t("dispatch.litersField")}
          min={0.01}
          name="liters"
          required
        />
        {priceToFollow ? null : (
          <DispatchInput
            {...box}
            {...FIGURE}
            label={t("dispatch.price")}
            min={0.01}
            name="price"
            required
          />
        )}
      </div>
      {priceToFollow ? null : <Worth form={form} />}
      {mayFollow(filledFrom) ? (
        <ChoiceCard htmlFor="dispatch-price-to-follow">
          <Checkbox
            checked={priceToFollow}
            id="dispatch-price-to-follow"
            onCheckedChange={(checked) =>
              setTyping((current) => ({
                ...current,
                priceToFollow: checked === true,
              }))
            }
          />
          <span className="flex flex-col gap-0.5">
            {t("dispatch.priceToFollow")}
            <span className="text-muted-foreground text-xs">
              {t("dispatch.priceToFollowHint")}
            </span>
          </span>
        </ChoiceCard>
      ) : null}
      <BuyerOwes name={form.buyerName} />
      {priceToFollow ? null : (
        <ReceivableFields
          idPrefix="dispatch-receivable"
          onType={(patch) =>
            setTyping((current) => ({
              ...current,
              receivable: { ...current.receivable, ...patch },
            }))
          }
          promiseRequired={false}
          typed={receivable}
          worthMoney={worthMoney}
        />
      )}
      {!priceToFollow && somethingPaid(receivable) ? (
        <PaymentMethodField
          account={{ typed: account, onChange: setAccount }}
          id="dispatch-paid-by"
          onChange={setPaymentMethod}
          value={paymentMethod}
        />
      ) : null}
      <NumberNotHis chosenId={form.buyerId} phone={form.buyerPhone} />

      <MoreFields description={t("dispatch.moreHint")} title={t("form.more")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <DispatchInput
            {...box}
            {...FIGURE}
            label={t("dispatch.fat")}
            name="fat"
          />
          <DispatchInput
            {...box}
            {...FIGURE}
            label={t("dispatch.snf")}
            name="snf"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <DispatchInput
            {...box}
            label={t("dispatch.deliveryNote")}
            name="deliveryNote"
          />
          <DispatchInput
            {...box}
            label={t("dispatch.when")}
            name="dispatchedAt"
            type="datetime-local"
          />
          <DispatchInput
            {...box}
            label={t("dispatch.buyerPhone")}
            name="buyerPhone"
            type="tel"
          />
          <DispatchInput
            {...box}
            label={t("dispatch.buyerAddress")}
            name="buyerAddress"
          />
        </div>
        <DispatchInput {...box} label={t("dispatch.note")} name="note" />
      </MoreFields>
    </FormSheet>
  );
};
