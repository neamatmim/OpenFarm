import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { useQuery } from "@tanstack/react-query";

import { Loaded, Section } from "@/components/page";
import { FigureTerm } from "@/components/page-kit";
import { SAID, wordFor } from "@/components/returns/return-figure";
import { ShareSaid } from "@/components/returns/return-words";
import { useLanguage } from "@/i18n/language-provider";
import { useKg } from "@/lib/kg";
import { useMoney } from "@/lib/money";
import { useRange } from "@/lib/range";
import type { Venture } from "@/lib/ventures";
import { orpc } from "@/utils/orpc";
import type { client } from "@/utils/orpc";

type Read = Awaited<ReturnType<typeof client.ventures.projection>>;

/**
 * The projection over the Investors' capital, for the Owner alone (the Owner, 2026-12-07): each end per hundred taka of
 * it, the days it is planned to work, and that put a year past the Owner's floor with the Bank Rate beside it — as a
 * settled Venture's Return on Capital reads. Never an Investor's, who reads a projection in taka (ADR 0012). Nothing
 * from an answer kept from before it was worked out.
 */
const OnCapital = ({ onCapital }: { onCapital: Read["onCapital"] }) => {
  const { t } = useLanguage();
  if (!onCapital) {
    return null;
  }
  const { low, high, floorDays, bankRate } = onCapital;
  return (
    <div className="flex flex-col gap-2 border-t pt-3">
      <p className="text-sm font-medium">{t("projection.onCapital.title")}</p>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {(
          [
            ["low", low],
            ["high", high],
          ] as const
        ).map(([end, read]) => (
          <FigureTerm
            key={end}
            label={t(`projection.onCapital.${end}`)}
            size="sm"
          >
            <ShareSaid on="onCapital" per100={read.per100} />
            <span className="text-muted-foreground block text-sm font-normal tabular-nums">
              {read.perYear === null
                ? t("returns.underFloor", { floor: floorDays })
                : t(wordFor(SAID.perYear, read.perYear), {
                    rate: Math.abs(read.perYear),
                  })}
            </span>
          </FigureTerm>
        ))}
      </dl>
      <p className="text-muted-foreground text-xs tabular-nums">
        {t("projection.onCapital.days", { days: low.averageDays })}
      </p>
      {bankRate ? (
        <p className="text-muted-foreground text-xs tabular-nums">
          {t("returns.bankLine", {
            rate: bankRate.perYear,
            note: bankRate.note,
          })}
        </p>
      ) : null}
      <p className="text-muted-foreground text-xs">
        {t("projection.onCapital.ownersOnly")}
      </p>
    </div>
  );
};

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
      <OnCapital onCapital={read.onCapital ?? null} />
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
