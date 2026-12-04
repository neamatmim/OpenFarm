import { formatNumber } from "@OpenFarm/i18n";
import { Button, buttonVariants } from "@OpenFarm/ui/components/button";
import { Link } from "@tanstack/react-router";
import { CalendarClock, CalendarX, Store } from "lucide-react";

import {
  ActionsHeader,
  DataTable,
  createListColumns,
  listHeader,
  useListTable,
} from "@/components/data-table";
import {
  CostCell,
  EstimateCell,
  KeepCell,
  PriceLine,
  useIsOwner,
} from "@/components/fattening/animal-prices";
import { TagLink } from "@/components/fattening/fattening-words";
import { Nothing } from "@/components/list-cells";
import { EmptyState, StatusBadge } from "@/components/page";
import { ViewAnimal } from "@/components/view-button";
import { useLanguage } from "@/i18n/language-provider";
import type { orpc } from "@/utils/orpc";

export type Sellable = Awaited<
  ReturnType<typeof orpc.sales.sellable.call>
>[number];

interface SellableRow extends Sellable {
  handleSell: (tagNumber: string) => void;
}

interface SellableCell {
  row: { original: SellableRow };
}

/** Promised to a buyer already: said beside her tag, and she goes to nobody else. An answer kept from before has no word of
 *  it. */
const PromisedTo = ({ row }: { row: SellableRow }) => {
  const { t } = useLanguage();
  return row.promisedTo ? (
    <StatusBadge icon={CalendarClock} tone="info">
      {t("reserve.promisedTo", { name: row.promisedTo.buyerName })}
    </StatusBadge>
  ) : null;
};

/** The one act on a Ready animal from here: selling her, with her already chosen in the sheet. */
const SellButton = ({ row }: { row: SellableRow }) => {
  const { t } = useLanguage();
  const { handleSell } = row;
  return (
    <Button onClick={() => handleSell(row.tagNumber)} size="sm" type="button">
      <Store aria-hidden data-icon="inline-start" />
      {t(row.promisedTo ? "reserve.handOver" : "sale.sellThis")}
    </Button>
  );
};

/** Her Eid has gone by and she is still here, Ready and unsold — said beside her tag. An answer kept from before has
 *  no word of it. */
const PastHerEid = ({ row }: { row: SellableRow }) => {
  const { t } = useLanguage();
  return row.windowClosed ? (
    <StatusBadge icon={CalendarX} tone="warning">
      {t("ready.windowClosed")}
    </StatusBadge>
  ) : null;
};

const TagCell = ({ row }: SellableCell) => (
  <span className="flex flex-wrap items-center gap-2">
    <TagLink tagNumber={row.original.tagNumber} />
    <PromisedTo row={row.original} />
    <PastHerEid row={row.original} />
  </span>
);

/** What she last weighed, or a dash for one never on the scale. */
const LastWeight = ({ kg }: { kg: number | null }) => {
  const { t, language } = useLanguage();
  if (kg === null) {
    return <Nothing />;
  }
  return (
    <span className="whitespace-nowrap">
      {t("intake.kg", { kg: formatNumber(kg, language) })}
    </span>
  );
};

const WeightCell = ({ row }: SellableCell) => (
  <LastWeight kg={row.original.latestKg} />
);

const SellCell = ({ row }: SellableCell) => (
  <div className="flex items-center justify-end gap-1">
    <SellButton row={row.original} />
    <ViewAnimal tagNumber={row.original.tagNumber} />
  </div>
);

const column = createListColumns<SellableRow>();
const sellableColumns = column.columns([
  column.accessor("tagNumber", {
    header: listHeader("animals.col.tag"),
    cell: TagCell,
  }),
  column.accessor("penName", { header: listHeader("animals.pen") }),
  column.accessor((row) => row.latestKg ?? undefined, {
    id: "latestKg",
    header: listHeader("sale.col.lastWeighed"),
    cell: WeightCell,
    sortUndefined: "last",
    meta: { align: "end" },
  }),
  column.display({
    id: "sell",
    header: ActionsHeader,
    cell: SellCell,
    meta: { align: "end" },
  }),
]);

const EstimateOfCell = ({ row }: SellableCell) => (
  <EstimateCell tagNumber={row.original.tagNumber} />
);

const CostOfCell = ({ row }: SellableCell) => (
  <CostCell tagNumber={row.original.tagNumber} />
);

const KeepOfCell = ({ row }: SellableCell) => (
  <KeepCell tagNumber={row.original.tagNumber} />
);

/** The same, with what each animal might fetch, what she has cost and keep or sell before the last column — a column
 *  each, since a list of a few animals has the room: the Owner's list. */
const sellableColumnsPriced = column.columns([
  ...sellableColumns.slice(0, -1),
  column.display({
    id: "estimate",
    header: listHeader("price.col.estimate"),
    cell: EstimateOfCell,
    meta: { align: "end" },
  }),
  column.display({
    id: "cost",
    header: listHeader("price.col.cost"),
    cell: CostOfCell,
    meta: { align: "end" },
  }),
  column.display({
    id: "keep",
    header: listHeader("keep.title"),
    cell: KeepOfCell,
  }),
  ...sellableColumns.slice(-1),
]);

/** A Ready animal on a phone: her tag and pen, what she last weighed, and the button that sells her with the way to her
 *  page under it. */
const SellableCard = ({ row }: { row: SellableRow }) => (
  <div className="flex items-center justify-between gap-3">
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <TagLink tagNumber={row.tagNumber} />
        <span className="text-muted-foreground text-sm">{row.penName}</span>
        <PromisedTo row={row} />
        <PastHerEid row={row} />
      </div>
      <span className="font-semibold tabular-nums">
        <LastWeight kg={row.latestKg} />
      </span>
      <PriceLine tagNumber={row.tagNumber} />
    </div>
    <div className="flex flex-col items-end gap-2">
      <SellButton row={row} />
      <ViewAnimal size="default" tagNumber={row.tagNumber} />
    </div>
  </div>
);

const sellableCard = (row: SellableRow) => <SellableCard row={row} />;

/**
 * The animals that can go this morning — confirmed Ready and clear of their days — each one button from the sale
 * sheet with her already chosen. When there are none, the way to the suggestions the Manager has still to answer.
 */
export const ReadyToGo = ({
  sellable,
  onSell,
}: {
  sellable: Sellable[];
  onSell: (tagNumber: string) => void;
}) => {
  const { t } = useLanguage();
  const owner = useIsOwner();
  const table = useListTable({
    columns: owner ? sellableColumnsPriced : sellableColumns,
    data: sellable.map((row) => ({ ...row, handleSell: onSell })),
    getRowId: (row) => row.id,
  });
  if (sellable.length === 0) {
    return (
      <EmptyState
        action={
          <Link
            className={buttonVariants({ variant: "outline" })}
            to="/ready-for-sale"
          >
            {t("nav.ready")}
          </Link>
        }
        description={t("sale.noneReadyHint")}
        icon={Store}
        title={t("sale.noneReady")}
      />
    );
  }
  return (
    <div className="surface flex flex-col gap-4 p-4 md:p-5">
      <DataTable
        card={sellableCard}
        minWidth={owner ? "64rem" : "36rem"}
        pageSize={20}
        table={table}
      />
    </div>
  );
};
