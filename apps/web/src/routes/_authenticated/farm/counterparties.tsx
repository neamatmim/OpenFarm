import { Button, buttonVariants } from "@OpenFarm/ui/components/button";
import { Checkbox } from "@OpenFarm/ui/components/checkbox";
import { Input } from "@OpenFarm/ui/components/input";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Merge, Pencil, Plus, Search, Truck, Users } from "lucide-react";
import { useState } from "react";

import type { Person } from "@/components/counterparties/counterparty-sheets";
import {
  EditPersonSheet,
  MergePeopleSheet,
  WhatHeIs,
} from "@/components/counterparties/counterparty-sheets";
import { NewPersonDialog } from "@/components/counterparties/new-person-dialog";
import {
  ActionsHeader,
  DataTable,
  createListColumns,
  listHeader,
  useListTable,
} from "@/components/data-table";
import { Nothing } from "@/components/list-cells";
import { useIsOwner } from "@/components/money";
import {
  EmptyState,
  Loaded,
  Page,
  PageHeader,
  Section,
  StatusBadge,
} from "@/components/page";
import { ChoiceCard, RowMenu } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { onlyFor } from "@/lib/guard";
import { orpc } from "@/utils/orpc";

/** What the page is doing to whom: putting one right, or making him one with another. */
type Act =
  | { kind: "edit"; person: Person }
  | { kind: "merge"; person: Person; firstChoice: string | null };

interface PersonCell {
  row: { original: Person & { handleAct: (act: Act) => void; owner: boolean } };
}

/** His name, and — where another record's looks like it — that the two may be one man. */
const NameCell = ({ row }: PersonCell) => {
  const { t } = useLanguage();
  const alike = row.original.lookAlike.length > 0;
  const sharesAPhone = (row.original.samePhone ?? []).length > 0;
  return (
    <span className="flex flex-col items-start gap-1">
      <span className="font-medium">{row.original.name}</span>
      {sharesAPhone ? (
        <StatusBadge tone="warning">
          {t("counterparties.samePhone")}
        </StatusBadge>
      ) : null}
      {alike ? (
        <StatusBadge tone="warning">
          {t("counterparties.lookAlike")}
        </StatusBadge>
      ) : null}
    </span>
  );
};

const PlaceCell = ({ row }: PersonCell) =>
  row.original.address ? <span>{row.original.address}</span> : <Nothing />;

/** His other numbers, missing from a list a phone kept from before a man could have more than one: none. */
const othersOf = (person: Person) => person.otherPhones ?? [];

/** His main number, and his others under it. */
const PhoneCell = ({ row }: PersonCell) =>
  row.original.phone ? (
    <span className="flex flex-col tabular-nums">
      <span>{row.original.phone}</span>
      {othersOf(row.original).map((one) => (
        <span className="text-muted-foreground text-xs" key={one}>
          {one}
        </span>
      ))}
    </span>
  ) : (
    <Nothing />
  );

const WhatCell = ({ row }: PersonCell) => <WhatHeIs person={row.original} />;

/** Put him right, and — the Owner's — make him one with another. */
const ActsCell = ({ row }: PersonCell) => {
  const { t } = useLanguage();
  const person = row.original;
  return (
    <RowMenu
      actions={[
        {
          label: t("counterparties.edit"),
          icon: Pencil,
          handleSelect: () => person.handleAct({ kind: "edit", person }),
        },
        ...(person.owner
          ? [
              {
                label: t("counterparties.merge"),
                icon: Merge,
                handleSelect: () =>
                  person.handleAct({
                    kind: "merge",
                    person,
                    firstChoice:
                      (person.samePhone ?? [])[0] ??
                      person.lookAlike[0] ??
                      null,
                  }),
              },
            ]
          : []),
      ]}
      label={person.name}
    />
  );
};

type Row = PersonCell["row"]["original"];

const column = createListColumns<Row>();
const personColumns = column.columns([
  column.accessor("name", {
    header: listHeader("counterparties.col.name"),
    cell: NameCell,
  }),
  column.accessor((one) => one.address ?? undefined, {
    id: "place",
    header: listHeader("counterparties.col.place"),
    cell: PlaceCell,
    sortUndefined: "last",
  }),
  column.accessor((one) => one.phone ?? undefined, {
    id: "phone",
    header: listHeader("counterparties.col.phone"),
    cell: PhoneCell,
    sortUndefined: "last",
  }),
  column.accessor(
    (one) => one.sold + one.bought + one.supplies + one.paid + one.money,
    {
      id: "what",
      header: listHeader("counterparties.col.what"),
      cell: WhatCell,
    }
  ),
  column.display({
    id: "acts",
    header: ActionsHeader,
    cell: ActsCell,
    meta: { align: "end" },
  }),
]);

/** One person on a phone: his name, what he is to the farm, how to reach him, and his acts. */
const PersonCard = ({ person }: { person: Row }) => {
  const row = { original: person };
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="flex min-w-0 flex-col gap-1">
        <NameCell row={row} />
        <WhatCell row={row} />
        <span className="text-muted-foreground text-xs">
          {[person.address, person.phone, ...othersOf(person)]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
      <ActsCell row={row} />
    </div>
  );
};

const personCard = (person: Row) => <PersonCard person={person} />;

/** Whether another record may be the same man: a name like his, or his phone number. */
const mayBeOneMan = (one: Person): boolean =>
  one.lookAlike.length > 0 || (one.samePhone ?? []).length > 0;

/** Whether a person is found by what was typed: his name, place or any of his numbers. */
const isFound = (person: Person, typed: string): boolean => {
  const sought = typed.trim().toLowerCase();
  return (
    sought === "" ||
    [
      person.name,
      person.address ?? "",
      person.phone ?? "",
      ...othersOf(person),
    ].some((one) => one.toLowerCase().includes(sought))
  );
};

/**
 * Everybody the farm has a record of — sellers, buyers, suppliers, people paid a wage — one record each, found again by
 * name (the Owner, 2026-12-02). A name, place or phone is put right here, with why; and two records of one man — a
 * name typed wrong once — are made one, the Owner's alone. Names that look like another's are marked, and can be shown
 * alone.
 */
const CounterpartiesPage = () => {
  const { t } = useLanguage();
  const owner = useIsOwner();
  const people = useQuery(orpc.counterparties.list.queryOptions());
  const [typed, setTyped] = useState("");
  const [onlyAlike, setOnlyAlike] = useState(false);
  const [act, setAct] = useState<Act | null>(null);
  const [adding, setAdding] = useState(false);
  const all = people.data ?? [];
  const shown = all
    .filter((one) => isFound(one, typed))
    .filter((one) => !onlyAlike || mayBeOneMan(one))
    .map((one) => ({ ...one, handleAct: setAct, owner }));
  const table = useListTable({
    columns: personColumns,
    data: shown,
    getRowId: (one) => one.id,
  });
  const alikeCount = all.filter(mayBeOneMan).length;
  return (
    <Page>
      <PageHeader
        actions={
          <>
            {/* A supplier's terms, invoices and what he is owed are kept with the feed: one press there (the
                Owner, 2026-12-02), the list here being everybody the farm deals with. */}
            <Link
              className={buttonVariants({ variant: "outline" })}
              to="/feed/suppliers"
            >
              <Truck aria-hidden data-icon="inline-start" />
              {t("counterparties.suppliersLink")}
            </Link>
            <Button onClick={() => setAdding(true)} type="button">
              <Plus aria-hidden data-icon="inline-start" />
              {t("counterparties.newPerson")}
            </Button>
          </>
        }
        description={t("counterparties.subtitle")}
        title={t("nav.counterparties")}
      />
      <NewPersonDialog onOpenChange={setAdding} open={adding} who="person" />
      <Section>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search
              aria-hidden
              className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2"
            />
            <Input
              aria-label={t("counterparties.search")}
              className="pl-9"
              onChange={(event) => setTyped(event.target.value)}
              placeholder={t("counterparties.search")}
              value={typed}
            />
          </div>
          {alikeCount > 0 ? (
            <ChoiceCard htmlFor="only-alike">
              <Checkbox
                checked={onlyAlike}
                id="only-alike"
                onCheckedChange={(checked) => setOnlyAlike(checked === true)}
              />
              {t("counterparties.onlyAlike", { count: alikeCount })}
            </ChoiceCard>
          ) : null}
        </div>
        <Loaded query={people}>
          {shown.length === 0 ? (
            <EmptyState bare icon={Users} title={t("counterparties.none")} />
          ) : (
            <DataTable
              card={personCard}
              minWidth="48rem"
              pageSize={30}
              table={table}
            />
          )}
        </Loaded>
      </Section>
      {/* Keyed by whom, so a sheet starts from his own record and never another's. */}
      <EditPersonSheet
        key={act?.kind === "edit" ? `edit-${act.person.id}` : "edit-none"}
        onClose={() => setAct(null)}
        onNameTaken={(otherId) => {
          if (act?.kind === "edit" && owner) {
            setAct({ kind: "merge", person: act.person, firstChoice: otherId });
          }
        }}
        person={act?.kind === "edit" ? act.person : null}
      />
      <MergePeopleSheet
        firstChoice={act?.kind === "merge" ? act.firstChoice : null}
        from={act?.kind === "merge" ? act.person : null}
        key={
          act?.kind === "merge"
            ? `merge-${act.person.id}-${act.firstChoice}`
            : "merge-none"
        }
        onClose={() => setAct(null)}
        people={all}
      />
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/farm/counterparties")({
  /** For those who run the farm: the Owner and the Farm Managers, who write sellers and buyers down. */
  beforeLoad: onlyFor("runsTheFarm"),
  component: CounterpartiesPage,
});
