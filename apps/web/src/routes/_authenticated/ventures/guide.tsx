import { createFileRoute } from "@tanstack/react-router";

import { Guide } from "@/components/guide";
import { BackLink, Page, PageHeader } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { onlyFor } from "@/lib/guard";
import { VENTURE_GUIDE } from "@/lib/venture-guide";

/** How a Venture is run from opening it to its last payout (the Owner, 2026-12-03). It says nothing of any one Venture. */
const VentureGuidePage = () => {
  const { t } = useLanguage();
  return (
    <Page>
      <BackLink to="/guides">{t("nav.guides")}</BackLink>
      <PageHeader
        description={t("ventures.guide.subtitle")}
        title={t("nav.ventureGuide")}
      />
      <Guide parts={VENTURE_GUIDE} />
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/ventures/guide")({
  /** The Owner and the Manager, who run a Venture between them: the buying trips, the animals and the sales are the
   *  Manager's. */
  beforeLoad: onlyFor("runsTheFarm"),
  component: VentureGuidePage,
});
