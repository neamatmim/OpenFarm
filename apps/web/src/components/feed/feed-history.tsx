import {
  FEED_IN_SHOWN,
  FEED_PACK_WORDS,
  SMALLEST_FEED_AMOUNT,
  feedUnitEach,
  feedUnitWord,
  isMadeFeed,
} from "@OpenFarm/domain";
import { currencySign, formatDate, formatNumber } from "@OpenFarm/i18n";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import { ClipboardList, Truck } from "lucide-react";
import { createContext, use, useCallback, useState } from "react";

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
import { LotAndExpiry } from "@/components/expiry";
import { Nothing } from "@/components/list-cells";
import {
  EmptyState,
  Loaded,
  SegmentedControl,
  StatusBadge,
  TableSkeleton,
} from "@/components/page";
import { FilterBar, NativeSelect } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import {
  amount as amountArrived,
  day,
  figure,
  voiding,
} from "@/lib/correcting";
import { useMoney } from "@/lib/money";
import { namesIn } from "@/lib/names-in";
import type { Before } from "@/lib/older";
import { NOT_YET, afterAFull, olderParts, useOlderAsked } from "@/lib/older";
import { orpc } from "@/utils/orpc";

import { AddCarriage, CarriageLines, CarriageSheet } from "./carriage";
import { inputsSaid } from "./feed-makings";
import { OtherName, TwoNames } from "./feed-name";
import type { Adjustment, Arrival, FeedItemRow } from "./feed-types";
import { PriceChange } from "./price-change";
import { ScaleBySeller } from "./scale-by-seller";

/** How many rows of a history a page shows before the next. */
const HISTORY_PAGE = 20;

/** Feed that came in written up wrong: how much, what it cost, or the day — with the reason. */
const ArrivalCorrection = ({ arrival }: { arrival: Arrival }) => {
  const { t, language } = useLanguage();
  // As the farm takes them: a tenth of the unit at least, and a price above nothing.
  const correcting = useCorrecting({
    voided: voiding(),
    quantity: figure(arrival.quantity, SMALLEST_FEED_AMOUNT),
    priceMoney: amountArrived(arrival.priceMoney),
    receivedOn: day(arrival.receivedOn),
  });
  const correct = useMutation(orpc.stock.correct.mutationOptions({}));
  return (
    <CorrectionDialog
      onOpen={correcting.handleOpen}
      onSave={async (reason) => {
        await correct.mutateAsync({
          id: arrival.id,
          reason,
          changes: correcting.changes(),
        });
      }}
      ready={correcting.changed}
      title={t("correct.arrival")}
    >
      <CorrectionAnswer
        inputMode="decimal"
        label={t("stock.quantity", {
          unit: feedUnitWord(arrival.unit, language),
        })}
        onChange={(value) => correcting.set("quantity", value)}
        type="number"
        value={correcting.typed.quantity ?? ""}
      />
      {arrival.kind === "harvest" ? null : (
        <CorrectionAnswer
          inputMode="numeric"
          label={t("stock.price")}
          onChange={(value) => correcting.set("priceMoney", value)}
          type="number"
          value={correcting.typed.priceMoney ?? ""}
        />
      )}
      <CorrectionAnswer
        label={t("stock.receivedOn")}
        onChange={(value) => correcting.set("receivedOn", value)}
        type="date"
        value={correcting.typed.receivedOn ?? ""}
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

interface ArrivalRow extends Arrival {
  mayCorrect: boolean;
}

const DayCell = ({ value }: { value: Date }) => {
  const { language } = useLanguage();
  return (
    <span className="whitespace-nowrap">{formatDate(value, language)}</span>
  );
};

const ReceivedOnCell = ({ row }: { row: { original: ArrivalRow } }) => (
  <DayCell value={row.original.receivedOn} />
);

/** What made feed was made from, beneath it: the inputs its Feed Making took out of the store. Nothing for feed bought
 *  or cut — or on an answer a phone kept from before feed was made on the farm. */
const MadeFrom = ({ arrival }: { arrival: Arrival }) => {
  const { t, language } = useLanguage();
  const making = arrival.making ?? null;
  return making ? (
    <span className="text-muted-foreground text-xs">
      {t("stock.madeFrom", { inputs: inputsSaid(making.inputs, language) })}
    </span>
  ) : null;
};

const ArrivalItemCell = ({ row }: { row: { original: ArrivalRow } }) => (
  <div className="flex flex-col">
    <TwoNames className="font-medium" named={row.original} />
    <MadeFrom arrival={row.original} />
  </div>
);

/** Bought, cut from the farm's own land, or made on the farm, as a word with its color. */
const KIND_BADGE = {
  purchase: { tone: "info", word: "stock.purchase" },
  harvest: { tone: "success", word: "stock.harvest" },
  made: { tone: "neutral", word: "stock.made" },
} as const;

const KindBadge = ({ kind }: { kind: Arrival["kind"] }) => {
  const { t } = useLanguage();
  // A word this screen does not know yet reads as bought, as every arrival once was.
  const badge = KIND_BADGE[kind] ?? KIND_BADGE.purchase;
  return <StatusBadge tone={badge.tone}>{t(badge.word)}</StatusBadge>;
};

const KindCell = ({ row }: { row: { original: ArrivalRow } }) => (
  <KindBadge kind={row.original.kind} />
);

/** What a trader's slip would say of a delivery: the bags or maunds it was typed as, or — for feed weighed in kg
 *  and typed in kilos — about how many maunds it came to. Nothing for feed counted any other way. */
const AsTheSlipSays = ({ arrival }: { arrival: Arrival }) => {
  const { t, language } = useLanguage();
  // An arrival from before packs could be typed has none on an old cached answer.
  const pack = arrival.pack ?? null;
  if (pack) {
    return t("stock.boughtAs", {
      count: formatNumber(pack.count, language),
      pack: FEED_PACK_WORDS[pack.kind][language],
    });
  }
  return arrival.maunds === null
    ? null
    : t("stock.maunds", { maunds: formatNumber(arrival.maunds, language) });
};

/** What the seller's slip said of a lot weighed on the farm's scale, and how far the scale came under or over it.
 *  Nothing for a lot nobody weighed — or on an answer a phone kept from before lots were weighed. */
const SlipLine = ({ arrival }: { arrival: Arrival }) => {
  const { t, language } = useLanguage();
  const slip = arrival.slipQuantity ?? null;
  if (slip === null) {
    return null;
  }
  const short = Math.round((slip - arrival.quantity) * 10) / 10;
  const said = t("stock.slipSaid", { slip: formatNumber(slip, language) });
  if (short === 0) {
    return <span className="text-muted-foreground text-xs">{said}</span>;
  }
  return (
    <span className="text-xs whitespace-nowrap">
      <span className="text-muted-foreground">{said} · </span>
      {short > 0 ? (
        <span className="text-warning font-medium">
          {t("stock.shortOnScale", { kg: formatNumber(short, language) })}
        </span>
      ) : (
        <span className="text-muted-foreground">
          {t("stock.overOnScale", { kg: formatNumber(-short, language) })}
        </span>
      )}
    </span>
  );
};

/** How much came in, and what the trader's slip said beneath it. */
const QuantityCell = ({ row }: { row: { original: ArrivalRow } }) => {
  const { language } = useLanguage();
  const one = row.original;
  return (
    <div className="flex flex-col items-end">
      <span className="whitespace-nowrap">
        {formatNumber(one.quantity, language)}{" "}
        {feedUnitWord(one.unit, language)}
      </span>
      <span className="text-muted-foreground text-xs whitespace-nowrap">
        <AsTheSlipSays arrival={one} />
      </span>
      <SlipLine arrival={one} />
    </div>
  );
};

/** What a unit of a purchase cost, and how that moved on the last purchase of the same feed. Nothing for a Harvest —
 *  or on an answer a phone kept from before prices per unit were said. */
const UnitPriceLine = ({ arrival }: { arrival: Arrival }) => {
  const { t, language } = useLanguage();
  const unitPrice = arrival.unitPriceMoney ?? null;
  if (unitPrice === null) {
    return null;
  }
  const change = arrival.priceChangePercent ?? null;
  return (
    <span className="text-muted-foreground text-xs whitespace-nowrap">
      {t("stock.averagePrice", {
        amount: formatNumber(Math.round(unitPrice * 100) / 100, language),
        unit: feedUnitEach(arrival.unit, language),
      })}
      {change === null ? null : (
        <>
          {" · "}
          <PriceChange percent={change} />
        </>
      )}
    </span>
  );
};

const PriceCell = ({ row }: { row: { original: ArrivalRow } }) => {
  const { language } = useLanguage();
  return row.original.priceMoney === null ? (
    <Nothing />
  ) : (
    <div className="flex flex-col items-end">
      <span className="whitespace-nowrap">
        {currencySign()}
        {formatNumber(row.original.priceMoney, language)}
      </span>
      <UnitPriceLine arrival={row.original} />
      <CarriageLines
        arrival={row.original}
        mayCorrect={row.original.mayCorrect}
      />
    </div>
  );
};

const SellerCell = ({ row }: { row: { original: ArrivalRow } }) =>
  row.original.sellerName ?? <Nothing />;

/** What is left of this delivery in the store, the first to expire fed first; muted once it is all fed out. */
const LeftCell = ({ row }: { row: { original: ArrivalRow } }) => {
  const { language } = useLanguage();
  const left = row.original.left ?? row.original.quantity;
  return (
    <span className={left === 0 ? "text-muted-foreground" : "font-medium"}>
      {formatNumber(left, language)} {feedUnitWord(row.original.unit, language)}
    </span>
  );
};

const LotCell = ({ row }: { row: { original: ArrivalRow } }) => (
  <LotAndExpiry
    expiresOn={row.original.expiresOn}
    lotNumber={row.original.lotNumber}
    standing={row.original.standing}
  />
);

/** Opens the sheet for what bringing a lot here cost, from its row: the list's, which holds the lots it may share with. */
const OpenCarriage = createContext<(arrival: Arrival) => void>(
  // Outside a list there is no sheet to open, and nothing to do.
  () => null
);

/** Its row's acts: what bringing it cost, for feed bought, and putting it right. */
const RowActs = ({ arrival }: { arrival: ArrivalRow }) => {
  const openCarriage = use(OpenCarriage);
  if (!arrival.mayCorrect || isMadeFeed(arrival)) {
    return null;
  }
  return (
    <span className="inline-flex items-center gap-1">
      {arrival.kind === "purchase" && arrival.priceMoney !== null ? (
        <AddCarriage onPress={() => openCarriage(arrival)} />
      ) : null}
      <ArrivalCorrection arrival={arrival} />
    </span>
  );
};

const CorrectCell = ({ row }: { row: { original: ArrivalRow } }) => (
  <RowActs arrival={row.original} />
);

const arrivalColumn = createListColumns<ArrivalRow>();
const arrivalColumns = arrivalColumn.columns([
  arrivalColumn.accessor((one) => new Date(one.receivedOn).getTime(), {
    id: "receivedOn",
    header: listHeader("stock.receivedOn"),
    cell: ReceivedOnCell,
  }),
  arrivalColumn.accessor("nameBn", {
    header: listHeader("stock.col.item"),
    cell: ArrivalItemCell,
  }),
  arrivalColumn.accessor((one) => one.kind, {
    id: "kind",
    header: listHeader("stock.kind"),
    cell: KindCell,
  }),
  arrivalColumn.accessor("quantity", {
    header: listHeader("stock.col.quantity"),
    cell: QuantityCell,
    meta: { align: "end" },
  }),
  arrivalColumn.accessor((one) => one.priceMoney ?? undefined, {
    id: "price",
    header: listHeader("stock.price"),
    cell: PriceCell,
    meta: { align: "end" },
  }),
  arrivalColumn.accessor((one) => one.sellerName ?? undefined, {
    id: "seller",
    header: listHeader("stock.seller"),
    cell: SellerCell,
  }),
  arrivalColumn.accessor((one) => one.left ?? one.quantity, {
    id: "left",
    header: listHeader("lots.col.left"),
    cell: LeftCell,
    meta: { align: "end" },
  }),
  arrivalColumn.accessor((one) => one.expiresOn ?? undefined, {
    id: "lot",
    header: listHeader("lots.col.lot"),
    cell: LotCell,
  }),
  arrivalColumn.display({
    id: "correct",
    header: ActionsHeader,
    cell: CorrectCell,
    meta: { align: "end" },
  }),
]);

/** A lot on a phone: what and how much on top, when, what it cost and from whom beneath. */
const ArrivalCard = ({ row }: { row: ArrivalRow }) => {
  const { language } = useLanguage();
  const asMoney = useMoney();
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{namesIn(row, language).shown}</span>
          <KindBadge kind={row.kind} />
        </div>
        <OtherName named={row} />
        <span className="font-semibold tabular-nums">
          {formatNumber(row.quantity, language)}{" "}
          {feedUnitWord(row.unit, language)}
          {row.maunds === null && !row.pack ? null : (
            <span className="text-muted-foreground text-xs font-normal">
              {" "}
              · <AsTheSlipSays arrival={row} />
            </span>
          )}
        </span>
        <span className="text-muted-foreground text-xs">
          {formatDate(row.receivedOn, language)}
          {row.kind !== "purchase" || row.priceMoney === null
            ? ""
            : ` · ${asMoney(row.priceMoney)} · ${row.sellerName ?? ""}`}
        </span>
        <SlipLine arrival={row} />
        <UnitPriceLine arrival={row} />
        <CarriageLines arrival={row} mayCorrect={row.mayCorrect} />
        <LotAndExpiry
          expiresOn={row.expiresOn}
          lotNumber={row.lotNumber}
          standing={row.standing}
        />
      </div>
      <RowActs arrival={row} />
    </div>
  );
};

const arrivalCard = (row: ArrivalRow) => <ArrivalCard row={row} />;

type KindFilter = "" | "purchase" | "harvest" | "made";

/** Every Feed Item a history names, once, for its filter. */
const ItemFilter = ({
  items,
  value,
  onChange,
}: {
  items: FeedItemRow[];
  value: string;
  onChange: (value: string) => void;
}) => {
  const { t, language } = useLanguage();
  return (
    <NativeSelect
      aria-label={t("stock.filterItem")}
      className="sm:w-56"
      onChange={(event) => onChange(event.target.value)}
      value={value}
    >
      <option value="">{t("stock.allItems")}</option>
      {items.map((item) => (
        <option key={item.id} value={item.id}>
          {namesIn(item, language).shown}
        </option>
      ))}
    </NativeSelect>
  );
};

const receivedOnOf = (arrival: Arrival) => arrival.receivedOn;

/** Feed that came into the store, newest first, filtered by Feed Item and by bought or grown, a page at a time. */
export const ArrivalsTab = ({
  arrivals,
  items,
  mayCorrect,
}: {
  arrivals: Arrival[];
  items: FeedItemRow[];
  mayCorrect: boolean;
}) => {
  const { t } = useLanguage();
  const [itemId, setItemId] = useState("");
  const [kind, setKind] = useState<KindFilter>("");
  // The lot whose carriage is being written, and the sheet's open state: kept apart so it closes without losing it.
  const [carrying, setCarrying] = useState<Arrival | null>(null);
  const [carriageOpen, setCarriageOpen] = useState(false);
  const openCarriage = useCallback((arrival: Arrival) => {
    setCarrying(arrival);
    setCarriageOpen(true);
  }, []);
  // One feed's arrivals asked of the farm, not picked out of the newest across every feed: daily cuts of napier
  // pushed a month-old concentrate lorry out of those.
  const ofOneFeed = useQuery({
    ...orpc.stock.feedIn.queryOptions({ input: { feedItemId: itemId } }),
    enabled: itemId !== "",
  });
  const newest = itemId === "" ? arrivals : (ofOneFeed.data ?? []);
  // The older arrivals, a part at a time, once somebody pages past the newest.
  const { asked, ask } = useOlderAsked(itemId);
  const start = afterAFull(FEED_IN_SHOWN, receivedOnOf)(newest);
  const olderRead = useInfiniteQuery({
    ...orpc.stock.feedIn.infiniteOptions({
      input: (before: Before) => ({
        ...(itemId === "" ? {} : { feedItemId: itemId }),
        before,
      }),
      initialPageParam: start ?? NOT_YET,
      getNextPageParam: afterAFull(FEED_IN_SHOWN, receivedOnOf),
    }),
    enabled: asked && start !== undefined,
  });
  const { rows: older, older: more } = olderParts(olderRead, {
    asked,
    ask,
    start,
    rowsOf: (part: Arrival[]) => part,
  });
  const read = [...newest, ...older];
  const shown = read.filter(
    (one) =>
      (itemId === "" || one.feedItemId === itemId) &&
      (kind === "" || kind === one.kind)
  );
  const table = useListTable({
    columns: arrivalColumns,
    data: shown.map((one) => ({ ...one, mayCorrect })),
    getRowId: (row) => row.id,
  });
  if (arrivals.length === 0) {
    return <EmptyState icon={Truck} title={t("stock.noArrivals")} />;
  }
  // One feed's arrivals are asked of the farm on their own, so "nothing for this filter" waits for its answer.
  const list =
    shown.length === 0 ? (
      <EmptyState bare icon={Truck} title={t("audit.empty")} />
    ) : (
      <DataTable
        card={arrivalCard}
        key={`${itemId}:${kind}`}
        minWidth="52rem"
        older={more}
        pageSize={HISTORY_PAGE}
        table={table}
      />
    );
  return (
    <OpenCarriage value={openCarriage}>
      <div className="flex flex-col gap-6">
        <ScaleBySeller />
        <div className="surface flex flex-col gap-4 p-4 md:p-5">
          <FilterBar className="border-b pb-4 sm:justify-between">
            <ItemFilter items={items} onChange={setItemId} value={itemId} />
            <SegmentedControl
              label={t("stock.kind")}
              name="arrival-kind"
              onChange={setKind}
              options={[
                { value: "", label: t("audit.all") },
                { value: "purchase", label: t("stock.purchase") },
                { value: "harvest", label: t("stock.harvest") },
                { value: "made", label: t("stock.made") },
              ]}
              value={kind}
            />
          </FilterBar>
          {itemId === "" ? (
            list
          ) : (
            <Loaded query={ofOneFeed} skeleton={<TableSkeleton />}>
              {list}
            </Loaded>
          )}
        </div>
        {carrying ? (
          <CarriageSheet
            bought={read}
            key={carrying.id}
            lot={carrying}
            onOpenChange={setCarriageOpen}
            open={carriageOpen}
          />
        ) : null}
      </div>
    </OpenCarriage>
  );
};

const CountedOnCell = ({ row }: { row: { original: Adjustment } }) => (
  <DayCell value={row.original.countedAt} />
);

const CountItemCell = ({ row }: { row: { original: Adjustment } }) => (
  <TwoNames className="font-medium" named={row.original} />
);

/** A figure from a Stock Count, in the reader's digits. */
const CountFigure = ({ value }: { value: number }) => {
  const { language } = useLanguage();
  return formatNumber(value, language);
};

const ExpectedCell = ({ row }: { row: { original: Adjustment } }) => (
  <CountFigure value={row.original.expected} />
);

const CountedCell = ({ row }: { row: { original: Adjustment } }) => (
  <CountFigure value={row.original.counted} />
);

/** The difference a count found, less in the danger color and more in the success color. */
const DifferenceCell = ({ row }: { row: { original: Adjustment } }) => {
  const { language } = useLanguage();
  const difference =
    Math.round((row.original.counted - row.original.expected) * 10) / 10;
  return (
    <span
      className={cn(
        "font-medium whitespace-nowrap tabular-nums",
        difference < 0 && "text-danger",
        difference > 0 && "text-success"
      )}
    >
      {difference > 0 ? "+" : ""}
      {formatNumber(difference, language)}
    </span>
  );
};

/** What a difference is worth at the store's price when counted: missing in the danger color; nothing for feed never
 *  bought, which has no price. Missing from an answer a phone kept from before counts were priced. */
const ValueCell = ({ row }: { row: { original: Adjustment } }) => {
  const asMoney = useMoney();
  const value = row.original.valueMoney;
  if (value === null || value === undefined) {
    return <Nothing />;
  }
  return (
    <span
      className={cn(
        "whitespace-nowrap tabular-nums",
        value < 0 && "text-danger font-medium"
      )}
    >
      {asMoney(value)}
    </span>
  );
};

const countColumn = createListColumns<Adjustment>();
const countColumns = countColumn.columns([
  countColumn.accessor((one) => new Date(one.countedAt).getTime(), {
    id: "countedAt",
    header: listHeader("money.col.date"),
    cell: CountedOnCell,
  }),
  countColumn.accessor("nameBn", {
    header: listHeader("stock.col.item"),
    cell: CountItemCell,
  }),
  countColumn.accessor("expected", {
    header: listHeader("stock.col.expected"),
    cell: ExpectedCell,
    meta: { align: "end" },
  }),
  countColumn.accessor("counted", {
    header: listHeader("stock.col.counted"),
    cell: CountedCell,
    meta: { align: "end" },
  }),
  countColumn.accessor((one) => one.counted - one.expected, {
    id: "difference",
    header: listHeader("mismatch.col.difference"),
    cell: DifferenceCell,
    meta: { align: "end" },
  }),
  countColumn.accessor((one) => one.valueMoney ?? 0, {
    id: "value",
    header: listHeader("stock.col.value"),
    cell: ValueCell,
    meta: { align: "end" },
  }),
  countColumn.accessor("reason", {
    header: listHeader("audit.reason"),
  }),
  countColumn.accessor((one) => one.countedByName ?? "—", {
    id: "countedBy",
    header: listHeader("stock.col.countedBy"),
  }),
]);

/** A count on a phone: the Feed Item and its difference on top, the figures and the reason beneath. */
const CountCard = ({ row }: { row: Adjustment }) => {
  const { t, language } = useLanguage();
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{namesIn(row, language).shown}</span>
        <span className="flex items-center gap-2">
          <DifferenceCell row={{ original: row }} />
          <ValueCell row={{ original: row }} />
        </span>
      </div>
      <OtherName named={row} />
      <span className="text-muted-foreground text-xs">
        {formatDate(row.countedAt, language)} ·{" "}
        {t("stock.adjustment", {
          expected: formatNumber(row.expected, language),
          counted: formatNumber(row.counted, language),
        })}
        {row.countedByName ? ` · ${row.countedByName}` : ""}
      </span>
      <span className="text-sm">{row.reason}</span>
    </div>
  );
};

const countCard = (row: Adjustment) => <CountCard row={row} />;

/** What the Stock Counts found against what the store was thought to hold, a page at a time. */
export const CountsTab = ({
  adjustments,
  items,
}: {
  adjustments: Adjustment[];
  items: FeedItemRow[];
}) => {
  const { t } = useLanguage();
  const [itemId, setItemId] = useState("");
  const shown = adjustments.filter(
    (one) => itemId === "" || one.feedItemId === itemId
  );
  const table = useListTable({
    columns: countColumns,
    data: shown,
    getRowId: (row) => row.id,
  });
  if (adjustments.length === 0) {
    return <EmptyState icon={ClipboardList} title={t("stock.noCounts")} />;
  }
  return (
    <div className="surface flex flex-col gap-4 p-4 md:p-5">
      <FilterBar className="border-b pb-4 sm:justify-between">
        <ItemFilter items={items} onChange={setItemId} value={itemId} />
      </FilterBar>
      <DataTable
        card={countCard}
        key={itemId}
        minWidth="56rem"
        pageSize={HISTORY_PAGE}
        table={table}
      />
    </div>
  );
};
