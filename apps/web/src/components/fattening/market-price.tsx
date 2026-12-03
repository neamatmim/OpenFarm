import { RECENT_SALES_DAYS } from "@OpenFarm/domain";
import { formatDate } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { useMutation } from "@tanstack/react-query";
import { Tags } from "lucide-react";
import { useState } from "react";

import type { Priced } from "@/components/fattening/animal-prices";
import { useIsOwner, usePrices } from "@/components/fattening/animal-prices";
import { Section } from "@/components/page";
import { FormSheet } from "@/components/page-kit";
import {
  PriceByWeightFields,
  PriceByWeightList,
} from "@/components/price-by-weight";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { priceFrom, typedPricesFrom } from "@/lib/typed-price";
import { orpc } from "@/utils/orpc";

type Market = NonNullable<Priced["market"]>;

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
  const [typed, setTyped] = useState(() => typedPricesFrom(market));
  const saving = useMutation(
    orpc.fattening.setMarketPrice.mutationOptions({
      onError: refused,
      onSuccess: () => {
        onOpenChange(false);
        toast.success(t("market.saved"));
      },
    })
  );
  const price = priceFrom(typed);
  const label = t(market ? "market.change" : "market.set");
  return (
    <FormSheet
      description={t("market.hint")}
      onOpenChange={onOpenChange}
      onSubmit={() => {
        if (price) {
          saving.mutate({ ...price, bands: [...price.bands] });
        }
      }}
      open
      pending={saving.isPending}
      ready={price !== null}
      submitLabel={label}
      title={label}
    >
      <PriceByWeightFields
        hint={t("market.byWeightHint")}
        onTyped={setTyped}
        typed={typed}
      />
    </FormSheet>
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
      {byWeight ? (
        <PriceByWeightList
          noteAt={(fromKg) => {
            const fetched =
              fromKg === null
                ? market.recent
                : market.bands.find((band) => band.fromKg === fromKg)?.recent;
            return fetched
              ? t("market.recentHere", {
                  perKg: asMoney(fetched.moneyPerKg),
                  animals: fetched.animals,
                })
              : null;
          }}
          price={market}
        />
      ) : null}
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
