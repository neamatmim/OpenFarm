import { OWNERS_TRAIL } from "@OpenFarm/domain";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { History, X } from "lucide-react";
import { useState } from "react";

import { AuditTrail } from "@/components/audit/audit-trail";
import { ENTITIES } from "@/components/audit/audit-words";
import {
  EmptyState,
  Loaded,
  Page,
  PageHeader,
  TableSkeleton,
} from "@/components/page";
import { FilterBar, NativeSelect } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import type { Before } from "@/lib/older";
import { NOT_YET, afterAFull, olderParts, useOlderAsked } from "@/lib/older";
import { orpc } from "@/utils/orpc";

const PAGE_SIZE = 100;

type TrailEvent = Awaited<ReturnType<typeof orpc.audit.list.call>>[number];

const receivedAtOf = (event: TrailEvent) => event.receivedAt;

/** The trail as asked: the newest part, and the older ones, a part at a time, once somebody pages past it. */
const useTrail = (asking: Parameters<typeof orpc.audit.list.call>[0]) => {
  const log = useQuery(orpc.audit.list.queryOptions({ input: asking }));
  // The older events, a part at a time, once somebody pages past the newest.
  const { asked, ask } = useOlderAsked(asking);
  const start = afterAFull(PAGE_SIZE, receivedAtOf)(log.data ?? []);
  const olderRead = useInfiniteQuery({
    ...orpc.audit.list.infiniteOptions({
      input: (before: Before) => ({ ...asking, before }),
      initialPageParam: start ?? NOT_YET,
      getNextPageParam: afterAFull(PAGE_SIZE, receivedAtOf),
    }),
    enabled: asked && start !== undefined,
  });
  const { rows: older, older: more } = olderParts(olderRead, {
    asked,
    ask,
    start,
    rowsOf: (part: TrailEvent[]) => part,
  });
  return { log, older, more };
};

/** What the trail is narrowed to: a kind of record, a person, and the days between. Empty is everything. */
interface Narrowed {
  entity: string;
  actorId: string;
  from: string;
  to: string;
}

const EVERYTHING: Narrowed = { entity: "", actorId: "", from: "", to: "" };

/** A day typed into the bar, with its word beside it where there is room and in its label always. */
const DayFilter = ({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (day: string) => void;
}) => (
  <label className="flex items-center gap-2 text-sm" htmlFor={id}>
    <span className="text-muted-foreground w-16 shrink-0 sm:w-auto">
      {label}
    </span>
    <Input
      aria-label={label}
      className="sm:w-44"
      id={id}
      onChange={(event) => onChange(event.target.value)}
      type="date"
      value={value}
    />
  </label>
);

/** The kinds of record whose trail is the Owner's alone. */
const OWNERS_OWN: ReadonlySet<string> = new Set(OWNERS_TRAIL);

/**
 * The audit log: every change the farm has made, who made it in which Role, and why — narrowed by the kind of record,
 * by the person, or by the days between. The Owner and the Manager read everybody's; anybody else reads their own.
 */
const AuditPage = () => {
  const { t } = useLanguage();
  const me = useQuery(orpc.people.me.queryOptions());
  const seesAll =
    me.data?.roles.some((r) => r === "owner" || r === "manager") ?? false;
  // Named as their own only once the farm has said who is reading: a page still asking, or asked and unanswered, keeps
  // the trail's own name rather than calling the farm's whole trail somebody's.
  const onlyTheirOwn = me.data !== undefined && !seesAll;
  // The Owner's own records — an Investor's, a Venture's money, the prices she sets — are the Owner's alone to read: the
  // server answers anybody else with nothing, so nobody else is offered them to choose, and "no events" never reads as
  // "nothing happened". The same list the server keeps.
  const isOwner = me.data?.roles.includes("owner") ?? false;
  const offered = ENTITIES.filter(
    (entity) => isOwner || !OWNERS_OWN.has(entity)
  );
  // The people to narrow to, for whoever may read everybody's actions.
  const people = useQuery({
    ...orpc.people.list.queryOptions(),
    enabled: seesAll,
  });

  const [narrowed, setNarrowed] = useState<Narrowed>(EVERYTHING);
  const narrow = (patch: Partial<Narrowed>) =>
    setNarrowed({ ...narrowed, ...patch });
  const isNarrowed = Object.values(narrowed).some((value) => value !== "");

  // Days are passed through untouched; the API owns the farm-local day boundaries.
  const asking = {
    entity: narrowed.entity || undefined,
    actorId: (seesAll && narrowed.actorId) || undefined,
    fromDay: narrowed.from || undefined,
    toDay: narrowed.to || undefined,
    limit: PAGE_SIZE,
  };
  const { log, older, more } = useTrail(asking);

  return (
    <Page>
      <PageHeader
        description={t(onlyTheirOwn ? "audit.mineSubtitle" : "audit.subtitle")}
        title={t(onlyTheirOwn ? "nav.myRecords" : "audit.title")}
      />

      <div className="surface flex flex-col gap-4 p-4 md:p-5">
        <FilterBar>
          <NativeSelect
            aria-label={t("audit.filterEntity")}
            className="sm:w-56"
            onChange={(event) => narrow({ entity: event.target.value })}
            value={narrowed.entity}
          >
            <option value="">{t("audit.allRecords")}</option>
            {offered.map((entity) => (
              <option key={entity} value={entity}>
                {t(`audit.entity.${entity}`)}
              </option>
            ))}
          </NativeSelect>
          {seesAll ? (
            <NativeSelect
              aria-label={t("audit.filterWho")}
              className="sm:w-52"
              onChange={(event) => narrow({ actorId: event.target.value })}
              value={narrowed.actorId}
            >
              <option value="">{t("audit.everybody")}</option>
              {(people.data?.people ?? []).map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </NativeSelect>
          ) : null}
          <DayFilter
            id="audit-from"
            label={t("audit.filterFrom")}
            onChange={(from) => narrow({ from })}
            value={narrowed.from}
          />
          <DayFilter
            id="audit-to"
            label={t("audit.filterTo")}
            onChange={(to) => narrow({ to })}
            value={narrowed.to}
          />
          {isNarrowed ? (
            <Button
              className="sm:ml-auto"
              onClick={() => setNarrowed(EVERYTHING)}
              type="button"
              variant="ghost"
            >
              <X aria-hidden data-icon="inline-start" />
              {t("audit.clearFilters")}
            </Button>
          ) : null}
        </FilterBar>
      </div>

      <Loaded query={log} skeleton={<TableSkeleton rows={10} />}>
        {log.data?.length ? (
          <AuditTrail
            events={[...log.data, ...older]}
            older={more}
            seesPeople={seesAll}
          />
        ) : (
          <EmptyState icon={History} title={t("audit.empty")} />
        )}
      </Loaded>
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/audit")({
  component: AuditPage,
});
