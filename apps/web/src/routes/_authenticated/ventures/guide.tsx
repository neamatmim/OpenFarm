import { createFileRoute } from "@tanstack/react-router";

import { Page, PageHeader } from "@/components/page";
import { VentureGuide } from "@/components/ventures/venture-guide";
import { useLanguage } from "@/i18n/language-provider";
import { onlyFor } from "@/lib/guard";

/** How a Venture is run from opening it to its last payout (the Owner, 2026-12-03). It says nothing of any one Venture. */
const VentureGuidePage = () => {
  const { t } = useLanguage();
  return (
    <Page>
      <PageHeader
        description={t("ventures.guide.subtitle")}
        title={t("nav.ventureGuide")}
      />
      <VentureGuide />
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/ventures/guide")({
  /** The Owner and the Manager, who run a Venture between them: the buying trips, the animals and the sales are the
   *  Manager's. */
  beforeLoad: onlyFor("runsTheFarm"),
  component: VentureGuidePage,
});
