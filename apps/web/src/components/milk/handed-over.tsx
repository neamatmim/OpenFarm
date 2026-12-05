import { farmDayOf, paidAtTheGate } from "@OpenFarm/domain";
import { currencySign, formatDate, formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Truck } from "lucide-react";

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
  LIST_PAGE,
} from "@/components/data-table";
import { Nothing, SaidDate } from "@/components/list-cells";
import { EmptyState, Loaded, TableSkeleton } from "@/components/page";
import { FilterBar } from "@/components/page-kit";
import { ReceivableOwed } from "@/components/receivable-fields";
import { useLanguage } from "@/i18n/language-provider";
import {
  amount,
  counterparty,
  day as promisedDay,
  figure,
  moment,
  note,
  optionalFigure,
  voiding,
} from "@/lib/correcting";
import { orpc } from "@/utils/orpc";

import type { Dispatch, MilkDay } from "./milk-types";
import { perLiterOf, shiftDay, worthOfRow } from "./milk-types";

/** The Manager puts a Dispatch right — when it left, liters, price, buyer, delivery note, fat and SNF, its note, what was paid
 *  then or the day promised — with the reason. */
const DispatchCorrection = ({ dispatch }: { dispatch: Dispatch }) => {
  const { t } = useLanguage();
  const correcting = useCorrecting({
    voided: voiding(),
    // A collection typed in after midnight is put back on the day the milk left.
    dispatchedAt: moment(dispatch.dispatchedAt),
    liters: amount(dispatch.liters),
    // Left empty, its price is to follow, for the buyer's statement to set.
    pricePerLiterMoney: optionalFigure(dispatch.pricePerLiterMoney),
    buyer: counterparty(dispatch.buyerName),
    deliveryNote: note(dispatch.deliveryNote),
    fatPercent: optionalFigure(dispatch.fatPercent ?? null),
    snfPercent: optionalFigure(dispatch.snfPercent ?? null),
    note: note(dispatch.note ?? null),
    // Left out of a day cached before Receivable was written down: paid in full, as every such Dispatch was.
    paidNowMoney: figure(
      paidAtTheGate(worthOfRow(dispatch) ?? 0, dispatch.receivableMoney ?? 0)
    ),
    promisedBy: promisedDay(dispatch.promisedBy ?? null),
  });
  const correct = useMutation(orpc.milk.correctDispatch.mutationOptions({}));
  return (
    <CorrectionDialog
      onOpen={correcting.handleOpen}
      onSave={async (reason) => {
        await correct.mutateAsync({
          id: dispatch.id,
          reason,
          changes: correcting.changes(),
        });
      }}
      ready={correcting.changed}
      title={t("correct.dispatch")}
    >
      <CorrectionAnswer
        label={t("dispatch.whenLeft")}
        onChange={(value) => correcting.set("dispatchedAt", value)}
        type="datetime-local"
        value={correcting.typed.dispatchedAt ?? ""}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <CorrectionAnswer
          inputMode="decimal"
          label={t("dispatch.litersField")}
          onChange={(value) => correcting.set("liters", value)}
          type="number"
          value={correcting.typed.liters ?? ""}
        />
        <CorrectionAnswer
          inputMode="decimal"
          label={t("dispatch.priceOrToFollow")}
          onChange={(value) => correcting.set("pricePerLiterMoney", value)}
          type="number"
          value={correcting.typed.pricePerLiterMoney ?? ""}
        />
      </div>
      <CorrectionAnswer
        label={t("dispatch.buyer")}
        onChange={(value) => correcting.set("buyer", value)}
        value={correcting.typed.buyer ?? ""}
      />
      <CorrectionAnswer
        label={t("dispatch.deliveryNote")}
        onChange={(value) => correcting.set("deliveryNote", value)}
        value={correcting.typed.deliveryNote ?? ""}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <CorrectionAnswer
          inputMode="decimal"
          label={t("dispatch.fat")}
          onChange={(value) => correcting.set("fatPercent", value)}
          type="number"
          value={correcting.typed.fatPercent ?? ""}
        />
        <CorrectionAnswer
          inputMode="decimal"
          label={t("dispatch.snf")}
          onChange={(value) => correcting.set("snfPercent", value)}
          type="number"
          value={correcting.typed.snfPercent ?? ""}
        />
      </div>
      <CorrectionAnswer
        label={t("dispatch.note")}
        onChange={(value) => correcting.set("note", value)}
        value={correcting.typed.note ?? ""}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <CorrectionAnswer
          inputMode="decimal"
          label={t("receivable.paidNow")}
          onChange={(value) => correcting.set("paidNowMoney", value)}
          type="number"
          value={correcting.typed.paidNowMoney ?? ""}
        />
        <CorrectionAnswer
          label={t("receivable.promisedByOptional")}
          onChange={(value) => correcting.set("promisedBy", value)}
          type="date"
          value={correcting.typed.promisedBy ?? ""}
        />
      </div>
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

interface DispatchRow extends Dispatch {
  mayCorrect: boolean;
}

/** A percentage the collector may not have measured: a dash when nobody wrote it. */
const Percent = ({ value }: { value: number | null }) => {
  const { language } = useLanguage();
  return value === null ? <Nothing /> : formatNumber(value, language);
};

const WhenCell = ({ row }: { row: { original: DispatchRow } }) => (
  <span className="whitespace-nowrap">
    <SaidDate at={row.original.dispatchedAt} withTime />
  </span>
);

const BuyerCell = ({ row }: { row: { original: DispatchRow } }) => (
  <span className="flex flex-col">
    <span className="font-medium">{row.original.buyerName}</span>
    <ReceivableOwed
      receivableMoney={row.original.receivableMoney}
      owingMoney={row.original.owingMoney}
      promisedBy={row.original.promisedBy}
    />
  </span>
);

const DeliveryNoteCell = ({ row }: { row: { original: DispatchRow } }) =>
  row.original.deliveryNote ? (
    <span className="whitespace-nowrap">{row.original.deliveryNote}</span>
  ) : (
    <Nothing />
  );

const LitersCell = ({ row }: { row: { original: DispatchRow } }) => {
  const { t, language } = useLanguage();
  return (
    <span className="font-semibold whitespace-nowrap">
      {formatNumber(row.original.liters, language)} {t("dispatch.liters")}
    </span>
  );
};

/** A Dispatch's price a liter: its own, its buyer's statement's — said so — or that its price is still to follow. */
const PriceSaid = ({ row }: { row: Dispatch }) => {
  const { t, language } = useLanguage();
  const perLiter = perLiterOf(row);
  if (perLiter === null) {
    return (
      <span className="text-warning whitespace-nowrap">
        {t("dispatch.priceToFollowShort")}
      </span>
    );
  }
  return (
    <span className="whitespace-nowrap">
      {currencySign()}
      {formatNumber(perLiter, language)}
      {row.buyerStatementId ? (
        <span className="text-muted-foreground text-xs">
          {" "}
          · {t("dispatch.byStatement")}
        </span>
      ) : null}
    </span>
  );
};

const PriceCell = ({ row }: { row: { original: DispatchRow } }) => (
  <PriceSaid row={row.original} />
);

const FatCell = ({ row }: { row: { original: DispatchRow } }) => (
  <Percent value={row.original.fatPercent} />
);

const SnfCell = ({ row }: { row: { original: DispatchRow } }) => (
  <Percent value={row.original.snfPercent} />
);

const CorrectCell = ({ row }: { row: { original: DispatchRow } }) =>
  row.original.mayCorrect ? (
    <DispatchCorrection dispatch={row.original} />
  ) : null;

const column = createListColumns<DispatchRow>();
const dispatchColumns = column.columns([
  column.accessor((one) => new Date(one.dispatchedAt).getTime(), {
    id: "dispatchedAt",
    header: listHeader("audit.when"),
    cell: WhenCell,
  }),
  column.accessor("buyerName", {
    header: listHeader("dispatch.buyer"),
    cell: BuyerCell,
  }),
  column.accessor((one) => one.deliveryNote ?? undefined, {
    id: "deliveryNote",
    header: listHeader("dispatch.deliveryNote"),
    cell: DeliveryNoteCell,
  }),
  column.accessor("liters", {
    header: listHeader("dispatch.litersField"),
    cell: LitersCell,
    meta: { align: "end" },
  }),
  column.accessor((one) => perLiterOf(one) ?? undefined, {
    id: "pricePerLiterMoney",
    header: listHeader("dispatch.price"),
    cell: PriceCell,
    meta: { align: "end" },
  }),
  column.accessor((one) => one.fatPercent ?? undefined, {
    id: "fat",
    header: listHeader("dispatch.fat"),
    cell: FatCell,
    meta: { align: "end" },
  }),
  column.accessor((one) => one.snfPercent ?? undefined, {
    id: "snf",
    header: listHeader("dispatch.snf"),
    cell: SnfCell,
    meta: { align: "end" },
  }),
  column.display({
    id: "correct",
    header: ActionsHeader,
    cell: CorrectCell,
    meta: { align: "end" },
  }),
]);

/** A Dispatch on a phone: the buyer on top, the liters large, and when, the delivery note and the price beneath. */
const DispatchCard = ({ row }: { row: DispatchRow }) => {
  const { t, language } = useLanguage();
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-medium">{row.buyerName}</span>
        <ReceivableOwed
          receivableMoney={row.receivableMoney}
          owingMoney={row.owingMoney}
          promisedBy={row.promisedBy}
        />
        <span className="font-semibold tabular-nums">
          {formatNumber(row.liters, language)} {t("dispatch.liters")}
          <span className="text-xs font-normal">
            {" · "}
            <PriceSaid row={row} />
          </span>
        </span>
        <span className="text-muted-foreground text-xs">
          {formatDate(row.dispatchedAt, language, "dateTime")}
          {row.deliveryNote ? ` · ${row.deliveryNote}` : ""}
        </span>
      </div>
      {row.mayCorrect ? <DispatchCorrection dispatch={row} /> : null}
    </div>
  );
};

const dispatchCard = (row: DispatchRow) => <DispatchCard row={row} />;

/** The day the page reads, typed or stepped a day at a time; never past today, when nothing has left yet. */
const DayPicker = ({
  day,
  onChange,
}: {
  day: string;
  onChange: (day: string) => void;
}) => {
  const { t } = useLanguage();
  const today = farmDayOf(new Date());
  return (
    <div className="flex items-center gap-2">
      <Button
        aria-label={t("dispatch.dayBefore")}
        onClick={() => onChange(shiftDay(day, -1))}
        size="icon"
        type="button"
        variant="outline"
      >
        <ChevronLeft aria-hidden />
      </Button>
      <Input
        aria-label={t("dispatch.day")}
        className="w-44"
        onChange={(event) => onChange(event.target.value)}
        type="date"
        value={day}
      />
      <Button
        aria-label={t("dispatch.dayAfter")}
        disabled={day >= today}
        onClick={() => onChange(shiftDay(day, 1))}
        size="icon"
        type="button"
        variant="outline"
      >
        <ChevronRight aria-hidden />
      </Button>
    </div>
  );
};

/** The day's Dispatches, with the day chosen above them, and the way to record one when there are none. */
export const HandedOverTab = ({
  day,
  onDayChange,
  milkDay,
  mayRecord,
  onRecord,
}: {
  day: string;
  onDayChange: (day: string) => void;
  milkDay: {
    data: MilkDay | undefined;
    isError: boolean;
    refetch: () => unknown;
  };
  mayRecord: boolean;
  onRecord: () => void;
}) => {
  const { t } = useLanguage();
  const dispatches = milkDay.data?.dispatches ?? [];
  const table = useListTable({
    columns: dispatchColumns,
    data: dispatches.map((one) => ({ ...one, mayCorrect: mayRecord })),
    getRowId: (row) => row.id,
  });
  return (
    <div className="surface flex flex-col gap-4 p-4 md:p-5">
      <FilterBar className="border-b pb-4">
        <DayPicker day={day} onChange={onDayChange} />
      </FilterBar>
      <Loaded query={milkDay} skeleton={<TableSkeleton />}>
        {dispatches.length === 0 ? (
          <EmptyState
            action={
              mayRecord ? (
                <Button onClick={onRecord} type="button" variant="outline">
                  <Truck aria-hidden data-icon="inline-start" />
                  {t("dispatch.recordAction")}
                </Button>
              ) : null
            }
            bare
            icon={Truck}
            title={t("dispatch.noneThatDay")}
          />
        ) : (
          <DataTable
            card={dispatchCard}
            minWidth="56rem"
            pageSize={LIST_PAGE}
            table={table}
          />
        )}
      </Loaded>
    </div>
  );
};
