import { weighedShort } from "./arrival-weight";
import { EARLY_DAYS } from "./early-days";

/**
 * Animals lost soon after they came, by who sold them and where they were bought — the question a farm asks of a
 * trader whose bulls keep dying in quarantine: bought sick, or bought tired? Early is the quarantine's thirty days. A
 * death and a cull are counted apart, and a Diagnosis within those days counts the animal once however often she was
 * diagnosed. Read for the Owner, never written on the animal's record: it is a pattern, not an accusation.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** One livestock market or one seller however its name was typed: one Unicode form, spaces closed up, any capitals. The first
 *  spelling seen is the one shown. */
export const nameKey = (name: string): string =>
  name.normalize("NFC").trim().replaceAll(/\s+/gu, " ").toLowerCase();

/** One animal the farm bought: who sold her, where, and when she came. */
export interface BoughtIn {
  animalId: string;
  seller: string | null;
  /** The livestock market as the Buying Trip wrote it; nothing for one bought at the farm gate. */
  livestockMarket: string | null;
  arrivedAt: Date;
  /** What she weighed coming off the lorry, and her first Weigh-in on the farm's scale, where she has had one. */
  arrivalKg?: number;
  firstWeighIn?: { weightKg: number; at: Date } | null;
}

/** One seller's, or one livestock market's, animals: how many were bought, and how many were lost or fell ill early. */
export interface EarlyLosses {
  name: string;
  bought: number;
  died: number;
  culled: number;
  /** Animals the Vet diagnosed within the early days, each once. */
  diagnosed: number;
  /** Animals whose first Weigh-in, within the early days, came under their arrival weight past the Owner's line. */
  weighedShort: number;
}

const earlyAfter = (arrivedAt: Date, at: Date) => {
  const days = (at.getTime() - arrivedAt.getTime()) / DAY_MS;
  return days >= 0 && days < EARLY_DAYS;
};

const counted = (
  bought: readonly BoughtIn[],
  nameOf: (one: BoughtIn) => string | null,
  lost: (one: BoughtIn) => {
    died: boolean;
    culled: boolean;
    diagnosed: boolean;
    weighedShort: boolean;
  }
): EarlyLosses[] => {
  const byName = new Map<string, EarlyLosses>();
  for (const one of bought) {
    const name = nameOf(one)?.trim();
    if (!name) {
      continue;
    }
    const key = nameKey(name);
    const row = byName.get(key) ?? {
      name,
      bought: 0,
      died: 0,
      culled: 0,
      diagnosed: 0,
      weighedShort: 0,
    };
    const how = lost(one);
    row.bought += 1;
    row.died += how.died ? 1 : 0;
    row.culled += how.culled ? 1 : 0;
    row.diagnosed += how.diagnosed ? 1 : 0;
    row.weighedShort += how.weighedShort ? 1 : 0;
    byName.set(key, row);
  }
  return [...byName.values()]
    .filter(
      (row) => row.died + row.culled + row.diagnosed + row.weighedShort > 0
    )
    .toSorted(
      (a, b) =>
        b.died - a.died ||
        b.culled - a.culled ||
        b.diagnosed - a.diagnosed ||
        b.weighedShort - a.weighedShort ||
        b.bought - a.bought ||
        a.name.localeCompare(b.name)
    );
};

/** What one bought animal lost early: an early death or cull, an early Diagnosis, a first Weigh-in short. */
export interface LostEarly {
  died: boolean;
  culled: boolean;
  diagnosed: boolean;
  weighedShort: boolean;
}

/** How to ask of each bought animal what it lost in its early days, given every death and Diagnosis among them. */
export const lostEarlyOf = (
  deaths: readonly { animalId: string; kind: "died" | "culled"; at: Date }[],
  diagnoses: readonly { animalId: string; at: Date }[],
  shortPercent: number
): ((one: BoughtIn) => LostEarly) => {
  const deathOf = new Map(deaths.map((one) => [one.animalId, one]));
  return (one: BoughtIn) => {
    const death = deathOf.get(one.animalId);
    const early = death !== undefined && earlyAfter(one.arrivedAt, death.at);
    return {
      died: early && death?.kind === "died",
      culled: early && death?.kind === "culled",
      diagnosed: diagnoses.some(
        (seen) =>
          seen.animalId === one.animalId && earlyAfter(one.arrivedAt, seen.at)
      ),
      weighedShort:
        one.arrivalKg !== undefined &&
        one.firstWeighIn !== undefined &&
        one.firstWeighIn !== null &&
        weighedShort(
          { arrivalKg: one.arrivalKg, arrivedAt: one.arrivedAt },
          {
            weightKg: one.firstWeighIn.weightKg,
            weighedAt: one.firstWeighIn.at,
          },
          shortPercent
        ) !== null,
    };
  };
};

/**
 * The animals bought in `from`–`until`, by seller and by livestock market: those with an early death, cull or Diagnosis, or whose
 * first Weigh-in came under their arrival weight past the Owner's line (`shortPercent`), the most lost first. A seller
 * or a livestock market with none of these is not named.
 */
export const earlyLosses = (
  bought: readonly BoughtIn[],
  deaths: readonly { animalId: string; kind: "died" | "culled"; at: Date }[],
  diagnoses: readonly { animalId: string; at: Date }[],
  {
    from,
    until,
    shortPercent = 5,
  }: { from: Date; until: Date; shortPercent?: number }
): { bySeller: EarlyLosses[]; byLivestockMarket: EarlyLosses[] } => {
  const inTheStretch = bought.filter(
    (one) => one.arrivedAt >= from && one.arrivedAt < until
  );
  const lost = lostEarlyOf(deaths, diagnoses, shortPercent);
  return {
    bySeller: counted(inTheStretch, (one) => one.seller, lost),
    byLivestockMarket: counted(
      inTheStretch,
      (one) => one.livestockMarket,
      lost
    ),
  };
};
