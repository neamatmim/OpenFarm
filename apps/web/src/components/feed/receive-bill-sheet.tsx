import type { FeedPack, PaymentMethod } from "@OpenFarm/domain";
import {
  FEED_PACK_WORDS,
  SMALLEST_FEED_AMOUNT,
  farmDayOf,
  feedUnitEach,
  feedUnitOf,
  feedUnitWord,
  maundsOf,
  quantityOfPacks,
} from "@OpenFarm/domain";
import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import {
  FormField,
  FormSheet,
  NativeSelect,
  UnitInput,
} from "@/components/page-kit";
import type { AccountTyped } from "@/components/payment-method";
import {
  NO_ACCOUNT,
  PaymentMethodField,
  accountSent,
} from "@/components/payment-method";
import { useLanguage } from "@/i18n/language-provider";
import { keptAmount } from "@/lib/feed-figures";
import { useMoney } from "@/lib/money";
import { namesIn } from "@/lib/names-in";
import { useRefused } from "@/lib/refused";
import {
  EMPTY_INVOICE,
  invoiceAfterSupplierChange,
  invoiceReady,
  invoiceSent,
} from "@/lib/supplier-invoice";
import type { SupplierInvoiceDraft } from "@/lib/supplier-invoice";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

import type { CarriageDraft } from "./carriage";
import {
  CarriageOnTheLot,
  NO_CARRIAGE,
  carriageReady,
  carriageSent,
} from "./carriage";
import type { FeedItemRow } from "./feed-types";
import {
  REFUSALS as SUPPLIER_WORDS,
  SupplierField,
  SupplierInvoiceFields,
} from "./supplier-fields";
import { NewSupplierSheet } from "./supplier-forms";

type CountedIn = "own" | FeedPack;

/** One feed on the bill, as it is typed. */
interface Line {
  /** The lot's id, made with the line: a second tap is the same lot. */
  id: string;
  feedItemId: string;
  countedIn: CountedIn;
  quantity: string;
  price: string;
  /** The bag's Lot Number and last day, and the farm's scale, where they are said — behind "more" on the line. */
  more: boolean;
  lotNumber: string;
  expiresOn: string;
  weighed: string;
}

interface Bill extends SupplierInvoiceDraft {
  seller: string;
  supplierId: string;
  creditDays: number;
  receivedOn: string;
  paymentMethod: PaymentMethod;
  account: AccountTyped;
  lines: Line[];
  carried: boolean;
  carriage: CarriageDraft;
  /** Made with the bill, for what bringing it cost: a second tap is the same carriage. */
  carriageId: string;
}

const freshLine = (feedItemId: string): Line => ({
  id: crypto.randomUUID(),
  feedItemId,
  countedIn: "own",
  quantity: "",
  price: "",
  more: false,
  lotNumber: "",
  expiresOn: "",
  weighed: "",
});

const freshBill = (feedItemId: string): Bill => ({
  ...EMPTY_INVOICE,
  seller: "",
  supplierId: "",
  creditDays: 0,
  receivedOn: farmDayOf(new Date()),
  paymentMethod: "cash",
  account: NO_ACCOUNT,
  lines: [freshLine(feedItemId)],
  carried: false,
  carriage: NO_CARRIAGE,
  carriageId: crypto.randomUUID(),
});

/** The ways a feed may be counted as it comes: its own unit, and for feed weighed in kilos maunds, and bags once the
 *  farm has said what its bags weigh. */
const waysToCount = (item: FeedItemRow): CountedIn[] => {
  if (feedUnitOf(item.unit) !== "kg") {
    return ["own"];
  }
  return item.bagSizeKg === null ? ["own", "maund"] : ["own", "bag", "maund"];
};

/** What a line says came, in the feed's own unit; nothing for what cannot be. */
const amountOf = (line: Line, item: FeedItemRow): number | null => {
  const typed = Number(line.quantity);
  if (!(typed > 0)) {
    return null;
  }
  const countedIn = waysToCount(item).includes(line.countedIn)
    ? line.countedIn
    : "own";
  if (countedIn === "own") {
    return keptAmount(typed);
  }
  const packed = quantityOfPacks(
    { kind: countedIn, count: typed },
    { unit: feedUnitOf(item.unit), bagSizeKg: item.bagSizeKg }
  );
  return "quantity" in packed ? keptAmount(packed.quantity) : null;
};

/** The farm's scale on a line, where it was weighed and the feed is counted in kilos; nothing where it was not. */
const weighedOf = (line: Line, item: FeedItemRow): number | null =>
  feedUnitOf(item.unit) === "kg" &&
  line.weighed.trim() !== "" &&
  Number(line.weighed) >= SMALLEST_FEED_AMOUNT
    ? Number(line.weighed)
    : null;

/** Whether the bag's last day had gone by before it came. Both are the farm's own days, so they sort as text. */
const expiredWhenBought = (line: Line, receivedOn: string): boolean =>
  line.expiresOn !== "" && line.expiresOn.localeCompare(receivedOn) === -1;

/** Whether a line says all a lot needs: a feed, how much, what it cost, and nothing typed that is not a weight or a day. */
const lineReady = (
  line: Line,
  item: FeedItemRow | undefined,
  receivedOn: string
): boolean =>
  item !== undefined &&
  amountOf(line, item) !== null &&
  Math.sign(Number(line.price)) === 1 &&
  !expiredWhenBought(line, receivedOn) &&
  (line.weighed.trim() === "" || weighedOf(line, item) !== null);

const totalOf = (lines: readonly Line[]) =>
  Math.round(
    lines.reduce((sum, one) => sum + (Number(one.price) || 0), 0) * 100
  ) / 100;

/** A line as the farm takes it. */
const lineSent = (line: Line, item: FeedItemRow) => {
  const countedIn = waysToCount(item).includes(line.countedIn)
    ? line.countedIn
    : "own";
  return {
    id: line.id,
    feedItemId: item.id,
    ...(countedIn === "own"
      ? { quantity: Number(line.quantity) }
      : { pack: { kind: countedIn, count: Number(line.quantity) } }),
    priceMoney: Number(line.price),
    weighed: weighedOf(line, item) ?? undefined,
    lotNumber: line.lotNumber.trim() || undefined,
    expiresOn: line.expiresOn || undefined,
  };
};

/** What a line comes to, worked out as it is typed: kilos from bags or maunds, maunds from kilos, and a unit's price. */
const LineWorkedOut = ({ line, item }: { line: Line; item: FeedItemRow }) => {
  const { t, language } = useLanguage();
  const amount = amountOf(line, item);
  if (amount === null) {
    return null;
  }
  const stored = weighedOf(line, item) ?? amount;
  const price = Number(line.price);
  const parts: string[] = [];
  if (line.countedIn !== "own" && waysToCount(item).includes(line.countedIn)) {
    parts.push(
      t("stock.comesTo", {
        quantity: formatNumber(Math.round(amount * 10) / 10, language),
        unit: feedUnitWord(item.unit, language),
      })
    );
  } else if (feedUnitOf(item.unit) === "kg") {
    parts.push(
      t("stock.maunds", { maunds: formatNumber(maundsOf(amount), language) })
    );
  }
  if (price > 0) {
    parts.push(
      t("stock.averagePrice", {
        amount: formatNumber(
          Math.round((price / stored) * 100) / 100,
          language
        ),
        unit: feedUnitEach(item.unit, language),
      })
    );
  }
  return (
    <p className="text-muted-foreground text-xs tabular-nums">
      {parts.join(" · ")}
    </p>
  );
};

/** One feed on the bill: which, how much and in what, what it cost — and, asked for, its lot, its day and the scale. */
const BillLine = ({
  line,
  index,
  items,
  receivedOn,
  onChange,
  onRemove,
}: {
  line: Line;
  index: number;
  items: FeedItemRow[];
  receivedOn: string;
  onChange: (line: Line) => void;
  /** Nothing for the only line: a bill has a feed on it. */
  onRemove: (() => void) | null;
}) => {
  const { t, language } = useLanguage();
  const item = items.find((one) => one.id === line.feedItemId) ?? items[0];
  const set = <K extends keyof Line>(key: K, value: Line[K]) =>
    onChange({ ...line, [key]: value });
  if (!item) {
    return null;
  }
  const ways = waysToCount(item);
  const countedIn = ways.includes(line.countedIn) ? line.countedIn : "own";
  const at = `bill-line-${line.id}`;
  const expired = expiredWhenBought(line, receivedOn);
  return (
    <li className="flex flex-col gap-3 rounded-md border p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-muted-foreground text-xs font-medium">
          {t("bill.lineNumber", { number: formatNumber(index + 1, language) })}
        </span>
        {onRemove ? (
          <Button
            aria-label={t("bill.removeLine")}
            onClick={onRemove}
            size="icon-sm"
            title={t("bill.removeLine")}
            type="button"
            variant="ghost"
          >
            <Trash2 aria-hidden />
          </Button>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <FormField
          className="col-span-2 sm:col-span-1"
          id={`${at}-item`}
          label={t("stock.col.item")}
        >
          <NativeSelect
            id={`${at}-item`}
            onChange={(event) => set("feedItemId", event.target.value)}
            value={item.id}
          >
            {items.map((one) => (
              <option key={one.id} value={one.id}>
                {namesIn(one, language).shown}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField id={`${at}-counted`} label={t("stock.countedIn")}>
          <NativeSelect
            disabled={ways.length === 1}
            id={`${at}-counted`}
            onChange={(event) =>
              set(
                "countedIn",
                ways.find((way) => way === event.target.value) ?? "own"
              )
            }
            value={countedIn}
          >
            {ways.map((way) => (
              <option key={way} value={way}>
                {way === "own"
                  ? feedUnitWord(item.unit, language)
                  : FEED_PACK_WORDS[way][language]}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField id={`${at}-quantity`} label={t("stock.howMuch")}>
          <UnitInput
            id={`${at}-quantity`}
            inputMode="decimal"
            min={0}
            onChange={(event) => set("quantity", event.target.value)}
            required
            step="0.1"
            type="number"
            unit={
              countedIn === "own"
                ? feedUnitWord(item.unit, language)
                : FEED_PACK_WORDS[countedIn][language]
            }
            value={line.quantity}
          />
        </FormField>
        <FormField id={`${at}-price`} label={t("stock.price")}>
          <Input
            id={`${at}-price`}
            inputMode="decimal"
            min={0}
            onChange={(event) => set("price", event.target.value)}
            required
            step="0.01"
            type="number"
            value={line.price}
          />
        </FormField>
      </div>
      <LineWorkedOut item={item} line={line} />
      {line.more ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField id={`${at}-lot`} label={t("lots.lotNumber")}>
            <Input
              autoComplete="off"
              id={`${at}-lot`}
              maxLength={60}
              onChange={(event) => set("lotNumber", event.target.value)}
              value={line.lotNumber}
            />
          </FormField>
          <FormField
            hint={expired ? t("refusal.expiredWhenBought") : undefined}
            id={`${at}-expires`}
            label={t("lots.expiresOn")}
          >
            <Input
              aria-invalid={expired}
              id={`${at}-expires`}
              min={receivedOn}
              onChange={(event) => set("expiresOn", event.target.value)}
              type="date"
              value={line.expiresOn}
            />
          </FormField>
          {feedUnitOf(item.unit) === "kg" ? (
            <FormField id={`${at}-weighed`} label={t("stock.weighed")}>
              <UnitInput
                id={`${at}-weighed`}
                inputMode="decimal"
                min={0}
                onChange={(event) => set("weighed", event.target.value)}
                step="0.1"
                type="number"
                unit={t("units.kgShort")}
                value={line.weighed}
              />
            </FormField>
          ) : null}
        </div>
      ) : (
        <Button
          className="self-start"
          onClick={() => set("more", true)}
          size="xs"
          type="button"
          variant="ghost"
        >
          {t("bill.more")}
        </Button>
      )}
    </li>
  );
};

/**
 * Feed bought on one bill (the Owner, 2026-12-11): the seller, the day, the invoice and the way it was paid said once,
 * and under them as many feeds as came — added one after another, as many as you like. Saved once: every feed its own
 * lot, all of them or none, and what bringing the lorry cost shared over them all.
 */
export const ReceiveBillSheet = ({
  items,
  feedItemId,
  onClose,
}: {
  items: FeedItemRow[];
  feedItemId?: string;
  onClose: () => void;
}) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const refused = useRefused(SUPPLIER_WORDS);
  const live = items.filter((item) => !item.retiredAt);
  const first = feedItemId ?? live[0]?.id ?? "";
  const [bill, setBill] = useState(() => freshBill(first));
  const [addingSupplier, setAddingSupplier] = useState(false);
  const set = <K extends keyof Bill>(key: K, value: Bill[K]) =>
    setBill((current) => ({ ...current, [key]: value }));
  const setLine = (line: Line) =>
    setBill((current) => ({
      ...current,
      lines: current.lines.map((one) => (one.id === line.id ? line : one)),
    }));
  const itemOf = (line: Line) =>
    live.find((one) => one.id === line.feedItemId) ?? live[0];
  const total = totalOf(bill.lines);
  const price = String(total);
  const ready =
    bill.seller.trim() !== "" &&
    bill.lines.length > 0 &&
    bill.lines.every((line) =>
      lineReady(line, itemOf(line), bill.receivedOn)
    ) &&
    invoiceReady(bill, bill.receivedOn, price, bill.creditDays) &&
    (!bill.carried || carriageReady(bill.carriage));

  const receive = useMutation(
    orpc.stock.receiveBill.mutationOptions({
      onSuccess: ({ ids }) => {
        toast.success(
          t("bill.recorded", { count: formatNumber(ids.length, language) })
        );
        onClose();
      },
      onError: refused,
    })
  );

  return (
    <>
      <FormSheet
        description={t("bill.description")}
        onOpenChange={(open) => {
          if (!open) {
            onClose();
          }
        }}
        onSubmit={() => {
          if (!ready) {
            return;
          }
          receive.mutate({
            seller: { name: bill.seller.trim() },
            supplierId: bill.supplierId || undefined,
            ...invoiceSent(bill, bill.receivedOn, price, bill.creditDays),
            receivedOn: bill.receivedOn,
            paymentMethod: bill.paymentMethod,
            ...(bill.onCredit && Number(bill.paidNow) === 0
              ? {}
              : accountSent(bill.paymentMethod, bill.account)),
            lines: bill.lines.flatMap((line) => {
              const item = itemOf(line);
              return item ? [lineSent(line, item)] : [];
            }),
            ...(bill.carried
              ? {
                  carriage: carriageSent(bill.carriage),
                  carriageId: bill.carriageId,
                }
              : {}),
          });
        }}
        open
        pending={receive.isPending}
        ready={ready}
        submitLabel={t("bill.save")}
        title={t("bill.title")}
        wide
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <SupplierField
              name={bill.seller}
              onChange={(supplier) =>
                setBill((current) => ({
                  ...current,
                  ...invoiceAfterSupplierChange(
                    current,
                    current.supplierId,
                    supplier.id
                  ),
                  seller: supplier.name,
                  supplierId: supplier.id,
                  creditDays: supplier.creditDays,
                }))
              }
              onNewSupplier={() => setAddingSupplier(true)}
              supplierId={bill.supplierId}
            />
          </div>
          <FormField id="bill-received-on" label={t("stock.receivedOn")}>
            <Input
              id="bill-received-on"
              max={farmDayOf(new Date())}
              onChange={(event) => set("receivedOn", event.target.value)}
              required
              type="date"
              value={bill.receivedOn}
            />
          </FormField>
        </div>

        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-medium">{t("bill.lines")}</h3>
          <ol className="flex flex-col gap-3">
            {bill.lines.map((line, index) => (
              <BillLine
                index={index}
                items={live}
                key={line.id}
                line={line}
                onChange={setLine}
                onRemove={
                  bill.lines.length > 1
                    ? () =>
                        setBill((current) => ({
                          ...current,
                          lines: current.lines.filter(
                            (one) => one.id !== line.id
                          ),
                        }))
                    : null
                }
                receivedOn={bill.receivedOn}
              />
            ))}
          </ol>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              onClick={() =>
                setBill((current) => ({
                  ...current,
                  lines: [...current.lines, freshLine(first)],
                }))
              }
              type="button"
              variant="outline"
            >
              <Plus aria-hidden data-icon="inline-start" />
              {t("bill.addLine")}
            </Button>
            <span className="text-sm font-medium tabular-nums">
              {t("bill.total", {
                amount: asMoney(total),
                count: formatNumber(bill.lines.length, language),
              })}
            </span>
          </div>
        </section>

        <SupplierInvoiceFields
          creditDays={bill.creditDays}
          draft={bill}
          onChange={(change) =>
            setBill((current) => ({ ...current, ...change }))
          }
          price={price}
          receivedOn={bill.receivedOn}
          supplierId={bill.supplierId}
        />
        {!bill.onCredit || Number(bill.paidNow) > 0 ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <PaymentMethodField
              account={{
                typed: bill.account,
                onChange: (account) => set("account", account),
              }}
              id="bill-paid-by"
              onChange={(method) => set("paymentMethod", method)}
              row
              value={bill.paymentMethod}
            />
          </div>
        ) : null}
        <CarriageOnTheLot
          draft={bill.carriage}
          idPrefix="bill-carriage"
          on={bill.carried}
          onChange={(carriage) => set("carriage", carriage)}
          onToggle={(on) => set("carried", on)}
        />
      </FormSheet>
      <NewSupplierSheet
        onClose={() => setAddingSupplier(false)}
        onCreated={(created) =>
          setBill((current) => ({
            ...current,
            ...invoiceAfterSupplierChange(
              current,
              current.supplierId,
              created.id
            ),
            seller: created.name,
            supplierId: created.id,
            creditDays: created.creditDays,
          }))
        }
        open={addingSupplier}
      />
    </>
  );
};
