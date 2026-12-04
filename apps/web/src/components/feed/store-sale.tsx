import type { PaymentMethod } from "@OpenFarm/domain";
import { farmDayOf, roundMoney } from "@OpenFarm/domain";
import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import { HandCoins, Store } from "lucide-react";
import { useState } from "react";

import {
  CorrectionDialog,
  useCorrecting,
} from "@/components/correction-dialog";
import { PersonPicker } from "@/components/counterparties/person-picker";
import { CropField, useCropsToName } from "@/components/crops/crop-field";
import {
  ActionsHeader,
  DataTable,
  createListColumns,
  listHeader,
  useListTable,
} from "@/components/data-table";
import { HowPaid } from "@/components/how-paid";
import { Nothing, SaidDate } from "@/components/list-cells";
import { EmptyState, Loaded, Notice, Section } from "@/components/page";
import {
  FormField,
  FormSheet,
  NativeSelect,
  WorkedOut,
} from "@/components/page-kit";
import type { AccountTyped } from "@/components/payment-method";
import { accountSent, NO_ACCOUNT } from "@/components/payment-method";
import { ReceivableFields } from "@/components/receivable-fields";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { namesIn } from "@/lib/names-in";
import {
  NO_RECEIVABLE,
  receivableComplete,
  receivableSent,
  somethingPaid,
} from "@/lib/receivable";
import { useSaveKey } from "@/lib/save-key";
import { storeUnit, storeUnitEach } from "@/lib/store-units";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

// Store Sales on the screens (ADR 0043): grass, maize, silage and organic manure sold out of the farm's stores.

/** Something that may be sold: what there is of it, and — for feed — how fast the farm's own animals eat it. */
export interface Sellable {
  source: "feed" | "product";
  id: string;
  nameBn: string;
  nameEn: string | null;
  unit: string;
  onHand: number;
  /** Nothing for a product, or a feed nobody has been fed lately. */
  fedPerDay: number | null;
}

const keyOf = (one: Pick<Sellable, "source" | "id">) =>
  `${one.source}:${one.id}`;

/** Everything there is any of, the feeds first: what is in neither store has nothing to sell. */
export const useSellable = (): Sellable[] => {
  const stock = useQuery(orpc.stock.onHand.queryOptions());
  const products = useQuery(orpc.farmProducts.list.queryOptions());
  return [
    ...(stock.data ?? [])
      .filter((one) => !one.retiredAt && one.onHand > 0)
      .map((one) => ({
        source: "feed" as const,
        id: one.feedItemId,
        nameBn: one.nameBn,
        nameEn: one.nameEn,
        unit: one.unit,
        onHand: one.onHand,
        fedPerDay: one.fedPerDay ?? null,
      })),
    ...(products.data ?? [])
      .filter((one) => !one.retiredAt && one.onHand > 0)
      .map((one) => ({
        source: "product" as const,
        id: one.id,
        nameBn: one.nameBn,
        nameEn: one.nameEn,
        unit: one.unit,
        onHand: one.onHand,
        fedPerDay: null,
      })),
  ];
};

/** Fewer days of feed left for the farm's own animals than this, and the sheet says so before it is sold. */
const DAYS_TO_WARN = 30;

/** What would be left once so much was sold — and, for feed, how long that feeds the farm's own animals. */
const WhatIsLeft = ({
  thing,
  quantity,
}: {
  thing: Sellable;
  quantity: number;
}) => {
  const { t, language } = useLanguage();
  const left = Math.round((thing.onHand - quantity) * 10) / 10;
  const unit = storeUnit(thing.unit, language);
  if (left < 0) {
    return (
      <Notice
        title={t("storeSale.notThatMuch", {
          amount: formatNumber(thing.onHand, language),
          unit,
        })}
        tone="danger"
      />
    );
  }
  const leaves = t("storeSale.leaves", {
    amount: formatNumber(left, language),
    unit,
  });
  if (thing.fedPerDay === null) {
    return <WorkedOut>{leaves}</WorkedOut>;
  }
  const days = Math.floor(left / thing.fedPerDay);
  const said = `${leaves} · ${t("storeSale.daysForOurOwn", { days })}`;
  return days < DAYS_TO_WARN ? (
    <Notice title={said} tone="warning" />
  ) : (
    <WorkedOut>{said}</WorkedOut>
  );
};

/** What it comes to: the rate by how much, until another sum is typed. */
const useWorth = (quantity: string) => {
  const [rate, setRate] = useState("");
  const [typed, setTyped] = useState<string | null>(null);
  const atTheRate = roundMoney(Number(rate) * Number(quantity));
  const worth = typed ?? (atTheRate > 0 ? String(atTheRate) : "");
  return {
    rate,
    worth,
    money: Number(worth),
    handleRate: (next: string) => {
      setRate(next);
      setTyped(null);
    },
    handleWorth: setTyped,
  };
};

/** The Crop what is sold was cut from, among those that gave any: the one, where only one did, until another is chosen. */
const useCropSoldOf = (thing: Sellable | undefined) => {
  const [chosen, setChosen] = useState<string | null>(null);
  const crops = useCropsToName(
    thing?.source === "feed" ? thing.id : "none of them"
  );
  const cropId = chosen ?? (crops.length === 1 ? (crops[0]?.id ?? "") : "");
  return {
    crops,
    cropId: crops.some((one) => one.id === cropId) ? cropId : "",
    handleChoose: setChosen,
  };
};

/**
 * Feed or a Farm Product sold out of the store: how much, at what rate, to whom, and what of it is left owing. What would be
 * left for the farm's own animals is said as it is typed. Opened from a row, with that thing already chosen.
 */
export const SellSheet = ({
  open,
  onOpenChange,
  startWith,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The thing's key, where it was opened from its own row. */
  startWith?: string;
}) => {
  const { t, language } = useLanguage();
  const things = useSellable();
  const [chosenKey, setChosenKey] = useState(startWith ?? "");
  const [quantity, setQuantity] = useState("");
  const [buyer, setBuyer] = useState("");
  const [soldOn, setSoldOn] = useState(() => farmDayOf(new Date()));
  const [note, setNote] = useState("");
  const [owed, setOwed] = useState(NO_RECEIVABLE);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [account, setAccount] = useState<AccountTyped>(NO_ACCOUNT);
  const [heldBy, setHeldBy] = useState("");
  const worth = useWorth(quantity);
  const once = useSaveKey();
  const thing = things.find((one) => keyOf(one) === chosenKey) ?? things[0];
  const ofCrop = useCropSoldOf(thing);
  const sell = useMutation(
    orpc.farmProducts.sell.mutationOptions({
      onError: once.refused,
      onSuccess: () => {
        once.saved();
        toast.success(t("storeSale.saved"));
        onOpenChange(false);
      },
    })
  );
  const paid = somethingPaid(owed);
  const sent = receivableSent(owed);
  const amount = Number(quantity);
  const ready =
    thing !== undefined &&
    amount > 0 &&
    !(amount > thing.onHand) &&
    worth.money > 0 &&
    buyer.trim() !== "" &&
    receivableComplete(owed, worth.money, false);
  return (
    <FormSheet
      description={t("storeSale.hint")}
      onOpenChange={onOpenChange}
      onSubmit={() => {
        if (!thing) {
          return;
        }
        sell.mutate({
          key: once.key,
          source: thing.source,
          id: thing.id,
          quantity: amount,
          worthMoney: worth.money,
          buyer: { name: buyer.trim() },
          soldOn,
          cropId: ofCrop.cropId || undefined,
          ...(sent.paidNowMoney === undefined
            ? {}
            : {
                credit: {
                  paidNowMoney: sent.paidNowMoney,
                  promisedBy: sent.promisedBy,
                },
              }),
          paymentMethod: method,
          ...accountSent(method, account),
          ...(method === "cash" && heldBy ? { heldBy } : {}),
          note: note.trim() || undefined,
        });
      }}
      open={open}
      pending={sell.isPending}
      ready={ready}
      submitLabel={t("storeSale.sell")}
      title={t("storeSale.sell")}
      wide
    >
      {thing ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="store-sale-thing" label={t("storeSale.what")}>
              <NativeSelect
                id="store-sale-thing"
                onChange={(event) => setChosenKey(event.target.value)}
                value={keyOf(thing)}
              >
                {things.map((one) => (
                  <option key={keyOf(one)} value={keyOf(one)}>
                    {namesIn(one, language).shown} (
                    {formatNumber(one.onHand, language)}{" "}
                    {storeUnit(one.unit, language)})
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField id="store-sale-day" label={t("storeSale.day")}>
              <Input
                id="store-sale-day"
                max={farmDayOf(new Date())}
                onChange={(event) => setSoldOn(event.target.value)}
                required
                type="date"
                value={soldOn}
              />
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField
              id="store-sale-quantity"
              label={t("storeSale.quantity", {
                unit: storeUnit(thing.unit, language),
              })}
            >
              <Input
                id="store-sale-quantity"
                inputMode="decimal"
                max={thing.onHand}
                min={0}
                onChange={(event) => setQuantity(event.target.value)}
                required
                step={thing.unit === "bundle" ? "1" : "0.1"}
                type="number"
                value={quantity}
              />
            </FormField>
            <FormField
              id="store-sale-rate"
              label={t("storeSale.rate", {
                unit: storeUnitEach(thing.unit, language),
              })}
            >
              <Input
                id="store-sale-rate"
                inputMode="decimal"
                min={0}
                onChange={(event) => worth.handleRate(event.target.value)}
                step="0.01"
                type="number"
                value={worth.rate}
              />
            </FormField>
            <FormField id="store-sale-worth" label={t("storeSale.worth")}>
              <Input
                id="store-sale-worth"
                inputMode="decimal"
                min={0}
                onChange={(event) => worth.handleWorth(event.target.value)}
                required
                step="0.01"
                type="number"
                value={worth.worth}
              />
            </FormField>
          </div>
          {amount > 0 ? <WhatIsLeft quantity={amount} thing={thing} /> : null}
          <CropField
            crops={ofCrop.crops}
            id="store-sale-crop"
            onChange={ofCrop.handleChoose}
            value={ofCrop.cropId}
          />
          <FormField id="store-sale-buyer" label={t("receivable.buyer")}>
            <PersonPicker
              as="buyer"
              chosenId=""
              id="store-sale-buyer"
              name={buyer}
              onChoose={(him) => setBuyer(him.name)}
              onType={setBuyer}
              required
            />
          </FormField>
          <ReceivableFields
            idPrefix="store-sale"
            onType={(patch) => setOwed((current) => ({ ...current, ...patch }))}
            promiseRequired={false}
            typed={owed}
            worthMoney={worth.money}
          />
          {paid ? (
            <HowPaid
              account={account}
              heldBy={heldBy}
              id="store-sale"
              onAccount={setAccount}
              onHeldBy={setHeldBy}
              onMethod={setMethod}
              paymentMethod={method}
            />
          ) : null}
          <FormField id="store-sale-note" label={t("held.note")}>
            <Input
              id="store-sale-note"
              maxLength={300}
              onChange={(event) => setNote(event.target.value)}
              value={note}
            />
          </FormField>
        </>
      ) : (
        <p className="text-muted-foreground text-sm">
          {t("storeSale.nothingToSell")}
        </p>
      )}
    </FormSheet>
  );
};

/** The button that sells, with its sheet drawn fresh for each sale. */
export const SellButton = ({
  startWith,
  small = false,
}: {
  startWith?: string;
  small?: boolean;
}) => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        size={small ? "sm" : undefined}
        type="button"
        variant={small ? "outline" : "default"}
      >
        <HandCoins aria-hidden data-icon="inline-start" />
        {t("storeSale.sell")}
      </Button>
      {open ? (
        <SellSheet onOpenChange={setOpen} open startWith={startWith} />
      ) : null}
    </>
  );
};

type Sale = Awaited<ReturnType<typeof orpc.farmProducts.sales.call>>[number];

/** A sale taken back, with why: its money, what was owed and what was sold all go back where they were. */
const TakeSaleBack = ({ id }: { id: string }) => {
  const { t } = useLanguage();
  const correcting = useCorrecting({});
  const take = useMutation(orpc.farmProducts.correctSale.mutationOptions({}));
  return (
    <CorrectionDialog
      description={t("storeSale.takeBackHint")}
      onOpen={correcting.handleOpen}
      onSave={async (reason) => {
        await take.mutateAsync({
          id,
          reason,
          changes: { voided: { from: false, to: true } },
        });
      }}
      ready
      title={t("held.takeBack")}
      trigger={t("held.takeBack")}
    >
      {null}
    </CorrectionDialog>
  );
};

interface Cell {
  row: { original: Sale };
}

const DayCell = ({ row }: Cell) => <SaidDate at={row.original.soldOn} />;

const WhatCell = ({ row }: Cell) => {
  const { language } = useLanguage();
  const sale = row.original;
  return (
    <span className="flex flex-col">
      <span className="font-medium">{namesIn(sale, language).shown}</span>
      {sale.note ? (
        <span className="text-muted-foreground text-xs">{sale.note}</span>
      ) : null}
    </span>
  );
};

const QuantityCell = ({ row }: Cell) => {
  const { language } = useLanguage();
  return (
    <span className="whitespace-nowrap">
      {formatNumber(row.original.quantity, language)}{" "}
      {storeUnit(row.original.unit, language)}
    </span>
  );
};

const WorthCell = ({ row }: Cell) => {
  const asMoney = useMoney();
  return (
    <span className="font-medium">{asMoney(row.original.worthMoney)}</span>
  );
};

const OwedCell = ({ row }: Cell) => {
  const asMoney = useMoney();
  return row.original.leftOwingMoney > 0 ? (
    <span className="text-warning">{asMoney(row.original.leftOwingMoney)}</span>
  ) : (
    <Nothing />
  );
};

const ActsCell = ({ row }: Cell) => <TakeSaleBack id={row.original.id} />;

const column = createListColumns<Sale>();
const saleColumns = column.columns([
  column.accessor("soldOn", {
    header: listHeader("storeSale.day"),
    cell: DayCell,
  }),
  column.accessor("nameBn", {
    header: listHeader("storeSale.what"),
    cell: WhatCell,
  }),
  column.accessor("quantity", {
    header: listHeader("storeSale.col.quantity"),
    cell: QuantityCell,
    meta: { align: "end" },
  }),
  column.accessor("buyerName", { header: listHeader("receivable.buyer") }),
  column.accessor("worthMoney", {
    header: listHeader("storeSale.col.worth"),
    cell: WorthCell,
    meta: { align: "end" },
  }),
  column.accessor("leftOwingMoney", {
    header: listHeader("storeSale.col.leftOwing"),
    cell: OwedCell,
    meta: { align: "end" },
  }),
  column.display({
    id: "acts",
    header: ActionsHeader,
    cell: ActsCell,
    meta: { align: "end" },
  }),
]);

/** One sale on a phone: what and how much, to whom and when, and what it came to. */
const SaleCard = ({ sale }: { sale: Sale }) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const row = { original: sale };
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="flex min-w-0 flex-col gap-1">
        <WhatCell row={row} />
        <span className="text-muted-foreground text-xs">
          <QuantityCell row={row} /> · {sale.buyerName} ·{" "}
          <SaidDate at={sale.soldOn} />
        </span>
        {sale.leftOwingMoney > 0 ? (
          <span className="text-warning text-xs">
            {t("storeSale.leftOwing", {
              amount: asMoney(sale.leftOwingMoney),
            })}
          </span>
        ) : null}
      </span>
      <span className="flex flex-col items-end gap-1">
        <WorthCell row={row} />
        <ActsCell row={row} />
      </span>
    </div>
  );
};

const saleCard = (sale: Sale) => <SaleCard sale={sale} />;

/** What was sold out of the farm's stores, the latest first, and the button that sells. */
export const SoldTab = () => {
  const { t } = useLanguage();
  const sales = useQuery(orpc.farmProducts.sales.queryOptions());
  const table = useListTable({
    columns: saleColumns,
    data: sales.data ?? [],
    getRowId: (sale) => sale.id,
  });
  return (
    <Section
      action={<SellButton />}
      description={t("storeSale.tabHint")}
      title={t("feed.tab.sold")}
    >
      <Loaded query={sales}>
        {(sales.data ?? []).length === 0 ? (
          <EmptyState bare icon={Store} title={t("storeSale.none")} />
        ) : (
          <DataTable
            card={saleCard}
            minWidth="52rem"
            pageSize={30}
            table={table}
          />
        )}
      </Loaded>
    </Section>
  );
};
