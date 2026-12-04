import type { PaperDocument } from "@OpenFarm/domain";
import { startOfFarmDay } from "@OpenFarm/domain";
import type { MessageKey } from "@OpenFarm/i18n";
import { formatDate } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { useMutation } from "@tanstack/react-query";
import { CalendarClock, HandCoins, ReceiptText, Store } from "lucide-react";
import { useState } from "react";

import {
  CorrectionDialog,
  useCorrecting,
} from "@/components/correction-dialog";
import { TagLink } from "@/components/fattening/fattening-words";
import { SaidDate } from "@/components/list-cells";
import { EmptyState, StatusBadge } from "@/components/page";
import type { EarnestAct } from "@/components/sale/earnest-sheet";
import { EarnestSheet } from "@/components/sale/earnest-sheet";
import type { Reservation } from "@/components/sale/herd-options";
import { useKg } from "@/components/sale/herd-options";
import { ReservationSheet } from "@/components/sale/reservation-sheet";
import { PaperDialog } from "@/components/ventures/paper-dialog";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { useRefused } from "@/lib/refused";
import { orpc } from "@/utils/orpc";

type ReservedAnimal = Reservation["animals"][number];

/** Why one was let go: what the farm itself wrote as she left or was changed for another, or what somebody typed. */
const LET_GO: Record<string, MessageKey> = {
  changed: "reserve.letGo.changed",
  died: "state.died",
  culled: "state.culled",
  lost: "state.lost",
};

/** What became of one animal: sold by it and when, let go and why, or still promised — and what stands in her way. */
const Standing = ({ one }: { one: ReservedAnimal }) => {
  const { t, language } = useLanguage();
  if (one.soldOn) {
    return (
      <StatusBadge tone="success">
        {t("reserve.handedOver", {
          day: formatDate(startOfFarmDay(one.soldOn), language, "date"),
        })}
      </StatusBadge>
    );
  }
  if (!one.promised) {
    const known = LET_GO[one.letGoWhy ?? ""];
    return (
      <StatusBadge tone="neutral">
        {known ? t(known) : t("reserve.letGo.off")}
      </StatusBadge>
    );
  }
  if (one.heldUntil) {
    return (
      <StatusBadge tone="danger">
        {t("reserve.heldUntil", {
          day: formatDate(startOfFarmDay(one.heldUntil), language, "date"),
        })}
      </StatusBadge>
    );
  }
  return one.ready ? null : (
    <StatusBadge tone="warning">{t("reserve.notReadyShort")}</StatusBadge>
  );
};

/** What was agreed for her: her price, or the rate a kilo and what that comes to at her last weight. */
const AgreedSaid = ({ one }: { one: ReservedAnimal }) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const asKg = useKg();
  if (one.soldMoney !== null) {
    return asMoney(one.soldMoney);
  }
  if (one.perKgMoney === null) {
    return asMoney(one.priceMoney ?? 0);
  }
  return (
    <span className="flex flex-col items-end">
      <span>{t("reserve.atPerKg", { amount: asMoney(one.perKgMoney) })}</span>
      {one.latestKg !== null && one.agreedMoney !== null ? (
        <span className="text-muted-foreground text-xs">
          {t("reserve.aboutAt", {
            amount: asMoney(one.agreedMoney),
            kg: asKg(one.latestKg),
          })}
        </span>
      ) : null}
    </span>
  );
};

/** A sum of earnest money written wrong, taken back with its own money. */
const TakeBack = ({ id }: { id: string }) => {
  const { t } = useLanguage();
  const correcting = useCorrecting({});
  const take = useMutation(
    orpc.reservations.correctEarnest.mutationOptions({})
  );
  return (
    <CorrectionDialog
      description={t("reserve.takeBackHint")}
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

const EARNEST_WORD = {
  taken: "money.from.earnestTaken",
  used: "money.from.earnestUsed",
  returned: "money.from.earnestReturned",
} as const satisfies Record<string, MessageKey>;

/** What may be done on one Reservation, and what each opens. */
interface Acts {
  handleHandOver: (one: Reservation) => void;
  handleEdit: (one: Reservation) => void;
  handleEarnest: (act: EarnestAct, one: Reservation) => void;
  handleSlip: (id: string) => void;
}

const ReservationCard = ({ one, acts }: { one: Reservation; acts: Acts }) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const promised = one.animals.some((her) => her.promised);
  // One going by the kilo comes to what she weighs that day: what is said of her now is at her last weight.
  const byTheKilo = one.animals.some(
    (her) => her.promised && her.perKgMoney !== null
  );
  const sum = (amount: number) =>
    byTheKilo
      ? t("reserve.about", { amount: asMoney(amount) })
      : asMoney(amount);
  return (
    <article className="surface flex flex-col gap-4 p-4 md:p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className="font-semibold">{one.buyer.name}</h3>
          <p className="text-muted-foreground flex flex-wrap gap-x-2 text-sm">
            {one.buyer.phone ? (
              <a
                className="underline-offset-4 hover:underline"
                href={`tel:${one.buyer.phone}`}
              >
                {one.buyer.phone}
              </a>
            ) : null}
            <span>
              {t("reserve.reservedOnDay", {
                day: formatDate(
                  startOfFarmDay(one.reservedOn),
                  language,
                  "date"
                ),
              })}
            </span>
            {one.note ? <span>{one.note}</span> : null}
          </p>
        </div>
        {one.open && one.handOverOn ? (
          <StatusBadge icon={CalendarClock} tone="info">
            {t("reserve.handOverDay", {
              day: formatDate(startOfFarmDay(one.handOverOn), language, "date"),
            })}
          </StatusBadge>
        ) : null}
        {one.open && !promised ? (
          <StatusBadge tone="warning">{t("reserve.toGiveBack")}</StatusBadge>
        ) : null}
      </header>
      <ul className="divide-border flex flex-col divide-y border-y">
        {one.animals.map((her) => (
          <li
            className="flex items-center justify-between gap-3 py-2"
            key={her.id}
          >
            <span className="flex min-w-0 flex-wrap items-center gap-2">
              <TagLink tagNumber={her.tagNumber} />
              <span className="text-muted-foreground text-sm">
                {her.penName}
              </span>
              <Standing one={her} />
            </span>
            <span className="shrink-0 text-right tabular-nums">
              <AgreedSaid one={her} />
            </span>
          </li>
        ))}
      </ul>
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
        {promised ? (
          <div className="flex justify-between gap-2 sm:flex-col sm:justify-start">
            <dt className="text-muted-foreground">
              {t(one.notWeighed ? "reserve.agreedSoFar" : "reserve.agreed")}
            </dt>
            <dd className="font-medium tabular-nums">{sum(one.agreedMoney)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-2 sm:flex-col sm:justify-start">
          <dt className="text-muted-foreground">{t("reserve.held")}</dt>
          <dd className="font-medium tabular-nums">{asMoney(one.heldMoney)}</dd>
        </div>
        {promised && !one.notWeighed ? (
          <div className="flex justify-between gap-2 sm:flex-col sm:justify-start">
            <dt className="text-muted-foreground">{t("reserve.restToPay")}</dt>
            <dd className="font-medium tabular-nums">
              {sum(Math.max(0, one.agreedMoney - one.heldMoney))}
            </dd>
          </div>
        ) : null}
      </dl>
      {one.earnest.length > 0 ? (
        <details className="text-sm">
          <summary className="text-muted-foreground cursor-pointer">
            {t("reserve.earnestLines")}
          </summary>
          <ul className="mt-2 flex flex-col gap-1">
            {one.earnest.map((line) => (
              <li
                className="flex min-h-8 items-center justify-between gap-3"
                key={line.id}
              >
                <span>
                  <SaidDate at={line.movedOn} /> · {t(EARNEST_WORD[line.kind])}
                  {line.note ? ` · ${line.note}` : ""}
                </span>
                <span className="flex items-center gap-2 tabular-nums">
                  {asMoney(line.amountMoney)}
                  {line.kind === "used" ? null : <TakeBack id={line.id} />}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      {one.open ? (
        <footer className="flex flex-wrap gap-2">
          {promised ? (
            <>
              <Button
                onClick={() => acts.handleHandOver(one)}
                size="sm"
                type="button"
              >
                <Store aria-hidden data-icon="inline-start" />
                {t("reserve.handOver")}
              </Button>
              <Button
                onClick={() => acts.handleSlip(one.id)}
                size="sm"
                type="button"
                variant="outline"
              >
                <ReceiptText aria-hidden data-icon="inline-start" />
                {t("reserve.slip")}
              </Button>
              <Button
                onClick={() => acts.handleEarnest("taken", one)}
                size="sm"
                type="button"
                variant="outline"
              >
                <HandCoins aria-hidden data-icon="inline-start" />
                {t("reserve.takeMore")}
              </Button>
            </>
          ) : null}
          <Button
            onClick={() => acts.handleEdit(one)}
            size="sm"
            type="button"
            variant="outline"
          >
            {t(promised ? "reserve.edit" : "reserve.anotherAnimal")}
          </Button>
          <Button
            onClick={() =>
              acts.handleEarnest(promised ? "calledOff" : "returned", one)
            }
            size="sm"
            type="button"
            variant="ghost"
          >
            {t(promised ? "reserve.callOff" : "reserve.giveBack")}
          </Button>
        </footer>
      ) : null}
    </article>
  );
};

/**
 * The animals promised to buyers, the soonest to be handed over first: whose, for how much, what was paid ahead and what is
 * left to pay, with the way to hand them over. Those finished are folded beneath.
 */
export const ReservationsTab = ({
  reservations,
  onHandOver,
}: {
  reservations: readonly Reservation[];
  onHandOver: (one: Reservation) => void;
}) => {
  const { t, language } = useLanguage();
  const refused = useRefused();
  const [writing, setWriting] = useState<Reservation | "new" | null>(null);
  const [earnest, setEarnest] = useState<{
    act: EarnestAct;
    one: Reservation;
  } | null>(null);
  const [paper, setPaper] = useState<PaperDocument | null>(null);
  const slip = useMutation(
    orpc.reservations.slip.mutationOptions({
      onError: refused,
      onSuccess: ({ document }) => setPaper(document),
    })
  );
  const acts: Acts = {
    handleHandOver: onHandOver,
    handleEdit: setWriting,
    handleEarnest: (act, one) => setEarnest({ act, one }),
    handleSlip: (id) => slip.mutate({ id }),
  };
  const standing = reservations.filter((one) => one.open);
  const finished = reservations.filter((one) => !one.open);
  const take = (
    <Button onClick={() => setWriting("new")} type="button">
      <HandCoins aria-hidden data-icon="inline-start" />
      {t("reserve.take")}
    </Button>
  );
  return (
    <div className="flex flex-col gap-4">
      {standing.length === 0 ? (
        <EmptyState
          action={take}
          description={t("reserve.noneHint")}
          icon={CalendarClock}
          title={t("reserve.none")}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted-foreground text-sm">{t("reserve.hint")}</p>
            {take}
          </div>
          <div className="grid items-start gap-4 xl:grid-cols-2">
            {standing.map((one) => (
              <ReservationCard acts={acts} key={one.id} one={one} />
            ))}
          </div>
        </>
      )}
      {finished.length > 0 ? (
        <details>
          <summary className="text-muted-foreground cursor-pointer text-sm">
            {t("reserve.finished", { count: finished.length })}
          </summary>
          <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">
            {finished.map((one) => (
              <ReservationCard acts={acts} key={one.id} one={one} />
            ))}
          </div>
        </details>
      ) : null}
      {writing ? (
        <ReservationSheet
          onClose={() => setWriting(null)}
          reservation={writing === "new" ? undefined : writing}
          reservations={reservations}
        />
      ) : null}
      {earnest ? (
        <EarnestSheet
          act={earnest.act}
          onClose={() => setEarnest(null)}
          reservation={earnest.one}
        />
      ) : null}
      <PaperDialog
        onClose={() => setPaper(null)}
        paper={paper}
        title={paper ? paper.title[language] : ""}
        wording={null}
      />
    </div>
  );
};
