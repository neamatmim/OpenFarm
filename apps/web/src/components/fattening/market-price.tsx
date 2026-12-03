import { MOST_MARKET_BANDS, RECENT_SALES_DAYS } from "@OpenFarm/domain";
import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { useMutation } from "@tanstack/react-query";
import { Plus, Tags, Trash2 } from "lucide-react";
import { useState } from "react";

import type { Priced } from "@/components/fattening/animal-prices";
import { useIsOwner, usePrices } from "@/components/fattening/animal-prices";
import type { TypedPrice } from "@/components/fattening/market-price-typed";
import {
  blankPrice,
  bandsFrom,
  typedFrom,
  wrongWith,
} from "@/components/fattening/market-price-typed";
import { Section } from "@/components/page";
import { FormField, FormSheet, UnitInput } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { useRange } from "@/lib/range";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { aFigure, figureOf } from "@/lib/typed-figure";
import { orpc } from "@/utils/orpc";

type Market = NonNullable<Priced["market"]>;

/** The weights the price stands for, in words: every one, under the first, between two, or from the last up. */
const useWeights = () => {
  const { t, language } = useLanguage();
  return (fromKg: number | null, toKg: number | null): string => {
    const from = fromKg === null ? "" : formatNumber(fromKg, language);
    const to = toKg === null ? "" : formatNumber(toKg, language);
    if (fromKg === null) {
      return toKg === null
        ? t("market.everyWeight")
        : t("market.under", { to });
    }
    return toKg === null
      ? t("market.andOver", { from })
      : t("market.between", { from, to });
  };
};

/** One price as it is typed: a low and a high a kilo, and — for any but the first — the weight it starts from. */
const PriceFields = ({
  price,
  title,
  handleEdit,
  handleRemove,
}: {
  price: TypedPrice;
  title: string;
  handleEdit: (changed: Partial<TypedPrice>) => void;
  /** Nothing for the first, which is the price of every weight the others leave. */
  handleRemove?: () => void;
}) => {
  const { t } = useLanguage();
  const id = (field: string) => `market-${price.key}-${field}`;
  const wrong = wrongWith(price);
  return (
    <fieldset className="surface flex flex-col gap-3 p-3">
      <div className="flex items-center justify-between gap-2">
        <legend className="text-sm font-medium">{title}</legend>
        {handleRemove ? (
          <Button
            aria-label={t("market.removeBand")}
            onClick={handleRemove}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <Trash2 aria-hidden />
          </Button>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {handleRemove ? (
          <FormField
            className="col-span-2"
            id={id("from")}
            label={t("market.fromKg")}
          >
            <UnitInput
              id={id("from")}
              inputMode="decimal"
              onChange={(event) => handleEdit({ from: event.target.value })}
              unit={t("market.unitKg")}
              value={price.from}
            />
          </FormField>
        ) : null}
        <FormField id={id("low")} label={t("market.lowShort")}>
          <UnitInput
            className="pe-20"
            id={id("low")}
            inputMode="decimal"
            onChange={(event) => handleEdit({ low: event.target.value })}
            unit={t("market.unitPerKg")}
            value={price.low}
          />
        </FormField>
        <FormField id={id("high")} label={t("market.highShort")}>
          <UnitInput
            className="pe-20"
            id={id("high")}
            inputMode="decimal"
            onChange={(event) => handleEdit({ high: event.target.value })}
            unit={t("market.unitPerKg")}
            value={price.high}
          />
        </FormField>
      </div>
      {wrong ? (
        <p className="text-danger text-xs" role="alert">
          {t(wrong)}
        </p>
      ) : null}
    </fieldset>
  );
};

/** Setting the market price a kilo, low and high — one for every animal, or another from each weight the Owner says. */
const MarketSheet = ({
  market,
  onOpenChange,
}: {
  market: Market | null;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t } = useLanguage();
  const refused = useRefused();
  const weights = useWeights();
  const [first, setFirst] = useState<TypedPrice>(() => typedFrom(market));
  const [bands, setBands] = useState<TypedPrice[]>(() =>
    (market?.bands ?? []).map(typedFrom)
  );
  const saving = useMutation(
    orpc.fattening.setMarketPrice.mutationOptions({
      onError: refused,
      onSuccess: () => {
        onOpenChange(false);
        toast.success(t("market.saved"));
      },
    })
  );
  const low = figureOf(first.low);
  const high = figureOf(first.high);
  const said = bandsFrom(bands);
  const ready =
    aFigure(low) && aFigure(high) && !wrongWith(first) && said.bands !== null;
  // Where the first price stops: the lightest weight typed so far, whatever order they were added in.
  const starts = bands
    .map((band) => figureOf(band.from))
    .filter((kg) => aFigure(kg))
    .toSorted((a, b) => a - b);
  const titleOf = (band: TypedPrice) => {
    const from = figureOf(band.from);
    return aFigure(from)
      ? weights(from, starts.find((kg) => kg > from) ?? null)
      : t("market.band");
  };
  const label = t(market ? "market.change" : "market.set");
  return (
    <FormSheet
      description={t("market.hint")}
      onOpenChange={onOpenChange}
      onSubmit={() =>
        saving.mutate({
          lowMoneyPerKg: low ?? 0,
          highMoneyPerKg: high ?? 0,
          bands: said.bands ?? [],
        })
      }
      open
      pending={saving.isPending}
      ready={ready}
      submitLabel={label}
      title={label}
    >
      <PriceFields
        handleEdit={(changed) => setFirst({ ...first, ...changed })}
        price={first}
        title={weights(null, starts[0] ?? null)}
      />
      {bands.map((band) => (
        <PriceFields
          handleEdit={(changed) =>
            setBands(
              bands.map((one) =>
                one.key === band.key ? { ...one, ...changed } : one
              )
            )
          }
          handleRemove={() =>
            setBands(bands.filter((one) => one.key !== band.key))
          }
          key={band.key}
          price={band}
          title={titleOf(band)}
        />
      ))}
      {said.twice ? (
        <p className="text-danger text-xs" role="alert">
          {t("market.sameWeight")}
        </p>
      ) : null}
      <div className="flex flex-col items-start gap-2">
        <Button
          disabled={bands.length >= MOST_MARKET_BANDS}
          onClick={() => setBands([...bands, blankPrice()])}
          type="button"
          variant="outline"
        >
          <Plus aria-hidden data-icon="inline-start" />
          {t("market.addBand")}
        </Button>
        <p className="text-muted-foreground text-xs">
          {t("market.byWeightHint")}
        </p>
      </div>
    </FormSheet>
  );
};

/** The price at each weight, lightest first, and what the farm's own sales of those have been fetching. */
const ByWeight = ({ market }: { market: Market }) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const range = useRange();
  const weights = useWeights();
  const starts = market.bands.map((band) => band.fromKg);
  const lines = [{ ...market, fromKg: null }, ...market.bands].map(
    (one, at) => ({
      key: one.fromKg ?? 0,
      weights: weights(one.fromKg, starts[at] ?? null),
      price: range(asMoney(one.lowMoneyPerKg), asMoney(one.highMoneyPerKg)),
      recent: one.recent,
    })
  );
  return (
    <dl className="divide-border flex flex-col divide-y text-sm">
      {lines.map((line) => (
        <div
          className="flex items-baseline justify-between gap-3 py-1.5"
          key={line.key}
        >
          <dt>{line.weights}</dt>
          <dd className="flex flex-col items-end tabular-nums">
            <span className="font-medium">{line.price}</span>
            {line.recent ? (
              <span className="text-muted-foreground text-xs">
                {t("market.recentHere", {
                  perKg: asMoney(line.recent.moneyPerKg),
                  animals: line.recent.animals,
                })}
              </span>
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  );
};

/**
 * The market price a kilo the farm's own animals are priced at — one for all of them, or one for each weight — and the
 * act that sets it, on the Owner's screens only. A Venture's animals are priced at their Venture's own prices, set on
 * the Venture. `compact` leaves out what the price is for, for a page that shows it in a row beside others; setting it
 * still says.
 */
export const MarketPrice = ({ compact = false }: { compact?: boolean }) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const owner = useIsOwner();
  const prices = usePrices();
  const [setting, setSetting] = useState(false);
  if (!owner || !prices.data) {
    return null;
  }
  // An answer this phone kept from before the price could go by weight has no bands: one price for every animal.
  const market = prices.data.market
    ? { ...prices.data.market, bands: prices.data.market.bands ?? [] }
    : null;
  // An answer this phone kept from before the farm read its own sales has none.
  const recent = prices.data.recentSales ?? null;
  const day = market?.setAt
    ? formatDate(new Date(market.setAt), language, "date")
    : "—";
  const byWeight = market !== null && market.bands.length > 0;
  return (
    <Section
      action={
        <Button onClick={() => setSetting(true)} size="sm" variant="outline">
          <Tags aria-hidden data-icon="inline-start" />
          {t(market ? "market.change" : "market.set")}
        </Button>
      }
      description={compact ? undefined : t("market.hint")}
      title={t("market.title")}
    >
      {byWeight ? <ByWeight market={market} /> : null}
      {market && !byWeight ? (
        <p className="text-sm">
          {t("market.line", {
            low: asMoney(market.lowMoneyPerKg),
            high: asMoney(market.highMoneyPerKg),
            day,
          })}
        </p>
      ) : null}
      {market ? null : <p className="text-sm">{t("market.none")}</p>}
      <p className="text-muted-foreground text-sm">
        {byWeight ? `${t("market.setOn", { day })} ` : null}
        {recent
          ? t("market.recent", {
              days: recent.days,
              perKg: asMoney(recent.moneyPerKg),
              animals: recent.animals,
            })
          : t("market.noRecent", { days: RECENT_SALES_DAYS })}
      </p>
      {setting ? (
        <MarketSheet market={market} onOpenChange={setSetting} />
      ) : null}
    </Section>
  );
};
