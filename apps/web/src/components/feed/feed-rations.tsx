import type { ExpectedGain, RationLine, WeightBand } from "@OpenFarm/domain";
import {
  feedUnitOf,
  feedUnitWord,
  findBandProblems,
  findExpectedGainProblems,
  findRationProblems,
  isByWeight,
  MAX_KG_PER_100KG_PER_DAY,
  MAX_KG_PER_ANIMAL_PER_DAY,
  mayGoByWeight,
} from "@OpenFarm/domain";
import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { Label } from "@OpenFarm/ui/components/label";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Archive,
  ArchiveRestore,
  Check,
  Pencil,
  Plus,
  Utensils,
} from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";

import {
  EmptyState,
  SECTION_TITLE,
  Section,
  StatusBadge,
} from "@/components/page";
import type { RowAction } from "@/components/page-kit";
import {
  FormSheet,
  FormField,
  NativeSelect,
  RowMenu,
  UnitInput,
} from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { namesIn } from "@/lib/names-in";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

import { bandSaid, expectedGainSaid } from "./band-words";
import { FarmGainsLine, FarmGainsOffer, useFarmGains } from "./farm-gains";
import { OtherName } from "./feed-name";
import type { FeedItemRow, RationRow } from "./feed-types";
import { amountOf, rationNamed } from "./feed-types";
import { PutOnRation, RationHistory } from "./ration-history";
import type { ChartFill } from "./standard-ration-chart";
import { StandardRationChart } from "./standard-ration-chart";

/** A Pen as the page holds it. */
interface PenRow {
  id: string;
  name: string;
}

/** A Ration's band, open at both ends where it has none — or where the list was cached before Rations had bands. */
const bandOfRow = (ration: RationRow | null): WeightBand =>
  ration?.band ?? { fromKg: null, toKg: null };

/** A weight typed into a band's box, or an open end where nothing was. */
const kgOrNone = (typed: string): number | null =>
  typed.trim() === "" ? null : Number(typed);

/** A figure as it was typed, for a box that may be left empty. */
const typedOf = (value: number | null | undefined): string =>
  value === null || value === undefined ? "" : String(value);

/**
 * What the Expected Gain boxes send: none when both are empty, the range when both are filled, and nothing at all —
 * leave it as it is — when the Ration came from a list cached before Rations had one and nobody typed a figure.
 * Undefined while only one box is filled, which is not a range anybody meant.
 */
const expectedGainToSend = (
  ration: RationRow | null,
  low: string,
  high: string
): ExpectedGain | null | "keep" | undefined => {
  const lowEmpty = low.trim() === "";
  const highEmpty = high.trim() === "";
  if (lowEmpty && highEmpty) {
    return ration && ration.expectedGain === undefined ? "keep" : null;
  }
  if (lowEmpty || highEmpty) {
    return undefined;
  }
  return { lowKg: Number(low), highKg: Number(high) };
};

/** Whether what the Expected Gain boxes hold may be saved: a whole range that is one, or no range. */
const expectedGainReady = (
  sending: ReturnType<typeof expectedGainToSend>
): boolean => {
  if (sending === undefined) {
    return false;
  }
  return (
    sending === null ||
    sending === "keep" ||
    findExpectedGainProblems(sending).length === 0
  );
};

/** The weights a Ration is written for, either end open, and what is wrong with them where something is — said under
 *  the boxes rather than left as a Save that will not press. */
const BandFields = ({
  idFor,
  fromKg,
  toKg,
  onFromKg,
  onToKg,
  wrong,
}: {
  idFor: (part: string) => string;
  fromKg: string;
  toKg: string;
  onFromKg: (typed: string) => void;
  onToKg: (typed: string) => void;
  wrong: boolean;
}) => {
  const { t } = useLanguage();
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-medium">{t("feed.band")}</legend>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor={idFor("from")}>{t("feed.bandFrom")}</Label>
          <UnitInput
            aria-describedby={idFor("band-said")}
            aria-invalid={wrong}
            id={idFor("from")}
            inputMode="decimal"
            min={0}
            onChange={(event) => onFromKg(event.target.value)}
            type="number"
            unit={t("units.kgShort")}
            value={fromKg}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={idFor("to")}>{t("feed.bandTo")}</Label>
          <UnitInput
            aria-describedby={idFor("band-said")}
            aria-invalid={wrong}
            id={idFor("to")}
            inputMode="decimal"
            min={0}
            onChange={(event) => onToKg(event.target.value)}
            type="number"
            unit={t("units.kgShort")}
            value={toKg}
          />
        </div>
      </div>
      <p
        className={cn(
          "text-xs",
          wrong ? "text-danger font-medium" : "text-muted-foreground"
        )}
        id={idFor("band-said")}
      >
        {t(wrong ? "feed.bandWrong" : "feed.bandHint")}
      </p>
    </fieldset>
  );
};

/** The two boxes of a Ration's Expected Gain, low and high, with what they are for beneath. */
const ExpectedGainFields = ({
  idFor,
  low,
  high,
  onLow,
  onHigh,
  half,
  farmsOwn,
}: {
  idFor: (part: string) => string;
  low: string;
  high: string;
  onLow: (value: string) => void;
  onHigh: (value: string) => void;
  /** Only one of the two filled in. */
  half: boolean;
  /** What the farm's own crossbred bulls put on eating this Ration, offered as its range; nothing for a new one. */
  farmsOwn?: ReactNode;
}) => {
  const { t } = useLanguage();
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-medium">
        {t("feed.expectedGain")}
      </legend>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor={idFor("gain-low")}>{t("feed.expectedGainLow")}</Label>
          <Input
            id={idFor("gain-low")}
            inputMode="decimal"
            min={0}
            onChange={(event) => onLow(event.target.value)}
            step="any"
            type="number"
            value={low}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={idFor("gain-high")}>
            {t("feed.expectedGainHigh")}
          </Label>
          <Input
            id={idFor("gain-high")}
            inputMode="decimal"
            min={0}
            onChange={(event) => onHigh(event.target.value)}
            step="any"
            type="number"
            value={high}
          />
        </div>
      </div>
      <p
        className={cn(
          "text-xs",
          half ? "text-warning" : "text-muted-foreground"
        )}
      >
        {half ? t("feed.expectedGainBoth") : t("feed.expectedGainHint")}{" "}
        <Link
          className="text-primary underline-offset-4 hover:underline"
          to="/standards"
        >
          {t("standards.link")}
        </Link>
      </p>
      {farmsOwn}
    </fieldset>
  );
};

/** How a line counts: by the head, or by every hundred kilos of body weight. */
type Basis = "head" | "weight";

/** The most a line may give a day: by the head, or for every hundred kilos of her. */
const mostOf = (basis: Basis): number =>
  basis === "weight" ? MAX_KG_PER_100KG_PER_DAY : MAX_KG_PER_ANIMAL_PER_DAY;

/** A line as the Ration stores it, from what was typed and how it counts. */
const lineOf = (
  feedItemId: string,
  amount: number,
  basis: Basis
): RationLine =>
  basis === "weight"
    ? { feedItemId, kgPer100KgPerDay: amount }
    : { feedItemId, kgPerAnimalPerDay: amount };

/**
 * Writing a Ration: a line per Feed Item, so much a day for each animal or for every hundred kilos it weighs, in a
 * dialog. Grass, straw and concentrate grow with the animals; salt and minerals go by the head.
 *
 * Every Item the Ration already names is offered, retired ones included. Dropping a line
 * because the feed was retired would rewrite what a Pen is fed without anybody asking for it.
 */
const RationDialog = ({
  ration,
  items,
  open,
  onOpenChange,
}: {
  ration: RationRow | null;
  items: FeedItemRow[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t, language } = useLanguage();
  const refused = useRefused();
  const inRation = new Set(
    (ration?.items ?? []).map((line) => line.feedItemId)
  );
  const offered = items.filter(
    (item) => !item.retiredAt || inRation.has(item.id)
  );
  const [name, setName] = useState(ration?.name.bn ?? "");
  const [english, setEnglish] = useState(ration?.name.en ?? "");
  const [kg, setKg] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (ration?.items ?? []).map((line) => [
        line.feedItemId,
        String(amountOf(line)),
      ])
    )
  );
  const written = bandOfRow(ration);
  const [fromKg, setFromKg] = useState(
    written.fromKg === null ? "" : String(written.fromKg)
  );
  const [toKg, setToKg] = useState(
    written.toKg === null ? "" : String(written.toKg)
  );
  const band = { fromKg: kgOrNone(fromKg), toKg: kgOrNone(toKg) };
  // Said under the boxes rather than left as a Save that will not press.
  const bandWrong = findBandProblems(band).length > 0;
  const [gainLow, setGainLow] = useState(typedOf(ration?.expectedGain?.lowKg));
  const [gainHigh, setGainHigh] = useState(
    typedOf(ration?.expectedGain?.highKg)
  );
  const gain = expectedGainToSend(ration, gainLow, gainHigh);
  // Only the Owner and the Manager write Rations, and only they may read what the farm's own animals put on.
  const farmGains = useFarmGains(ration !== null);
  const [basis, setBasis] = useState<Record<string, Basis>>(() =>
    Object.fromEntries(
      (ration?.items ?? []).map((line) => [
        line.feedItemId,
        isByWeight(line) ? "weight" : "head",
      ])
    )
  );
  const save = useMutation(
    orpc.feed.rations.save.mutationOptions({
      onSuccess: () => {
        onOpenChange(false);
      },
      onError: refused,
    })
  );
  const lines = offered.flatMap((item) => {
    const amount = Number(kg[item.id] ?? "");
    return amount > 0
      ? [lineOf(item.id, amount, basis[item.id] ?? "head")]
      : [];
  });
  const idFor = (part: string) => `ration-${ration?.id ?? "new"}-${part}`;
  // A standard Ration put in the form: its amounts in place of what was typed, its band and gain, its name where none
  // was written yet — all of it there to be changed before Save.
  const putChartIn = (fill: ChartFill) => {
    setKg(
      Object.fromEntries(
        fill.lines.map((line) => [line.feedItemId, String(amountOf(line))])
      )
    );
    setBasis(
      Object.fromEntries(
        fill.lines.map((line) => [
          line.feedItemId,
          isByWeight(line) ? "weight" : "head",
        ])
      )
    );
    setFromKg(typedOf(fill.band?.fromKg));
    setToKg(typedOf(fill.band?.toKg));
    setGainLow(typedOf(fill.gain?.lowKg));
    setGainHigh(typedOf(fill.gain?.highKg));
    if (name.trim() === "") {
      setName(fill.name.bn);
      setEnglish(english.trim() === "" ? fill.name.en : english);
    }
  };
  // Said beside the line, before Save is tried: the server refuses more than any animal is given in a day.
  const overTheMost = (feedItemId: string) =>
    Number(kg[feedItemId] ?? "") > mostOf(basis[feedItemId] ?? "head");

  return (
    <FormSheet
      wide
      description={t("feed.rationsDescription")}
      onOpenChange={onOpenChange}
      onSubmit={() =>
        save.mutate({
          ...(ration ? { rationId: ration.id } : {}),
          name: {
            bn: name.trim(),
            ...(english.trim() ? { en: english.trim() } : {}),
          },
          items: lines,
          band,
          ...(gain === "keep" || gain === undefined
            ? {}
            : { expectedGain: gain }),
        })
      }
      open={open}
      pending={save.isPending}
      ready={
        lines.length > 0 &&
        name.trim() !== "" &&
        findRationProblems({ items: lines }).length === 0 &&
        !bandWrong &&
        expectedGainReady(gain)
      }
      submitLabel={t("feed.setRation")}
      title={ration ? t("feed.editRation") : t("feed.newRation")}
    >
      {offered.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t("feed.noItems")}</p>
      ) : (
        <>
          <StandardRationChart
            items={offered}
            onUse={putChartIn}
            open={ration === null}
            typedAlready={lines.length > 0}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={idFor("name")}>{t("feed.rationName")}</Label>
              <Input
                id={idFor("name")}
                onChange={(event) => setName(event.target.value)}
                required
                value={name}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={idFor("en")}>{t("feed.english")}</Label>
              <Input
                id={idFor("en")}
                onChange={(event) => setEnglish(event.target.value)}
                value={english}
              />
            </div>
          </div>
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium">
              {t("feed.kgPerAnimal")}
            </legend>
            <ul className="divide-border divide-y rounded-lg border">
              {offered.map((item) => (
                <li
                  className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2"
                  key={item.id}
                >
                  <Label className="font-normal" htmlFor={idFor(item.id)}>
                    {namesIn(item, language).shown}
                    {item.retiredAt ? ` · ${t("feed.retired")}` : ""}
                  </Label>
                  {/* A retired feed still in the Ration stops it being saved: said here, beside the line to empty. */}
                  {item.retiredAt && Number(kg[item.id] ?? "") > 0 ? (
                    <p className="text-danger basis-full text-xs font-medium">
                      {t("feed.retiredLine")}
                    </p>
                  ) : null}
                  <div className="flex items-center gap-2">
                    <Input
                      aria-describedby={
                        overTheMost(item.id)
                          ? idFor(`${item.id}-most`)
                          : undefined
                      }
                      aria-invalid={overTheMost(item.id)}
                      className="w-24 text-right"
                      id={idFor(item.id)}
                      inputMode="decimal"
                      min={0}
                      onChange={(event) =>
                        setKg((current) => ({
                          ...current,
                          [item.id]: event.target.value,
                        }))
                      }
                      // Salt goes in grams a head, and a line by weight in hundredths: any figure the farm writes.
                      step="any"
                      type="number"
                      value={kg[item.id] ?? ""}
                    />
                    <span className="text-muted-foreground w-10 text-xs">
                      {feedUnitWord(item.unit, language)}
                    </span>
                    <NativeSelect
                      aria-label={t("feed.basisOf", {
                        item: namesIn(item, language).shown,
                      })}
                      className="w-auto"
                      onChange={(event) =>
                        setBasis((current) => ({
                          ...current,
                          [item.id]: event.target.value as Basis,
                        }))
                      }
                      value={basis[item.id] ?? "head"}
                    >
                      <option value="head">{t("feed.basis.head")}</option>
                      {/* A bundle is counted, not weighed: a line by body weight would ask for a fraction of one. */}
                      <option
                        disabled={!mayGoByWeight(feedUnitOf(item.unit))}
                        value="weight"
                      >
                        {t("feed.basis.weight")}
                      </option>
                    </NativeSelect>
                  </div>
                  {overTheMost(item.id) ? (
                    <p
                      className="text-danger w-full text-xs font-medium"
                      id={idFor(`${item.id}-most`)}
                    >
                      {t("feed.atMostADay", {
                        kg: formatNumber(
                          mostOf(basis[item.id] ?? "head"),
                          language
                        ),
                      })}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </fieldset>
          <BandFields
            fromKg={fromKg}
            idFor={idFor}
            onFromKg={setFromKg}
            onToKg={setToKg}
            toKg={toKg}
            wrong={bandWrong}
          />
          <ExpectedGainFields
            farmsOwn={
              ration ? (
                <FarmGainsOffer
                  gains={farmGains.get(ration.id)}
                  onUse={(figure) => {
                    setGainLow(String(figure.lowKg));
                    setGainHigh(String(figure.highKg));
                  }}
                />
              ) : null
            }
            half={gain === undefined}
            high={gainHigh}
            idFor={idFor}
            low={gainLow}
            onHigh={setGainHigh}
            onLow={setGainLow}
          />
        </>
      )}
    </FormSheet>
  );
};

type Target = Awaited<ReturnType<typeof orpc.feed.target.call>>;

/** The arithmetic under one line of a target, by the head or by weight — or, for a Pen nobody weighed, what to do. */
const Working = ({
  line,
  target,
}: {
  line: Target["items"][number];
  target: Target;
}) => {
  const { t, language } = useLanguage();
  const sessions = formatNumber(target.sessionsPerDay, language);
  if (!isByWeight(line)) {
    return t("feed.working", {
      headcount: formatNumber(target.animals, language),
      perAnimal: formatNumber(line.kgPerAnimalPerDay, language),
      unit: feedUnitWord(line.unit, language),
      sessions,
    });
  }
  const weight = target.herd?.weightKg ?? null;
  return weight === null
    ? t("feed.weighFirst")
    : t("feed.workingByWeight", {
        perHundred: formatNumber(line.kgPer100KgPerDay, language),
        unit: feedUnitWord(line.unit, language),
        weight: formatNumber(weight, language),
        sessions,
      });
};

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days from then until now. */
const daysSince = (then: Date) =>
  Math.floor((Date.now() - then.getTime()) / ONE_DAY_MS);

/** What the Pen weighs, for a Ration with lines by weight: how many were weighed, and how old the oldest weight is. */
const HerdWeight = ({ herd }: { herd: NonNullable<Target["herd"]> }) => {
  const { t, language } = useLanguage();
  if (herd.weightKg === null) {
    return <p className="text-warning text-sm">{t("feed.weighFirst")}</p>;
  }
  const oldest = herd.oldestWeighedAt
    ? daysSince(new Date(herd.oldestWeighedAt))
    : null;
  const parts = [
    t("feed.herdWeight", {
      weight: formatNumber(herd.weightKg, language),
      weighed: formatNumber(herd.weighed, language),
    }),
    herd.unweighed > 0
      ? t("feed.herdUnweighed", {
          unweighed: formatNumber(herd.unweighed, language),
        })
      : "",
    oldest === null
      ? ""
      : t("feed.herdOldest", { days: formatNumber(oldest, language) }),
  ].filter(Boolean);
  return <p className="text-muted-foreground text-sm">{parts.join(" · ")}</p>;
};

/** This session's Feeding Target for one Pen, with the arithmetic beside each line. A number nobody can check is a
 *  number nobody trusts. */
const FeedingTarget = ({ penId }: { penId: string }) => {
  const { t, language } = useLanguage();
  const target = useQuery({
    ...orpc.feed.target.queryOptions({ input: { penId } }),
    enabled: penId !== "",
  });
  if (!target.data?.ration) {
    return <EmptyState bare icon={Utensils} title={t("feed.noRation")} />;
  }
  const { ration, herd, items } = target.data;
  const byWeight = items.some((line) => isByWeight(line));
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        <span className="font-medium">
          {namesIn(rationNamed(ration), language).shown}
        </span>
        <span className="text-muted-foreground">
          {" · "}
          {t("feed.version", { number: ration.number })}
        </span>
      </p>
      {byWeight && herd ? <HerdWeight herd={herd} /> : null}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((line) => (
          <li
            className="surface flex flex-col gap-1 p-4 md:p-5"
            key={line.feedItemId}
          >
            <span className="text-muted-foreground text-sm">
              {namesIn(line, language).shown}
            </span>
            <span className="text-xl font-semibold tabular-nums">
              {line.quantity === null
                ? "—"
                : `${formatNumber(line.quantity, language)} ${feedUnitWord(line.unit, language)}`}
            </span>
            <span className="text-muted-foreground text-xs">
              <Working line={line} target={target.data} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

/**
 * What can be done with a Ration from its card: put it right, and retire it or bring it back. Retiring is not offered
 * while a Pen is fed on it, and says why rather than leaving a line that only refuses.
 */
const useRationActs = (ration: RationRow, onEdit: () => void): RowAction[] => {
  const { t } = useLanguage();
  const refused = useRefused();
  const retire = useMutation(
    orpc.feed.rations.retire.mutationOptions({
      onSuccess: () => toast.success(t("feed.rationRetired")),
      onError: refused,
    })
  );
  const bringBack = useMutation(
    orpc.feed.rations.restore.mutationOptions({
      onSuccess: () => toast.success(t("feed.rationRestored")),
      onError: refused,
    })
  );
  if (ration.retiredAt) {
    return [
      {
        label: t("feed.restore"),
        icon: ArchiveRestore,
        disabled: bringBack.isPending,
        handleSelect: () => bringBack.mutate({ id: ration.id }),
      },
    ];
  }
  const fedOn = ration.penIds.length > 0;
  return [
    { label: t("feed.editRation"), icon: Pencil, handleSelect: onEdit },
    {
      label: t("feed.retire"),
      icon: Archive,
      disabled: fedOn || retire.isPending,
      hint: fedOn ? t("feed.retireRationBusy") : undefined,
      handleSelect: () => retire.mutate({ id: ration.id }),
    },
  ];
};

/** The foot of a Ration's card: retired, already the chosen Pen's, or the way to put the chosen Pen on it. */
const RationFoot = ({
  ration,
  chosenPen,
  onChosenPen,
  retired,
}: {
  ration: RationRow;
  chosenPen: PenRow | undefined;
  onChosenPen: boolean;
  retired: boolean;
}) => {
  const { t } = useLanguage();
  if (retired) {
    return (
      <StatusBadge icon={Archive} tone="neutral">
        {t("feed.retired")}
      </StatusBadge>
    );
  }
  return onChosenPen ? (
    <StatusBadge icon={Check} tone="success">
      {t("feed.assigned")}
    </StatusBadge>
  ) : (
    <PutOnRation pen={chosenPen} ration={ration} />
  );
};

/** One Ration as a card: its name and version, what one animal gets, the Pens on it, and what can be done with it. */
const RationCard = ({
  ration,
  items,
  chosenPen,
  mayEdit,
  onEdit,
}: {
  ration: RationRow;
  items: FeedItemRow[];
  chosenPen: PenRow | undefined;
  mayEdit: boolean;
  onEdit: () => void;
}) => {
  const { t, language } = useLanguage();
  const acts = useRationActs(ration, onEdit);
  // A list cached before retiring existed has no such field: a Ration on it is simply in use.
  const retired = Boolean(ration.retiredAt);
  const band = bandSaid(bandOfRow(ration), { t, language });
  const gain = expectedGainSaid(ration.expectedGain, { t, language });
  const names = new Map(items.map((item) => [item.id, item]));
  const onChosenPen = ration.penIds.includes(chosenPen?.id ?? "");
  // What the farm's own animals put on eating it: the Owner's and the Manager's to read, as the Ration is theirs to write.
  const farmGains = useFarmGains(mayEdit);
  return (
    <article
      className={cn(
        "surface flex flex-col gap-3 p-4 md:p-5",
        retired && "opacity-75"
      )}
    >
      <header className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <h3 className={SECTION_TITLE}>
            {namesIn(rationNamed(ration), language).shown}
          </h3>
          <OtherName named={rationNamed(ration)} />
          <span className="text-muted-foreground text-xs">
            {ration.number ? t("feed.version", { number: ration.number }) : ""}
            {" · "}
            {t("feed.pensOn", {
              count: formatNumber(ration.penIds.length, language),
            })}
            {band ? ` · ${band}` : ""}
            {gain ? ` · ${gain}` : ""}
          </span>
          <FarmGainsLine gains={farmGains.get(ration.id)} />
        </div>
        {mayEdit ? (
          <RowMenu
            actions={acts}
            label={t("feed.rationActions", {
              name: namesIn(rationNamed(ration), language).shown,
            })}
          />
        ) : null}
      </header>
      <ul className="flex flex-col gap-1 text-sm">
        {ration.items.map((line) => {
          const item = names.get(line.feedItemId);
          return (
            <li className="flex justify-between gap-2" key={line.feedItemId}>
              <span className="text-muted-foreground">
                {item ? namesIn(item, language).shown : "—"}
              </span>
              <span className="tabular-nums">
                {isByWeight(line)
                  ? t("feed.perHundred", {
                      amount: formatNumber(line.kgPer100KgPerDay, language),
                      unit: feedUnitWord(item?.unit ?? "kg", language),
                    })
                  : `${formatNumber(line.kgPerAnimalPerDay, language)} ${feedUnitWord(item?.unit ?? "kg", language)}`}
              </span>
            </li>
          );
        })}
      </ul>
      <footer className="mt-auto border-t pt-3">
        <RationFoot
          chosenPen={chosenPen}
          onChosenPen={onChosenPen}
          ration={ration}
          retired={retired}
        />
      </footer>
    </article>
  );
};

/** The Feeding Target of the Pen chosen, and the farm's Rations, each ready to put that Pen on. */
export const RationsTab = ({
  items,
  rations,
  pens,
  mayEdit,
}: {
  items: FeedItemRow[];
  rations: RationRow[];
  pens: PenRow[];
  mayEdit: boolean;
}) => {
  const { t, language } = useLanguage();
  const [penId, setPenId] = useState("");
  const [editing, setEditing] = useState<RationRow | "new" | null>(null);
  const chosenPen = pens.find((pen) => pen.id === penId) ?? pens[0];
  const chosen = chosenPen?.id ?? "";
  const inUse = rations.filter((one) => !one.retiredAt);
  const retired = rations.filter((one) => one.retiredAt);
  const card = (ration: RationRow) => (
    <RationCard
      chosenPen={chosenPen}
      items={items}
      key={ration.id}
      mayEdit={mayEdit}
      onEdit={() => setEditing(ration)}
      ration={ration}
    />
  );
  return (
    <div className="flex flex-col gap-6">
      <Section
        description={t("feed.targetDescription")}
        title={t("feed.target")}
      >
        <FormField className="md:w-72" id="feed-pen" label={t("feed.pen")}>
          <NativeSelect
            id="feed-pen"
            onChange={(event) => setPenId(event.target.value)}
            value={chosen}
          >
            {pens.map((pen) => (
              <option key={pen.id} value={pen.id}>
                {pen.name}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        {chosen ? <FeedingTarget penId={chosen} /> : null}
      </Section>

      {/* Below what the Pen is fed now, which Ration it was on before: the Owner's and the Manager's, who put it on them. */}
      {mayEdit && chosenPen ? (
        <RationHistory key={chosenPen.id} pen={chosenPen} rations={rations} />
      ) : null}

      <Section
        action={
          mayEdit ? (
            <Button onClick={() => setEditing("new")} type="button">
              <Plus aria-hidden data-icon="inline-start" />
              {t("feed.newRation")}
            </Button>
          ) : null
        }
        description={t("feed.rationsDescription")}
        plain
        title={t("feed.rations")}
      >
        {inUse.length === 0 ? (
          <EmptyState icon={Utensils} title={t("feed.noRation")} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {inUse.map(card)}
          </div>
        )}
        {/* Retired, folded away at the foot: kept so past feedings still read by name, and never offered to a Pen. */}
        {retired.length === 0 ? null : (
          <details className="group mt-2">
            <summary className="text-muted-foreground cursor-pointer text-sm font-medium">
              {t("feed.retiredRations", {
                count: formatNumber(retired.length, language),
              })}
            </summary>
            <p className="text-muted-foreground mt-2 text-xs">
              {t("feed.retiredRationsHint")}
            </p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {retired.map(card)}
            </div>
          </details>
        )}
      </Section>

      {editing === null ? null : (
        <RationDialog
          items={items}
          key={editing === "new" ? "new" : editing.id}
          onOpenChange={(open) => {
            if (!open) {
              setEditing(null);
            }
          }}
          open
          ration={editing === "new" ? null : editing}
        />
      )}
    </div>
  );
};
