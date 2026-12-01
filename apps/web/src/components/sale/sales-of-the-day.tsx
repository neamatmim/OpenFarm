import type { PaperDocument } from "@OpenFarm/domain";
import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { ReceiptText, Truck } from "lucide-react";
import { useState } from "react";

import {
  ActionsHeader,
  DataTable,
  createListColumns,
  listHeader,
  useListTable,
} from "@/components/data-table";
import { TagLink } from "@/components/fattening/fattening-words";
import { EmptyState } from "@/components/page";
import { RowMenu } from "@/components/page-kit";
import { ReceivableOwed } from "@/components/receivable-fields";
import { SaleCorrection } from "@/components/sale-correction";
import { useSalePapers } from "@/components/sale/sale-papers";
import { useShrinkWords } from "@/components/sale/shrink-words";
import { PaperDialog } from "@/components/ventures/paper-dialog";
import { ViewAnimal } from "@/components/view-button";
import { useLanguage } from "@/i18n/language-provider";
import type { orpc } from "@/utils/orpc";

export type Sold = Awaited<ReturnType<typeof orpc.papers.day.call>>[number];

/** What can be done with one of the day's sales from this screen: its two papers, and — for the Manager or the
 *  Owner — a Correction. */
interface SalePapers {
  handleReceipt: (saleId: string) => void;
  handleCard: (saleId: string) => void;
  mayCorrect: boolean;
  busy: boolean;
}

/** A Correction as its own button, since it opens its own dialog, and the two papers in the menu beside it. */
const SaleActions = ({ sale, papers }: { sale: Sold; papers: SalePapers }) => {
  const { t } = useLanguage();
  const { handleReceipt, handleCard } = papers;
  return (
    <div className="flex items-center justify-end gap-1">
      {papers.mayCorrect ? <SaleCorrection sale={sale} /> : null}
      <RowMenu
        actions={[
          {
            label: t("sale.receipt"),
            icon: ReceiptText,
            handleSelect: () => handleReceipt(sale.id),
            disabled: papers.busy,
          },
          {
            label: t("sale.transportCard"),
            icon: Truck,
            handleSelect: () => handleCard(sale.id),
            disabled: papers.busy,
          },
        ]}
        label={t("sale.rowActions", { tag: sale.tagNumber })}
      />
    </div>
  );
};

interface SoldRow extends Sold {
  papers: SalePapers;
}

interface SoldCell {
  row: { original: SoldRow };
}

/** The hour a sale was made on the farm's clock: the day is the list's own, said over it, so the time alone is said. */
const timeOf = (when: Date, language: "bn" | "en") =>
  formatDate(new Date(when), language, "time");

/** Money, in the reader's digits. */
const Money = ({ value }: { value: number }) => {
  const { t, language } = useLanguage();
  return (
    <span className="whitespace-nowrap">
      {t("intake.money", { amount: formatNumber(value, language) })}
    </span>
  );
};

const TimeCell = ({ row }: SoldCell) => {
  const { language } = useLanguage();
  return (
    <span className="whitespace-nowrap tabular-nums">
      {timeOf(row.original.soldAt, language)}
    </span>
  );
};

const TagCell = ({ row }: SoldCell) => (
  <TagLink tagNumber={row.original.tagNumber} />
);

const BuyerCell = ({ row }: SoldCell) => (
  <span className="flex flex-col">
    <span className="font-medium">{row.original.buyerName}</span>
    <ReceivableOwed
      receivableMoney={row.original.receivableMoney}
      owingMoney={row.original.owingMoney}
      promisedBy={row.original.promisedBy}
    />
  </span>
);

/** What she weighed at the sale, and what she had lost since her last weighing on the farm beneath. */
const WeightCell = ({ row }: SoldCell) => {
  const { t, language } = useLanguage();
  const shrinkWords = useShrinkWords();
  // An answer kept from before shrink was worked out has none.
  const shrink = row.original.shrink ?? null;
  return (
    <div className="flex flex-col items-end">
      <span className="whitespace-nowrap">
        {t("intake.kg", { kg: formatNumber(row.original.weightKg, language) })}
      </span>
      {shrink ? (
        <span className="text-muted-foreground text-xs">
          {shrinkWords(shrink)}
        </span>
      ) : null}
    </div>
  );
};

/** What she fetched, and what that came to a kilo beneath. */
const PriceCell = ({ row }: SoldCell) => {
  const { t, language } = useLanguage();
  const { priceMoney, weightKg } = row.original;
  return (
    <div className="flex flex-col items-end">
      <span className="font-medium">
        <Money value={priceMoney} />
      </span>
      {weightKg > 0 ? (
        <span className="text-muted-foreground text-xs whitespace-nowrap">
          {t("intake.perKg", {
            amount: formatNumber(Math.round(priceMoney / weightKg), language),
          })}
        </span>
      ) : null}
    </div>
  );
};

/** The lorry she went on, and where to. */
const LoadCell = ({ row }: SoldCell) => (
  <div className="flex flex-col">
    <span className="whitespace-nowrap">{row.original.vehicle}</span>
    <span className="text-muted-foreground text-xs">
      {row.original.destination}
    </span>
  </div>
);

/** A Correction and the papers, and the way to her page after them. */
const ActionsCell = ({ row }: SoldCell) => (
  <div className="flex items-center justify-end gap-1">
    <SaleActions papers={row.original.papers} sale={row.original} />
    <ViewAnimal tagNumber={row.original.tagNumber} />
  </div>
);

const column = createListColumns<SoldRow>();
const soldColumns = column.columns([
  column.accessor((row) => new Date(row.soldAt).getTime(), {
    id: "soldAt",
    header: listHeader("sale.col.time"),
    cell: TimeCell,
  }),
  column.accessor("tagNumber", {
    header: listHeader("animals.col.tag"),
    cell: TagCell,
  }),
  column.accessor("buyerName", {
    header: listHeader("sale.soldTo"),
    cell: BuyerCell,
  }),
  column.accessor("weightKg", {
    header: listHeader("sale.weight"),
    cell: WeightCell,
    meta: { align: "end" },
  }),
  column.accessor("priceMoney", {
    header: listHeader("sale.price"),
    cell: PriceCell,
    meta: { align: "end" },
  }),
  column.accessor("vehicle", {
    header: listHeader("sale.groupTransport"),
    cell: LoadCell,
  }),
  column.display({
    id: "actions",
    header: ActionsHeader,
    cell: ActionsCell,
    meta: { align: "end" },
  }),
]);

/** A sale on a phone: which beast and when on top, what she fetched large, the buyer, her weight and the lorry
 *  beneath, and a Correction, the papers and the way to her page at the side. */
const SoldCard = ({ row }: { row: SoldRow }) => {
  const { t, language } = useLanguage();
  const shrinkWords = useShrinkWords();
  const shrink = row.shrink ?? null;
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <TagLink tagNumber={row.tagNumber} />
          <span className="text-muted-foreground text-xs tabular-nums">
            {timeOf(row.soldAt, language)}
          </span>
        </div>
        <span className="text-lg font-semibold tabular-nums">
          <Money value={row.priceMoney} />
        </span>
        <ReceivableOwed
          receivableMoney={row.receivableMoney}
          owingMoney={row.owingMoney}
          promisedBy={row.promisedBy}
        />
        <span className="text-muted-foreground text-xs">
          {[
            row.buyerName,
            t("intake.kg", { kg: formatNumber(row.weightKg, language) }),
            shrink ? shrinkWords(shrink) : null,
            row.vehicle,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </div>
      <div className="flex flex-col items-end gap-2">
        <SaleActions papers={row.papers} sale={row} />
        <ViewAnimal size="default" tagNumber={row.tagNumber} />
      </div>
    </div>
  );
};

const soldCard = (row: SoldRow) => <SoldCard row={row} />;

/** The day's sales as rows, each with its papers. */
const SoldTable = ({ sold, papers }: { sold: Sold[]; papers: SalePapers }) => {
  const table = useListTable({
    columns: soldColumns,
    data: sold.map((row) => ({ ...row, papers })),
    getRowId: (row) => row.id,
  });
  return (
    <DataTable
      card={soldCard}
      className="no-print"
      minWidth="56rem"
      table={table}
    />
  );
};

/**
 * One day's sales — today's unless another day was chosen — and the two papers each buyer leaves with.
 *
 * Asked for one at a time rather than printed with every sale: at Eid the receipt is written once
 * the man has finished buying, and it covers everything he took that morning. The paper asked for is drawn beneath
 * the list, ready to print.
 */
export const SalesOfTheDay = ({
  sold,
  mayCorrect,
  day,
}: {
  sold: Sold[];
  mayCorrect: boolean;
  /** The day said, for one that is not today; nothing for today. */
  day: string | null;
}) => {
  const { t, language } = useLanguage();
  const [paper, setPaper] = useState<PaperDocument | null>(null);
  const { askReceipt, askCard, busy } = useSalePapers(setPaper);

  if (sold.length === 0) {
    return (
      <div className="surface p-4 md:p-5">
        <EmptyState
          bare
          icon={ReceiptText}
          title={day ? t("sale.noneOnDay", { day }) : t("sale.noneToday")}
        />
      </div>
    );
  }

  const papers: SalePapers = {
    handleReceipt: askReceipt,
    handleCard: askCard,
    mayCorrect,
    busy,
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="surface flex flex-col gap-4 p-4 md:p-5">
        <p className="text-muted-foreground no-print border-b pb-4 text-sm">
          {day ? t("sale.dayHint") : t("sale.todayHint")}
        </p>
        <SoldTable papers={papers} sold={sold} />
      </div>
      <PaperDialog
        onClose={() => setPaper(null)}
        paper={paper}
        title={paper ? paper.title[language] : ""}
        wording={null}
      />
    </div>
  );
};
