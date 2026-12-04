import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { HandCoins, Pencil, Scale, Sprout, Wallet, Wheat } from "lucide-react";
import { useState } from "react";

import type { CropRead } from "@/components/crops/crop-entries";
import { AddEarlier, CropEntries } from "@/components/crops/crop-entries";
import { CropSheet } from "@/components/crops/crop-sheet";
import { ResultSaid } from "@/components/crops/crops-table";
import { ReceiveFeedSheet } from "@/components/feed/receive-feed-sheet";
import { EnterMoneySheet } from "@/components/money-entry";
import {
  BackLink,
  EmptyState,
  Loaded,
  Notice,
  Page,
  PageHeader,
  RecordList,
  RecordRow,
  Section,
  StatusBadge,
} from "@/components/page";
import type { Figure } from "@/components/page-kit";
import { SummaryFigures } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { onlyFor } from "@/lib/guard";
import { useMoney, useMoneyRate } from "@/lib/money";
import { namesIn } from "@/lib/names-in";
import { storeUnit, storeUnitEach } from "@/lib/store-units";
import { orpc } from "@/utils/orpc";

/** The figures a Crop is read by: what it cost, what it gave, what that came to, and what one unit cost to grow. */
const useFiguresOf = (crop: CropRead): Figure[] => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const asRate = useMoneyRate();
  const [only] = crop.feeds;
  const each = storeUnitEach(only?.unit ?? "kg", language);
  return [
    { label: t("crops.cost"), value: asMoney(crop.costMoney), icon: Wallet },
    {
      label: t("crops.gave"),
      value: asMoney(crop.gaveMoney),
      hint: t("crops.gaveHint"),
      icon: Wheat,
    },
    {
      label: t("crops.result"),
      value: <ResultSaid money={crop.resultMoney} />,
      hint:
        crop.landDecimals === null
          ? undefined
          : t("crops.perDecimal", {
              amount: asMoney(Math.round(crop.resultMoney / crop.landDecimals)),
            }),
      icon: HandCoins,
    },
    {
      label: t("crops.costEach"),
      value:
        crop.costPerUnitMoney === null
          ? "—"
          : t("crops.each", {
              amount: asRate(crop.costPerUnitMoney),
              unit: each,
            }),
      hint:
        only && crop.costPerUnitMoney !== null && only.unpricedQuantity === 0
          ? t("crops.ourPriceIs", {
              amount: asRate(only.cutWorthMoney / only.cutQuantity),
            })
          : undefined,
      icon: Scale,
    },
  ];
};

/** What it gave: each feed cut, what that is worth, and what of it was sold for how much. */
const WhatItGave = ({ crop }: { crop: CropRead }) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  return (
    <Section title={t("crops.whatItGave")}>
      {crop.feeds.length === 0 && crop.takingsMoney === 0 ? (
        <EmptyState compact title={t("crops.nothingYet")} />
      ) : (
        <RecordList>
          {crop.feeds.map((one) => (
            <RecordRow
              key={one.feedItemId}
              meta={
                <>
                  <span>
                    {t("crops.cutSaid", {
                      amount: `${formatNumber(one.cutQuantity, language)} ${storeUnit(one.unit, language)}`,
                    })}
                  </span>
                  {one.soldQuantity > 0 ? (
                    <span>
                      {t("crops.soldSaid", {
                        amount: `${formatNumber(one.soldQuantity, language)} ${storeUnit(one.unit, language)}`,
                        money: asMoney(one.soldMoney),
                      })}
                    </span>
                  ) : null}
                </>
              }
              title={namesIn(one, language).shown}
              trailing={
                <span className="text-sm font-medium tabular-nums">
                  {asMoney(one.cutWorthMoney + one.soldOverMoney)}
                </span>
              }
            />
          ))}
          {crop.takingsMoney > 0 ? (
            <RecordRow
              title={t("crops.takings")}
              trailing={
                <span className="text-sm font-medium tabular-nums">
                  {asMoney(crop.takingsMoney)}
                </span>
              }
            />
          ) : null}
        </RecordList>
      )}
      {crop.feeds.some((one) => one.unpricedQuantity > 0) ? (
        <Notice title={t("crops.unpriced")} tone="warning" />
      ) : null}
    </Section>
  );
};

/** What it cost, by Category. */
const WhatItCost = ({ crop }: { crop: CropRead }) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  return (
    <Section title={t("crops.whatItCost")}>
      {crop.costsByCategory.length === 0 ? (
        <EmptyState compact title={t("crops.noCosts")} />
      ) : (
        <RecordList>
          {crop.costsByCategory.map((one) => (
            <RecordRow
              key={one.nameBn}
              title={namesIn(one, language).shown}
              trailing={
                <span className="text-sm font-medium tabular-nums">
                  {asMoney(one.amountMoney)}
                </span>
              }
            />
          ))}
        </RecordList>
      )}
    </Section>
  );
};

type Doing = "spending" | "cutting" | "editing" | null;

/** One Crop, read whole: what it came to, and every record that says so. */
const TheCrop = ({ crop }: { crop: CropRead }) => {
  const { t, language } = useLanguage();
  const [doing, setDoing] = useState<Doing>(null);
  const items = useQuery(orpc.feed.items.list.queryOptions());
  const figures = useFiguresOf(crop);
  // What it gave before, or else a feed the farm prices as its own: never the first of what it buys.
  const cutNext =
    crop.feeds[0]?.feedItemId ??
    (items.data ?? []).find((one) => !one.retiredAt && one.fodderPriceMoney)
      ?.id;
  const closeWhenShut = (open: boolean) => {
    if (!open) {
      setDoing(null);
    }
  };
  const days = crop.endedOn
    ? t("crops.fromTo", {
        from: formatDate(new Date(crop.startedOn), language, "date"),
        to: formatDate(new Date(crop.endedOn), language, "date"),
      })
    : t("crops.since", {
        from: formatDate(new Date(crop.startedOn), language, "date"),
      });
  return (
    <Page>
      <BackLink to="/crops">{t("nav.crops")}</BackLink>
      <PageHeader
        actions={
          <>
            <Button onClick={() => setDoing("spending")} type="button">
              <Wallet aria-hidden data-icon="inline-start" />
              {t("crops.writeCost")}
            </Button>
            <Button
              onClick={() => setDoing("cutting")}
              type="button"
              variant="outline"
            >
              <Wheat aria-hidden data-icon="inline-start" />
              {t("crops.writeCut")}
            </Button>
            <AddEarlier cropId={crop.id} />
            <Button
              onClick={() => setDoing("editing")}
              type="button"
              variant="outline"
            >
              <Pencil aria-hidden data-icon="inline-start" />
              {t("crops.edit")}
            </Button>
          </>
        }
        description={[
          crop.field,
          crop.landDecimals === null
            ? null
            : t("crops.decimals", { count: crop.landDecimals }),
          days,
          crop.note,
        ]
          .filter(Boolean)
          .join(" · ")}
        meta={
          crop.endedOn ? (
            <StatusBadge tone="neutral">{t("crops.ended")}</StatusBadge>
          ) : undefined
        }
        title={crop.name}
      />
      <SummaryFigures figures={figures} />
      <div className="grid gap-6 lg:grid-cols-2">
        <WhatItGave crop={crop} />
        <WhatItCost crop={crop} />
      </div>
      <Section
        description={t("crops.entriesHint")}
        title={t("crops.everyEntry")}
      >
        <CropEntries entries={crop.entries} />
      </Section>
      {doing === "spending" ? (
        <EnterMoneySheet
          onOpenChange={closeWhenShut}
          open
          startWith={{ cropId: crop.id }}
        />
      ) : null}
      {doing === "cutting" ? (
        <ReceiveFeedSheet
          cropId={crop.id}
          feedItemId={cutNext}
          items={items.data ?? []}
          onOpenChange={closeWhenShut}
          open
        />
      ) : null}
      {doing === "editing" ? (
        <CropSheet crop={crop} onClose={() => setDoing(null)} />
      ) : null}
    </Page>
  );
};

const CropPage = () => {
  const { t } = useLanguage();
  const { cropId } = Route.useParams();
  const crop = useQuery(
    orpc.crops.read.queryOptions({ input: { id: cropId } })
  );
  return crop.data ? (
    <TheCrop crop={crop.data} />
  ) : (
    <Page>
      <BackLink to="/crops">{t("nav.crops")}</BackLink>
      <Loaded query={crop}>
        <EmptyState icon={Sprout} title={t("crops.none")} />
      </Loaded>
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/crops/$cropId")({
  beforeLoad: onlyFor("runsTheFarm"),
  component: CropPage,
});
