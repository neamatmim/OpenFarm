import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@OpenFarm/ui/components/tabs";
import type { ReactNode } from "react";
import { useState } from "react";

import { Section } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";

import { AdultDeathFigures, useAdultDeaths } from "./adult-deaths";
import { CalfLossFigures, useCalfLosses } from "./calf-losses";
import { EarlyLossList } from "./early-losses";
import { HerdHealthFigures, useHerdHealth } from "./herd-health";

/** One kind of loss the panel shows: its name on the tab, what it counts, and its figures. */
interface LossTab {
  value: string;
  label: string;
  hint: string;
  content: ReactNode;
}

/**
 * Everything the farm lost over the year in one place on the Owner's overview (the Owner, 2026-12-02): calves, grown
 * animals, the dairy herd's health, and those bought that went early — a tab each, the same figures the Manager's day
 * shows as four sections. A kind the farm has nothing of yet has no tab; the early losses, the Owner's to ask a trader
 * about, always have one.
 */
export const LossesPanel = () => {
  const { t } = useLanguage();
  const calves = useCalfLosses();
  const deaths = useAdultDeaths();
  const health = useHerdHealth();
  const tabs: LossTab[] = [
    ...(calves
      ? [
          {
            value: "calves",
            label: t("losses.calves"),
            hint: t("calves.hint"),
            content: <CalfLossFigures figure={calves} />,
          },
        ]
      : []),
    ...(deaths
      ? [
          {
            value: "deaths",
            label: t("losses.grown"),
            hint: t("deaths.hint"),
            content: <AdultDeathFigures figure={deaths} />,
          },
        ]
      : []),
    ...(health
      ? [
          {
            value: "health",
            label: t("losses.herd"),
            hint: t("herd.healthHint"),
            content: <HerdHealthFigures figure={health} />,
          },
        ]
      : []),
    {
      value: "early",
      label: t("losses.early"),
      hint: t("early.hint"),
      content: <EarlyLossList />,
    },
  ];
  const [chosen, setChosen] = useState<string | null>(null);
  const shown = tabs.find((tab) => tab.value === chosen) ?? tabs[0];
  return (
    <Section id="losses" title={t("losses.title")}>
      <Tabs
        className="gap-4"
        onValueChange={(next) => setChosen(String(next))}
        value={shown?.value}
      >
        <div className="-mx-1 overflow-x-auto px-1">
          <TabsList className="group-data-horizontal/tabs:h-auto">
            {tabs.map((tab) => (
              <TabsTrigger
                className="h-9 flex-none px-3 md:h-7"
                key={tab.value}
                value={tab.value}
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {tabs.map((tab) => (
          <TabsContent
            className="flex flex-col gap-4"
            key={tab.value}
            value={tab.value}
          >
            <p className="text-muted-foreground text-sm">{tab.hint}</p>
            {tab.content}
          </TabsContent>
        ))}
      </Tabs>
    </Section>
  );
};
