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
  /** Other money written by hand to or from him, where the list says it. */
  money?: number;
}

/** Which side of the farm he is chosen for, which says whom the farm deals with most: money written by hand too. */
export type DealtAs = "seller" | "buyer" | "supplier" | "money";

/** How often the farm has dealt with him on that side. */
export const oftenAs = (one: Pickable, as: DealtAs): number => {
  if (as === "seller") {
    return one.sold;
  }
  if (as === "money") {
    return one.money ?? 0;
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

/** Some people counted before everybody, by id: money written with them under the Category chosen. */
export type CountedFirst = ReadonlyMap<string, number>;

/** How many a picker shows at once: a list to choose from, not the whole book. */
const SHOWN = 8;

/**
 * The people a picker offers for what is typed (the Owner, 2026-12-02): those whose name or place has it in it, however
 * it was spaced or capitalised, or whose phone has its digits — the ones the farm deals with most first, as a seller
 * for an Intake, a buyer for a Sale or a Dispatch, a supplier for medicine, or anybody money was written with. With
 * nothing typed, the most dealt with. Where `first` counts some of them — money under the Category chosen — those come
 * before everybody, the most counted first.
 */
export const peopleMatching = <P extends Pickable>(
  people: readonly P[],
  typed: string,
  as: DealtAs,
  first: CountedFirst = new Map()
): P[] =>
  people
    .filter((one) => matchesTyped(one, typed))
    .toSorted(
      (a, b) =>
        (first.get(b.id) ?? 0) - (first.get(a.id) ?? 0) ||
        oftenAs(b, as) - oftenAs(a, as) ||
        a.name.localeCompare(b.name)
    )
    .slice(0, SHOWN);
