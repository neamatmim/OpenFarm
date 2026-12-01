import { useMutation, useQuery } from "@tanstack/react-query";

import { useInvestorNames } from "@/components/investors/investor-names";
import { FormSheet, InsetPanel } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import type { Venture } from "@/lib/ventures";
import { cattleMoneyShort } from "@/lib/ventures";
import { orpc } from "@/utils/orpc";

/**
 * Starting to buy short of the signed Cattle Parts (ADR 0036): the amount, who has still to pay it and how much each,
 * and that it stays owed until selling starts. Confirming sends the amount as it reads here, and the server refuses it
 * if a payment has landed since — so the Owner never starts on a figure they did not see.
 */
export const StartShortSheet = ({
  venture,
  open,
  onOpenChange,
}: {
  venture: Venture | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t } = useLanguage();
  const refused = useRefused();
  const asMoney = useMoney();
  const nameOf = useInvestorNames();
  const short = venture ? cattleMoneyShort(venture) : 0;
  const papers = useQuery({
    ...orpc.ventures.agreements.list.queryOptions({
      input: { ventureId: venture?.id ?? "" },
    }),
    enabled: venture !== null,
  });
  const owing = (papers.data ?? [])
    .filter((one) => (one.cattlePartLeftMoney ?? 0) > 0)
    .toSorted(
      (a, b) =>
        (b.cattlePartLeftMoney ?? 0) - (a.cattlePartLeftMoney ?? 0) ||
        a.id.localeCompare(b.id)
    );
  const starting = useMutation(
    orpc.ventures.startBuying.mutationOptions({
      onError: refused,
      onSuccess: () => {
        onOpenChange(false);
        toast.success(t("ventures.buyingStarted"));
      },
    })
  );
  return (
    <FormSheet
      description={t("ventures.startShort.hint", { short: asMoney(short) })}
      onOpenChange={onOpenChange}
      onSubmit={() =>
        starting.mutate({ id: venture?.id ?? "", shortMoney: short })
      }
      open={open}
      pending={starting.isPending}
      ready={venture !== null && short > 0}
      submitLabel={t("ventures.startShort.act")}
      title={t("ventures.startShort.title")}
    >
      <InsetPanel>
        <p className="text-warning text-sm">{t("ventures.startShort.paper")}</p>
      </InsetPanel>
      <ul className="divide-border flex flex-col divide-y text-sm">
        {owing.map((one) => (
          <li className="flex justify-between gap-3 py-2" key={one.id}>
            <span>{nameOf(one.investorId)}</span>
            <span className="text-warning tabular-nums">
              {asMoney(one.cattlePartLeftMoney ?? 0)}
            </span>
          </li>
        ))}
      </ul>
    </FormSheet>
  );
};
