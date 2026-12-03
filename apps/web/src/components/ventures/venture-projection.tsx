import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { useQuery } from "@tanstack/react-query";

import { Loaded, Section } from "@/components/page";
import { FigureTerm } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useKg } from "@/lib/kg";
import { useMoney } from "@/lib/money";
import { useRange } from "@/lib/range";
import type { Venture } from "@/lib/ventures";
import { orpc } from "@/utils/orpc";
import type { client } from "@/utils/orpc";

type Read = Awaited<ReturnType<typeof client.ventures.projection>>;

/** What the projection comes to, at both ends, with what it is worked from. */
const Figures = ({ read }: { read: Read }) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const kg = useKg();
  const range = useRange();
  const { basis, projection } = read;
  // No plan, nothing to project: the panel is not drawn (below), and this only guards the types.
  if (!(basis && projection)) {
    return null;
  }
  const day = formatDate(new Date(basis.setAt), language, "date");
  // Fewer at the low end by the deaths the plan expects. An answer this phone kept from before has one weight only.
  const highKg = Math.round(projection.kgAtSale);
  const lowKg = Math.round(projection.low.kgAtSale ?? projection.kgAtSale);
  // An answer this phone kept from before a plan could sell by weight has no bands.
  const byWeight = (basis.saleBands ?? []).length > 0;
  return (
    <>
      {/* What it comes to first and large; what it is worked from beneath, small. */}
      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        <FigureTerm label={t("projection.profit")} size="xl">
          {range(
            asMoney(projection.low.profitMoney),
            asMoney(projection.high.profitMoney)
          )}
        </FigureTerm>
        <FigureTerm label={t("projection.perUnit")} size="lg">
          {range(
            asMoney(projection.low.perUnitMoney),
            asMoney(projection.high.perUnitMoney)
          )}
        </FigureTerm>
      </dl>
      <dl className="grid gap-x-6 gap-y-4 border-t pt-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* Priced by weight, what a kilo comes to over the whole herd: the plan beside this says each weight's. */}
        <FigureTerm
          hint={byWeight ? t("projection.pricesOverall") : undefined}
          label={t("projection.prices")}
          size="sm"
        >
          {range(
            asMoney(projection.low.saleMoneyPerKg),
            asMoney(projection.high.saleMoneyPerKg)
          )}
        </FigureTerm>
        <FigureTerm label={t("projection.kgAtSale")} size="sm">
          {range(kg(lowKg), kg(highKg))}
        </FigureTerm>
        <FigureTerm label={t("projection.charged")} size="sm">
          {asMoney(projection.chargedMoney)}
        </FigureTerm>
        {projection.realizedMoney > 0 ? (
          <FigureTerm label={t("projection.realized")} size="sm">
            {asMoney(projection.realizedMoney)}
          </FigureTerm>
        ) : null}
      </dl>
      {projection.low.profitMoney < 0 ? (
        <p className="text-warning text-sm">{t("projection.lossAtLow")}</p>
      ) : null}
      {/* An answer this phone kept from before a plan version was said has none: the line is left out. */}
      {typeof basis.planVersion === "number" ? (
        <p className="text-muted-foreground text-xs">
          {t("projection.fromPlan", {
            version: formatNumber(basis.planVersion, language),
            day,
          })}
        </p>
      ) : null}
    </>
  );
};

/**
 * A Venture's Projection on the Owner's page (ADR 0010): what it might make at the sale prices its plan expects, and
 * which version of the plan it is worked from. The prices are set in the plan, not here. Nothing for one that is
 * settled or called off.
 */
export const VentureProjectionPanel = ({ venture }: { venture: Venture }) => {
  const { t } = useLanguage();
  const read = useQuery(
    orpc.ventures.projection.queryOptions({ input: { ventureId: venture.id } })
  );
  // Settled or called off, nothing is to come; with no plan yet, nothing to work it from — the plan's own panel says
  // what writing one brings, so an empty card here would only say it twice.
  const noPlan = read.data !== undefined && !read.data.basis;
  if (venture.state === "settled" || venture.state === "canceled" || noPlan) {
    return null;
  }
  return (
    <Section description={t("projection.hint")} title={t("projection.title")}>
      <Loaded query={read}>
        {read.data ? <Figures read={read.data} /> : null}
      </Loaded>
    </Section>
  );
};
