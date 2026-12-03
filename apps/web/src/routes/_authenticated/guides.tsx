import { createFileRoute } from "@tanstack/react-router";

import { GuideDoor } from "@/components/guide";
import { Page, PageHeader } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { FATTENING_GUIDE } from "@/lib/fattening-guide";
import { onlyFor } from "@/lib/guard";
import { VENTURE_GUIDE } from "@/lib/venture-guide";

/** Every guide the app has, in one place on the menu (the Owner, 2026-12-03), with a way straight to each part. */
const GuidesPage = () => {
  const { t } = useLanguage();
  return (
    <Page>
      <PageHeader description={t("guides.subtitle")} title={t("nav.guides")} />
      <GuideDoor
        description={t("gain.guide.subtitle")}
        parts={FATTENING_GUIDE}
        title={t("nav.fatteningGuide")}
        to="/fattening/guide"
      />
      <GuideDoor
        description={t("ventures.guide.subtitle")}
        parts={VENTURE_GUIDE}
        title={t("nav.ventureGuide")}
        to="/ventures/guide"
      />
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/guides")({
  /** Whoever the guides are for. */
  beforeLoad: onlyFor("runsTheFarm"),
  component: GuidesPage,
});
