import { formatNumber } from "@OpenFarm/i18n";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { FormField, FormSheet, InsetPanel } from "@/components/page-kit";
import { FarmAccountField } from "@/components/payment-method";
import { useKeepByMonth } from "@/components/ventures/keep-by-month";
import type { SaidFirst } from "@/components/ventures/said-first";
import { SaidFirstList } from "@/components/ventures/said-first";
import { moneyOf } from "@/components/ventures/venture-card";
import { useLanguage } from "@/i18n/language-provider";
import { useFreshFor } from "@/lib/fresh-for";
import { useMoney } from "@/lib/money";
import { lastMonth } from "@/lib/months";
import { useSaveKey } from "@/lib/save-key";
import { toast } from "@/lib/toast";
import { aFigure, figureOf } from "@/lib/typed-figure";
import type { Venture } from "@/lib/ventures";
import { orpc } from "@/utils/orpc";

/** What a sheet about one transfer between a Venture's account and the Farm's is given. */
interface SheetOf {
  venture: Venture | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** A transfer as it is typed: how much, the day, and what the bank numbered it. */
const NOTHING_TYPED = {
  amount: "",
  movedOn: "",
  reference: "",
  farmAccountId: "",
};
type Typed = typeof NOTHING_TYPED;

/** The four boxes a transfer is written in, the same whichever way it goes. */
const TransferFields = ({
  id,
  typed,
  onTyped,
  tooMuch,
}: {
  id: string;
  typed: Typed;
  onTyped: (typed: Typed) => void;
  /** Why the amount typed is more than may go; nothing while it is not. */
  tooMuch: string | undefined;
}) => {
  const { t } = useLanguage();
  return (
    <>
      <FormField
        hint={
          tooMuch ? <span className="text-danger">{tooMuch}</span> : undefined
        }
        id={`${id}-amount`}
        label={t("ventures.amount")}
      >
        <Input
          autoComplete="off"
          id={`${id}-amount`}
          inputMode="decimal"
          onChange={(event) =>
            onTyped({ ...typed, amount: event.target.value })
          }
          value={typed.amount}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id={`${id}-moved-on`} label={t("ventures.movedOn")}>
          <Input
            id={`${id}-moved-on`}
            onChange={(event) =>
              onTyped({ ...typed, movedOn: event.target.value })
            }
            type="date"
            value={typed.movedOn}
          />
        </FormField>
        <FarmAccountField
          id={`${id}-account`}
          kind="bank"
          onChange={(farmAccountId) => onTyped({ ...typed, farmAccountId })}
          value={typed.farmAccountId}
        />
        <FormField id={`${id}-reference`} label={t("ventures.reference")}>
          <Input
            autoComplete="off"
            id={`${id}-reference`}
            onChange={(event) =>
              onTyped({ ...typed, reference: event.target.value })
            }
            value={typed.reference}
          />
        </FormField>
      </div>
    </>
  );
};

/** A transfer as the farm is sent it; nothing while any of it is missing or it is more than may go. */
const transferOf = (
  venture: Venture | null,
  typed: Typed,
  mostMoney: number
) => {
  const amountMoney = figureOf(typed.amount);
  return venture !== null &&
    aFigure(amountMoney) &&
    amountMoney <= mostMoney &&
    typed.movedOn !== "" &&
    typed.reference.trim() !== ""
    ? {
        ventureId: venture.id,
        amountMoney,
        movedOn: typed.movedOn,
        paymentMethod: "bank" as const,
        reference: typed.reference.trim(),
        ...(typed.farmAccountId ? { farmAccountId: typed.farmAccountId } : {}),
      }
    : null;
};

const isOver = (typed: Typed, mostMoney: number) =>
  (figureOf(typed.amount) ?? 0) > mostMoney;

/**
 * A Prepayment (ADR 0040): keep money from the Venture's account to the Farm's, ahead of the feed and medicine it is for.
 * What is left to keep its animals with, what last month cost and what the Farm holds already are said above the amount,
 * and that it stays the Venture's until it is used.
 */
export const PrepaymentSheet = ({ venture, open, onOpenChange }: SheetOf) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const once = useSaveKey();
  const [typed, setTyped] = useState(NOTHING_TYPED);
  useFreshFor(venture?.id, () => setTyped(NOTHING_TYPED));
  const lately = useQuery({
    ...orpc.ventures.consumption.queryOptions({
      input: { ventureId: venture?.id ?? "", month: lastMonth() },
    }),
    enabled: open && venture !== null,
  });
  const kept = useKeepByMonth(venture?.id, open);
  const money = venture ? moneyOf(venture) : null;
  const mostMoney = Math.max(0, Math.floor(money?.runningBudgetHeldMoney ?? 0));
  const taking = useMutation(
    orpc.ventures.prepayments.take.mutationOptions({
      onError: once.refused,
      onSuccess: () => {
        once.saved();
        onOpenChange(false);
        toast.success(t("ventures.prepay.done"));
      },
    })
  );
  const transfer = transferOf(venture, typed, mostMoney);
  const said: SaidFirst[] = [
    {
      key: "left",
      label: t("ventures.prepay.mostLeft"),
      value: asMoney(mostMoney),
    },
    ...(lately.data
      ? [
          {
            key: "lately",
            label: t("ventures.prepay.lastMonth"),
            value: asMoney(lately.data.ownMoney),
          },
        ]
      : []),
    // What a month has come to lately, beside the month just over: one month bought or sold in says little alone.
    ...(kept.data?.lately
      ? [
          {
            key: "average",
            label: t("ventures.prepay.lately", {
              count: formatNumber(kept.data.lately.months, language),
            }),
            value: asMoney(kept.data.lately.monthlyMoney),
          },
        ]
      : []),
    {
      key: "held",
      label: t("ventures.prepay.held"),
      value: asMoney(money?.prepaidMoney ?? 0),
    },
  ];
  return (
    <FormSheet
      description={t("ventures.prepay.hint", { venture: venture?.name ?? "" })}
      onOpenChange={onOpenChange}
      onSubmit={() => {
        if (transfer) {
          taking.mutate({ ...transfer, saveKey: once.key });
        }
      }}
      open={open}
      pending={taking.isPending}
      ready={transfer !== null}
      submitLabel={t("ventures.prepay.act")}
      title={t("ventures.prepay.act")}
    >
      <InsetPanel>
        <p className="text-sm">{t("ventures.prepay.rule")}</p>
      </InsetPanel>
      <SaidFirstList said={said} />
      <TransferFields
        id="prepay"
        onTyped={setTyped}
        tooMuch={
          isOver(typed, mostMoney) ? t("ventures.prepay.tooMuch") : undefined
        }
        typed={typed}
      />
    </FormSheet>
  );
};

/** What the Farm holds ahead and will not need, sent back to the Venture's account. */
export const PrepaymentBackSheet = ({
  venture,
  open,
  onOpenChange,
}: SheetOf) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const once = useSaveKey();
  const [typed, setTyped] = useState(NOTHING_TYPED);
  useFreshFor(venture?.id, () => setTyped(NOTHING_TYPED));
  // To the taka, as it is told: what is left of a month's paisa is nobody's to send (the server takes it so).
  const heldMoney = venture ? Math.round(moneyOf(venture).prepaidMoney) : 0;
  const sending = useMutation(
    orpc.ventures.prepayments.giveBack.mutationOptions({
      onError: once.refused,
      onSuccess: () => {
        once.saved();
        onOpenChange(false);
        toast.success(t("ventures.prepayBack.done"));
      },
    })
  );
  const transfer = transferOf(venture, typed, heldMoney);
  return (
    <FormSheet
      description={t("ventures.prepayBack.hint", {
        venture: venture?.name ?? "",
      })}
      onOpenChange={onOpenChange}
      onSubmit={() => {
        if (transfer) {
          sending.mutate({ ...transfer, saveKey: once.key });
        }
      }}
      open={open}
      pending={sending.isPending}
      ready={transfer !== null}
      submitLabel={t("ventures.prepayBack.act")}
      title={t("ventures.prepayBack.act")}
    >
      <SaidFirstList
        said={[
          {
            key: "held",
            label: t("ventures.prepay.held"),
            value: asMoney(heldMoney),
          },
        ]}
      />
      <TransferFields
        id="prepay-back"
        onTyped={setTyped}
        tooMuch={
          isOver(typed, heldMoney)
            ? t("ventures.prepayBack.tooMuch")
            : undefined
        }
        typed={typed}
      />
    </FormSheet>
  );
};
