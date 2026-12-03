import type { PriceByWeight } from "@OpenFarm/domain";
import { MOST_PRICE_BANDS } from "@OpenFarm/domain";
import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";

import { FormField, UnitInput } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { useRange } from "@/lib/range";
import { aFigure, figureOf } from "@/lib/typed-figure";
import type { TypedPrice, TypedPrices } from "@/lib/typed-price";
import {
  blankPrice,
  startsOf,
  startsTwice,
  wrongWith,
} from "@/lib/typed-price";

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
  const id = (field: string) => `price-${price.key}-${field}`;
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

/**
 * A price a kilo as it is typed: one for every animal, or another from each weight the Owner says. The farm's market
 * price and what a Venture's plan sells at are typed alike.
 */
export const PriceByWeightFields = ({
  typed,
  onTyped,
  hint,
}: {
  typed: TypedPrices;
  onTyped: (typed: TypedPrices) => void;
  /** When another weight's price is wanted, and which of her weights chooses it. */
  hint: string;
}) => {
  const { t } = useLanguage();
  const weights = useWeights();
  const { first, bands } = typed;
  const starts = startsOf(typed);
  const titleOf = (band: TypedPrice) => {
    const from = figureOf(band.from);
    return aFigure(from)
      ? weights(from, starts.find((kg) => kg > from) ?? null)
      : t("market.band");
  };
  return (
    <>
      <PriceFields
        handleEdit={(changed) =>
          onTyped({ ...typed, first: { ...first, ...changed } })
        }
        price={first}
        title={weights(null, starts[0] ?? null)}
      />
      {bands.map((band) => (
        <PriceFields
          handleEdit={(changed) =>
            onTyped({
              ...typed,
              bands: bands.map((one) =>
                one.key === band.key ? { ...one, ...changed } : one
              ),
            })
          }
          handleRemove={() =>
            onTyped({
              ...typed,
              bands: bands.filter((one) => one.key !== band.key),
            })
          }
          key={band.key}
          price={band}
          title={titleOf(band)}
        />
      ))}
      {startsTwice(typed) ? (
        <p className="text-danger text-xs" role="alert">
          {t("market.sameWeight")}
        </p>
      ) : null}
      <div className="flex flex-col items-start gap-2">
        <Button
          disabled={bands.length >= MOST_PRICE_BANDS}
          onClick={() => onTyped({ ...typed, bands: [...bands, blankPrice()] })}
          size="sm"
          type="button"
          variant="outline"
        >
          <Plus aria-hidden data-icon="inline-start" />
          {t("market.addBand")}
        </Button>
        <p className="text-muted-foreground text-xs">{hint}</p>
      </div>
    </>
  );
};

/** The price at each weight, lightest first, with what is said under each where there is something to say. */
export const PriceByWeightList = ({
  price,
  noteAt,
}: {
  price: PriceByWeight;
  /** What goes under the price from this weight; from nothing, the first. */
  noteAt?: (fromKg: number | null) => ReactNode;
}) => {
  const asMoney = useMoney();
  const range = useRange();
  const weights = useWeights();
  const lines = [{ ...price, fromKg: null }, ...price.bands].map((one, at) => ({
    key: one.fromKg ?? 0,
    weights: weights(one.fromKg, price.bands[at]?.fromKg ?? null),
    price: range(asMoney(one.lowMoneyPerKg), asMoney(one.highMoneyPerKg)),
    note: noteAt?.(one.fromKg) ?? null,
  }));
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
            {line.note ? (
              <span className="text-muted-foreground text-xs">{line.note}</span>
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  );
};
