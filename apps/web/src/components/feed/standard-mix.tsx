import type {
  AnyStandardFeedKey,
  ChartGap,
  StandardMixKey,
} from "@OpenFarm/domain";
import {
  ANY_STANDARD_FEED,
  enoughOfMix,
  leastOfMix,
  STANDARD_MIXES,
  standardMixOnTheFarm,
} from "@OpenFarm/domain";
import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Label } from "@OpenFarm/ui/components/label";
import { useMutation } from "@tanstack/react-query";
import { Blend, ChevronRight } from "lucide-react";
import { useState } from "react";

import { UnitInput, WorkedOut } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { namesIn } from "@/lib/names-in";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

import type { FeedItemRow } from "./feed-types";

/** What the mix puts in the Making being written: what it makes where the farm has it, each feed's kilos, and the
 *  kilos made. */
export interface MixFill {
  outputFeedItemId: string | null;
  inputs: { feedItemId: string; quantity: number }[];
  cameOut: number;
}

/** The one mix there is so far. */
const MIX: StandardMixKey = "fattening";

/** Why a feed will not go in, beside it. */
const GAP_WORDS = {
  not_had: "feed.chart.notHad",
  not_in_kilos: "feed.chart.notInKilos",
} as const satisfies Record<ChartGap, string>;

/** One feed of the mix: its name, its parts in a hundred and its kilos, and why it will not go in where it will not. */
const MixRow = ({
  name,
  part,
  kg,
  gap,
}: {
  name: string;
  part: number;
  kg: number | null;
  gap: ChartGap | null;
}) => {
  const { t, language } = useLanguage();
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-3 py-2 text-sm">
      <span className="flex min-w-0 flex-col">
        <span>{name}</span>
        {gap === null ? null : (
          <span className="text-warning text-xs">{t(GAP_WORDS[gap])}</span>
        )}
      </span>
      <span className="flex flex-col items-end tabular-nums">
        <span>
          {kg === null
            ? t("mix.part", { part: formatNumber(part, language) })
            : t("mix.kg", {
                kg: formatNumber(kg, language),
                part: formatNumber(part, language),
              })}
        </span>
      </span>
    </li>
  );
};

/**
 * The standard fattening mix above a Feed Making (the Owner, 2026-12-12): type how many kilos are made, read each
 * feed's share, and put it in the form — what it makes, each feed's kilos and the kilos made. The feeds the farm has
 * not on its list are said, and may be added to it from here.
 */
export const StandardMixHelper = ({
  items,
  onUse,
}: {
  items: readonly FeedItemRow[];
  onUse: (fill: MixFill) => void;
}) => {
  const { t, language } = useLanguage();
  const refused = useRefused();
  const [typed, setTyped] = useState("100");
  const [used, setUsed] = useState(false);
  const add = useMutation(
    orpc.feed.items.addStandard.mutationOptions({ onError: refused })
  );
  const least = leastOfMix(MIX);
  const totalKg = Number(typed);
  const enough = typed.trim() !== "" && enoughOfMix(MIX, totalKg);
  const made = standardMixOnTheFarm(MIX, enough ? totalKg : 0, items);
  const nameOf = (key: AnyStandardFeedKey, feedItemId: string | null) => {
    const item = items.find((one) => one.id === feedItemId);
    return item
      ? namesIn(item, language).shown
      : ANY_STANDARD_FEED[key][language];
  };
  const notHad: AnyStandardFeedKey[] = [
    ...(made.makes.gap === "not_had" ? [STANDARD_MIXES[MIX].makes] : []),
    ...made.inputs.flatMap((one) => (one.gap === "not_had" ? [one.feed] : [])),
  ];
  const fills = made.inputs.flatMap((one) =>
    one.feedItemId === null
      ? []
      : [{ feedItemId: one.feedItemId, quantity: one.kg }]
  );

  return (
    <details className="group rounded-lg border" open>
      <summary className="hover:bg-muted/30 focus-visible:ring-ring flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-[inherit] px-3 py-2 outline-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden
          className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-90"
        />
        <Blend aria-hidden className="text-muted-foreground size-4 shrink-0" />
        <span className="flex min-w-0 flex-col">
          <span className="text-sm font-medium">{t("mix.title")}</span>
          <span className="text-muted-foreground text-xs">{t("mix.hint")}</span>
        </span>
      </summary>
      <div className="flex flex-col gap-3 px-3 pt-1 pb-3">
        <div className="space-y-1.5 sm:w-64">
          <Label htmlFor="standard-mix-total">{t("mix.total")}</Label>
          <UnitInput
            aria-describedby={enough ? undefined : "standard-mix-least"}
            aria-invalid={!enough}
            id="standard-mix-total"
            inputMode="decimal"
            min={least}
            onChange={(event) => {
              setTyped(event.target.value);
              setUsed(false);
            }}
            step="any"
            type="number"
            unit={t("units.kgShort")}
            value={typed}
          />
          {enough ? null : (
            <p
              className="text-danger text-xs font-medium"
              id="standard-mix-least"
            >
              {t("mix.least", { kg: formatNumber(least, language) })}
            </p>
          )}
        </div>
        <div className="rounded-lg border">
          <ul className="divide-border divide-y">
            {made.inputs.map((one) => (
              <MixRow
                gap={one.gap}
                key={one.feed}
                kg={enough ? one.kg : null}
                name={nameOf(one.feed, one.feedItemId)}
                part={one.part}
              />
            ))}
          </ul>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 border-t px-3 py-2 text-sm font-medium">
            <span>
              {t("mix.makes", {
                feed: nameOf(STANDARD_MIXES[MIX].makes, made.makes.feedItemId),
              })}
            </span>
            {enough ? (
              <span className="tabular-nums">
                {t("feed.chart.kg", {
                  amount: formatNumber(totalKg, language),
                  unit: t("units.kgShort"),
                })}
              </span>
            ) : null}
          </div>
        </div>
        {made.makes.gap === null ? null : (
          <p className="text-warning text-xs font-medium">
            {t(
              made.makes.gap === "not_had"
                ? "mix.makesNotHad"
                : "mix.makesNotKilos"
            )}
          </p>
        )}
        <p className="text-muted-foreground text-xs">{t("mix.caution")}</p>
        {notHad.length > 0 ? (
          <Button
            className="self-start"
            disabled={add.isPending}
            onClick={() =>
              add.mutate(
                { keys: notHad },
                {
                  onSuccess: (done) =>
                    toast.success(
                      t("feed.addedStandard", {
                        count: formatNumber(done.added.length, language),
                      })
                    ),
                }
              )
            }
            size="sm"
            type="button"
            variant="outline"
          >
            {t("mix.addMissing", { count: notHad.length })}
          </Button>
        ) : null}
        {used ? <WorkedOut>{t("mix.used")}</WorkedOut> : null}
        <Button
          className="self-end"
          disabled={!enough || fills.length === 0}
          onClick={() => {
            onUse({
              outputFeedItemId: made.makes.feedItemId,
              inputs: fills,
              cameOut: totalKg,
            });
            setUsed(true);
          }}
          size="sm"
          type="button"
        >
          {t("feed.chart.use")}
        </Button>
      </div>
    </details>
  );
};
