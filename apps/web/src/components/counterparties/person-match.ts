import { nameAsCompared } from "@OpenFarm/domain";

/** A person as the picker reads him: who, where, how to reach him, and how often the farm dealt with him. */
export interface Pickable extends Searchable {
  id: string;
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

/** Who can be searched for: a name, and where he is and his phone where the farm has them. */
export interface Searchable {
  name: string;
  address: string | null;
  phone: string | null;
  /** His other numbers, where the list says them. */
  otherPhones?: readonly string[];
}

/**
 * Whether he is who was typed: his name or place has it in it, however it was spaced or capitalised, or his phone has
 * its digits — four at least, so two digits do not find half the book. Nothing typed finds everybody.
 */
export const matchesTyped = (one: Searchable, typed: string): boolean => {
  const words = nameAsCompared(typed);
  const digits = digitsOf(typed);
  return (
    words === "" ||
    nameAsCompared(one.name).includes(words) ||
    nameAsCompared(one.address ?? "").includes(words) ||
    (digits.length >= 4 &&
      [one.phone ?? "", ...(one.otherPhones ?? [])].some((number) =>
        digitsOf(number).includes(digits)
      ))
  );
};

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
): P[] =>
  people
    .filter((one) => matchesTyped(one, typed))
    .toSorted(
      (a, b) => oftenAs(b, as) - oftenAs(a, as) || a.name.localeCompare(b.name)
    )
    .slice(0, SHOWN);
