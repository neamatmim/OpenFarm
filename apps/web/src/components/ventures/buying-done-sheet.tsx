import { takesSignatures } from "@OpenFarm/domain";
import { formatNumber } from "@OpenFarm/i18n";
import { useMutation } from "@tanstack/react-query";

import { FormSheet, InsetPanel } from "@/components/page-kit";
import type { SaidFirst } from "@/components/ventures/said-first";
import { SaidFirstList } from "@/components/ventures/said-first";
import { moneyOf } from "@/components/ventures/venture-card";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import type { Venture } from "@/lib/ventures";
import { cattleMoneyShort } from "@/lib/ventures";
import { orpc } from "@/utils/orpc";

/**
 * Asking before buying closes, which nothing undoes: how many animals the Venture stands on, what its Cattle Budget did
 * not spend and so becomes feeding money, what Cattle Parts are still to come, and the Units nobody may sign for after.
 * What closes with it is said under them, and a Venture with no animal at all is said first.
 */
export const BuyingDoneSheet = ({
  venture,
  open,
  onOpenChange,
}: {
  venture: Venture | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t, language } = useLanguage();
  const refused = useRefused();
  const asMoney = useMoney();
  const closing = useMutation(
    orpc.ventures.startFattening.mutationOptions({
      onError: refused,
      onSuccess: () => {
        onOpenChange(false);
        toast.success(t("ventures.fatteningStarted"));
      },
    })
  );
  const standing = venture?.animalsStanding ?? 0;
  const short = venture ? cattleMoneyShort(venture) : 0;
  // Only a Venture still signing as it buys loses anything by its empty Units: any other stopped when buying began.
  const unitsShut =
    venture && takesSignatures(venture) ? moneyOf(venture).unitsLeft : 0;
  const said: SaidFirst[] = [
    {
      key: "standing",
      label: t("ventures.page.animalsStanding"),
      value: formatNumber(standing, language),
      warns: standing === 0,
    },
    {
      key: "left",
      label: t("ventures.buyingDone.toKeep"),
      value: asMoney(venture ? moneyOf(venture).cattleBudgetHeldMoney : 0),
    },
    ...(short > 0
      ? [
          {
            key: "short",
            label: t("ventures.buyingDone.short"),
            value: asMoney(short),
            warns: true,
          },
        ]
      : []),
    ...(unitsShut > 0
      ? [
          {
            key: "units",
            label: t("ventures.buyingDone.unitsShut"),
            value: formatNumber(unitsShut, language),
            warns: true,
          },
        ]
      : []),
  ];
  return (
    <FormSheet
      description={t("ventures.buyingDone.hint", {
        venture: venture?.name ?? "",
      })}
      onOpenChange={onOpenChange}
      onSubmit={() => closing.mutate({ id: venture?.id ?? "" })}
      open={open}
      pending={closing.isPending}
      ready={venture !== null}
      submitLabel={t("ventures.buyingDone.act")}
      title={t("ventures.buyingDone.title")}
    >
      <InsetPanel>
        <p className="text-warning text-sm">
          {t(
            standing === 0
              ? "ventures.buyingDone.noAnimals"
              : "ventures.buyingDone.forGood"
          )}
        </p>
      </InsetPanel>
      <SaidFirstList said={said} />
      <p className="text-muted-foreground text-sm">
        {t("ventures.buyingDone.closes")}
      </p>
    </FormSheet>
  );
};
