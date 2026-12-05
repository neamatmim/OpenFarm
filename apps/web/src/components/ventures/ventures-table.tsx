import { startOfFarmDay } from "@OpenFarm/domain";
import type { Language } from "@OpenFarm/i18n";
import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { Link } from "@tanstack/react-router";

import {
  ActionsHeader,
  DataTable,
  createListColumns,
  listHeader,
  useListTable,
  LIST_PAGE,
} from "@/components/data-table";
import { Nothing } from "@/components/list-cells";
import { RaisingBar } from "@/components/ventures/raising-bar";
import type { VentureActs } from "@/components/ventures/venture-card";
import {
  CardBadges,
  PrimaryActs,
  StateBadge,
  VentureCard,
  WhatStopsHer,
  moneyOf,
} from "@/components/ventures/venture-card";
import { ViewVenture } from "@/components/view-button";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import type { Venture } from "@/lib/ventures";
import {
  decisionIsDue,
  floorCountsSigned,
  raisedMoney,
  towardsItsFloor,
} from "@/lib/ventures";

/** One Venture as the table reads it: the Venture itself, what the page can do to it, and the month the
 *  bank is claimed straight up to. */
interface VentureRow {
  venture: Venture;
  acts: VentureActs;
  lastMonthOver: string;
}

interface Cell {
  row: { original: VentureRow };
}

/**
 * The day an Open run has to be decided by, quietly under its name — not a column, which would stand empty for every
 * run past buying. Left out once the week-ahead warning says it louder, and once the run is buying and the day is
 * behind it.
 */
const DecideBy = ({ venture }: { venture: Venture }) => {
  const { t, language } = useLanguage();
  if (venture.state !== "open" || decisionIsDue(venture)) {
    return null;
  }
  return (
    <span className="text-muted-foreground text-xs">
      {t("ventures.decisionDue", {
        day: formatDate(startOfFarmDay(venture.decideBy), language),
      })}
    </span>
  );
};

/**
 * The name with its state beside it, and under them what is wrong with the run: how the bank sits, and any warning.
 *
 * All in the one column because they are one question — how is this Venture doing — and because a column
 * of its own for the bank took the width the acts at the end of the row needed for their words. The state rides on
 * the name's own line, so a run with nothing wrong is one line, and the warnings below it are all that makes a row
 * taller.
 */
const VentureCell = ({ row }: Cell) => {
  const { venture, lastMonthOver } = row.original;
  return (
    <span className="flex min-w-0 flex-col items-start gap-1.5">
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Link
          className="rounded-md text-start font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2"
          params={{ ventureId: venture.id }}
          to="/ventures/$ventureId"
        >
          {venture.name}
        </Link>
        <StateBadge state={venture.state} />
      </span>
      <CardBadges lastMonthOver={lastMonthOver} venture={venture} />
      <DecideBy venture={venture} />
      {/* What stands in the way of a dim button, said under the run it is about rather than squeezed under
          the buttons, where the column would have to be as wide as the sentence. */}
      <span className="[&_p]:max-w-none [&_p]:text-left">
        <WhatStopsHer dense venture={venture} />
      </span>
    </span>
  );
};

/** What the run is looking for: the capital its Units add up to. */
const TargetCell = ({ row }: Cell) => {
  const asMoney = useMoney();
  return (
    <span className="tabular-nums">
      {asMoney(row.original.venture.targetCapitalMoney)}
    </span>
  );
};

/** How many animals it keeps now. Nothing yet while it is Open, and nothing to keep once it was called off. */
const AnimalsCell = ({ row }: Cell) => {
  const { language } = useLanguage();
  const { venture } = row.original;
  if (venture.state === "open" || venture.state === "canceled") {
    return <Nothing />;
  }
  return (
    <span className="tabular-nums">
      {formatNumber(venture.animalsStanding ?? 0, language)}
    </span>
  );
};

/**
 * The selling window, as short as it will go: "17–27 February 2027" within one month, both dates in full
 * across two. Written out whole it is the widest cell in the row, and the row has to fit a laptop.
 */
const saidWindow = (
  window: { start: string; end: string },
  language: Language
) => {
  const start = startOfFarmDay(window.start);
  const end = startOfFarmDay(window.end);
  const sameMonth = window.start.slice(0, 7) === window.end.slice(0, 7);
  if (!sameMonth) {
    return `${formatDate(start, language, "date")} – ${formatDate(end, language, "date")}`;
  }
  const day = (on: string) => formatNumber(Number(on.slice(8, 10)), language);
  return `${day(window.start)}–${day(window.end)} ${formatDate(end, language, "monthYear")}`;
};

const WindowCell = ({ row }: Cell) => {
  const { language } = useLanguage();
  return (
    <span className="tabular-nums">
      {saidWindow(row.original.venture.targetWindow, language)}
    </span>
  );
};

/** What the Investors have put in — the way to every movement of it, as it is on the card — and, while the
 *  run is Open, how far that is towards its target and the Floor it is measured against, since that is the figure
 *  buying waits on. */
const HeldCell = ({ row }: Cell) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const { venture } = row.original;
  return (
    <span className="flex flex-col items-end gap-0.5">
      <Link
        aria-label={t("ventures.movements")}
        className="rounded-md tabular-nums underline-offset-4 outline-none hover:underline focus-visible:ring-2"
        params={{ ventureId: venture.id }}
        to="/ventures/$ventureId/money"
      >
        {asMoney(raisedMoney(venture))}
      </Link>
      {venture.state === "open" ? (
        <>
          <RaisingBar
            className="h-1.5 w-28"
            floorMoney={venture.floorMoney}
            inMoney={towardsItsFloor(venture)}
            targetMoney={venture.targetCapitalMoney}
          />
          <span className="text-muted-foreground text-xs whitespace-nowrap tabular-nums">
            {floorCountsSigned(venture)
              ? t("ventures.page.signedOfTheFloor", {
                  signed: asMoney(towardsItsFloor(venture)),
                  floor: asMoney(venture.floorMoney),
                })
              : t("ventures.ofTheFloor", {
                  floor: asMoney(venture.floorMoney),
                })}
          </span>
        </>
      ) : null}
    </span>
  );
};

const BalanceCell = ({ row }: Cell) => {
  const asMoney = useMoney();
  return (
    <span className="tabular-nums">
      {asMoney(moneyOf(row.original.venture).balanceMoney)}
    </span>
  );
};

/** How many of its Units are signed for, out of how many there are. */
const UnitsCell = ({ row }: Cell) => {
  const { t, language } = useLanguage();
  const { venture } = row.original;
  return (
    <span className="tabular-nums">
      {t("ventures.page.unitsOf", {
        taken: formatNumber(moneyOf(venture).signedFor.units, language),
        units: formatNumber(venture.units, language),
      })}
    </span>
  );
};

/** How many people have signed for it. Its own column, so the runs can be sorted by it. */
const PeopleCell = ({ row }: Cell) => {
  const { language } = useLanguage();
  return (
    <span className="tabular-nums">
      {formatNumber(moneyOf(row.original.venture).signedFor.people, language)}
    </span>
  );
};

/** The act the run is waiting for, and the way to its own page, where everything else it can do is. What stands in
 *  the way of a dim act is said under the run's name. */
const ActsCell = ({ row }: Cell) => {
  const { venture, acts } = row.original;
  return (
    // One above the other, so the column is as wide as one button rather than two.
    <div className="flex flex-col items-end gap-1">
      <PrimaryActs acts={acts} dense venture={venture} />
      <ViewVenture ventureId={venture.id} />
    </div>
  );
};

const column = createListColumns<VentureRow>();
const ventureColumns = column.columns([
  column.accessor((row) => row.venture.name, {
    id: "venture",
    header: listHeader("ventures.col.venture"),
    cell: VentureCell,
    meta: { className: "min-w-56" },
  }),
  column.accessor((row) => row.venture.targetCapitalMoney, {
    id: "target",
    header: listHeader("ventures.target"),
    cell: TargetCell,
    meta: { align: "end", className: "whitespace-nowrap" },
  }),
  column.accessor((row) => row.venture.capitalInMoney, {
    id: "held",
    header: listHeader("ventures.held"),
    cell: HeldCell,
    meta: { align: "end", className: "whitespace-nowrap" },
  }),
  column.accessor((row) => moneyOf(row.venture).balanceMoney, {
    id: "balance",
    header: listHeader("ventures.balance"),
    cell: BalanceCell,
    meta: { align: "end", className: "whitespace-nowrap" },
  }),
  column.accessor((row) => moneyOf(row.venture).signedFor.units, {
    id: "units",
    header: listHeader("ventures.col.unitsSigned"),
    cell: UnitsCell,
    meta: { align: "end", className: "whitespace-nowrap" },
  }),
  // Investors and Animals give way first on a laptop: each Venture's own page says both, and the figures the table is
  // for — the money, the Units, the window and the act waiting — stay in reach without the row scrolling.
  column.accessor((row) => moneyOf(row.venture).signedFor.people, {
    id: "people",
    header: listHeader("ventures.col.people"),
    cell: PeopleCell,
    meta: {
      align: "end",
      className: "hidden whitespace-nowrap xl:table-cell",
    },
  }),
  column.accessor((row) => row.venture.animalsStanding ?? undefined, {
    id: "animals",
    header: listHeader("ventures.col.animals"),
    cell: AnimalsCell,
    meta: {
      align: "end",
      className: "hidden whitespace-nowrap xl:table-cell",
    },
  }),
  column.accessor((row) => row.venture.targetWindow.start, {
    id: "window",
    header: listHeader("ventures.window"),
    cell: WindowCell,
    meta: { className: "whitespace-nowrap" },
  }),
  column.display({
    id: "acts",
    header: ActionsHeader,
    cell: ActsCell,
    // Pinned to the right edge: when the figures scroll on a narrow screen, the act the run is waiting for
    // stays in reach instead of scrolling away with them.
    meta: {
      align: "end",
      className: "bg-card sticky right-0 z-10 w-36 border-l",
    },
  }),
]);

/** A Venture on a phone, where a row of six columns is a row nobody can read: the card it has always been,
 *  inside the list's own line rather than in a box of its own. */
const ventureCard = (row: VentureRow) => (
  <VentureCard
    acts={row.acts}
    bare
    lastMonthOver={row.lastMonthOver}
    venture={row.venture}
  />
);

/**
 * The Ventures on one tab as a table: what each is called and where it stands, what its Investors have put
 * in, what its account should hold, how many Units are signed and by how many people, and how the bank
 * stands — with the act it is waiting for at the end of its row, and everything else in the menu beside it.
 *
 * Sortable by every figure, because the question a table answers is which of them, and the rest of what a
 * Venture is opens from its name.
 */
export const VenturesTable = ({
  ventures,
  acts,
  lastMonthOver,
}: {
  ventures: Venture[];
  acts: VentureActs;
  lastMonthOver: string;
}) => {
  const table = useListTable({
    columns: ventureColumns,
    data: ventures.map((venture) => ({ venture, acts, lastMonthOver })),
    getRowId: (row) => row.venture.id,
  });
  // As narrow as the row can honestly go — a 1366-pixel laptop's page, beside the sidebar — before it scrolls.
  return (
    <DataTable
      card={ventureCard}
      minWidth="60rem"
      pageSize={LIST_PAGE}
      table={table}
    />
  );
};
