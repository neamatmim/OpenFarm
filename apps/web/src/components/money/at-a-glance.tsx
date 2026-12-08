import { buttonVariants } from "@OpenFarm/ui/components/button";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { FarmsOwnNow } from "@/components/money/cash-tab";
import { EmptyState, Loaded, Section } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { saidMonth } from "@/lib/months";
import { orpc } from "@/utils/orpc";

/** The Ventures still running: one settled or called off holds nothing of anybody's now. */
const isRunning = (state: string) =>
  state !== "settled" && state !== "canceled";

/**
 * What a Venture and the Farm owe each other now: what it owes the Farm less the Advance the Farm holds of its money —
 * said as what the Farm is owed, or as what the Farm will give back where it holds more than it is owed, never below
 * nothing — and that Advance beside it, where it holds one.
 */
const OwedEitherWay = ({
  owedMoney,
  prepaidMoney,
}: {
  owedMoney: number;
  prepaidMoney: number;
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const owesBack = owedMoney < 0;
  // Nothing either way, and no Advance: nothing said, rather than a row of noughts.
  if (Math.round(owedMoney) === 0 && Math.round(prepaidMoney) <= 0) {
    return <span />;
  }
  return (
    <span className="flex flex-col text-sm tabular-nums">
      <span>
        <span className="text-muted-foreground">
          {t(owesBack ? "glance.farmGivesBack" : "glance.owesTheFarm")}{" "}
        </span>
        {asMoney(Math.abs(owedMoney))}
      </span>
      {Math.round(prepaidMoney) > 0 ? (
        <span className="text-muted-foreground text-xs">
          {t("glance.advanceHeld", { amount: asMoney(prepaidMoney) })}
        </span>
      ) : null}
    </span>
  );
};

/**
 * Each running Venture's money now, apart from the Farm's: what its account should hold, what it owes the Farm, and —
 * where a month just over is still to be reimbursed — the way to take it back. Each leads to its Venture's page.
 */
const VenturesNow = () => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const ventures = useQuery(orpc.ventures.list.queryOptions());
  const running = (ventures.data ?? []).filter((one) => isRunning(one.state));
  return (
    <Section
      description={t("glance.venturesHint")}
      title={t("glance.ventures")}
    >
      <Loaded query={ventures}>
        {running.length === 0 ? (
          <EmptyState compact title={t("glance.noVentures")} />
        ) : (
          <ul className="flex flex-col">
            {running.map((one) => (
              <li
                className="grid gap-x-6 gap-y-1 border-b py-3 last:border-b-0 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-center"
                key={one.id}
              >
                <Link
                  className="text-primary font-medium underline-offset-4 hover:underline"
                  params={{ ventureId: one.id }}
                  to="/ventures/$ventureId/money"
                >
                  {one.name}
                </Link>
                <span className="text-sm tabular-nums">
                  <span className="text-muted-foreground">
                    {t("glance.inItsAccount")}{" "}
                  </span>
                  {asMoney(one.balanceMoney)}
                </span>
                <OwedEitherWay
                  owedMoney={one.owedTheFarmMoney}
                  prepaidMoney={one.prepaidMoney ?? 0}
                />
                {/* A month just over still to be reimbursed: the way to it, on the Venture's page with that month open. */}
                {one.reimbursementDue ? (
                  <Link
                    className={buttonVariants({
                      size: "sm",
                      variant: "outline",
                    })}
                    params={{ ventureId: one.id }}
                    search={{ reimburse: one.reimbursementDue.month }}
                    to="/ventures/$ventureId"
                  >
                    {t("glance.takeBack", {
                      month: saidMonth(one.reimbursementDue.month, language),
                      amount: asMoney(one.reimbursementDue.owedMoney),
                    })}
                  </Link>
                ) : (
                  <span />
                )}
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </Section>
  );
};

/**
 * The money at a glance, for the Owner (the Owner, 2026-12-08): the Farm's own now — in the hands and in its accounts —
 * and beside it each running Venture's, what its account holds and what it owes the Farm. Never added together: a
 * Venture's money is its Investors', and a sum of the two would be nobody's.
 */
export const AtAGlance = () => {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col gap-6">
      <Section description={t("glance.farmsHint")} title={t("glance.farms")}>
        <FarmsOwnNow />
      </Section>
      <VenturesNow />
      <p className="text-muted-foreground text-xs">{t("glance.neverAdded")}</p>
    </div>
  );
};
