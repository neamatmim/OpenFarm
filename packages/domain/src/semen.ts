import { latinDigitsOf } from "@OpenFarm/i18n";

import type { PregnancyCheckResult } from "./breeding";
import { attemptsThatBegin, attemptsThatFailed } from "./breeding";
import { farmDayOf, startOfFarmDay } from "./farm-clock";
import { addDays } from "./fattening";
import { attemptsThatTook } from "./fertility";

// **Semen** (ADR 0049): the straws the farm keeps, less those its Services say were given, and how often each took.

/** A straw's number as it is matched: its words and its figures, one after another, whatever was written between them, in
 *  either set of digits. ব্র্যাক-১০২, BRAC 102 and brac102 each read as two. */
export const strawKeyOf = (written: string): string =>
  (
    latinDigitsOf(written.normalize("NFC"))
      .toLowerCase()
      .match(/[\p{L}\p{M}]+|\p{N}+/gu) ?? []
  ).join(" ");

/**
 * Which of the farm's straws a Service names, by its key; nothing where it is none of them. The number may stand among other
 * words — "Jersey, straw no. JX-9024" — and is found whole, so 102 is never found in 1102. Where two would do, the longer is
 * the one meant.
 */
export const strawNamed = (
  written: string,
  keys: readonly string[]
): string | null => {
  const said = ` ${strawKeyOf(written)} `;
  let found: string | null = null;
  for (const key of keys) {
    if (said.includes(` ${key} `) && key.length > (found?.length ?? 0)) {
      found = key;
    }
  }
  return found;
};

export interface StrawMoved {
  id: string;
  kind: "bought" | "lost" | "counted";
  straws: number;
  movedOn: string;
  recordedAt: Date;
}

/** When a movement falls among the Services of its day: as it was written, for today's; and for a day gone by, straws come
 *  before it begins and a count is of what was left at its end. */
const momentOf = (one: StrawMoved): number => {
  if (farmDayOf(one.recordedAt) === one.movedOn) {
    return one.recordedAt.getTime();
  }
  return one.kind === "bought"
    ? startOfFarmDay(one.movedOn).getTime()
    : startOfFarmDay(addDays(one.movedOn, 1)).getTime() - 1;
};

/**
 * How many straws there are by the book: what came, less what was lost and what was given, from the last count. A Service
 * before the day the first straw came was given somebody else's. Below nothing, more was given than ever came in, and it wants a
 * count.
 */
export const strawsLeft = (
  movements: readonly StrawMoved[],
  givenAt: readonly Date[]
): number => {
  const inOrder = movements
    .map((one) => ({ ...one, at: momentOf(one) }))
    .toSorted((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  const [first] = inOrder;
  if (!first) {
    return 0;
  }
  const counted = inOrder.findLast((one) => one.kind === "counted");
  // The first straws are written in the day the tank is filled, and often after the morning's cow was given one of them: what
  // was given that day came out of them.
  const from = counted ? counted.at : startOfFarmDay(first.movedOn).getTime();
  let left = counted ? counted.straws : 0;
  for (const one of inOrder) {
    if (one === counted || one.at < from) {
      continue;
    }
    left += one.kind === "bought" ? one.straws : 0 - one.straws;
  }
  return left - givenAt.filter((at) => at.getTime() >= from).length;
};

/** One cow's breeding, as each straw's results are read from it. */
export interface CowServed {
  id: string;
  services: readonly {
    id: string;
    animalId: string;
    servedAt: Date;
    strawKey: string | null;
  }[];
  checks: readonly {
    id: string;
    serviceId: string;
    result: PregnancyCheckResult;
    checkedAt: Date;
  }[];
  calvings: readonly {
    calvedAt: Date;
    serviceId: string | null;
    lactationNumber: number | null;
  }[];
}

/** What came of one Semen: how many Attempts were begun with it, how many are answered, and how many of those took. */
export interface SemenResults {
  attempts: number;
  answered: number;
  took: number;
}

/** What came of each Semen, by its key: an Attempt is the first straw's, however many were given in that heat. */
export const semenResults = (
  herd: readonly CowServed[]
): Map<string, SemenResults> => {
  const all = new Map<string, SemenResults>();
  for (const cow of herd) {
    const services = [...cow.services];
    const took = attemptsThatTook({
      services,
      checks: [...cow.checks],
      calvings: [...cow.calvings],
    });
    const failed = new Set(
      attemptsThatFailed(services, [...cow.checks]).map((one) => one.id)
    );
    for (const attempt of attemptsThatBegin(services)) {
      if (attempt.strawKey === null) {
        continue;
      }
      const its = all.get(attempt.strawKey) ?? {
        attempts: 0,
        answered: 0,
        took: 0,
      };
      const didTake = took.has(attempt.id);
      all.set(attempt.strawKey, {
        attempts: its.attempts + 1,
        answered: its.answered + Number(didTake || failed.has(attempt.id)),
        took: its.took + Number(didTake),
      });
    }
  }
  return all;
};
