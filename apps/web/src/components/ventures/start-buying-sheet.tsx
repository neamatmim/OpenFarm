import { formatNumber } from "@OpenFarm/i18n";
import { useMutation, useQuery } from "@tanstack/react-query";

import { useInvestorNames } from "@/components/investors/investor-names";
import { FormSheet, InsetPanel } from "@/components/page-kit";
import type { SaidFirst } from "@/components/ventures/said-first";
import { SaidFirstList } from "@/components/ventures/said-first";
import { moneyOf } from "@/components/ventures/venture-card";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import type { Venture } from "@/lib/ventures";
import { cattleMoneyShort, raisedMoney } from "@/lib/ventures";
import { orpc } from "@/utils/orpc";

/** Something the start shuts out, said only where there is any of it. */
const shuts = (
  key: string,
  label: string,
  count: number,
  say: (count: number) => string
): SaidFirst[] =>
  count > 0 ? [{ key, label, value: say(count), warns: true }] : [];

/**
 * What starting to buy is read against: the money in and the Units signed for, and then what the start shuts out. Paid
 * before buying, that is the money signed for and not in, the notes of money sent the farm has not checked, and the
 * Units nobody took; paid by the month those go on, and only the Requests to Join are closed.
 */
const useWhatStartingMeans = () => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const asCount = (count: number) => formatNumber(count, language);
  return (venture: Venture): SaidFirst[] => {
    const { signedFor, unitsLeft } = moneyOf(venture);
    const raised = raisedMoney(venture);
    const paidBefore = venture.capitalPaid !== "by_the_month";
    const notIn = signedFor.units * venture.unitPriceMoney - raised;
    return [
      { key: "in", label: t("ventures.held"), value: asMoney(raised) },
      {
        key: "signed",
        label: t("ventures.signedFor"),
        value: t("ventures.unitsOfUnits", {
          taken: formatNumber(signedFor.units, language),
          units: formatNumber(venture.units, language),
          people: formatNumber(signedFor.people, language),
        }),
      },
      ...(paidBefore
        ? [
            ...shuts("notIn", t("ventures.startAsk.notIn"), notIn, asMoney),
            ...shuts(
              "notes",
              t("ventures.startAsk.notes"),
              venture.payInNotesWaiting ?? 0,
              asCount
            ),
            ...shuts(
              "units",
              t("ventures.buyingDone.unitsShut"),
              unitsLeft,
              asCount
            ),
          ]
        : []),
      ...shuts(
        "requests",
        t("ventures.startAsk.requests"),
        venture.requestsWaiting ?? 0,
        asCount
      ),
    ];
  };
};

/**
 * Asking before buying starts, which nothing undoes: a Venture that has started can no longer be called off. Short of
 * the signed Cattle Parts (ADR 0036) it also says how much, who has still to pay it and that it stays owed until selling
 * starts. Confirming sends the amount as it reads here, and the server refuses it if a payment has landed since — so the
 * Owner never starts on a figure they did not see.
 */
export const StartBuyingSheet = ({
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
  const whatItMeans = useWhatStartingMeans();
  const short = venture ? cattleMoneyShort(venture) : 0;
  const isShort = short > 0;
  const papers = useQuery({
    ...orpc.ventures.agreements.list.queryOptions({
      input: { ventureId: venture?.id ?? "" },
    }),
    enabled: isShort,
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
      description={
        isShort
          ? t("ventures.startShort.hint", { short: asMoney(short) })
          : t("ventures.startAsk.hint", { venture: venture?.name ?? "" })
      }
      onOpenChange={onOpenChange}
      onSubmit={() =>
        starting.mutate({
          id: venture?.id ?? "",
          ...(isShort ? { shortMoney: short } : {}),
        })
      }
      open={open}
      pending={starting.isPending}
      ready={venture !== null}
      submitLabel={t(
        isShort ? "ventures.startShort.act" : "ventures.startAsk.act"
      )}
      title={t(
        isShort ? "ventures.startShort.title" : "ventures.startAsk.title"
      )}
    >
      <InsetPanel>
        <p className="text-warning text-sm">{t("ventures.startAsk.forGood")}</p>
        {isShort ? (
          <p className="text-warning text-sm">
            {t("ventures.startShort.paper")}
          </p>
        ) : null}
      </InsetPanel>
      {isShort ? (
        <SaidFirstList
          said={owing.map((one) => ({
            key: one.id,
            label: nameOf(one.investorId),
            value: asMoney(one.cattlePartLeftMoney ?? 0),
            warns: true,
          }))}
        />
      ) : null}
      <SaidFirstList said={venture ? whatItMeans(venture) : []} />
      <p className="text-muted-foreground text-sm">
        {t(
          venture?.capitalPaid === "by_the_month"
            ? "ventures.startBuyingHintMonthly"
            : "ventures.startBuyingHint"
        )}
      </p>
    </FormSheet>
  );
};
