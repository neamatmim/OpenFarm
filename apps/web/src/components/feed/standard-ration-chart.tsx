import type {
  AnyStandardLine,
  Grass,
  ChartGap,
  ExpectedGain,
  RationLine,
  StandardRationKey,
  WeightBand,
} from "@OpenFarm/domain";
import {
  ANY_STANDARD_FEED,
  GRASS,
  mayBeShortOfGrass,
  whenGrassIs,
  chartGapOf,
  chartWeightOf,
  farmFeedFor,
  linesOnTheFarm,
  mayGoOnTheMix,
  rationOnTheMix,
  STANDARD_MIXES,
  STANDARD_RATION_CHART,
  STANDARD_RATIONS,
  standardKgADay,
  standardMixFor,
} from "@OpenFarm/domain";
import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Label } from "@OpenFarm/ui/components/label";
import { Link } from "@tanstack/react-router";
import { BookOpen, ChevronRight } from "lucide-react";
import { useState } from "react";

import { SegmentedControl } from "@/components/page";
import { NativeSelect, UnitInput, WorkedOut } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { namesIn } from "@/lib/names-in";

import { bandSaid, expectedGainSaid } from "./band-words";
import type { FeedItemRow } from "./feed-types";

/** What the chart puts in the Ration being written: its lines with the farm's feeds, its band, its gain and its name. */
export interface ChartFill {
  lines: RationLine[];
  band: WeightBand | null;
  gain: ExpectedGain | null;
  name: { bn: string; en: string };
}

/** The bulls' Rations, by weight, and the rest — the two groups the chart's list is in. */
const BULLS: readonly StandardRationKey[] = STANDARD_RATION_CHART.slice(0, 6);
const OTHERS: readonly StandardRationKey[] = STANDARD_RATION_CHART.slice(6);

/** A kilo figure as the chart says it: to the gram, no more. */
const kgSaid = (kg: number, language: "bn" | "en") =>
  formatNumber(Math.round(kg * 1000) / 1000, language);

/** The day's kilos for one animal of the weight, every line together. */
const totalADay = (lines: readonly AnyStandardLine[], weightKg: number) => {
  let total = 0;
  for (const line of lines) {
    total += standardKgADay(line, weightKg);
  }
  return total;
};

/** How the concentrate is given: each feed on its own line, as the standard writes it, or as the farm's own mix. */
type Concentrate = "feeds" | "mix";

/**
 * Whether the chosen Ration is read on a standard mix (the Owner, 2026-12-12): offered for a bull's Ration, and on it at
 * first where the farm has the mix on its list — until somebody says which. Which mix is the Ration's own: the finishing
 * one for a bull near sale, the fattening one for the rest, or whichever of them the farm keeps (2026-12-13).
 */
const useConcentrate = (key: StandardRationKey, items: FeedItemRow[]) => {
  const [said, setSaid] = useState<Concentrate | null>(null);
  const mix = standardMixFor(key, items);
  const mayMix = mayGoOnTheMix(key, mix);
  const hasMix =
    chartGapOf(farmFeedFor(STANDARD_MIXES[mix].makes, items)) === null;
  const concentrate: Concentrate =
    mayMix && (said ?? (hasMix ? "mix" : "feeds")) === "mix" ? "mix" : "feeds";
  const standard: readonly AnyStandardLine[] =
    concentrate === "mix"
      ? rationOnTheMix(key, mix)
      : STANDARD_RATIONS[key].items;
  return { mix, mayMix, concentrate, setConcentrate: setSaid, standard };
};

/** What a Ration read on each mix is named after. */
const MIX_NAMES = {
  fattening: { bn: "মিশ্রণ দিয়ে", en: "on the mix" },
  finishing: { bn: "শেষের মিশ্রণ দিয়ে", en: "on the finishing mix" },
} as const;

/** How each grass is said in the list, and what it does to the Ration. */
const GRASS_WORDS = {
  full: { said: "feed.chart.grassFull", hint: null },
  half: { said: "feed.chart.grassHalf", hint: "feed.chart.grassHalfHint" },
  silage: {
    said: "feed.chart.grassSilage",
    hint: "feed.chart.grassSilageHint",
  },
  none: { said: "feed.chart.grassNone", hint: "feed.chart.grassNoneHint" },
} as const satisfies Record<Grass, { said: string; hint: string | null }>;

/** What a Ration put in the form is named after: what it is fed on beside the standard, in both languages. */
const GRASS_NAMES: Record<Grass, { bn: string; en: string } | null> = {
  full: null,
  half: { bn: "ঘাস অর্ধেক", en: "half the grass" },
  silage: { bn: "সাইলেজ দিয়ে", en: "on silage" },
  none: { bn: "ঘাস ছাড়া", en: "no grass" },
};

/** A standard Ration's name with how it is fed said after it: "(মিশ্রণ দিয়ে, ঘাস ছাড়া)". */
const nameFor = (
  name: { bn: string; en: string },
  onTheMix: "fattening" | "finishing" | null,
  grass: Grass
): { bn: string; en: string } => {
  const said = [
    ...(onTheMix ? [MIX_NAMES[onTheMix]] : []),
    ...(GRASS_NAMES[grass] ? [GRASS_NAMES[grass]] : []),
  ];
  return said.length === 0
    ? name
    : {
        bn: `${name.bn} (${said.map((one) => one.bn).join(", ")})`,
        en: `${name.en} (${said.map((one) => one.en).join(", ")})`,
      };
};

/** How much grass there is, for a bull's Ration, and what the Ration then gives instead — urea's warning with it. */
const GrassChoice = ({
  grass,
  onGrass,
  withUrea,
}: {
  grass: Grass;
  onGrass: (grass: Grass) => void;
  withUrea: boolean;
}) => {
  const { t } = useLanguage();
  const { hint } = GRASS_WORDS[grass];
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="ration-chart-grass">{t("feed.chart.grass")}</Label>
      <NativeSelect
        id="ration-chart-grass"
        onChange={(event) => onGrass(event.target.value as Grass)}
        value={grass}
      >
        {GRASS.map((one) => (
          <option key={one} value={one}>
            {t(GRASS_WORDS[one].said)}
          </option>
        ))}
      </NativeSelect>
      {hint ? <p className="text-muted-foreground text-xs">{t(hint)}</p> : null}
      {grass === "none" ? (
        <p className="text-warning text-xs font-medium">
          {t(withUrea ? "feed.chart.ureaWarning" : "feed.chart.noUreaYet")}
        </p>
      ) : null}
    </div>
  );
};

/** The chart's choice of Ration and the weight it is worked out at, a typed weight kept until another Ration is picked. */
const useChartChoice = () => {
  const [chosen, setChosen] = useState<{
    key: StandardRationKey;
    weight: string;
  }>(() => ({
    key: "bullFinisher",
    weight: String(chartWeightOf("bullFinisher") ?? ""),
  }));
  const pick = (key: StandardRationKey) =>
    setChosen({ key, weight: String(chartWeightOf(key) ?? "") });
  const weigh = (weight: string) =>
    setChosen((current) => ({ ...current, weight }));
  return { ...chosen, pick, weigh };
};

/** Why a line will not go in the form, beside it. */
const GAP_WORDS = {
  not_had: "feed.chart.notHad",
  not_in_kilos: "feed.chart.notInKilos",
} as const satisfies Record<ChartGap, string>;

/** One line of the chart: the feed, what the Ration says of it, and what that comes to a day for one animal. */
const ChartRow = ({
  feedName,
  gap,
  amount,
  aDay,
}: {
  feedName: string;
  gap: ChartGap | null;
  amount: string;
  aDay: string | null;
}) => {
  const { t } = useLanguage();
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-3 py-2 text-sm">
      <span className="flex min-w-0 flex-col">
        <span>{feedName}</span>
        {gap === null ? null : (
          <span className="text-warning text-xs">{t(GAP_WORDS[gap])}</span>
        )}
      </span>
      <span className="flex flex-col items-end tabular-nums">
        <span>{amount}</span>
        {aDay === null ? null : (
          <span className="text-muted-foreground text-xs">{aDay}</span>
        )}
      </span>
    </li>
  );
};

/**
 * The standard Rations as a chart above the Ration being written (the Owner, 2026-12-11): pick one, read what it gives
 * a day — worked out for an animal of the weight typed — and put it in the form to change it to suit the farm. Only
 * the feeds the farm has on its list go in; the rest are said.
 */
export const StandardRationChart = ({
  items,
  open,
  typedAlready,
  onUse,
}: {
  items: FeedItemRow[];
  /** Opened at first for a new Ration; folded over one being changed. */
  open: boolean;
  /** Whether the form below already holds amounts the chart would replace. */
  typedAlready: boolean;
  onUse: (fill: ChartFill) => void;
}) => {
  const { t, language } = useLanguage();
  const { key, weight, pick, weigh } = useChartChoice();
  const [used, setUsed] = useState<StandardRationKey | null>(null);
  const ration = STANDARD_RATIONS[key];
  const { mix, mayMix, concentrate, setConcentrate, standard } = useConcentrate(
    key,
    items
  );
  const [grass, setGrass] = useState<Grass>("full");
  const mayBeShort = mayBeShortOfGrass(standard);
  const shown = mayBeShort ? whenGrassIs(key, standard, grass) : standard;
  const { lines, fills } = linesOnTheFarm(shown, items);
  const onTheMix = concentrate === "mix";
  const byWeight = ration.items.some((line) => line[2] === "per100kg");
  const weightKg = Number(weight);
  const weighed = byWeight && weight.trim() !== "" && weightKg > 0;
  const kg = t("units.kgShort");
  const band = "band" in ration ? ration.band : null;
  const gain = "gain" in ration ? ration.gain : null;
  const missing = lines.filter((one) => one.gap === "not_had").length;
  const farmName = (feedItemId: string | null) => {
    const item = items.find((one) => one.id === feedItemId);
    return item ? namesIn(item, language).shown : null;
  };
  // Said beside the button: put in already, or what pressing it would replace.
  const statusOf = (putIn: boolean, typed: boolean) => {
    if (putIn) {
      return t("feed.chart.used");
    }
    return typed ? t("feed.chart.replaces") : "";
  };
  const nameOf = (one: StandardRationKey) => {
    const its = STANDARD_RATIONS[one];
    const said = "band" in its ? bandSaid(its.band, { t, language }) : null;
    return said ? `${its.name[language]} · ${said}` : its.name[language];
  };

  return (
    <details className="group rounded-lg border" open={open}>
      <summary className="hover:bg-muted/30 focus-visible:ring-ring flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-[inherit] px-3 py-2 outline-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden
          className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-90"
        />
        <BookOpen
          aria-hidden
          className="text-muted-foreground size-4 shrink-0"
        />
        <span className="flex min-w-0 flex-col">
          <span className="text-sm font-medium">{t("feed.chart.title")}</span>
          <span className="text-muted-foreground text-xs">
            {t("feed.chart.hint")}
          </span>
        </span>
      </summary>
      <div className="flex flex-col gap-3 px-3 pt-1 pb-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ration-chart-pick">{t("feed.chart.pick")}</Label>
            <NativeSelect
              id="ration-chart-pick"
              onChange={(event) => {
                pick(event.target.value as StandardRationKey);
                setUsed(null);
              }}
              value={key}
            >
              <optgroup label={t("feed.chart.bulls")}>
                {BULLS.map((one) => (
                  <option key={one} value={one}>
                    {nameOf(one)}
                  </option>
                ))}
              </optgroup>
              <optgroup label={t("feed.chart.others")}>
                {OTHERS.map((one) => (
                  <option key={one} value={one}>
                    {nameOf(one)}
                  </option>
                ))}
              </optgroup>
            </NativeSelect>
          </div>
          {byWeight ? (
            <div className="space-y-1.5">
              <Label htmlFor="ration-chart-weight">
                {t("feed.chart.weight")}
              </Label>
              <UnitInput
                id="ration-chart-weight"
                inputMode="decimal"
                min={0}
                onChange={(event) => weigh(event.target.value)}
                step="any"
                type="number"
                unit={kg}
                value={weight}
              />
            </div>
          ) : null}
        </div>
        {mayMix ? (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">
              {t("feed.chart.concentrate")}
            </span>
            <SegmentedControl
              label={t("feed.chart.concentrate")}
              name="ration-chart-concentrate"
              onChange={(chosen) => {
                setConcentrate(chosen);
                setUsed(null);
              }}
              options={[
                { value: "feeds", label: t("feed.chart.byFeeds") },
                { value: "mix", label: t("feed.chart.byMix") },
              ]}
              value={concentrate}
            />
            {onTheMix ? (
              <p className="text-muted-foreground text-xs">
                {t("feed.chart.mixHint", {
                  // Said inside a sentence: a common noun in English.
                  mix:
                    language === "en"
                      ? ANY_STANDARD_FEED[
                          STANDARD_MIXES[mix].makes
                        ].en.toLowerCase()
                      : ANY_STANDARD_FEED[STANDARD_MIXES[mix].makes].bn,
                })}
              </p>
            ) : null}
          </div>
        ) : null}
        {mayBeShort ? (
          <GrassChoice
            grass={grass}
            onGrass={(chosen) => {
              setGrass(chosen);
              setUsed(null);
            }}
            withUrea={shown.some((line) => line[0] === "ureaStraw")}
          />
        ) : null}
        <div className="rounded-lg border">
          <div className="text-muted-foreground flex justify-between gap-3 border-b px-3 py-1.5 text-xs">
            <span>{t("feed.chart.feed")}</span>
            <span>
              {t("feed.chart.inRation")}
              {weighed ? ` · ${t("feed.chart.aDay")}` : ""}
            </span>
          </div>
          <ul className="divide-border divide-y">
            {lines.map((one) => {
              const [, amount, per] = one.line;
              const byTheHundred = per === "per100kg";
              return (
                <ChartRow
                  aDay={
                    byTheHundred && weighed
                      ? t("feed.chart.kg", {
                          amount: kgSaid(
                            standardKgADay(one.line, weightKg),
                            language
                          ),
                          unit: kg,
                        })
                      : null
                  }
                  amount={
                    byTheHundred
                      ? t("feed.perHundred", {
                          amount: kgSaid(amount, language),
                          unit: kg,
                        })
                      : t("feed.chart.byHead", {
                          amount: kgSaid(amount, language),
                          unit: kg,
                        })
                  }
                  feedName={
                    farmName(one.feedItemId) ??
                    ANY_STANDARD_FEED[one.feed][language]
                  }
                  gap={one.gap}
                  key={one.feed}
                />
              );
            })}
          </ul>
        </div>
        {weighed ? (
          <WorkedOut>
            {t("feed.chart.total", {
              weight: formatNumber(weightKg, language),
              kg: kgSaid(totalADay(shown, weightKg), language),
            })}
          </WorkedOut>
        ) : null}
        {band || gain ? (
          <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
            {band ? (
              <div className="flex flex-col">
                <dt className="text-muted-foreground text-xs">
                  {t("feed.band")}
                </dt>
                <dd>{bandSaid(band, { t, language })}</dd>
              </div>
            ) : null}
            {gain ? (
              <div className="flex flex-col">
                <dt className="text-muted-foreground text-xs">
                  {t("feed.expectedGain")}
                </dt>
                <dd className="tabular-nums">
                  {expectedGainSaid(gain, { t, language })}
                </dd>
              </div>
            ) : null}
          </dl>
        ) : null}
        <p className="text-muted-foreground text-xs">
          {t("feed.chart.caution")}{" "}
          <Link className="text-foreground underline" to="/standards">
            {t("standards.link")}
          </Link>
        </p>
        {missing > 0 ? (
          <p className="text-warning text-xs font-medium">
            {t("feed.chart.missing", {
              count: missing,
            })}
          </p>
        ) : null}
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
          <output className="text-muted-foreground text-xs">
            {statusOf(used === key, typedAlready)}
          </output>
          <Button
            disabled={fills.length === 0}
            onClick={() => {
              onUse({
                lines: fills,
                band,
                gain,
                name: nameFor(
                  ration.name,
                  onTheMix ? mix : null,
                  mayBeShort ? grass : "full"
                ),
              });
              setUsed(key);
            }}
            size="sm"
            type="button"
            variant="outline"
          >
            {t("feed.chart.use")}
          </Button>
        </div>
      </div>
    </details>
  );
};
