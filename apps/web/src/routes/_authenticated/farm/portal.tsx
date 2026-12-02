import { formatNumber } from "@OpenFarm/i18n";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

import {
  PortalSwitch,
  ShownToInvestorsSwitch,
  SigningCodeWays,
} from "@/components/investors/portal-access";
import {
  Loaded,
  Page,
  PageHeader,
  Section,
  StatusBadge,
} from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { onlyFor } from "@/lib/guard";
import { orpc } from "@/utils/orpc";

/** The farm's Investors and its portal's switches, as the list answers them. */
type Standing = Awaited<ReturnType<typeof orpc.investors.list.call>>;

/**
 * The five things the portal can do that wait on the lawyer and the Shariah scholar — projections, settled returns,
 * Agreements agreed in the app with the ways a code is sent, Pay-in Notes and Applications — under one fold of their
 * own (the Owner, 2026-12-02): every switch where it was and working as built, out of the way while all are off, and
 * open by itself once any is on, so nothing the portal is doing is folded away.
 */
const AdviserSwitches = ({ standing }: { standing: Standing }) => {
  const { t, language } = useLanguage();
  // An answer this phone kept from before any of these could be switched says nothing of them: off.
  const projections = standing.projectionsShown ?? false;
  const returns = standing.returnsShown ?? false;
  const agreements = standing.agreementsInApp ?? false;
  const payInNotes = standing.payInNotes ?? false;
  const applications = standing.applicationsOpen ?? false;
  const on = [
    projections,
    returns,
    agreements,
    payInNotes,
    applications,
  ].filter(Boolean).length;
  return (
    <details className="group rounded-xl border" open={on > 0}>
      <summary className="hover:bg-muted/40 flex cursor-pointer list-none items-start gap-3 rounded-xl px-5 py-4 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden
          className="text-muted-foreground mt-0.5 size-4 shrink-0 transition-transform group-open:rotate-90"
        />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-2 font-medium">
            {t("portal.adviserSwitches")}
            {on > 0 ? (
              <StatusBadge tone="warning">
                {t("portal.adviserSwitchesOn", {
                  count: formatNumber(on, language),
                })}
              </StatusBadge>
            ) : null}
          </span>
          <span className="text-muted-foreground text-sm">
            {t("portal.adviserSwitchesHint")}
          </span>
        </span>
      </summary>
      <div className="divide-border flex flex-col divide-y border-t px-5">
        <ShownToInvestorsSwitch shown={projections} what="projections" />
        <ShownToInvestorsSwitch shown={returns} what="returns" />
        <ShownToInvestorsSwitch shown={agreements} what="agreements" />
        <SigningCodeWays codesBy={standing.codesBy} />
        <ShownToInvestorsSwitch shown={payInNotes} what="payInNotes" />
        <ShownToInvestorsSwitch shown={applications} what="applications" />
      </div>
    </details>
  );
};

/**
 * What invited Investors see, the Owner's alone: whether the portal is open at all, and whether it shows projections,
 * settled returns, Agreements to agree in the app, Pay-in Notes and Applications. Set once and read rarely, so they live with the
 * farm's settings rather than over the list of Investors.
 */
const PortalSettingsPage = () => {
  const { t } = useLanguage();
  const investors = useQuery(orpc.investors.list.queryOptions());
  const standing = investors.data;
  return (
    <Page>
      <PageHeader
        description={t("investors.whatTheySee")}
        eyebrow={t("nav.identity")}
        title={t("settings.section.portal")}
      />
      <Loaded query={investors}>
        {standing ? (
          <div className="flex flex-col gap-6">
            <Section>
              <PortalSwitch open={standing.portalOpen} />
            </Section>
            <AdviserSwitches standing={standing} />
          </div>
        ) : null}
      </Loaded>
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/farm/portal")({
  /** The Owner's alone, as the switches are. */
  beforeLoad: onlyFor("owner"),
  component: PortalSettingsPage,
});
