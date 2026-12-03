import { createFileRoute } from "@tanstack/react-router";

import { Guide } from "@/components/guide";
import { BackLink, Page, PageHeader } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { FATTENING_GUIDE } from "@/lib/fattening-guide";
import { onlyFor } from "@/lib/guard";

/** How cattle are fattened with the app, from setting it up to the sale (the Owner, 2026-12-03). */
const FatteningGuidePage = () => {
  const { t } = useLanguage();
  return (
    <Page>
      <BackLink to="/fattening">{t("nav.fattening")}</BackLink>
      <PageHeader
        description={t("gain.guide.subtitle")}
        title={t("nav.fatteningGuide")}
      />
      <Guide parts={FATTENING_GUIDE} />
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/fattening_/guide")({
  /** Whoever the Fattening page is for. */
  beforeLoad: onlyFor("runsTheFarm"),
  component: FatteningGuidePage,
});
