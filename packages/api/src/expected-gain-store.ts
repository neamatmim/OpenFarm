import type { Database } from "@OpenFarm/db";
import type {
  BreedShareFigure,
  ExpectedGain,
  FarmGainFigure,
  GainAdjustment,
  GainGroup,
  GainOnRation,
  GainStanding,
  GainingBand,
  WeightBand,
} from "@OpenFarm/domain";
import {
  EXIT_STATES,
  GAIN_GROUPS,
  bandStanding,
  breedShareFigureOf,
  bullShareOf,
  exitOf,
  expectedGainFor,
  farmDayOf,
  farmDaysApart,
  farmGainFigureOf,
  gainCountsFrom,
  gainGroupOf,
  gainOnRationOf,
  gainOverStayOf,
  gainShareOf,
  gainStandingOf,
  groupedBy,
  grownWeightFor,
  isShortOfExpected,
  isUnderPenmates,
  penShareOf,
  penSpellsOf,
} from "@OpenFarm/domain";

import { hasBand } from "./band-store";
import { bandOf, expectedGainOf, weighedAs } from "./feed-store";

/** A Pen, the Ration it is on, and what that Ration is written to put on the animals that eat it. */
interface PenOnGainingRation {
  penId: string;
  penName: string;
  rationName: string;
  expectedGain: ExpectedGain;
  /** The weights the Ration is written for: its Expected Gain is for the animals inside them. */
  band: WeightBand;
  /** When the Pen was put on this Ration: a bull in it is judged on it from then at the earliest. */
  assignedAt: Date;
}

/** One fattening animal in a Pen whose Ration has an Expected Gain, and what she has gained on it. */
export interface AgainstExpectedGain {
  animalId: string;
  tagNumber: string;
  /** Her Pen, its Ration, and the Ration's Expected Gain as it is written — for a crossbred bull. */
  pen: Omit<PenOnGainingRation, "assignedAt" | "band">;
  /** The Expected Gain she is judged against: the Ration's, cut for her being deshi or female. */
  expectedGain: ExpectedGain;
  adjustedFor: GainAdjustment;
  /** Her gain on the Ration, or nothing while she has not been on it long enough to say. */
  gain: GainOnRation | null;
  /** Where that stands against the Expected Gain; nothing while there is no gain, or while she weighs outside the
   *  Ration's band. */
  standing: GainStanding | null;
  /** Weighed outside the weights her Ration is written for — too light for it, or grown past it — as feeding and the
   *  band weigh her. Its Expected Gain is not hers to be judged by: moving her is the answer, and the Pens that suit
   *  her are on the list of the animals in the wrong Pen. */
  outsideBand: boolean;
  /** What her penmates gain, as the middle of the Pen said for an animal like her, and how many it is the middle of;
   *  nothing while the Pen has too few animals with a gain to be a group. */
  penmates: { middleKg: number; animals: number } | null;
  /** Gaining under the farm's share of that. */
  underPenmates: boolean;
}

/** Every Pen on a Ration in use that has an Expected Gain, by Pen. */
const pensOnGainingRations = async (
  db: Pick<Database, "query">,
  farmId: string
): Promise<Map<string, PenOnGainingRation>> => {
  const rations = await db.query.ration.findMany({
    where: {
      farmId,
      retiredAt: { isNull: true },
      expectedGainLowKg: { isNotNull: true },
      expectedGainHighKg: { isNotNull: true },
    },
    columns: {
      nameBn: true,
      weightFromKg: true,
      weightToKg: true,
      expectedGainLowKg: true,
      expectedGainHighKg: true,
    },
    with: {
      pens: {
        columns: { penId: true, assignedAt: true },
        with: {
          pen: {
            columns: { name: true },
            with: { shed: { columns: { name: true } } },
          },
        },
      },
    },
  });
  const pens = new Map<string, PenOnGainingRation>();
  for (const one of rations) {
    const expectedGain = expectedGainOf(one);
    if (!expectedGain) {
      continue;
    }
    for (const assigned of one.pens) {
      pens.set(assigned.penId, {
        penId: assigned.penId,
        penName: `${assigned.pen.shed.name} / ${assigned.pen.name}`,
        rationName: one.nameBn,
        expectedGain,
        band: bandOf(one),
        assignedAt: assigned.assignedAt,
      });
    }
  }
  return pens;
};

/** One animal judged against her Ration, before she is set beside her penmates. */
type Judged = Omit<AgainstExpectedGain, "penmates" | "underPenmates">;

/** Rates carry a decimal more than kilogrammes do, as the board's do. */
const RATE_SCALE = 100;

/** A rate kept to the hundredth, as the board shows one. */
const toRate = (kg: number) => Math.round(kg * RATE_SCALE) / RATE_SCALE;

/** Her gain as a share of what her own Ration should give her; nothing when she is not judged on it. */
const shareOf = (one: Judged): number | null =>
  one.gain && one.standing !== null
    ? gainShareOf(one.gain.dailyGainKg, one.expectedGain)
    : null;

/**
 * Each animal set beside her penmates: the middle of her Pen's gains — each as a share of what its own Ration should
 * give it, among the animals judged on their Ration at all — and whether she is under the farm's share of it.
 */
const againstPenmates = (
  judged: readonly Judged[],
  percent: number
): AgainstExpectedGain[] => {
  const byPen = groupedBy(judged, (one) => one.pen.penId);
  return judged.map((one) => {
    const shares = (byPen.get(one.pen.penId) ?? []).flatMap((other) => {
      const share = shareOf(other);
      return share === null ? [] : [share];
    });
    const penShare = penShareOf(shares);
    const share = shareOf(one);
    return {
      ...one,
      penmates:
        penShare === null
          ? null
          : {
              middleKg: toRate(
                (penShare *
                  (one.expectedGain.lowKg + one.expectedGain.highKg)) /
                  2
              ),
              animals: shares.length,
            },
      underPenmates:
        share !== null && isUnderPenmates(share, penShare, percent),
    };
  });
};

/** What the farm reads a gain by: over how many days, and the shares a deshi animal and a female are judged at. */
export interface GainReadingFarm {
  id: string;
  gainReadDays: number;
  deshiGainPercent: number;
  femaleGainPercent: number;
  /** Under what share of her penmates' middle she is pointed out. */
  penGainPercent: number;
}

/**
 * Every fattening animal standing in a Pen whose Ration has an Expected Gain, with her gain on that Ration and where it
 * stands against it. Her gain is read off the Weigh-ins the farm did not doubt, over the Farm Parameter's days, and
 * never from before she settled in after she came or before she was standing on this Ration — moved into the Pen, or
 * the Pen put on it — because the Ration she ate before is not this one's to answer for. One weighed outside the
 * Ration's band is not judged by it at all: what it should put on a bull its size is not what it should put on her.
 * The Ration's figures are a crossbred bull's; a deshi animal, or a cow or heifer, is judged against the farm's share
 * of them, and one nobody wrote a breed for as a cross. Each is then set beside her penmates (`againstPenmates`).
 */
export const againstExpectedGains = async (
  db: Pick<Database, "query">,
  farm: GainReadingFarm
): Promise<AgainstExpectedGain[]> => {
  const pens = await pensOnGainingRations(db, farm.id);
  if (pens.size === 0) {
    return [];
  }
  const animals = await db.query.animal.findMany({
    where: {
      farmId: farm.id,
      side: "fattening",
      state: { notIn: [...EXIT_STATES] },
      penId: { in: [...pens.keys()] },
    },
    orderBy: { tagNumber: "asc" },
    columns: { id: true, tagNumber: true, penId: true, sex: true },
    with: {
      breed: { columns: { deshi: true, gainPercent: true } },
      intake: { columns: { weightKg: true, arrivedAt: true } },
      // The Move that put her in the Pen she stands in: the latest.
      moves: {
        orderBy: { movedAt: "desc", id: "desc" },
        limit: 1,
        columns: { movedAt: true },
      },
      // Newest first, as `weighedAs` reads the one it weighs her by.
      weighIns: {
        where: { flaggedNote: { isNull: true } },
        orderBy: { weighedAt: "desc", id: "desc" },
        columns: { weightKg: true, weighedAt: true },
      },
    },
  });
  const judged = animals.flatMap((one): Judged[] => {
    const placed = pens.get(one.penId);
    if (!placed) {
      return [];
    }
    const { assignedAt, band, ...pen } = placed;
    const movedIn = one.moves[0]?.movedAt ?? assignedAt;
    const countsFrom = gainCountsFrom({
      arrivedAt: one.intake?.arrivedAt ?? null,
      onRationSince: movedIn > assignedAt ? movedIn : assignedAt,
    });
    const gain = gainOnRationOf(
      one.weighIns.map((reading) => ({
        weightKg: Number(reading.weightKg),
        weighedAt: reading.weighedAt,
      })),
      { readDays: farm.gainReadDays, countsFrom }
    );
    // Weighed as her feed and her band are: the latest reading the farm did not doubt, or what she weighed when she came.
    const { weightKg } = weighedAs(one);
    const outsideBand =
      weightKg !== null && bandStanding(weightKg, band) !== "fits";
    const { expectedGain, adjustedFor } = expectedGainFor(
      pen.expectedGain,
      {
        deshi: one.breed?.deshi ?? null,
        sex: one.sex,
        breedPercent: one.breed?.gainPercent ?? null,
      },
      {
        deshiPercent: farm.deshiGainPercent,
        femalePercent: farm.femaleGainPercent,
      }
    );
    return [
      {
        animalId: one.id,
        tagNumber: one.tagNumber,
        pen,
        expectedGain,
        adjustedFor,
        gain,
        standing:
          gain && !outsideBand
            ? gainStandingOf(gain.dailyGainKg, expectedGain)
            : null,
        outsideBand,
      },
    ];
  });
  return againstPenmates(judged, farm.penGainPercent);
};

/** How far under the low end of his own range a bull is, as a share of it: the furthest behind first. */
const shortfallOf = ({ gain, expectedGain }: AgainstExpectedGain): number =>
  (gain?.dailyGainKg ?? 0) / expectedGain.lowKg;

/**
 * The fattening animals gaining under what their Pen's Ration is written to put on them, or losing weight, or gaining
 * under the farm's share of their penmates: the losing first, because a bull going backwards is ill or not eating,
 * then the furthest under, then by tag.
 */
export const underExpectedGains = async (
  db: Pick<Database, "query">,
  farm: GainReadingFarm
): Promise<AgainstExpectedGain[]> => {
  const all = await againstExpectedGains(db, farm);
  return all
    .filter(
      (one) =>
        (one.standing !== null && isShortOfExpected(one.standing)) ||
        one.underPenmates
    )
    .toSorted(
      (a, b) =>
        Number(b.standing === "losing") - Number(a.standing === "losing") ||
        shortfallOf(a) - shortfallOf(b) ||
        a.tagNumber.localeCompare(b.tagNumber)
    );
};

/**
 * The farm's Rations in use that say both who they are for and what they should put on them, lightest band first: the
 * ladder a bull climbs as he grows. A Ration with no band, or no Expected Gain, is no rung of it.
 */
export const gainingBandsOf = async (
  db: Pick<Database, "query">,
  farmId: string
): Promise<GainingBand[]> => {
  const rations = await db.query.ration.findMany({
    where: {
      farmId,
      retiredAt: { isNull: true },
      expectedGainLowKg: { isNotNull: true },
      expectedGainHighKg: { isNotNull: true },
    },
    orderBy: { weightFromKg: "asc", nameBn: "asc", id: "asc" },
    columns: {
      weightFromKg: true,
      weightToKg: true,
      expectedGainLowKg: true,
      expectedGainHighKg: true,
    },
  });
  return rations.flatMap((one): GainingBand[] => {
    const band = bandOf(one);
    const expectedGain = expectedGainOf(one);
    return expectedGain && hasBand(band) ? [{ band, expectedGain }] : [];
  });
};

/**
 * What a bull taken in today should weigh when his Target Window opens, low and high: what he weighed when he came,
 * grown at the farm's Rations' Expected Gains for his breed and sex (`grownWeightFor`). The low end is the target he is
 * fed towards unless somebody says otherwise (the Owner's choice, 2026-09-29): a bull gaining what his Rations should
 * give him just makes it, the same line the list of the ones gaining under their Ration draws. Nothing when no Ration
 * on the farm says what a bull his weight should gain.
 */
export const suggestedTargetOf = async (
  db: Pick<Database, "query">,
  farm: GainReadingFarm,
  bull: {
    weightKg: number;
    arrivedAt: Date;
    sex: "male" | "female";
    breedId?: string;
    /** The first day of his Target Window. */
    windowStart: string;
  }
): Promise<{ lowKg: number; highKg: number; days: number } | null> => {
  const [rungs, breed] = await Promise.all([
    gainingBandsOf(db, farm.id),
    bull.breedId
      ? db.query.breed.findFirst({
          where: { id: bull.breedId, farmId: farm.id },
          columns: { deshi: true, gainPercent: true },
        })
      : null,
  ]);
  const days = farmDaysApart(farmDayOf(bull.arrivedAt), bull.windowStart);
  const grown = grownWeightFor(
    bull.weightKg,
    days,
    rungs,
    {
      deshi: breed?.deshi ?? null,
      sex: bull.sex,
      breedPercent: breed?.gainPercent ?? null,
    },
    {
      deshiPercent: farm.deshiGainPercent,
      femalePercent: farm.femaleGainPercent,
    }
  );
  return grown ? { ...grown, days } : null;
};

/** What one of the farm's Rations has put on its animals, by the kind of animal: a figure for each kind with enough. */
export interface FarmGainsOnRation {
  rationId: string;
  rationName: string;
  figures: Partial<Record<GainGroup, FarmGainFigure>>;
}

/** The earlier of two moments. */
const earlier = (a: Date, b: Date) => (a < b ? a : b);

/**
 * Every fattening animal's longest measured stay on each of the farm's Rations in use — the ones gone as well as the
 * ones standing: from her first reading the farm did not doubt after she had settled in and was on it, to her last
 * before she moved on, her Pen did, or she left, when those are at least the Farm Parameter's days apart. A stay is where
 * her time in a Pen and the Pen's on a Ration meet, as the Pen's Ration history says it. The one reading both the farm's
 * gains by Ration and by Breed take, so the two cannot read a stay two ways.
 */
const measuredStaysOf = async (
  db: Pick<Database, "query">,
  farm: { id: string; gainReadDays: number },
  now: Date
) => {
  const rations = await db.query.ration.findMany({
    where: { farmId: farm.id, retiredAt: { isNull: true } },
    orderBy: { weightFromKg: "asc", nameBn: "asc", id: "asc" },
    columns: {
      id: true,
      nameBn: true,
      expectedGainLowKg: true,
      expectedGainHighKg: true,
    },
  });
  const fedOn = await db.query.penRationSpell.findMany({
    where: { farmId: farm.id, rationId: { in: rations.map((one) => one.id) } },
    columns: { penId: true, rationId: true, from: true, until: true },
  });
  const rationsOfPen = groupedBy(fedOn, (one) => one.penId);
  if (fedOn.length === 0) {
    return { rations, animals: [] };
  }
  const animals = await db.query.animal.findMany({
    where: { farmId: farm.id, side: "fattening" },
    columns: {
      id: true,
      sex: true,
      breedId: true,
      state: true,
      stateChangedAt: true,
    },
    with: {
      breed: { columns: { deshi: true } },
      intake: { columns: { arrivedAt: true } },
      moves: { columns: { id: true, movedAt: true, toPenId: true } },
      weighIns: {
        where: { flaggedNote: { isNull: true } },
        columns: { weightKg: true, weighedAt: true },
      },
    },
  });
  return {
    rations,
    animals: animals.map((one) => {
      const readings = one.weighIns.map((reading) => ({
        weightKg: Number(reading.weightKg),
        weighedAt: reading.weighedAt,
      }));
      const spells = penSpellsOf(
        one.moves.map((move) => ({ ...move, toPen: move.toPenId })),
        exitOf(one)?.at ?? null
      );
      // Her longest measured stay on each Ration.
      const best = new Map<string, { dailyGainKg: number; overDays: number }>();
      const stays = spells.flatMap((spell) =>
        (rationsOfPen.get(spell.pen) ?? []).map((fed) => ({
          rationId: fed.rationId,
          from: spell.from > fed.from ? spell.from : fed.from,
          until: earlier(spell.until ?? now, fed.until ?? now),
        }))
      );
      for (const stay of stays) {
        const gain =
          stay.from < stay.until
            ? gainOverStayOf(readings, {
                from: gainCountsFrom({
                  arrivedAt: one.intake?.arrivedAt ?? null,
                  onRationSince: stay.from,
                }),
                until: stay.until,
                readDays: farm.gainReadDays,
              })
            : null;
        const had = best.get(stay.rationId);
        if (gain && (!had || gain.overDays > had.overDays)) {
          best.set(stay.rationId, gain);
        }
      }
      return {
        sex: one.sex,
        breedId: one.breedId,
        deshi: one.breed?.deshi ?? null,
        best,
      };
    }),
  };
};

/**
 * What the farm's own fattening animals have put on eating each of its Rations in use — the ones gone as well as the
 * ones standing — by kind: crossbred bulls, deshi bulls, bulls with no Breed written, cows and heifers. Each animal
 * counts once for a Ration, by her longest measured stay on it (`measuredStaysOf`). A kind is said once
 * `FEWEST_FOR_A_FIGURE` animals have a gain.
 */
export const farmGainsByRation = async (
  db: Pick<Database, "query">,
  farm: { id: string; gainReadDays: number },
  now: Date
): Promise<FarmGainsOnRation[]> => {
  const { rations, animals } = await measuredStaysOf(db, farm, now);
  const gains = new Map<string, Map<GainGroup, number[]>>();
  for (const one of animals) {
    const group = gainGroupOf({ sex: one.sex, deshi: one.deshi });
    if (group === null) {
      continue;
    }
    for (const [rationId, gain] of one.best) {
      const byGroup = gains.get(rationId) ?? new Map<GainGroup, number[]>();
      const inGroup = byGroup.get(group) ?? [];
      inGroup.push(gain.dailyGainKg);
      byGroup.set(group, inGroup);
      gains.set(rationId, byGroup);
    }
  }
  return rations.map((one) => {
    const byGroup = gains.get(one.id);
    const figures: Partial<Record<GainGroup, FarmGainFigure>> = {};
    for (const group of GAIN_GROUPS) {
      const figure = farmGainFigureOf(byGroup?.get(group) ?? []);
      if (figure) {
        figures[group] = figure;
      }
    }
    return { rationId: one.id, rationName: one.nameBn, figures };
  });
};

/**
 * What the farm's own bulls of each Breed have put on, as a share of what their Rations should give a crossbred bull:
 * one share a bull, from his longest measured stay on a Ration with an Expected Gain, against the middle of its range
 * as written — never cut for his Breed, since the Breed is what is being measured — pooled over every Ration
 * (`bullShareOf`). Bulls only: a cow or heifer carries the female share too, and would measure that, not her Breed. A
 * Breed with fewer than `FEWEST_FOR_A_FIGURE` such bulls has none.
 */
export const farmGainsByBreed = async (
  db: Pick<Database, "query">,
  farm: { id: string; gainReadDays: number },
  now: Date
): Promise<Map<string, BreedShareFigure>> => {
  const { rations, animals } = await measuredStaysOf(db, farm, now);
  const writtenFor = new Map(
    rations.flatMap((one) => {
      const expectedGain = expectedGainOf(one);
      return expectedGain ? [[one.id, expectedGain] as const] : [];
    })
  );
  const shares = new Map<string, number[]>();
  for (const one of animals) {
    if (one.sex !== "male" || one.breedId === null) {
      continue;
    }
    const share = bullShareOf(
      [...one.best].flatMap(([rationId, gain]) => {
        const expectedGain = writtenFor.get(rationId);
        return expectedGain ? [{ ...gain, expectedGain }] : [];
      })
    );
    if (share !== null) {
      const ofBreed = shares.get(one.breedId) ?? [];
      ofBreed.push(share);
      shares.set(one.breedId, ofBreed);
    }
  }
  return new Map(
    [...shares].flatMap(([breedId, ofBreed]) => {
      const figure = breedShareFigureOf(ofBreed);
      return figure ? [[breedId, figure] as const] : [];
    })
  );
};
