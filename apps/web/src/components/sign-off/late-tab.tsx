import { farmDayOf, hoursLate, startOfFarmDay } from "@OpenFarm/domain";
import { Button } from "@OpenFarm/ui/components/button";
import { Spinner } from "@OpenFarm/ui/components/spinner";
import { useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CircleCheck, CircleSlash, Clock } from "lucide-react";
import { useState } from "react";

import {
  ActionsHeader,
  DataTable,
  createListColumns,
  listHeader,
  useListTable,
} from "@/components/data-table";
import { useReadsMoney } from "@/components/money";
import {
  EmptyState,
  Loaded,
  StatusBadge,
  TableSkeleton,
} from "@/components/page";
import { BatchBar } from "@/components/page-kit";
import { ViewWork } from "@/components/view-button";
import { useLanguage } from "@/i18n/language-provider";
import { useInFlight } from "@/lib/in-flight";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { placeOfWork } from "@/lib/work-place";
import { orpc } from "@/utils/orpc";

import { ReasonDialog } from "./reason-dialog";
import type { Asked, LateWork } from "./sign-off-types";
import { titleOf } from "./sign-off-types";
import { WriteUpLate } from "./write-up-late";

/** What a late row can do: open the dialog that closes it as missed. */
interface LateActions {
  busy: (id: string) => boolean;
  handleMissed: (row: LateWork) => void;
}

interface LateRow extends LateWork {
  actions: LateActions;
}

interface LateCell {
  row: { original: LateRow };
}

/** The late work's name, opening the work: it may still be done. */
const LateName = ({ row }: { row: LateWork }) => {
  const { language } = useLanguage();
  return (
    <Link
      className="font-medium underline-offset-4 hover:underline"
      params={{ instanceId: row.id }}
      to="/work/$instanceId"
    >
      {titleOf(row, language === "bn")}
    </Link>
  );
};

/** How late, as a word with its color. */
const Lateness = ({ row }: { row: LateWork }) => {
  const { t } = useLanguage();
  return (
    <StatusBadge icon={Clock} tone="warning">
      {t("work.lateFor", { hours: hoursLate(row.minutesOverdue) })}
    </StatusBadge>
  );
};

const MissedButton = ({
  row,
  size,
}: {
  row: LateRow;
  /** "sm" in a table's row, whose buttons are the small size so their words sit on the row's line. */
  size?: "sm";
}) => {
  const { t } = useLanguage();
  const { busy, handleMissed } = row.actions;
  const waiting = busy(row.id);
  return (
    <Button
      disabled={waiting}
      onClick={() => handleMissed(row)}
      size={size}
      type="button"
      variant="outline"
    >
      {waiting ? (
        <Spinner />
      ) : (
        <CircleSlash aria-hidden data-icon="inline-start" />
      )}
      {t("signOff.missed")}
    </Button>
  );
};

const NameCell = ({ row }: LateCell) => <LateName row={row.original} />;

const WhereCell = ({ row }: LateCell) => {
  const { t } = useLanguage();
  return placeOfWork(row.original.pen, t("work.wholeFarm"));
};

const LateCellView = ({ row }: LateCell) => <Lateness row={row.original} />;

/** Closing it as missed, and the way to the work's own page at the end. */
const MissedCell = ({ row }: LateCell) => (
  <div className="flex items-center justify-end gap-2">
    <MissedButton row={row.original} size="sm" />
    <ViewWork instanceId={row.original.id} />
  </div>
);

const column = createListColumns<LateRow>();
const lateColumns = column.columns([
  column.accessor((row) => titleOf(row, true), {
    id: "work",
    header: listHeader("signOff.col.work"),
    cell: NameCell,
  }),
  column.accessor((row) => placeOfWork(row.pen, ""), {
    id: "where",
    header: listHeader("signOff.col.where"),
    cell: WhereCell,
  }),
  column.accessor("minutesOverdue", {
    header: listHeader("signOff.col.late"),
    cell: LateCellView,
  }),
  column.display({
    id: "actions",
    header: ActionsHeader,
    cell: MissedCell,
    meta: { align: "end" },
  }),
]);

/** Late work on a phone: its name and how late on one line, where beneath, and closing it at the right. */
const LateCard = ({ row }: { row: LateRow }) => {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <LateName row={row} />
          <Lateness row={row} />
        </div>
        <span className="text-muted-foreground text-sm">
          {placeOfWork(row.pen, t("work.wholeFarm"))}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <MissedButton row={row} />
        <ViewWork instanceId={row.id} size="default" />
      </div>
    </div>
  );
};

const lateCard = (row: LateRow) => <LateCard row={row} />;

/** How many are sent to be closed at once: the farm's own limit, so a month left shut is closed in a few askings. */
const CLOSED_AT_ONCE = 200;

/** What piled up, over the list while nothing is ticked: how many are from yesterday or before, and one press to take them. */
const PiledUp = ({
  ids,
  onSelect,
}: {
  ids: readonly string[];
  onSelect: (ids: readonly string[]) => void;
}) => {
  const { t } = useLanguage();
  return (
    <div className="bg-accent text-accent-foreground flex flex-col gap-2 rounded-lg px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-sm">
        {t("signOff.piledUp", { count: ids.length })}
      </span>
      <Button
        className="h-12 md:h-9"
        onClick={() => onSelect(ids)}
        type="button"
        variant="outline"
      >
        {t("signOff.selectPiled")}
      </Button>
    </div>
  );
};

/** Closing many at once, a part of them at a time, and saying how many were. */
const useCloseMany = (onDone: () => void) => {
  const { t } = useLanguage();
  const refused = useRefused();
  const closeSome = useMutation(
    orpc.work.closeManyAsMissed.mutationOptions({ onError: refused })
  );
  const [closing, setClosing] = useState(false);
  const closeAll = async (ids: readonly string[], reason: string) => {
    setClosing(true);
    let closed = 0;
    try {
      for (let from = 0; from < ids.length; from += CLOSED_AT_ONCE) {
        // oxlint-disable-next-line no-await-in-loop -- one part is answered before the next is asked
        const answer = await closeSome.mutateAsync({
          ids: ids.slice(from, from + CLOSED_AT_ONCE),
          reason,
        });
        closed += answer.closed;
      }
      onDone();
      if (closed < ids.length) {
        toast.warning(t("signOff.couldNot", { count: ids.length - closed }));
      }
    } catch {
      // Said by the mutation's own refusal; what was closed before it stays closed.
    }
    setClosing(false);
    if (closed > 0) {
      toast.success(t("signOff.closedMany", { count: closed }));
    }
  };
  return { closing, closeAll };
};

/**
 * Work gone late and still open, longest late first. It may still be done — its name opens it — or the Manager closes
 * it as missed, saying why: one, or as many as are ticked for the same reason. What is from yesterday or before is taken in
 * one press, since a farm that did not open the app for a week comes back to hundreds.
 */
export const LateTab = ({ late }: { late: Asked<LateWork> }) => {
  const { t, language } = useLanguage();
  const refused = useRefused();
  const inFlight = useInFlight();
  const [closing, setClosing] = useState<LateWork | null>(null);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(() => new Set());
  const [closingMany, setClosingMany] = useState(false);
  const many = useCloseMany(() => {
    setTicked(new Set());
    setClosingMany(false);
  });
  const closeAsMissed = useMutation(
    orpc.work.closeAsMissed.mutationOptions({
      onMutate: ({ id }) => inFlight.start(id),
      onSettled: (_data, _error, { id }) => inFlight.end(id),
      onError: refused,
      onSuccess: () => {
        toast.success(t("signOff.closedMissed"));
        setClosing(null);
      },
    })
  );
  const actions: LateActions = {
    busy: (id) => inFlight.has(id) || many.closing,
    handleMissed: setClosing,
  };
  const writesUp = useReadsMoney();
  const rows = late.data ?? [];
  // One done or closed by somebody else meanwhile is no longer ticked.
  const chosen = rows.filter((row) => ticked.has(row.id)).map((row) => row.id);
  const today = startOfFarmDay(farmDayOf(new Date()));
  const piled = rows
    .filter((row) => new Date(row.dueAt) < today)
    .map((row) => row.id);
  const offersThePiled = piled.length > 1 && chosen.length === 0;
  const notAll = chosen.length < rows.length;
  const table = useListTable({
    columns: lateColumns,
    data: rows.map((row) => ({ ...row, actions })),
    getRowId: (row) => row.id,
  });
  return (
    <div className="surface flex flex-col gap-3 p-4 md:p-5">
      {writesUp ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted-foreground text-sm">{t("late.offer")}</p>
          <WriteUpLate />
        </div>
      ) : null}
      <Loaded query={late} skeleton={<TableSkeleton />}>
        {rows.length > 0 ? (
          <div className="flex flex-col gap-3">
            {offersThePiled ? (
              <PiledUp
                ids={piled}
                onSelect={(ids) => setTicked(new Set(ids))}
              />
            ) : null}
            {chosen.length > 0 ? (
              <BatchBar
                busy={many.closing}
                onClear={() => setTicked(new Set())}
                said={t("signOff.selected", { count: chosen.length })}
              >
                {notAll ? (
                  <Button
                    disabled={many.closing}
                    onClick={() =>
                      setTicked(new Set(rows.map((row) => row.id)))
                    }
                    type="button"
                    variant="ghost"
                  >
                    {t("signOff.selectAll", { count: rows.length })}
                  </Button>
                ) : null}
                <Button
                  disabled={many.closing}
                  onClick={() => setClosingMany(true)}
                  type="button"
                >
                  {many.closing ? (
                    <Spinner />
                  ) : (
                    <CircleSlash aria-hidden data-icon="inline-start" />
                  )}
                  {t("signOff.closeSelected", { count: chosen.length })}
                </Button>
              </BatchBar>
            ) : null}
            <DataTable
              card={lateCard}
              minWidth="44rem"
              pageSize={20}
              selection={{
                selected: new Set(chosen),
                onChange: setTicked,
                selectable: (row) => !actions.busy(row.id),
                label: (row) =>
                  t("signOff.select", {
                    work: titleOf(row, language === "bn"),
                  }),
              }}
              table={table}
            />
          </div>
        ) : (
          <EmptyState bare icon={CircleCheck} title={t("work.overdueNone")} />
        )}
      </Loaded>
      <ReasonDialog
        description={t("signOff.missedManyHint")}
        handleSubmit={(reason) => many.closeAll(chosen, reason)}
        key={closingMany ? "many" : "not"}
        label={t("signOff.missedWhy")}
        onOpenChange={setClosingMany}
        open={closingMany}
        pending={many.closing}
        submitLabel={t("signOff.closeSelected", { count: chosen.length })}
        title={t("signOff.missed")}
      />
      <ReasonDialog
        description={t("signOff.missedHint")}
        handleSubmit={(reason) => {
          if (closing) {
            closeAsMissed.mutate({ id: closing.id, reason });
          }
        }}
        key={closing?.id ?? "none"}
        label={t("signOff.missedWhy")}
        onOpenChange={(open) => {
          if (!open) {
            setClosing(null);
          }
        }}
        open={closing !== null}
        pending={closing !== null && inFlight.has(closing.id)}
        submitLabel={t("signOff.missed")}
        title={
          closing
            ? `${t("signOff.missed")} — ${titleOf(closing, language === "bn")}`
            : t("signOff.missed")
        }
      />
    </div>
  );
};
