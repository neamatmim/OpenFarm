import type { MessageKey } from "@OpenFarm/i18n";
import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { useMutation, useQuery } from "@tanstack/react-query";
import { PackagePlus, Plus, Snowflake } from "lucide-react";
import { useState } from "react";

import {
  CorrectionDialog,
  useCorrecting,
} from "@/components/correction-dialog";
import type { Semen, StrawAct } from "@/components/fertility/semen-sheets";
import { SemenSheet, StrawsSheet } from "@/components/fertility/semen-sheets";
import { SaidDate } from "@/components/list-cells";
import { EmptyState, Loaded, StatusBadge } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { useRefused } from "@/lib/refused";
import { orpc } from "@/utils/orpc";

const MOVE_WORD: Record<StrawAct, MessageKey> = {
  bought: "semen.bought",
  lost: "semen.lost",
  counted: "semen.counted",
};

/** One entry written wrong, taken back with the money it was paid by. */
const TakeBack = ({ id }: { id: string }) => {
  const { t } = useLanguage();
  const correcting = useCorrecting({});
  const take = useMutation(orpc.semen.correctMove.mutationOptions({}));
  return (
    <CorrectionDialog
      description={t("semen.takeBackHint")}
      iconOnly
      onOpen={correcting.handleOpen}
      onSave={async (reason) => {
        await take.mutateAsync({
          id,
          reason,
          changes: { voided: { from: false, to: true } },
        });
      }}
      ready
      title={t("held.takeBack")}
      trigger={t("held.takeBack")}
    >
      {null}
    </CorrectionDialog>
  );
};

/** How often it took, of the cows whose answer is known. */
const Results = ({ results }: { results: Semen["results"] }) => {
  const { t, language } = useLanguage();
  if (results.attempts === 0) {
    return <span>{t("semen.notGiven")}</span>;
  }
  const given = t("semen.given", { count: results.attempts });
  if (results.answered === 0) {
    return <span>{given}</span>;
  }
  return (
    <span>
      {given}{" "}
      {t("semen.took", {
        answered: formatNumber(results.answered, language),
        took: formatNumber(results.took, language),
        percent: formatNumber(
          Math.round((results.took / results.answered) * 100),
          language
        ),
      })}
    </span>
  );
};

const SemenCard = ({
  one,
  mayKeep,
  onAct,
  onEdit,
}: {
  one: Semen;
  mayKeep: boolean;
  onAct: (act: StrawAct, one: Semen) => void;
  onEdit: (one: Semen) => void;
}) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const refused = useRefused();
  const retire = useMutation(
    orpc.semen.retire.mutationOptions({ onError: refused })
  );
  const bringBack = useMutation(
    orpc.semen.bringBack.mutationOptions({ onError: refused })
  );
  const retired = one.retiredAt !== null;
  return (
    <article className="surface flex flex-col gap-3 p-4 md:p-5">
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <h3 className="font-mono font-semibold">{one.code}</h3>
          {one.about ? (
            <p className="text-muted-foreground text-sm">{one.about}</p>
          ) : null}
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="text-lg font-semibold tabular-nums">
            {t("semen.straws", { count: Math.max(0, one.left) })}
          </span>
          {one.low ? (
            <StatusBadge tone="warning">{t("semen.low")}</StatusBadge>
          ) : null}
          {one.left < 0 ? (
            <StatusBadge tone="danger">{t("semen.countIt")}</StatusBadge>
          ) : null}
          {retired ? (
            <StatusBadge tone="neutral">{t("semen.retired")}</StatusBadge>
          ) : null}
        </div>
      </header>
      <p className="text-sm">
        <Results results={one.results} />
      </p>
      {one.movements.length > 0 ? (
        <details className="text-sm">
          <summary className="text-muted-foreground cursor-pointer">
            {t("semen.history")}
          </summary>
          <ul className="mt-2 flex flex-col gap-1">
            {one.movements.map((each) => (
              <li
                className="flex min-h-8 items-center justify-between gap-3"
                key={each.id}
              >
                <span>
                  <SaidDate at={each.movedOn} /> · {t(MOVE_WORD[each.kind])}
                  {each.note ? ` · ${each.note}` : ""}
                </span>
                <span className="flex items-center gap-2 tabular-nums">
                  {formatNumber(each.straws, language)}
                  {each.priceMoney === null
                    ? ""
                    : ` · ${asMoney(each.priceMoney)}`}
                  {mayKeep ? <TakeBack id={each.id} /> : null}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      {mayKeep ? (
        <footer className="flex flex-wrap gap-2">
          {retired ? (
            <Button
              disabled={bringBack.isPending}
              onClick={() => bringBack.mutate({ id: one.id })}
              size="sm"
              type="button"
              variant="outline"
            >
              {t("semen.bringBack")}
            </Button>
          ) : (
            <>
              <Button
                onClick={() => onAct("bought", one)}
                size="sm"
                type="button"
              >
                <PackagePlus aria-hidden data-icon="inline-start" />
                {t("semen.bought")}
              </Button>
              {(["counted", "lost"] as const).map((act) => (
                <Button
                  key={act}
                  onClick={() => onAct(act, one)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  {t(MOVE_WORD[act])}
                </Button>
              ))}
              <Button
                onClick={() => onEdit(one)}
                size="sm"
                type="button"
                variant="ghost"
              >
                {t("semen.edit")}
              </Button>
              <Button
                disabled={retire.isPending}
                onClick={() => retire.mutate({ id: one.id })}
                size="sm"
                type="button"
                variant="ghost"
              >
                {t("semen.retire")}
              </Button>
            </>
          )}
        </footer>
      ) : null}
    </article>
  );
};

/** The straws the farm keeps: how many are left of each, and how often each took. */
export const SemenTab = () => {
  const { t } = useLanguage();
  const me = useQuery(orpc.people.me.queryOptions());
  const mayKeep =
    me.data?.roles.some((role) => role === "owner" || role === "manager") ??
    false;
  const semen = useQuery(orpc.semen.list.queryOptions());
  const [writing, setWriting] = useState<Semen | "new" | null>(null);
  const [moving, setMoving] = useState<{ act: StrawAct; one: Semen } | null>(
    null
  );
  const rows = semen.data ?? [];
  const add = mayKeep ? (
    <Button onClick={() => setWriting("new")} type="button">
      <Plus aria-hidden data-icon="inline-start" />
      {t("semen.add")}
    </Button>
  ) : undefined;
  return (
    <div className="flex flex-col gap-4">
      <Loaded query={semen} skeleton={<Skeleton className="h-64 rounded-xl" />}>
        {rows.length === 0 ? (
          <EmptyState
            action={add}
            description={t("semen.noneHint")}
            icon={Snowflake}
            title={t("semen.none")}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-muted-foreground max-w-3xl text-sm">
                {t("semen.hint")}
              </p>
              {add}
            </div>
            <div className="grid items-start gap-4 lg:grid-cols-2">
              {rows.map((one) => (
                <SemenCard
                  key={one.id}
                  mayKeep={mayKeep}
                  onAct={(act, its) => setMoving({ act, one: its })}
                  onEdit={setWriting}
                  one={one}
                />
              ))}
            </div>
          </>
        )}
      </Loaded>
      {writing ? (
        <SemenSheet
          onClose={() => setWriting(null)}
          semen={writing === "new" ? undefined : writing}
        />
      ) : null}
      {moving ? (
        <StrawsSheet
          act={moving.act}
          onClose={() => setMoving(null)}
          semen={moving.one}
        />
      ) : null}
    </div>
  );
};
