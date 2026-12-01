import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { useQuery } from "@tanstack/react-query";
import { Calculator } from "lucide-react";
import { useState } from "react";

import { FormField, InsetPanel } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import type { client } from "@/utils/orpc";
import { orpc } from "@/utils/orpc";

type Estimate = NonNullable<
  Awaited<ReturnType<typeof client.buyingTrips.floatEstimate>>
>;

/** What the suggestion is made of, line by line, and what it was read from. */
const Reckoning = ({
  estimate,
  heads,
}: {
  estimate: Estimate;
  heads: number;
}) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const { basis } = estimate;
  const number = (value: number) => formatNumber(value, language);
  return (
    <div className="flex flex-col gap-1 text-sm tabular-nums">
      <span>
        {t("floatEstimate.animals", {
          heads: number(heads),
          kg: number(basis.weightKg),
          perKg: asMoney(basis.moneyPerKg),
          money: asMoney(estimate.animalsMoney),
        })}
      </span>
      <span>
        {t("floatEstimate.toll", { money: asMoney(estimate.tollMoney) })}
      </span>
      <span>
        {t(
          basis.outingFrom === "its_own"
            ? "floatEstimate.outingOwn"
            : "floatEstimate.outingRecent",
          { money: asMoney(estimate.outingMoney) }
        )}
      </span>
      <span>
        {t("floatEstimate.cushion", { money: asMoney(estimate.cushionMoney) })}
      </span>
      <span className="font-medium">
        {t("floatEstimate.total", { money: asMoney(estimate.totalMoney) })}
      </span>
      <span className="text-muted-foreground text-xs">
        {basis.livestockMarket
          ? t("floatEstimate.fromMarket", {
              market: basis.livestockMarket,
              count: number(basis.buys),
            })
          : t("floatEstimate.fromFarm", { count: number(basis.buys) })}
      </span>
    </div>
  );
};

/**
 * How much to send with an outing, worked out before the lorry goes (the Owner, 2026-12-01): the Owner says how many
 * animals are meant to be bought, and may say what each should weigh; the sheet reckons the Float from the farm's own
 * recent buys at that livestock market (`buyingTrips.floatEstimate`) and puts it in the amount with one press. Only a
 * suggestion: the amount stays the Owner's to type. Where `mostMoney` is given — a Venture's Cattle Budget — no more
 * than it is put in, and the sheet says the budget falls short.
 */
export const FloatEstimate = ({
  tripId,
  mostMoney,
  onUse,
}: {
  /** The outing it is for, or nothing before one is chosen. */
  tripId: string;
  mostMoney?: number;
  onUse: (amountMoney: number) => void;
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const [heads, setHeads] = useState("");
  const [weight, setWeight] = useState("");
  const howMany = Math.trunc(Number(heads));
  const asked = howMany > 0;
  const estimate = useQuery({
    ...orpc.buyingTrips.floatEstimate.queryOptions({
      input: {
        heads: asked ? howMany : 1,
        ...(tripId ? { tripId } : {}),
        ...(Number(weight) > 0 ? { weightKg: Number(weight) } : {}),
      },
    }),
    enabled: asked,
  });
  const found = asked ? (estimate.data ?? null) : null;
  // Named, because the guard against untranslated JSX text reads a comparison's angle bracket as a tag.
  const overTheBudget =
    found !== null && mostMoney !== undefined && found.totalMoney > mostMoney;
  const putIn = found
    ? Math.min(found.totalMoney, mostMoney ?? found.totalMoney)
    : 0;
  return (
    <InsetPanel className="flex flex-col gap-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Calculator aria-hidden className="size-4" />
        {t("floatEstimate.title")}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="estimate-heads" label={t("floatEstimate.heads")}>
          <Input
            id="estimate-heads"
            inputMode="numeric"
            min={1}
            onChange={(event) => setHeads(event.target.value)}
            type="number"
            value={heads}
          />
        </FormField>
        <FormField
          hint={t("floatEstimate.weightHint")}
          id="estimate-weight"
          label={t("floatEstimate.weight")}
        >
          <Input
            id="estimate-weight"
            inputMode="numeric"
            min={1}
            onChange={(event) => setWeight(event.target.value)}
            placeholder={found ? String(found.basis.weightKg) : ""}
            type="number"
            value={weight}
          />
        </FormField>
      </div>
      {asked && estimate.isSuccess && found === null ? (
        <p className="text-muted-foreground text-sm">
          {t("floatEstimate.nothingToRead")}
        </p>
      ) : null}
      {found ? <Reckoning estimate={found} heads={howMany} /> : null}
      {overTheBudget ? (
        <p className="text-warning text-sm">
          {t("floatEstimate.overBudget", { most: asMoney(mostMoney ?? 0) })}
        </p>
      ) : null}
      {found ? (
        <Button
          className="self-start"
          onClick={() => onUse(putIn)}
          size="sm"
          type="button"
          variant="outline"
        >
          {t("floatEstimate.use", { money: asMoney(putIn) })}
        </Button>
      ) : null}
    </InsetPanel>
  );
};
