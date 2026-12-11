import { formatNumber } from "@OpenFarm/i18n";
import { useQuery } from "@tanstack/react-query";

import {
  DataTable,
  createListColumns,
  listHeader,
  useListTable,
} from "@/components/data-table";
import { Loaded, Section, StatusBadge } from "@/components/page";
import { SummaryFigures } from "@/components/page-kit";
import { Line } from "@/components/ventures/venture-card";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { saidMonth } from "@/lib/months";
import type { client } from "@/utils/orpc";
import { orpc } from "@/utils/orpc";

type Kept = Awaited<ReturnType<typeof client.ventures.keepByMonth>>;
type KeptMonth = Kept["months"][number];

/** A Venture's keep month by month, asked of the server: the Owner's alone, as the page is. */
export const useKeepByMonth = (ventureId: string | undefined, enabled = true) =>
  useQuery({
    ...orpc.ventures.keepByMonth.queryOptions({
      input: { ventureId: ventureId ?? "" },
    }),
    enabled: enabled && ventureId !== undefined,
  });

/** The month, and what is to be known of it before its figures: from before the app, still running, waiting for a
 *  price. */
const MonthCell = ({ row }: { row: { original: KeptMonth } }) => {
  const { t, language } = useLanguage();
  const one = row.original;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <span className="font-medium">{saidMonth(one.month, language)}</span>
      {one.soFar ? (
        <StatusBadge tone="info">{t("ventures.keep.soFar")}</StatusBadge>
      ) : null}
      {one.beforeTheApp ? (
        <StatusBadge tone="neutral">
          {t("ventures.keep.beforeTheApp")}
        </StatusBadge>
      ) : null}
      {one.waitsForPrices ? (
        <StatusBadge tone="warning">
          {t("ventures.keep.waitsForPrices")}
        </StatusBadge>
      ) : null}
    </span>
  );
};

/** How the month was paid for; this month is not owed yet, so it says nothing. */
const PaidCell = ({ row }: { row: { original: KeptMonth } }) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const one = row.original;
  if (one.soFar || one.totalMoney === 0) {
    return null;
  }
  if (one.paid === "not_yet") {
    return (
      <StatusBadge tone="warning">
        {t("ventures.keep.owed", { amount: asMoney(one.stillOwedMoney) })}
      </StatusBadge>
    );
  }
  return (
    <StatusBadge tone="success">
      {t(
        one.paid === "before_the_app"
          ? "ventures.keep.paidBefore"
          : "ventures.keep.reimbursed"
      )}
    </StatusBadge>
  );
};

const HeadCell = ({ row }: { row: { original: KeptMonth } }) => {
  const { language } = useLanguage();
  return (
    <span className="tabular-nums">
      {formatNumber(row.original.averageHead, language)}
    </span>
  );
};

/** A figure in taka, nothing shown as a dash. */
const MoneyCell = ({ value }: { value: number | null }) => {
  const asMoney = useMoney();
  return (
    <span className="tabular-nums">
      {value === null || value === 0 ? "—" : asMoney(value)}
    </span>
  );
};

const column = createListColumns<KeptMonth>();
const keepColumns = column.columns([
  column.accessor("month", {
    header: listHeader("ventures.keep.month"),
    cell: MonthCell,
  }),
  column.accessor("averageHead", {
    header: listHeader("ventures.keep.head"),
    cell: HeadCell,
    meta: { align: "end" },
  }),
  column.accessor("feedMoney", {
    header: listHeader("ventures.feed"),
    cell: ({ row }) => <MoneyCell value={row.original.feedMoney} />,
    meta: { align: "end" },
  }),
  column.accessor("medicineMoney", {
    header: listHeader("ventures.medicine"),
    cell: ({ row }) => <MoneyCell value={row.original.medicineMoney} />,
    meta: { align: "end" },
  }),
  column.accessor("otherMoney", {
    header: listHeader("ventures.keep.other"),
    cell: ({ row }) => <MoneyCell value={row.original.otherMoney} />,
    meta: { align: "end" },
  }),
  column.accessor("totalMoney", {
    header: listHeader("ventures.keep.total"),
    cell: ({ row }) => <MoneyCell value={row.original.totalMoney} />,
    meta: { align: "end" },
  }),
  column.accessor("perHeadMoney", {
    header: listHeader("ventures.keep.perHead"),
    cell: ({ row }) => <MoneyCell value={row.original.perHeadMoney} />,
    meta: { align: "end" },
  }),
  column.display({
    id: "paid",
    header: listHeader("ventures.keep.paid"),
    cell: PaidCell,
  }),
]);

/** A month on a phone: the month and its total, then its parts and how it was paid for. */
const KeepCard = ({ row }: { row: KeptMonth }) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <div className="flex items-start justify-between gap-3">
        <MonthCell row={{ original: row }} />
        <span className="shrink-0 font-medium tabular-nums">
          {asMoney(row.totalMoney)}
        </span>
      </div>
      <Line label={t("ventures.keep.head")}>
        {formatNumber(row.averageHead, language)}
      </Line>
      <Line label={t("ventures.feed")}>{asMoney(row.feedMoney)}</Line>
      <Line label={t("ventures.medicine")}>{asMoney(row.medicineMoney)}</Line>
      <Line label={t("ventures.keep.other")}>{asMoney(row.otherMoney)}</Line>
      {row.perHeadMoney === null ? null : (
        <Line label={t("ventures.keep.perHead")}>
          {asMoney(row.perHeadMoney)}
        </Line>
      )}
      <div className="flex justify-end empty:hidden">
        <PaidCell row={{ original: row }} />
      </div>
    </div>
  );
};

const keepCard = (row: KeptMonth) => <KeepCard row={row} />;

const KeepTable = ({ months }: { months: KeptMonth[] }) => {
  const table = useListTable({
    columns: keepColumns,
    data: months,
    getRowId: (row) => row.month,
  });
  return <DataTable card={keepCard} minWidth="56rem" table={table} />;
};

/** What a month comes to lately and over the run, and a head's month of each. */
const Averages = ({ kept }: { kept: Kept }) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const perHead = (money: number | null) =>
    money === null
      ? undefined
      : t("ventures.keep.perHeadIs", { amount: asMoney(money) });
  return (
    <SummaryFigures
      figures={[
        {
          label: t("ventures.keep.lately", {
            count: formatNumber(kept.lately?.months ?? 0, language),
          }),
          value: kept.lately ? asMoney(kept.lately.monthlyMoney) : "—",
          hint: perHead(kept.lately?.perHeadMoney ?? null),
          hintOnPhone: true,
          lead: true,
        },
        {
          label: t("ventures.keep.whole", {
            count: formatNumber(kept.whole?.months ?? 0, language),
          }),
          value: kept.whole ? asMoney(kept.whole.monthlyMoney) : "—",
          hint: perHead(kept.whole?.perHeadMoney ?? null),
          hintOnPhone: true,
        },
      ]}
    />
  );
};

/**
 * A Venture's keep month by month (the Owner, 2026-12-11): for every month it ran, what its animals were charged that
 * the Farm is owed back — feed, medicine and the rest — over how many head, and how the month was paid for; above them,
 * what a month comes to over the latest three whole months and over the run, to judge a Prepayment by.
 */
export const KeepByMonth = ({ ventureId }: { ventureId: string }) => {
  const { t } = useLanguage();
  const kept = useKeepByMonth(ventureId);
  return (
    <Section
      description={t("ventures.keep.hint")}
      title={t("ventures.keep.title")}
    >
      <Loaded query={kept}>
        {kept.data ? (
          <div className="flex flex-col gap-4">
            <Averages kept={kept.data} />
            <KeepTable months={kept.data.months.toReversed()} />
          </div>
        ) : null}
      </Loaded>
    </Section>
  );
};
