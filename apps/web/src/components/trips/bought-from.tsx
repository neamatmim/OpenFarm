import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { useQuery } from "@tanstack/react-query";

import {
  DataTable,
  createListColumns,
  listHeader,
  useListTable,
} from "@/components/data-table";
import { Nothing } from "@/components/list-cells";
import { EmptyState, Loaded, Section } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import type { client } from "@/utils/orpc";
import { orpc } from "@/utils/orpc";

type Row = Awaited<
  ReturnType<typeof client.intakes.boughtFrom>
>["bySeller"][number];

interface RowCell {
  row: { original: Row };
}

const NameCell = ({ row }: RowCell) => (
  <span className="font-medium">{row.original.name}</span>
);

/** How many came from them, and when the last did. */
const BoughtCell = ({ row }: RowCell) => {
  const { t, language } = useLanguage();
  return (
    <span className="flex flex-col gap-0.5">
      <span className="tabular-nums">
        {formatNumber(row.original.bought, language)}
      </span>
      <span className="text-muted-foreground text-xs">
        {t("boughtFrom.last", {
          date: formatDate(
            new Date(row.original.lastArrivedAt),
            language,
            "date"
          ),
        })}
      </span>
    </span>
  );
};

const PerKgCell = ({ row }: RowCell) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const { moneyPerKg } = row.original;
  return moneyPerKg === null ? (
    <Nothing />
  ) : (
    <span className="whitespace-nowrap tabular-nums">
      {t("boughtFrom.perKg", { money: asMoney(moneyPerKg) })}
    </span>
  );
};

/** The middle one's gain a day since, and of how many the scale has measured. */
const GainCell = ({ row }: RowCell) => {
  const { t, language } = useLanguage();
  const { dailyGainKg, gainAnimals } = row.original;
  if (dailyGainKg === null) {
    return (
      <span className="text-muted-foreground text-xs">
        {t("boughtFrom.notWeighed")}
      </span>
    );
  }
  return (
    <span className="flex flex-col gap-0.5">
      <span className="whitespace-nowrap tabular-nums">
        {t("units.kgADay", { kg: formatNumber(dailyGainKg, language) })}
      </span>
      <span className="text-muted-foreground text-xs">
        {t("boughtFrom.weighedOf", {
          count: formatNumber(gainAnimals, language),
        })}
      </span>
    </span>
  );
};

/** What was lost in the first thirty days; in the warning's colour where anything was. */
const EarlyCell = ({ row }: RowCell) => {
  const { t, language } = useLanguage();
  const { died, culled, diagnosed, weighedShort } = row.original;
  const any = died + culled + diagnosed + weighedShort > 0;
  return any ? (
    <span className="text-warning text-xs tabular-nums">
      {t("boughtFrom.early", {
        died: formatNumber(died, language),
        culled: formatNumber(culled, language),
        diagnosed: formatNumber(diagnosed, language),
        weighedShort: formatNumber(weighedShort, language),
      })}
    </span>
  ) : (
    <span className="text-muted-foreground text-xs">
      {t("boughtFrom.noneLost")}
    </span>
  );
};

const column = createListColumns<Row>();
const rowColumns = column.columns([
  column.accessor("name", {
    header: listHeader("boughtFrom.col.name"),
    cell: NameCell,
  }),
  column.accessor("bought", {
    header: listHeader("boughtFrom.col.bought"),
    cell: BoughtCell,
    meta: { align: "end" },
  }),
  column.accessor((one) => one.moneyPerKg ?? undefined, {
    id: "perKg",
    header: listHeader("boughtFrom.col.perKg"),
    cell: PerKgCell,
    sortUndefined: "last",
    meta: { align: "end" },
  }),
  column.accessor((one) => one.dailyGainKg ?? undefined, {
    id: "gain",
    header: listHeader("boughtFrom.col.gain"),
    cell: GainCell,
    sortUndefined: "last",
    meta: { align: "end" },
  }),
  column.accessor(
    (one) => one.died + one.culled + one.diagnosed + one.weighedShort,
    {
      id: "early",
      header: listHeader("boughtFrom.col.early"),
      cell: EarlyCell,
      meta: { align: "end" },
    }
  ),
]);

/** One seller or livestock market on a phone: the name and how many, then the price, the gain and the losses. */
const RowCard = ({ one }: { one: Row }) => {
  const row = { original: one };
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-start justify-between gap-3">
        <NameCell row={row} />
        <BoughtCell row={row} />
      </div>
      <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <PerKgCell row={row} />
        <GainCell row={row} />
        <EarlyCell row={row} />
      </div>
    </div>
  );
};

const rowCard = (one: Row) => <RowCard one={one} />;

const Compared = ({ rows, title }: { rows: Row[]; title: string }) => {
  const table = useListTable({
    columns: rowColumns,
    data: rows,
    getRowId: (one) => one.name,
  });
  return rows.length === 0 ? null : (
    <Section title={title}>
      <DataTable card={rowCard} minWidth="44rem" pageSize={20} table={table} />
    </Section>
  );
};

/**
 * Where the farm's animals come from, compared: every seller and livestock market it bought from over the last year —
 * how many, what they cost a kilo, how they have grown since, and what was lost in the first thirty days (domain
 * `bought-from.ts`). Most animals come from a few of each (the Owner, 2026-12-01); this says which are worth going
 * back to. The Owner's.
 */
export const BoughtFrom = () => {
  const { t } = useLanguage();
  const compared = useQuery(orpc.intakes.boughtFrom.queryOptions());
  const bySeller = compared.data?.bySeller ?? [];
  const byLivestockMarket = compared.data?.byLivestockMarket ?? [];
  return (
    <Loaded query={compared}>
      {bySeller.length === 0 && byLivestockMarket.length === 0 ? (
        <EmptyState title={t("boughtFrom.none")} />
      ) : (
        <div className="flex flex-col gap-6">
          <p className="text-muted-foreground text-sm">
            {t("boughtFrom.hint")}
          </p>
          <Compared rows={bySeller} title={t("early.bySeller")} />
          <Compared
            rows={byLivestockMarket}
            title={t("early.byLivestockMarket")}
          />
        </div>
      )}
    </Loaded>
  );
};
