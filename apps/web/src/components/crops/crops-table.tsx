import { Link } from "@tanstack/react-router";

import {
  DataTable,
  createListColumns,
  listHeader,
  useListTable,
  LIST_PAGE,
} from "@/components/data-table";
import { Nothing, SaidDate } from "@/components/list-cells";
import { StatusBadge } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney, useMoneyRate } from "@/lib/money";
import { storeUnitEach } from "@/lib/store-units";

import type { CropRow } from "./crop-sheet";

interface Cell {
  row: { original: CropRow };
}

/** The land a Crop stands on, as one short line: which, and how much. */
const useLandSaid = (crop: Pick<CropRow, "field" | "landDecimals">) => {
  const { t } = useLanguage();
  return [
    crop.field,
    crop.landDecimals === null
      ? null
      : t("crops.decimals", { count: crop.landDecimals }),
  ]
    .filter(Boolean)
    .join(" · ");
};

const NameCell = ({ row }: Cell) => {
  const { t } = useLanguage();
  const crop = row.original;
  const land = useLandSaid(crop);
  return (
    <Link
      className="group flex min-w-0 flex-col gap-0.5 text-start outline-none"
      params={{ cropId: crop.id }}
      to="/crops/$cropId"
    >
      <span className="flex flex-wrap items-center gap-2">
        <span className="font-medium underline-offset-4 group-hover:underline group-focus-visible:underline">
          {crop.name}
        </span>
        {crop.endedOn ? (
          <StatusBadge tone="neutral">{t("crops.ended")}</StatusBadge>
        ) : null}
      </span>
      {land ? (
        <span className="text-muted-foreground text-sm">{land}</span>
      ) : null}
    </Link>
  );
};

const BegunCell = ({ row }: Cell) => <SaidDate at={row.original.startedOn} />;

const CostCell = ({ row }: Cell) => {
  const asMoney = useMoney();
  return asMoney(row.original.costMoney);
};

const GaveCell = ({ row }: Cell) => {
  const asMoney = useMoney();
  return asMoney(row.original.gaveMoney);
};

/** What it gave less what it cost: green or red once there is anything to say. As heavy as what it stands in. */
export const ResultSaid = ({ money }: { money: number }) => {
  const asMoney = useMoney();
  const tone = money < 0 ? "text-destructive" : "text-success";
  return (
    <span className={money === 0 ? undefined : tone}>{asMoney(money)}</span>
  );
};

const ResultCell = ({ row }: Cell) => (
  <span className="font-medium">
    <ResultSaid money={row.original.resultMoney} />
  </span>
);

const PerUnitCell = ({ row }: Cell) => {
  const { t, language } = useLanguage();
  const asRate = useMoneyRate();
  const { costPerUnitMoney, feeds } = row.original;
  return costPerUnitMoney === null ? (
    <Nothing />
  ) : (
    t("crops.each", {
      amount: asRate(costPerUnitMoney),
      unit: storeUnitEach(feeds[0]?.unit ?? "kg", language),
    })
  );
};

const column = createListColumns<CropRow>();
const columns = column.columns([
  column.accessor("name", {
    header: listHeader("crops.col.crop"),
    cell: NameCell,
  }),
  column.accessor("startedOn", {
    header: listHeader("crops.startedOn"),
    cell: BegunCell,
  }),
  column.accessor("costMoney", {
    header: listHeader("crops.cost"),
    cell: CostCell,
    meta: { align: "end" },
  }),
  column.accessor("gaveMoney", {
    header: listHeader("crops.gave"),
    cell: GaveCell,
    meta: { align: "end" },
  }),
  column.accessor("resultMoney", {
    header: listHeader("crops.result"),
    cell: ResultCell,
    meta: { align: "end" },
  }),
  column.accessor("costPerUnitMoney", {
    header: listHeader("crops.costEach"),
    cell: PerUnitCell,
    meta: { align: "end" },
  }),
]);

/** One Crop on a phone: its name and land, what it cost and gave, and what that came to. */
const CropCard = ({ crop }: { crop: CropRow }) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="flex min-w-0 flex-col gap-1">
        <NameCell row={{ original: crop }} />
        <span className="text-muted-foreground text-xs">
          {t("crops.cost")} {asMoney(crop.costMoney)} · {t("crops.gave")}{" "}
          {asMoney(crop.gaveMoney)}
        </span>
      </span>
      <span className="font-medium">
        <ResultSaid money={crop.resultMoney} />
      </span>
    </div>
  );
};

const cropCard = (crop: CropRow) => <CropCard crop={crop} />;

export const CropsTable = ({ crops }: { crops: CropRow[] }) => {
  const table = useListTable({
    columns,
    data: crops,
    getRowId: (crop) => crop.id,
  });
  return (
    <div className="surface p-4 md:p-5">
      <DataTable
        card={cropCard}
        minWidth="52rem"
        pageSize={LIST_PAGE}
        table={table}
      />
    </div>
  );
};
