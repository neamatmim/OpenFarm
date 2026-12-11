import type { Costs } from "./costs";
import { startOfFarmDay } from "./farm-clock";
import { groupedBy } from "./grouped-by";
import type { Side } from "./lifecycle";

/**
 * Every kind of charge an Animal carries, as the costing shares them out: what she ate, the doses she was given, her
 * part of the Vet's fees for visits that named her, the Market toll the livestock market took on her, her part of the Buying Trip that
 * brought her and the Selling Trips that took her, the broker's fee and the hands hired on her own Sale, and her part of the Herd Costs. The one list of them: a sum names
 * which of these it counts, and a new kind is added here once.
 */
export const CHARGE_KINDS = [
  "feed",
  "dose",
  "vet",
  "market_toll",
  "buying_trip",
  "selling_trip",
  "sale_broker",
  "sale_labor",
  "herd",
] as const;
export type ChargeKind = (typeof CHARGE_KINDS)[number];

/** One charge to one Animal: what kind, when, on which Side, what it came to, and what it came from. */
export interface Charge {
  kind: ChargeKind;
  animalId: string;
  side: Side;
  at: Date;
  /** Nought for a dose of something the farm had not bought by then, which is shown, never charged. */
  amount: number;
  /** What it came from — the Feed Item, the medicine, the livestock market's Intake, the outing, the Category of a Herd Cost — so a
   *  sum can be read back as what it was made of. */
  fromId: string;
  /** Home-grown fodder with no price: how much of it there was. Nought for anything but feed. */
  unpricedKg: number;
  /** False where the sum is short by it: feed with no price, or a dose of a product never bought. */
  priced: boolean;
  /** The days it is for, where it is for a stretch of them — her part of a month's Herd Cost — rather than a moment. */
  over?: { from: Date; until: Date };
}

/**
 * The charges each sum counts, as CONTEXT.md defines it.
 *
 * - Everything: a **Settlement**, **Return on Cost** and **Margin** ask what an Animal cost whichever purse paid.
 * - What the Farm is owed: a **Reimbursement** is only what the Farm paid for the whole herd — not the Market toll or a
 *   Buying Trip, which came out of the Venture's own Buying Float, but the Selling Trips and the brokers at its Sales
 *   the Farm paid for later.
 * - Her keep: **Cost of Gain** now, and a dairy cow's milk against her keep, ask what keeping her costs, not what
 *   moving her did.
 */
export const EVERY_CHARGE: ReadonlySet<ChargeKind> = new Set(CHARGE_KINDS);
export const WHAT_THE_FARM_IS_OWED: ReadonlySet<ChargeKind> = new Set([
  "feed",
  "dose",
  "vet",
  "herd",
  "selling_trip",
  "sale_broker",
  "sale_labor",
]);
export const HER_KEEP: ReadonlySet<ChargeKind> = new Set([
  "feed",
  "dose",
  "vet",
  "herd",
]);

/** The charges of each farm's costing by Animal, sorted out the first time one Animal's are asked for. */
const sortedByAnimal = new WeakMap<
  readonly Charge[],
  Map<string, readonly Charge[]>
>();

/**
 * One Animal's charges out of a whole farm's, in their order. A report asks this of every Animal in turn, and a farm a year on
 * has hundreds of thousands of charges: reading all of them for each took the month's report six seconds, and the server with
 * it. The charges asked of are never added to afterwards.
 */
export const chargesTo = (
  charges: readonly Charge[],
  animalId: string
): readonly Charge[] => {
  let sorted = sortedByAnimal.get(charges);
  if (!sorted) {
    sorted = groupedBy(charges, (one) => one.animalId);
    sortedByAnimal.set(charges, sorted);
  }
  return sorted.get(animalId) ?? [];
};

/** The next moment there is after another: how long after she came an Internal Sale on the day she came hands her on. */
const THE_NEXT_MOMENT_MS = 1;

/**
 * The moment an Internal Sale hands her to her new owner (CONTEXT.md, Internal Sale): the start of the day she was sold
 * on — but never before she came to the Fattening side. Sold the day she came off the lorry, or the day she crossed,
 * she was her first owner's when she came, with her Intake's charges, and is the new owner's from the moment after.
 * The one rule whose she was, where each Holding begins and ends, and what she cost her owner are all read from.
 */
export const handedOverAt = (
  soldOn: string,
  came: Date | null | undefined
): Date => {
  const dayBegan = startOfFarmDay(soldOn);
  return came && dayBegan <= came
    ? new Date(came.getTime() + THE_NEXT_MOMENT_MS)
    : dayBegan;
};

/** Whose an Animal was at a moment: a Venture's id, or `null` for the Farm's own. */
export type OwnedThenBy = (animalId: string, at: Date) => string | null;

/**
 * One Animal's time with one owner on one Side (CONTEXT.md, Holding): from the moment that owner took her on until
 * she left them, or `null` while she is still theirs.
 */
export interface Holding {
  animalId: string;
  owner: string | null;
  side: Side;
  from: Date;
  until: Date | null;
  /** Whether it ended in an Internal Sale away on a moment the next owner's Holding begins on, so a charge stamped on
   *  it is theirs and not this one's — even where the next owner is this one again, bought back the same day, and who
   *  owned her then cannot tell the two apart. Not for a Holding that is only the moment she came: the next owner's
   *  time begins just after that. */
  handedOver?: boolean;
}

/** A farm's charges by whose the Animal was that day, for as long as one reading of who owned what is asked with. */
const ownersSorted = new WeakMap<
  OwnedThenBy,
  WeakMap<readonly Charge[], Map<string | null, Charge[]>>
>();

/** Every charge under its owner that day, in their order: whose an Animal was is asked of each once, and not again for every
 *  Venture a page lists. */
const sortedByOwner = (
  charges: readonly Charge[],
  ownedThenBy: OwnedThenBy
): Map<string | null, Charge[]> => {
  const known = ownersSorted.get(ownedThenBy) ?? new WeakMap();
  ownersSorted.set(ownedThenBy, known);
  const before = known.get(charges);
  if (before) {
    return before;
  }
  const sorted = new Map<string | null, Charge[]>();
  for (const one of charges) {
    const owner = ownedThenBy(one.animalId, one.at);
    const theirs = sorted.get(owner);
    if (theirs) {
      theirs.push(one);
    } else {
      sorted.set(owner, [one]);
    }
  }
  known.set(charges, sorted);
  return sorted;
};

/**
 * What one owner's Animals were charged: every charge of the kinds asked for to an Animal that was that owner's on
 * the day it was charged. What a Venture's Settlement and Reimbursement are made of, and the Farm's own reports.
 */
export const chargesOfOwner = (
  charges: readonly Charge[],
  owner: string | null,
  ownedThenBy: OwnedThenBy,
  kinds: ReadonlySet<ChargeKind> = EVERY_CHARGE
): Charge[] =>
  sortedByOwner(charges, ownedThenBy)
    .get(owner)
    ?.filter((one) => kinds.has(one.kind)) ?? [];

/** Whether a moment is inside a Holding's end: up to and on the moment she left, but short of it where she was handed
 *  over, the next Holding beginning there. */
const beforeItsEnd = (
  at: number,
  until: number | null,
  handedOver: boolean
): boolean => {
  if (until === null) {
    return true;
  }
  return handedOver ? at < until : at <= until;
};

/**
 * What one Holding was charged: her charges of the kinds asked for, on its Side, dated from the moment its owner took
 * her on to the moment she left them, and hers that day. The last of those settles a charge on the very moment she
 * changed hands, which both Holdings' dates would otherwise take in; where the hands are the same — the Farm's, sold
 * to a Venture and bought back the same day — a Holding handed over stops short of that moment, and the one that
 * begins on it takes the charge.
 */
export const chargesInHolding = (
  charges: readonly Charge[],
  holding: Holding,
  ownedThenBy: OwnedThenBy,
  kinds: ReadonlySet<ChargeKind> = EVERY_CHARGE
): Charge[] => {
  // As numbers: a year's charges to every Animal the farm has had are read here, and two Dates are slow to set against each
  // other.
  const from = holding.from.getTime();
  const until = holding.until?.getTime() ?? null;
  return chargesTo(charges, holding.animalId).filter((one) => {
    const at = one.at.getTime();
    return (
      kinds.has(one.kind) &&
      one.side === holding.side &&
      at >= from &&
      beforeItsEnd(at, until, holding.handedOver ?? false) &&
      ownedThenBy(one.animalId, one.at) === holding.owner
    );
  });
};

/** What some charges came to, by kind, unrounded: the sum every figure of an Animal's cost is read from. */
export const costsOf = (charges: readonly Charge[]): Costs => {
  const amountOf = (...kinds: ChargeKind[]) =>
    charges
      .filter((one) => kinds.includes(one.kind))
      .reduce((sum, one) => sum + one.amount, 0);
  return {
    feedMoney: amountOf("feed"),
    unpricedKg: charges.reduce((sum, one) => sum + one.unpricedKg, 0),
    medicineMoney: amountOf("dose"),
    uncostedDoses: charges.filter((one) => one.kind === "dose" && !one.priced)
      .length,
    vetMoney: amountOf("vet"),
    marketTollMoney: amountOf("market_toll"),
    // A broker is a cost of the outing, bought or sold: the Buying Trip's broker is in it already.
    tripMoney: amountOf(
      "buying_trip",
      "selling_trip",
      "sale_broker",
      "sale_labor"
    ),
    herdMoney: amountOf("herd"),
  };
};

/** What happened to one Animal that could end a Holding: her Sale, every Internal Sale of her, her crossing from the
 *  Dairy side, her death, her being written off as Lost. */
export interface WhatHappened {
  sale: { soldAt: Date; priceMoney: number } | null;
  /** Every Internal Sale of her, in the order they were saved. */
  internalSales: readonly {
    id: string;
    fromVentureId: string | null;
    priceMoney: number;
    /** When it was saved: which of two came first. */
    createdAt: Date;
    /** When she changed hands: the start of the day written on the sale. */
    on: Date;
  }[];
  /** Her crossing to the Fattening side, and the price the Owner put on it — or none yet. */
  crossing: { on: Date; priceMoney: number | null } | null;
  died: Date | null;
  /** Whether that death was a cull: the farm put her down, which is said as what it was. */
  culled?: boolean;
  /** When she was written off as Lost: gone, and nothing came back for her, as for a death — unless she was a
   *  Venture's, which the Farm made good. */
  lost: Date | null;
  /** What the Farm paid which Venture to make her good, where she was a Venture's and was lost; left out otherwise. */
  madeGood?: { ventureId: string; amountMoney: number } | null;
}

/** How a Holding ended: when, and what came back — nothing for a death or a loss, and not yet known for a crossing not
 *  priced. */
export interface Left {
  how: "sold" | "sold_to_venture" | "crossed" | "died" | "culled" | "lost";
  on: Date;
  backMoney: number | null;
}

/**
 * How one Holding ended, or `null` while she is still its owner's (CONTEXT.md, Holding): her crossing off the Dairy
 * side, an Internal Sale away from this owner after she came to it, her Sale while she was theirs, her death, or her
 * being written off as Lost. One
 * rule for the Farm's Seasons, a Venture's cattle and a dairy Animal's whole stay.
 */
export const howSheLeft = (
  holding: {
    animalId: string;
    owner: string | null;
    side: Side;
    from: Date;
    /** The Internal Sale that brought her to this owner, if one did: only a later one takes her away again, however
     *  close in time — sold to a Venture and bought back in one sitting is two Holdings, not one. */
    cameBy?: string | null;
  },
  her: WhatHappened,
  ownedThenBy: OwnedThenBy
): Left | null => {
  if (holding.side === "dairy" && her.crossing) {
    return {
      how: "crossed",
      on: her.crossing.on,
      backMoney: her.crossing.priceMoney,
    };
  }
  const cameAt = holding.cameBy
    ? her.internalSales.findIndex((one) => one.id === holding.cameBy)
    : -1;
  const soldOn = her.internalSales.find(
    (one, index) =>
      one.fromVentureId === holding.owner &&
      (holding.cameBy ? index > cameAt : one.createdAt >= holding.from)
  );
  if (soldOn) {
    return {
      how: "sold_to_venture",
      // The start of the day she was sold on, though never before this owner took her on, for one bought and sold
      // on in the same day.
      on: soldOn.on > holding.from ? soldOn.on : holding.from,
      backMoney: soldOn.priceMoney,
    };
  }
  if (
    her.sale &&
    ownedThenBy(holding.animalId, her.sale.soldAt) === holding.owner
  ) {
    return { how: "sold", on: her.sale.soldAt, backMoney: her.sale.priceMoney };
  }
  if (her.died) {
    return { how: her.culled ? "culled" : "died", on: her.died, backMoney: 0 };
  }
  if (!her.lost) {
    return null;
  }
  // Made good to the Venture that lost her, and to it alone: the Farm, that paid it, got nothing back for her.
  const madeGoodHere =
    her.madeGood && her.madeGood.ventureId === holding.owner
      ? her.madeGood.amountMoney
      : 0;
  return { how: "lost", on: her.lost, backMoney: madeGoodHere };
};
