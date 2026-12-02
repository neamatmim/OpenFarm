import { nameAsCompared } from "@OpenFarm/domain";

/** A person as the picker reads him: who, where, how to reach him, and how often the farm dealt with him. */
export interface Pickable {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  /** Animals bought from him. */
  sold: number;
  /** Animals and milk sold to him. */
  bought: number;
  /** Feed and medicine bought from him. */
  supplies: number;
}

/** Which side of the farm he is chosen for, which says whom the farm deals with most. */
export type DealtAs = "seller" | "buyer" | "supplier";

/** How often the farm has dealt with him on that side. */
export const oftenAs = (one: Pickable, as: DealtAs): number => {
  if (as === "seller") {
    return one.sold;
  }
  return as === "buyer" ? one.bought : one.supplies;
};

/** Digits alone, Bangla ones read as the digits they are: how a phone is searched, however it was typed. */
const digitsOf = (text: string): string =>
  [...text]
    .map((letter) => {
      const bangla = "০১২৩৪৫৬৭৮৯".indexOf(letter);
      return bangla === -1 ? letter : String(bangla);
    })
    .join("")
    .replaceAll(/\D/gu, "");

/** How many a picker shows at once: a list to choose from, not the whole book. */
const SHOWN = 8;

/**
 * The people a picker offers for what is typed (the Owner, 2026-12-02): those whose name or place has it in it, however
 * it was spaced or capitalised, or whose phone has its digits — the ones the farm deals with most first, as a seller
 * for an Intake, a buyer for a Sale or a Dispatch, or a supplier for medicine. With nothing typed, the most dealt with.
 */
export const peopleMatching = <P extends Pickable>(
  people: readonly P[],
  typed: string,
  as: DealtAs
): P[] => {
  const words = nameAsCompared(typed);
  const digits = digitsOf(typed);
  return people
    .filter(
      (one) =>
        words === "" ||
        nameAsCompared(one.name).includes(words) ||
        nameAsCompared(one.address ?? "").includes(words) ||
        (digits.length >= 4 && digitsOf(one.phone ?? "").includes(digits))
    )
    .toSorted(
      (a, b) => oftenAs(b, as) - oftenAs(a, as) || a.name.localeCompare(b.name)
    )
    .slice(0, SHOWN);
};
