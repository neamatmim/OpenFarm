import { Button } from "@OpenFarm/ui/components/button";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Sprout } from "lucide-react";
import { useState } from "react";

import { CropSheet } from "@/components/crops/crop-sheet";
import { CropsTable } from "@/components/crops/crops-table";
import { EmptyState, Loaded, Page, PageHeader } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { onlyFor } from "@/lib/guard";
import { orpc } from "@/utils/orpc";

/** The farm's Crops: what each sowing cost, what it gave, and what that came to (ADR 0044). */
const CropsPage = () => {
  const { t } = useLanguage();
  const [beginning, setBeginning] = useState(false);
  const crops = useQuery(orpc.crops.list.queryOptions());
  const begin = (
    <Button onClick={() => setBeginning(true)} type="button">
      <Plus aria-hidden data-icon="inline-start" />
      {t("crops.begin")}
    </Button>
  );
  return (
    <Page>
      <PageHeader
        actions={begin}
        description={t("crops.subtitle")}
        title={t("nav.crops")}
      />
      <Loaded query={crops}>
        {(crops.data ?? []).length === 0 ? (
          <EmptyState
            description={t("crops.noneHint")}
            icon={Sprout}
            title={t("crops.none")}
          />
        ) : (
          <CropsTable crops={crops.data ?? []} />
        )}
      </Loaded>
      {beginning ? <CropSheet onClose={() => setBeginning(false)} /> : null}
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/crops/")({
  beforeLoad: onlyFor("runsTheFarm"),
  component: CropsPage,
});
