import { currencySign, formatDate, formatNumber } from "@OpenFarm/i18n";
import { useMutation, useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { ShoppingCart } from "lucide-react";

import {
  CorrectionAnswer,
  CorrectionChoice,
  CorrectionDialog,
  useCorrecting,
} from "@/components/correction-dialog";
import {
  ActionsHeader,
  DataTable,
  createListColumns,
  listHeader,
  useListTable,
} from "@/components/data-table";
import type { OlderRows } from "@/components/data-table";
import { LotAndExpiry } from "@/components/expiry";
import { Nothing, SaidDate } from "@/components/list-cells";
import { useIsOwner } from "@/components/money";
import { EmptyState, Loaded } from "@/components/page";
import { FilterBar, NativeSelect } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { amount as amountHeld, day, figure, voiding } from "@/lib/correcting";
import type { Before } from "@/lib/older";
import { NOT_YET, afterAFull, olderParts, useOlderAsked } from "@/lib/older";
import { orpc } from "@/utils/orpc";

import type { DrugProduct, Purchase } from "./drug-types";
import { productName } from "./drug-types";

/** How many purchases a page shows before the next. */
const HISTORY_PAGE = 20;

/** Medicine bought written up wrong: how many doses, what it cost, or the day — with the reason. Its money is put
 *  right with it. */
const PurchaseCorrection = ({ purchase }: { purchase: Purchase }) => {
  const { t } = useLanguage();
  const owner = useIsOwner();
  // Missing from an answer cached before medicine could be bought on credit.
  const paidNow = purchase.paidAtDeliveryMoney ?? null;
  const correcting = useCorrecting({
    voided: voiding(),
    doses: amountHeld(purchase.doses),
    priceMoney: amountHeld(purchase.priceMoney),
    paidAtDeliveryMoney: figure(paidNow),
    purchasedOn: day(purchase.purchasedOn),
  });
  const correct = useMutation(orpc.drugs.correctPurchase.mutationOptions({}));
  return (
    <CorrectionDialog
      onOpen={correcting.handleOpen}
      onSave={async (reason) => {
        await correct.mutateAsync({
          id: purchase.id,
          reason,
          changes: correcting.changes(),
        });
      }}
      ready={correcting.changed}
      title={t("correct.purchase")}
    >
      <CorrectionAnswer
        inputMode="numeric"
        label={t("drugs.doses")}
        onChange={(value) => correcting.set("doses", value)}
        type="number"
        value={correcting.typed.doses ?? ""}
      />
      <CorrectionAnswer
        inputMode="numeric"
        label={t("drugs.price")}
        onChange={(value) => correcting.set("priceMoney", value)}
        type="number"
        value={correcting.typed.priceMoney ?? ""}
      />
      {/* What was paid that day of one on a bill is the Owner's to put right, as on a feed lorry's. */}
      {owner && paidNow !== null ? (
        <CorrectionAnswer
          inputMode="decimal"
          label={t("drugs.paidNow")}
          onChange={(value) => correcting.set("paidAtDeliveryMoney", value)}
          type="number"
          value={correcting.typed.paidAtDeliveryMoney ?? ""}
        />
      ) : null}
      <CorrectionAnswer
        label={t("drugs.boughtOn")}
        onChange={(value) => correcting.set("purchasedOn", value)}
        type="date"
        value={correcting.typed.purchasedOn ?? ""}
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

const CorrectCell = ({ row }: { row: { original: Purchase } }) => (
  <PurchaseCorrection purchase={row.original} />
);

/** What one dose of a purchase came to. */
const perDose = (one: Purchase) =>
  one.doses > 0 ? Math.round((one.priceMoney / one.doses) * 100) / 100 : null;

const BoughtOnCell = ({ row }: { row: { original: Purchase } }) => (
  <span className="whitespace-nowrap">
    <SaidDate at={row.original.purchasedOn} />
  </span>
);

const DosesCell = ({ row }: { row: { original: Purchase } }) => {
  const { language } = useLanguage();
  return formatNumber(row.original.doses, language);
};

const PriceCell = ({ row }: { row: { original: Purchase } }) => {
  const { language } = useLanguage();
  return (
    <span className="font-medium whitespace-nowrap">
      {currencySign()}
      {formatNumber(row.original.priceMoney, language)}
    </span>
  );
};

const PerDoseCell = ({ row }: { row: { original: Purchase } }) => {
  const { language } = useLanguage();
  const each = perDose(row.original);
  if (each === null) {
    return <Nothing />;
  }
  return (
    <span className="whitespace-nowrap">
      {currencySign()}
      {formatNumber(each, language)}
    </span>
  );
};

/** Doses of this Lot still in the store, the first to expire given first; muted once it is all used. */
const LeftCell = ({ row }: { row: { original: Purchase } }) => {
  const { language } = useLanguage();
  const left = row.original.left ?? row.original.doses;
  return (
    <span className={left === 0 ? "text-muted-foreground" : "font-medium"}>
      {formatNumber(left, language)}
    </span>
  );
};

const LotCell = ({ row }: { row: { original: Purchase } }) => (
  <LotAndExpiry
    expiresOn={row.original.expiresOn}
    lotNumber={row.original.lotNumber}
    standing={row.original.standing}
  />
);

const column = createListColumns<Purchase>();
const purchaseColumns = column.columns([
  column.accessor((one) => new Date(one.purchasedOn).getTime(), {
    id: "purchasedOn",
    header: listHeader("drugs.boughtOn"),
    cell: BoughtOnCell,
  }),
  column.accessor("quantity", { header: listHeader("drugs.quantity") }),
  column.accessor("doses", {
    header: listHeader("drugs.doses"),
    cell: DosesCell,
    meta: { align: "end" },
  }),
  column.accessor("priceMoney", {
    header: listHeader("drugs.price"),
    cell: PriceCell,
    meta: { align: "end" },
  }),
  column.accessor((one) => perDose(one) ?? undefined, {
    id: "perDose",
    header: listHeader("drugs.col.perDose"),
    cell: PerDoseCell,
    meta: { align: "end" },
  }),
  column.accessor("sellerName", { header: listHeader("drugs.seller") }),
  column.accessor((one) => one.left ?? one.doses, {
    id: "left",
    header: listHeader("lots.col.left"),
    cell: LeftCell,
    meta: { align: "end" },
  }),
  // Sorted by the day it expires, soonest first, which is the order the store should be using it in.
  column.accessor((one) => one.expiresOn ?? undefined, {
    id: "lot",
    header: listHeader("lots.col.lot"),
    cell: LotCell,
  }),
  column.display({
    id: "correct",
    header: ActionsHeader,
    cell: CorrectCell,
    meta: { align: "end" },
  }),
]);

/** A purchase on a phone: the day and who sold it, what it cost large, how much and how many doses beneath. */
const PurchaseCard = ({ row }: { row: Purchase }) => {
  const { t, language } = useLanguage();
  const each = perDose(row);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-medium">{row.sellerName}</span>
        <span className="text-muted-foreground text-sm">
          {formatDate(row.purchasedOn, language)}
        </span>
      </div>
      <span className="text-lg font-semibold tabular-nums">
        {currencySign()}
        {formatNumber(row.priceMoney, language)}
      </span>
      <span className="text-muted-foreground text-xs tabular-nums">
        {row.quantity} ·{" "}
        {t("drugs.dosesHeld", { doses: formatNumber(row.doses, language) })}
        {each === null
          ? ""
          : ` · ${t("drugs.perDose", { amount: formatNumber(each, language) })}`}
      </span>
      <LotAndExpiry
        expiresOn={row.expiresOn}
        lotNumber={row.lotNumber}
        standing={row.standing}
      />
      <PurchaseCorrection purchase={row} />
    </div>
  );
};

const purchaseCard = (row: Purchase) => <PurchaseCard row={row} />;

/** What the list below adds up to: how many purchases, what they cost, and how many doses they held. */
const BoughtSummary = ({ purchases }: { purchases: Purchase[] }) => {
  const { t, language } = useLanguage();
  if (purchases.length === 0) {
    return null;
  }
  const amount = purchases.reduce((sum, one) => sum + one.priceMoney, 0);
  const doses = purchases.reduce((sum, one) => sum + one.doses, 0);
  return (
    <p className="text-muted-foreground text-sm tabular-nums">
      {t("drugs.boughtSummary", {
        count: formatNumber(purchases.length, language),
        amount: formatNumber(amount, language),
        doses: formatNumber(doses, language),
      })}
    </p>
  );
};

/** One product's purchases, as a table where there is room and cards on a phone. */
const PurchaseList = ({
  purchases,
  older,
}: {
  purchases: Purchase[];
  older: OlderRows;
}) => {
  const { t } = useLanguage();
  const table = useListTable({
    columns: purchaseColumns,
    data: purchases,
    getRowId: (row) => row.id,
  });
  if (purchases.length === 0) {
    return (
      <EmptyState bare icon={ShoppingCart} title={t("drugs.noneBought")} />
    );
  }
  return (
    <DataTable
      card={purchaseCard}
      minWidth="44rem"
      older={older}
      pageSize={HISTORY_PAGE}
      table={table}
    />
  );
};

/** How many purchases of a medicine the farm sends at a time (`drugs.purchases`). */
const PURCHASES_READ = 100;

const purchasedOnOf = (one: Purchase) => one.purchasedOn;

/**
 * The medicine the farm has bought, a product at a time: chosen above, its purchases below, newest first, with what
 * they came to.
 */
export const PurchasesTab = ({
  products,
  productId,
  onProductChange,
}: {
  products: DrugProduct[];
  productId: string;
  onProductChange: (productId: string) => void;
}) => {
  const { t, language } = useLanguage();
  const chosen =
    products.find((product) => product.id === productId) ??
    products.find((product) => !product.retiredAt) ??
    products[0];
  const bought = useQuery({
    ...orpc.drugs.purchases.queryOptions({
      input: { drugProductId: chosen?.id ?? "" },
    }),
    enabled: chosen !== undefined,
  });
  // The older ones, a part at a time, once somebody pages past the newest.
  const drugProductId = chosen?.id ?? "";
  const { asked, ask } = useOlderAsked(drugProductId);
  const start = afterAFull(PURCHASES_READ, purchasedOnOf)(bought.data ?? []);
  const olderRead = useInfiniteQuery({
    ...orpc.drugs.purchases.infiniteOptions({
      input: (before: Before) => ({ drugProductId, before }),
      initialPageParam: start ?? NOT_YET,
      getNextPageParam: afterAFull(PURCHASES_READ, purchasedOnOf),
    }),
    enabled: asked && start !== undefined,
  });
  const { rows: older, older: more } = olderParts(olderRead, {
    asked,
    ask,
    start,
    rowsOf: (part: Purchase[]) => part,
  });
  if (!chosen) {
    return <EmptyState icon={ShoppingCart} title={t("drugs.none")} />;
  }
  return (
    <div className="surface flex flex-col gap-4 p-4 md:p-5">
      <FilterBar className="border-b pb-4 sm:justify-between">
        <NativeSelect
          aria-label={t("prescribe.product")}
          className="sm:w-72"
          onChange={(event) => onProductChange(event.target.value)}
          value={chosen.id}
        >
          {products.map((product) => (
            <option key={product.id} value={product.id}>
              {product.retiredAt
                ? `${productName(product, language)} · ${t("drugs.retired")}`
                : productName(product, language)}
            </option>
          ))}
        </NativeSelect>
        <BoughtSummary purchases={bought.data ?? []} />
      </FilterBar>
      <Loaded query={bought}>
        <PurchaseList
          key={chosen.id}
          older={more}
          purchases={[...(bought.data ?? []), ...older]}
        />
      </Loaded>
    </div>
  );
};
