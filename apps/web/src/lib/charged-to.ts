import type { Answer } from "@/lib/correcting";

// Whose animals of a Side a Herd Cost is charged to (the Owner, 2026-12-12; ADR 0051), as a sheet's choice keeps it and
// as the farm takes it.

/** Every owner's animals on the Side, as a Herd Cost always was: the choice nothing is said for. */
export const EVERY_OWNER = "";
/** The Farm's own animals alone. */
export const FARMS_OWN = "farm";

/** Whose animals a Herd Cost is charged to, as the sheet keeps it: every owner's, the Farm's own, or a Venture's id. */
export type ChargedToChoice = string;

/** Whose animals alone, as the server takes it: nothing for every owner's. */
export const chargedToSent = (
  choice: ChargedToChoice
): { ventureId: string | null } | undefined => {
  if (choice === EVERY_OWNER) {
    return undefined;
  }
  return { ventureId: choice === FARMS_OWN ? null : choice };
};

/** What the sheet shows for whose animals a Herd Cost is charged to, as the farm says it. */
export const chargedToShown = (
  held: { ventureId: string | null } | null
): ChargedToChoice => {
  if (held === null) {
    return EVERY_OWNER;
  }
  return held.ventureId ?? FARMS_OWN;
};

/** Whose animals a Herd Cost is charged to, put right: every owner's is sent as nothing. */
export const chargedToAnswer = (
  held: { ventureId: string | null } | null
): Answer<
  { ventureId: string | null } | null,
  { ventureId: string | null } | null
> => {
  const shows = chargedToShown(held);
  return {
    holds: held,
    shows,
    sends: (typed) => chargedToSent(typed) ?? null,
    same: (typed) => typed === shows,
    couldBeSent: () => true,
  };
};
