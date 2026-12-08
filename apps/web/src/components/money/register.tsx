import { MONEY_SOURCE_WORD, PAYMENT_METHODS } from "@OpenFarm/domain";
import type { Language, MessageKey } from "@OpenFarm/i18n";
import { currencySign, formatDate, formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Hourglass, Search, SlidersHorizontal, Wallet } from "lucide-react";
import { useState } from "react";

import {
  ActionsHeader,
  DataTable,
  createListColumns,
  listHeader,
  useListTable,
} from "@/components/data-table";
import { TagLink } from "@/components/fattening/fattening-words";
import { Nothing, SaidDate } from "@/components/list-cells";
import { categoryName, useApproveMoney } from "@/components/money";
import { CorrectEntered, ReceiptLink } from "@/components/money-entry";
import { DrawCorrection } from "@/components/money/wage-draws";
import {
  EmptyState,
  Loaded,
  Notice,
  SegmentedControl,
  StatusBadge,
  TableSkeleton,
} from "@/components/page";
import { FilterBar, NativeSelect } from "@/components/page-kit";
import { PAYMENT_METHOD_WORD } from "@/components/payment-method";
import { CorrectVetFee } from "@/components/vet/correct-vet-fee";
import { useLanguage } from "@/i18n/language-provider";
import { saidMonth } from "@/lib/months";
import type { Before } from "@/lib/older";
import { NOT_YET, beforeOf, olderParts, useOlderAsked } from "@/lib/older";
import type { Filters } from "@/lib/register-filters";
import {
  NO_FILTERS,
  filtersAsked,
  isNarrowed,
  paidThroughOf,
  paidThroughValue,
  whoseOf,
  whoseValue,
} from "@/lib/register-filters";
import { orpc } from "@/utils/orpc";

/** How many entries the register shows before the next page. */
const REGISTER_PAGE = 20;

const SOURCE_WORD = MONEY_SOURCE_WORD satisfies Record<
  MoneyEvent["source"],
  MessageKey
>;

export type MoneyList = Awaited<ReturnType<typeof orpc.money.list.call>>;
type MoneyEvent = MoneyList["events"][number];

/** One Money Event in the register, with what the reader may do about it: the Owner approves what is awaiting
 *  them, and whoever enters money by hand corrects what was entered by hand. */
interface MoneyRow {
  id: string;
  event: MoneyEvent;
  /** Its Category in the reader's language, which is what the register sorts by. */
  what: string;
  canApprove: boolean;
  entersMoney: boolean;
  /** The Owner, who alone puts a Vet Fee right from here. */
  isOwner: boolean;
  approving: boolean;
  handleApprove: (event: MoneyEvent) => void;
}

/** The Owner's one press on money waiting for them. */
const ApproveButton = ({
  row,
  size = "sm",
}: {
  row: MoneyRow;
  size?: "sm" | "default";
}) => {
  const { t } = useLanguage();
  const { handleApprove } = row;
  if (!(row.canApprove && row.event.approval === "awaiting")) {
    return null;
  }
  return (
    <Button
      disabled={row.approving}
      onClick={() => handleApprove(row.event)}
      size={size}
      type="button"
    >
      {t("money.approve")}
    </Button>
  );
};

/** The amount, signed by which way it went, and green when it came in. */
const Amount = ({
  event,
  className,
}: {
  event: MoneyEvent;
  className?: string;
}) => {
  const { language } = useLanguage();
  return (
    <span
      className={cn(
        "font-semibold whitespace-nowrap tabular-nums",
        event.direction === "in" ? "text-success" : "text-foreground",
        className
      )}
    >
      {event.direction === "in" ? "+" : "−"}
      {currencySign()}
      {formatNumber(event.amountMoney, language)}
    </span>
  );
};

/** Where the entry stands with the Owner, as a word with its color; nothing for money that never waited. */
const Approval = ({ event }: { event: MoneyEvent }) => {
  const { t } = useLanguage();
  if (event.approval === "awaiting") {
    return (
      <StatusBadge icon={Hourglass} tone="warning">
        {t("money.awaiting")}
      </StatusBadge>
    );
  }
  if (event.approval === "approved") {
    return (
      <StatusBadge tone="success">
        {t("money.approvedBy", { name: event.approvedByName ?? "" })}
      </StatusBadge>
    );
  }
  return null;
};

/** How many a note the farm wrote ends with — the straws of a semen bought, "জেএক্স-৯০২৪ × 20" — in the reader's own
 *  numerals (the survey of 2026-12-08). The rest of a note is as it was written. */
const TIMES_A_COUNT = / × (?<count>\d+)$/u;
const countSaid = (note: string, language: Language): string =>
  note.replace(
    TIMES_A_COUNT,
    (_match, count: string) => ` × ${formatNumber(Number(count), language)}`
  );

/** Where the entry came from and how it was paid, with the wage month and any note. */
const Detail = ({ event }: { event: MoneyEvent }) => {
  const { t, language } = useLanguage();
  const parts = [
    t(SOURCE_WORD[event.source]),
    t(PAYMENT_METHOD_WORD[event.paymentMethod]),
    // The month by its name, in the reader's language and numerals: never "2026-09" in a Bangla sentence.
    event.wageMonth
      ? t("byHand.wageFor", { month: saidMonth(event.wageMonth, language) })
      : "",
    // Taken off the Advance the Farm held: no money moved at the bank, and the row says so beside the month it met.
    event.source === "venture_prepaid_used" ? t("money.prepaidUsedNoMove") : "",
    // Whose money, where it was not the Farm's. Said on the entry itself, because a register that
    // mixed two purses without saying so would add up to a figure that is nobody's.
    event.purse ? t("money.purseWas", { venture: event.purse.name }) : "",
    // Whose hand the cash is in — left out of an answer kept from before hands were named.
    event.holderName ? t("cash.heldBy", { name: event.holderName }) : "",
    // The Farm Account mobile money or bank money named, and its transaction ID — both missing from an older answer.
    event.farmAccountName ?? "",
    event.reference
      ? t("money.referenceWas", { reference: event.reference })
      : "",
    event.note ? countSaid(event.note, language) : "",
  ].filter(Boolean);
  return <>{parts.join(" · ")}</>;
};

/** Whether this entry is put right from the register: money entered by hand, a Wage Draw's, and — the Owner's — a Vet
 *  Fee, which has no page of its own on the farm's side. */
const correctableHere = ({ event, entersMoney, isOwner }: MoneyRow) =>
  (entersMoney &&
    (event.source === "by_hand" || event.source === "wage_draw")) ||
  (isOwner && event.source === "vet_fee");

/** The receipt and the Correction, where the entry has them. */
const EntryActions = ({ row }: { row: MoneyRow }) => {
  const { event } = row;
  const correctable = correctableHere(row);
  if (!(correctable || event.hasReceipt)) {
    return null;
  }
  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      {event.hasReceipt ? <ReceiptLink id={event.id} /> : null}
      {correctable && event.source === "by_hand" ? (
        <CorrectEntered entered={event} />
      ) : null}
      {correctable && event.source === "vet_fee" ? (
        <CorrectVetFee
          fee={{
            id: event.sourceId,
            amountMoney: event.amountMoney,
            visitedOn: event.occurredAt,
          }}
        />
      ) : null}
      {correctable && event.source === "wage_draw" ? (
        <DrawCorrection
          draw={{
            id: event.sourceId,
            amountMoney: event.amountMoney,
            name: event.counterpartyName ?? "",
            drawnAt: event.occurredAt,
            paymentMethod: event.paymentMethod,
            // Missing from an answer kept from before money named its account.
            farmAccountId: event.farmAccountId ?? null,
            reference: event.reference ?? null,
          }}
        />
      ) : null}
    </div>
  );
};

/** One entry on a phone: its Category and the amount on top, when, with whom and how beneath, and where it stands
 *  with the Owner at the foot beside what can be done about it. */
const MoneyCard = ({ row }: { row: MoneyRow }) => {
  const { language } = useLanguage();
  const { event } = row;
  const hasFoot =
    event.approval !== "not_needed" || event.hasReceipt || correctableHere(row);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-start justify-between gap-3">
        <span className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="font-medium">{row.what}</span>
          {event.tagNumber ? <TagLink tagNumber={event.tagNumber} /> : null}
        </span>
        <Amount className="text-lg" event={event} />
      </div>
      <span className="text-muted-foreground text-xs">
        {formatDate(event.occurredAt, language)}
        {event.counterpartyName ? ` · ${event.counterpartyName}` : ""}
        {!event.counterpartyName && event.withVenture
          ? ` · ${event.withVenture.name}`
          : ""}
      </span>
      <span className="text-muted-foreground text-xs">
        <Detail event={event} />
      </span>
      {hasFoot ? (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Approval event={event} />
          <div className="ml-auto flex flex-wrap items-center justify-end gap-1">
            <EntryActions row={row} />
            <ApproveButton row={row} size="default" />
          </div>
        </div>
      ) : null}
    </div>
  );
};

const moneyCard = (row: MoneyRow) => <MoneyCard row={row} />;

const DateCell = ({ row }: { row: { original: MoneyRow } }) => (
  <span className="text-muted-foreground whitespace-nowrap tabular-nums">
    <SaidDate at={row.original.event.occurredAt} />
  </span>
);

/** What the entry is: its Category, and where it came from and how it was paid beneath. */
const WhatCell = ({ row }: { row: { original: MoneyRow } }) => (
  <div className="flex flex-col gap-0.5">
    <span className="flex flex-wrap items-center gap-2">
      <span className="font-medium">{row.original.what}</span>
      {row.original.event.tagNumber ? (
        <TagLink tagNumber={row.original.event.tagNumber} />
      ) : null}
    </span>
    <span className="text-muted-foreground text-xs">
      <Detail event={row.original.event} />
    </span>
  </div>
);

/** With whom: the person, or the Venture money moved with — leading to its page — or nobody. */
const WithWhom = ({ event }: { event: MoneyEvent }) => {
  if (event.counterpartyName) {
    return event.counterpartyName;
  }
  // Missing from an answer kept from before the register named the Venture.
  const venture = event.withVenture ?? null;
  return venture ? (
    <Link
      className="text-primary underline-offset-4 hover:underline"
      params={{ ventureId: venture.id }}
      to="/ventures/$ventureId/money"
    >
      {venture.name}
    </Link>
  ) : (
    <Nothing />
  );
};

const WithCell = ({ row }: { row: { original: MoneyRow } }) => (
  <WithWhom event={row.original.event} />
);

/** Its Approval, and the button that gives it: drawn a little higher, so the words sit on the row's line of text. */
const StatusCell = ({ row }: { row: { original: MoneyRow } }) => (
  <div className="-my-1.5 flex flex-wrap items-center gap-2">
    <Approval event={row.original.event} />
    <ApproveButton row={row.original} />
  </div>
);

const AmountCell = ({ row }: { row: { original: MoneyRow } }) => (
  <Amount event={row.original.event} />
);

const ActionsCell = ({ row }: { row: { original: MoneyRow } }) => (
  <EntryActions row={row.original} />
);

const column = createListColumns<MoneyRow>();
const moneyColumns = column.columns([
  column.accessor((row) => new Date(row.event.occurredAt).getTime(), {
    id: "date",
    header: listHeader("money.col.date"),
    cell: DateCell,
  }),
  column.accessor("what", {
    header: listHeader("money.col.what"),
    cell: WhatCell,
    meta: { className: "min-w-56" },
  }),
  column.accessor(
    (row) =>
      row.event.counterpartyName ?? row.event.withVenture?.name ?? undefined,
    {
      id: "with",
      header: listHeader("money.col.with"),
      cell: WithCell,
      meta: { className: "min-w-40" },
    }
  ),
  column.accessor((row) => row.event.approval ?? undefined, {
    id: "status",
    header: listHeader("money.col.status"),
    cell: StatusCell,
  }),
  column.accessor(
    (row) =>
      row.event.direction === "in"
        ? row.event.amountMoney
        : -row.event.amountMoney,
    {
      id: "amount",
      header: listHeader("money.col.amount"),
      cell: AmountCell,
      meta: { align: "end" },
    }
  ),
  column.display({
    id: "actions",
    header: ActionsHeader,
    cell: ActionsCell,
    meta: { align: "end" },
  }),
]);

const FILTERS_ID = "money-filters";

/** The filters over the register, in a row above it where there is room and stacked on a phone. */
const RegisterFilters = ({
  filters,
  categories,
  accounts,
  ventures,
  onChange,
}: {
  filters: Filters;
  /** The Ventures whose money the Owner may read here; none for the Manager, who keeps the Farm's register alone. */
  ventures: { id: string; name: string }[];
  /** The Categories the period's money was booked under, whatever it is narrowed to now. */
  categories: { id: string; name: string }[];
  /** The Farm Accounts the period's money went through, so the book can be read against one statement. */
  accounts: { id: string; name: string }[];
  onChange: (filters: Filters) => void;
}) => {
  const { t, language } = useLanguage();
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    onChange({ ...filters, [key]: value });
  const [open, setOpen] = useState(false);
  // The words searched for stand in their own box; how many of the folded choices are made is said on the button.
  // Whose money is a row of its own and no narrowing, so it is not among them.
  const narrowing = Object.keys(
    filtersAsked({ ...filters, search: "", whose: { kind: "farm" } })
  ).length;
  return (
    <FilterBar className="border-b pb-4">
      {/* Whose money: the Farm's own, every purse at once, or one Venture's (the Owner, 2026-12-08) — first, never folded
        away on a phone, and wide enough there to read a Venture's name. */}
      {ventures.length > 0 ? (
        <NativeSelect
          aria-label={t("money.whose")}
          className="w-full sm:w-80"
          onChange={(event) => set("whose", whoseOf(event.target.value))}
          value={whoseValue(filters.whose)}
        >
          <option value="">{t("money.whose.farm")}</option>
          <option value="all">{t("money.whose.all")}</option>
          {ventures.map((one) => (
            <option
              key={one.id}
              value={whoseValue({ kind: "venture", ventureId: one.id })}
            >
              {one.name}
            </option>
          ))}
        </NativeSelect>
      ) : null}
      <div className="flex gap-2">
        <div className="relative flex-1 sm:w-72">
          <Search
            aria-hidden
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          />
          <Input
            aria-label={t("money.search")}
            className="pl-9"
            onChange={(event) => set("search", event.target.value)}
            placeholder={t("money.search")}
            type="search"
            value={filters.search}
          />
        </div>
        {/* On a phone the choices are folded behind one press: open, they were a screen between the sums and the entries. */}
        <Button
          aria-controls={FILTERS_ID}
          aria-expanded={open}
          aria-label={t("animals.filter.open")}
          className="relative sm:hidden"
          onClick={() => setOpen((was) => !was)}
          size="icon"
          type="button"
          variant={open ? "secondary" : "outline"}
        >
          <SlidersHorizontal aria-hidden />
          {narrowing > 0 ? (
            <span className="bg-primary text-primary-foreground absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full text-xs font-semibold tabular-nums">
              {formatNumber(narrowing, language)}
            </span>
          ) : null}
        </Button>
      </div>
      <div
        className={cn("grid-cols-2 gap-3 sm:flex", open ? "grid" : "hidden")}
        id={FILTERS_ID}
      >
        <NativeSelect
          aria-label={t("byHand.category")}
          className="sm:w-48"
          onChange={(event) => set("category", event.target.value)}
          value={filters.category}
        >
          <option value="">{t("money.allCategories")}</option>
          {categories.map((one) => (
            <option key={one.id} value={one.id}>
              {one.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label={t("money.col.status")}
          className="sm:w-44"
          onChange={(event) =>
            set(
              "status",
              (["awaiting", "approved"] as const).find(
                (status) => status === event.target.value
              ) ?? ""
            )
          }
          value={filters.status}
        >
          <option value="">{t("money.anyStatus")}</option>
          <option value="awaiting">{t("money.awaitingCount")}</option>
          <option value="approved">{t("money.approved")}</option>
        </NativeSelect>
        <NativeSelect
          aria-label={t("money.paidBy")}
          className="sm:w-48"
          onChange={(event) =>
            set("paidThrough", paidThroughOf(event.target.value))
          }
          value={paidThroughValue(filters.paidThrough)}
        >
          <option value="">{t("money.anyWayPaid")}</option>
          {PAYMENT_METHODS.map((method) => (
            <option
              key={method}
              value={paidThroughValue({ kind: "method", method })}
            >
              {t(PAYMENT_METHOD_WORD[method])}
            </option>
          ))}
          {accounts.map((account) => (
            <option
              key={account.id}
              value={paidThroughValue({
                kind: "account",
                accountId: account.id,
              })}
            >
              {account.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div
        className={cn(
          "flex-wrap items-center gap-2 sm:ml-auto sm:flex",
          open ? "flex" : "hidden"
        )}
      >
        {/* Its room is kept while there is nothing to clear, so the bar does not wrap and push the list down. */}
        <Button
          className={cn(!isNarrowed(filters) && "hidden sm:invisible sm:flex")}
          onClick={() => onChange(NO_FILTERS)}
          type="button"
          variant="ghost"
        >
          {t("money.clearFilters")}
        </Button>
        <SegmentedControl
          label={t("byHand.direction")}
          name="money-direction"
          onChange={(value) => set("direction", value)}
          options={[
            { value: "", label: t("audit.all") },
            { value: "in", label: t("money.totalIn") },
            { value: "out", label: t("money.totalOut") },
          ]}
          value={filters.direction}
        />
      </div>
    </FilterBar>
  );
};

const occurredAtOf = (event: MoneyEvent) => event.occurredAt;

/** Where the part after one begins: after its last entry, where the farm said it has more. */
const afterAPart = (part: MoneyList) =>
  beforeOf(part.events, occurredAtOf, part.more);

/** The period's older entries, a part at a time, once somebody pages past the newest. */
const useOlderMoney = (
  asking: Omit<Parameters<typeof orpc.money.list.call>[0], "before">,
  newest: MoneyList | undefined
) => {
  const { asked, ask } = useOlderAsked(asking);
  const start = newest ? afterAPart(newest) : undefined;
  const read = useInfiniteQuery({
    ...orpc.money.list.infiniteOptions({
      input: (before: Before) => ({ ...asking, before }),
      initialPageParam: start ?? NOT_YET,
      getNextPageParam: afterAPart,
    }),
    enabled: asked && start !== undefined,
  });
  const { rows, older } = olderParts(read, {
    asked,
    ask,
    start,
    rowsOf: (part: MoneyList) => part.events,
  });
  return { older: rows, more: older };
};

/**
 * The register: every Money Event in the period, newest first, filtered by which way, Category, where it stands with
 * the Owner and words in it, a page at a time — a card for each entry on a phone, a table where there is room. The
 * Owner approves what waits for them in one press on its row.
 */
export const RegisterTab = ({
  asking,
  money,
  filters,
  onFilters,
  isOwner,
  entersMoney,
}: {
  /** What the list was asked for: its period and filters, which the older parts are asked for under too. */
  asking: Omit<Parameters<typeof orpc.money.list.call>[0], "before">;
  /** The period's money as the farm narrowed it to the filters. */
  money: {
    data: MoneyList | undefined;
    isError: boolean;
    /** Whether what is shown is the last answer, while this one is on its way. */
    isPlaceholderData: boolean;
    refetch: () => unknown;
  };
  /** Kept by the page, so they are as they were left when the reader comes back from another tab. */
  filters: Filters;
  onFilters: (filters: Filters) => void;
  isOwner: boolean;
  entersMoney: boolean;
}) => {
  const { t, language } = useLanguage();
  const approve = useApproveMoney();
  const { older, more } = useOlderMoney(asking, money.data);
  const events = [...(money.data?.events ?? []), ...older];
  const rows = events.map((event) => ({
    id: event.id,
    event,
    what: categoryName(event, language),
    canApprove: isOwner,
    entersMoney,
    isOwner,
    approving: approve.isPending,
    handleApprove: (one: MoneyEvent) =>
      approve.mutate({
        id: one.id,
        amountMoney: one.amountMoney,
        // The terms the row showed: a list kept from before it said them sends the amount alone.
        ...(one.termsRead ? { termsRead: one.termsRead } : {}),
      }),
  }));
  // Not in an answer kept from before the farm named them.
  const categories = (money.data?.categories ?? [])
    .map((one) => ({ id: one.id, name: categoryName(one, language) }))
    .toSorted((a, b) => a.name.localeCompare(b.name, language));
  const table = useListTable({
    columns: moneyColumns,
    data: rows,
    getRowId: (row) => row.id,
  });
  // The farm's own accounts, read from its list rather than from the period's money: one chosen stays to choose when
  // the period moves to a month nothing went through it.
  const farmAccounts = useQuery(orpc.farmAccounts.list.queryOptions());
  // A Venture's money is the Owner's alone to read; one called off before it held any is no purse to choose.
  const ventureList = useQuery({
    ...orpc.ventures.list.queryOptions(),
    enabled: isOwner,
  });
  const ventures = (ventureList.data ?? [])
    .filter((one) => one.state !== "canceled")
    .map((one) => ({ id: one.id, name: one.name }));
  const accounts = farmAccounts.data ?? [];
  const oneAccount = filters.paidThrough.kind === "account";
  const nothing = events.length === 0;
  const narrowed = isNarrowed(filters);
  return (
    <div className="surface flex flex-col gap-4 p-4 md:p-5">
      <RegisterFilters
        accounts={accounts}
        categories={categories}
        filters={filters}
        onChange={onFilters}
        ventures={ventures}
      />
      {oneAccount ? (
        <Notice title={t("money.handoversOnCash")} tone="info" />
      ) : null}
      <Loaded query={money} skeleton={<TableSkeleton />}>
        {nothing && !narrowed ? (
          <EmptyState bare icon={Wallet} title={t("money.none")} />
        ) : null}
        {nothing && narrowed ? (
          <EmptyState bare icon={Search} title={t("audit.empty")} />
        ) : null}
        {nothing ? null : (
          <div
            aria-busy={money.isPlaceholderData}
            className={cn(
              "transition-opacity",
              money.isPlaceholderData && "opacity-60"
            )}
          >
            <DataTable
              card={moneyCard}
              key={JSON.stringify(filters)}
              minWidth="60rem"
              older={more}
              pageSize={REGISTER_PAGE}
              table={table}
            />
          </div>
        )}
      </Loaded>
    </div>
  );
};
