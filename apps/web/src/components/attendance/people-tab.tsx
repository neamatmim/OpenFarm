import { farmDayOf } from "@OpenFarm/domain";
import { Button } from "@OpenFarm/ui/components/button";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Pencil, Plus, Users } from "lucide-react";
import { useState } from "react";

import type { Earner } from "@/components/attendance/earner-sheet";
import { EarnerSheet } from "@/components/attendance/earner-sheet";
import { SaidDate } from "@/components/list-cells";
import {
  EmptyState,
  Loaded,
  RecordList,
  RecordRow,
  Section,
  StatusBadge,
} from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

/** Those paid a wage lately and not on the list: put on all at once, at their last wage by the month, and put right after. */
const PaidLately = () => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const refused = useRefused();
  const lately = useQuery(orpc.attendance.notListed.queryOptions());
  const add = useMutation(
    orpc.attendance.add.mutationOptions({
      onError: refused,
      onSuccess: ({ ids }) => {
        toast.success(t("attendance.added", { count: ids.length }));
      },
    })
  );
  const people = lately.data ?? [];
  if (people.length === 0) {
    return null;
  }
  return (
    <Section
      action={
        <Button
          disabled={add.isPending}
          onClick={() =>
            add.mutate({
              people: people.map((one) => ({
                name: one.name,
                work: null,
                side: one.side,
                paidBy: "month" as const,
                rateMoney: one.wageMoney,
                paidDaysOff: null,
                startedOn: `${farmDayOf(new Date()).slice(0, 7)}-01`,
              })),
            })
          }
          size="sm"
          type="button"
          variant="outline"
        >
          <Plus aria-hidden data-icon="inline-start" />
          {t("attendance.addAll")}
        </Button>
      }
      description={t("attendance.paidLatelyHint")}
      title={t("attendance.paidLately")}
    >
      <ul className="flex flex-wrap gap-2 text-sm">
        {people.map((one) => (
          <li className="rounded-md border px-2 py-1" key={one.name}>
            {one.name} · {asMoney(one.wageMoney)}
          </li>
        ))}
      </ul>
    </Section>
  );
};

const EarnerRow = ({
  one,
  onEdit,
}: {
  one: Earner;
  onEdit: (one: Earner) => void;
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  return (
    <RecordRow
      meta={
        <>
          {one.work ? <span>{one.work}</span> : null}
          <span>
            {t(one.paidBy === "day" ? "attendance.aDay" : "attendance.aMonth", {
              amount: asMoney(one.rateMoney),
            })}
          </span>
          {one.paidDaysOff === null ? null : (
            <span>
              {t("attendance.freeDays", {
                count: one.paidDaysOff,
              })}
            </span>
          )}
          {one.phone ? <span>{one.phone}</span> : null}
        </>
      }
      title={
        <span className="flex flex-wrap items-center gap-2">
          {one.name}
          {one.leftOn ? (
            <StatusBadge tone="neutral">
              {t("attendance.left")} <SaidDate at={one.leftOn} />
            </StatusBadge>
          ) : null}
        </span>
      }
      trailing={
        <Button
          onClick={() => onEdit(one)}
          size="sm"
          type="button"
          variant="ghost"
        >
          <Pencil aria-hidden data-icon="inline-start" />
          {t("attendance.edit")}
        </Button>
      }
    />
  );
};

/** Everybody the farm pays for their work, and what was agreed with each. */
export const PeopleTab = () => {
  const { t } = useLanguage();
  const [writing, setWriting] = useState<Earner | "new" | null>(null);
  const people = useQuery(orpc.attendance.people.queryOptions());
  const all = people.data ?? [];
  const add = (
    <Button onClick={() => setWriting("new")} type="button">
      <Plus aria-hidden data-icon="inline-start" />
      {t("attendance.addPerson")}
    </Button>
  );
  return (
    <div className="flex flex-col gap-4">
      <PaidLately />
      <Loaded
        query={people}
        skeleton={<Skeleton className="h-40 rounded-xl" />}
      >
        {all.length === 0 ? (
          <EmptyState
            action={add}
            description={t("attendance.nobodyHint")}
            icon={Users}
            title={t("attendance.nobody")}
          />
        ) : (
          <div className="surface flex flex-col gap-2 p-4 md:p-5">
            <div className="flex justify-end">{add}</div>
            <RecordList>
              {all
                .toSorted(
                  (a, b) =>
                    Number(a.leftOn !== null) - Number(b.leftOn !== null)
                )
                .map((one) => (
                  <EarnerRow key={one.id} onEdit={setWriting} one={one} />
                ))}
            </RecordList>
          </div>
        )}
      </Loaded>
      {writing ? (
        <EarnerSheet
          earner={writing === "new" ? undefined : writing}
          onClose={() => setWriting(null)}
        />
      ) : null}
    </div>
  );
};
