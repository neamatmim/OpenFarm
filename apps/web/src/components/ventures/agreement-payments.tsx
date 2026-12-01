import type { MonthlyPaymentAllocation, SumState } from "@OpenFarm/domain";
import { farmDayOf } from "@OpenFarm/domain";
import type { MessageKey } from "@OpenFarm/i18n";
import { buttonVariants } from "@OpenFarm/ui/components/button";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { SaidDate } from "@/components/list-cells";
import type { Tone } from "@/components/page";
import { Section, StatusBadge } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import {
  paymentsPictureOf,
  venturePaymentsPictureOf,
} from "@/lib/payments-picture";
import type { Venture } from "@/lib/ventures";
import { orpc } from "@/utils/orpc";

/** How loud each standing is said: paid is done, coming is nothing to do yet, the rest want a call. */
const TONES: Record<SumState, Tone> = {
  paid: "success",
  paid_early: "success",
  coming: "neutral",
  due: "info",
  late: "warning",
  missed: "danger",
};

const SAID: Record<SumState, MessageKey> = {
  paid: "payments.state.paid",
  paid_early: "payments.state.paid_early",
  coming: "payments.state.coming",
  due: "payments.state.due",
  late: "payments.state.late",
  missed: "payments.state.missed",
};

const Figure = ({
  label,
  value,
  hint,
  warn = false,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  warn?: boolean;
}) => (
  <div className="flex min-w-0 flex-col gap-0.5">
    <dt className="text-muted-foreground text-xs">{label}</dt>
    <dd className={cn("font-medium tabular-nums", warn && "text-warning")}>
      {value}
    </dd>
    {hint ? <dd className="text-muted-foreground text-xs">{hint}</dd> : null}
  </div>
);

/**
 * One Investor's whole picture on a Venture paid by the month, as the Owner rings them about it: their Cattle Part and
 * every Monthly Sum, each with what it is, what of it is paid and where it stands today — paid, paid early, coming, due,
 * late or missed — and over them what is owed now, what next, and what is left of the whole price (`paymentsPictureOf`).
 */
export const AgreementPayments = ({
  allocation,
  gathering,
  signedOn,
}: {
  allocation: MonthlyPaymentAllocation;
  /** The Venture is still Open: its Cattle Part is due rather than missed. */
  gathering: boolean;
  /** The day it was signed: nothing is owed before it (ADR 0037). */
  signedOn: string;
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const {
    cattleLeftMoney: cattleLeft,
    cattleState,
    sums,
    monthlyTotalMoney: monthlyTotal,
    owedNowMoney: dueNow,
    missedMoney: missed,
    next,
  } = paymentsPictureOf(allocation, farmDayOf(new Date()), gathering, signedOn);
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-5">
        <Figure
          hint={
            cattleLeft > 0
              ? t("payments.stillToCome", { amount: asMoney(cattleLeft) })
              : t("payments.allIn")
          }
          label={t("payments.cattle")}
          value={`${asMoney(allocation.cattlePaidMoney)} / ${asMoney(allocation.cattleRequiredMoney)}`}
          warn={cattleLeft > 0}
        />
        <Figure
          hint={
            allocation.paidEarlyMoney > 0
              ? t("payments.includesPaidEarly", {
                  amount: asMoney(allocation.paidEarlyMoney),
                })
              : undefined
          }
          label={t("payments.monthly")}
          value={`${asMoney(allocation.monthlyPaidMoney)} / ${asMoney(monthlyTotal)}`}
        />
        <Figure
          hint={
            missed > 0
              ? t("payments.ofWhichMissed", { amount: asMoney(missed) })
              : undefined
          }
          label={t("payments.dueNow")}
          value={asMoney(dueNow)}
          warn={dueNow > 0}
        />
        <Figure
          hint={next ? <SaidDate at={next.dueOn} /> : undefined}
          label={t("payments.next")}
          value={next ? asMoney(next.leftMoney) : t("payments.noneNext")}
        />
        <Figure
          label={t("payments.balance")}
          value={asMoney(allocation.owedMoney)}
        />
      </dl>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="text-muted-foreground mb-2 caption-top text-left text-xs">
            {t("payments.schedule")}
          </caption>
          <thead>
            <tr className="border-b">
              <th className="py-2 text-left font-medium">
                {t("payments.dueOn")}
              </th>
              <th className="px-2 py-2 text-right font-medium">
                {t("payments.amount")}
              </th>
              <th className="px-2 py-2 text-right font-medium">
                {t("payments.paid")}
              </th>
              <th className="px-2 py-2 text-right font-medium">
                {t("payments.left")}
              </th>
              <th className="py-2 pl-2 text-left font-medium">
                {t("payments.standing")}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <th className="py-2 text-left font-normal">
                {t("payments.cattle")}
                <span className="text-muted-foreground block text-xs">
                  {t("payments.beforeBuying")}
                </span>
              </th>
              <td className="px-2 py-2 text-right tabular-nums">
                {asMoney(allocation.cattleRequiredMoney)}
              </td>
              <td className="px-2 py-2 text-right tabular-nums">
                {asMoney(allocation.cattlePaidMoney)}
              </td>
              <td className="px-2 py-2 text-right tabular-nums">
                {asMoney(cattleLeft)}
              </td>
              <td className="py-2 pl-2">
                <StatusBadge tone={TONES[cattleState]}>
                  {t(SAID[cattleState])}
                </StatusBadge>
              </td>
            </tr>
            {sums.map((one) => (
              <tr className="border-b last:border-0" key={one.dueOn}>
                <th className="py-2 text-left font-normal">
                  <SaidDate at={one.dueOn} />
                </th>
                <td className="px-2 py-2 text-right tabular-nums">
                  {asMoney(one.amountMoney)}
                </td>
                <td className="px-2 py-2 text-right tabular-nums">
                  {asMoney(one.paidMoney)}
                </td>
                <td className="px-2 py-2 text-right tabular-nums">
                  {asMoney(one.leftMoney)}
                </td>
                <td className="py-2 pl-2">
                  <StatusBadge tone={TONES[one.state]}>
                    {t(SAID[one.state])}
                  </StatusBadge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/**
 * Every Investor of a Venture paid by the month at once, over its table: the Cattle Parts still to come, what is owed
 * now and how much of it is missed, the next due day with what is to come on it, and what is left of every signed
 * price. Each row opens to its own.
 */
export const VenturePayments = ({
  agreements,
  gathering,
  spaced = true,
}: {
  agreements: readonly {
    allocation: MonthlyPaymentAllocation;
    signedOn: string;
  }[];
  gathering: boolean;
  /** Over a table, with room below it; false inside a section of its own. */
  spaced?: boolean;
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  if (agreements.length === 0) {
    return null;
  }
  const all = venturePaymentsPictureOf(
    agreements,
    farmDayOf(new Date()),
    gathering
  );
  return (
    <dl
      className={cn(
        "grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-4",
        // Over the Investors tab's table it needs room below; inside its own section the section spaces it.
        spaced && "pb-4"
      )}
    >
      <Figure
        hint={gathering ? t("payments.beforeBuying") : undefined}
        label={t("payments.cattleStillToCome")}
        value={asMoney(all.cattleLeftMoney)}
        warn={all.cattleLeftMoney > 0}
      />
      <Figure
        hint={
          all.missedMoney > 0
            ? t("payments.ofWhichMissed", { amount: asMoney(all.missedMoney) })
            : undefined
        }
        label={t("payments.dueNow")}
        value={asMoney(all.owedNowMoney)}
        warn={all.owedNowMoney > 0}
      />
      <Figure
        hint={all.next ? <SaidDate at={all.next.dueOn} /> : undefined}
        label={t("payments.next")}
        value={all.next ? asMoney(all.next.leftMoney) : t("payments.noneNext")}
      />
      <Figure label={t("payments.balanceAll")} value={asMoney(all.owedMoney)} />
    </dl>
  );
};

/**
 * A Venture paid by the month, on its own Overview: every Investor's payments at once — Cattle Parts still to come,
 * what is owed now and missed, the next sum, what is left of every price — with the way to each Investor's own
 * schedule on the Investors tab. Nothing for a Venture paid before buying, nor one settled or called off, whose
 * payments are history the Investors tab still lists.
 */
export const VenturePaymentsPanel = ({ venture }: { venture: Venture }) => {
  const { t } = useLanguage();
  const papers = useQuery({
    ...orpc.ventures.agreements.list.queryOptions({
      input: { ventureId: venture.id },
    }),
    enabled: venture.capitalPaid === "by_the_month",
  });
  if (
    venture.capitalPaid !== "by_the_month" ||
    venture.state === "settled" ||
    venture.state === "canceled"
  ) {
    return null;
  }
  // An answer cached before each paper said its schedule, and a rescinded paper, has none.
  const agreements = (papers.data ?? []).flatMap((one) =>
    one.paymentAllocation
      ? [{ allocation: one.paymentAllocation, signedOn: one.signedOn }]
      : []
  );
  if (agreements.length === 0) {
    return null;
  }
  return (
    <Section
      action={
        <Link
          className={buttonVariants({ size: "sm", variant: "outline" })}
          params={{ ventureId: venture.id }}
          to="/ventures/$ventureId/investors"
        >
          {t("ventures.page.eachInvestor")}
        </Link>
      }
      title={t("ventures.page.payments")}
    >
      <VenturePayments
        agreements={agreements}
        gathering={venture.state === "open"}
        spaced={false}
      />
    </Section>
  );
};
