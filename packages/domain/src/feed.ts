import { farmDayOf, farmDaysApart, startOfFarmDay } from "./farm-clock";
import type { FeedUnit } from "./feed-units";
import { MAUND_KG } from "./feed-units";

/**
 * What a Pen is fed, and how much of it one session calls for.
 *
 * The farm states a Ration the way a farmer states it — so many kilos of each Feed Item per
 * animal per day — and the number that reaches the person with the bucket is worked out from
 * the herd standing in that Pen at that moment. Nobody types a figure the farm already knows,
 * and a Pen that gains three animals is fed for three more without anybody remembering to
 * change anything.
 */

/** Feed is weighed on a barn scale; a hundred grams is as fine as the answer can honestly be. */
export const KG_DECIMALS = 1;
const KG_SCALE = 10 ** KG_DECIMALS;

/** Kilos as the record keeps them — the one rounding, shared by the arithmetic and the
 *  column, so the two cannot drift apart. */
export const roundKg = (value: number): number =>
  // Nothing left is nought, and never "-0": a store emptied by tenths ends a hair under it.
  Math.round(value * KG_SCALE) / KG_SCALE + 0;

/** Under a kilo, feed is weighed on a small scale: ten grams is as fine as salt and minerals are measured. */
const SMALL_SCALE_KG = 1;
const SMALL_SCALE = 100;

/**
 * A quantity of feed as the farm weighs it: a kilo or more on the barn scale, to the nearest 100 g; less than that on a
 * small scale, to the nearest 10 g. And a need is never rounded away: thirty grams of salt for two bulls is thirty
 * grams, not the nothing a barn scale would read, and a feeder told nothing gives nothing.
 */
export const roundFeedKg = (value: number): number => {
  if (value >= SMALL_SCALE_KG) {
    return roundKg(value);
  }
  const grams = Math.round(value * SMALL_SCALE) / SMALL_SCALE;
  return value > 0 && grams === 0 ? 1 / SMALL_SCALE : grams;
};

/** How much of a Feed Item a feeding calls for, as it can be given: weighed for kilos and liters, counted for
 *  bundles — and never rounded from something to nothing. */
export const roundFeedTarget = (value: number, unit: FeedUnit): number => {
  if (unit !== "bundle") {
    return roundFeedKg(value);
  }
  const whole = Math.round(value);
  return value > 0 && whole === 0 ? 1 : whole;
};

/** The most one animal can sensibly be given of one Item in a day. */
export const MAX_KG_PER_ANIMAL_PER_DAY = 100;

/** The most of one Item a day for every hundred kilos an animal weighs — a fattening bull eats about three. */
export const MAX_KG_PER_100KG_PER_DAY = 20;

/** How many kilos of body weight a line by weight is stated for. */
const PER_WEIGHT_KG = 100;

/**
 * One line of a Ration: so much of a Feed Item for each animal a day, or so much for every hundred kilos of body weight
 * a day. Each line says which: salt and minerals go by the head, while grass, straw and concentrate grow with the
 * animals. A line written before a Ration could go by weight is by the head.
 */
export type RationLine =
  | {
      feedItemId: string;
      kgPerAnimalPerDay: number;
      kgPer100KgPerDay?: undefined;
    }
  | {
      feedItemId: string;
      kgPer100KgPerDay: number;
      kgPerAnimalPerDay?: undefined;
    };

/** A line that grows with the animals' weight. */
export const isByWeight = (
  line: RationLine
): line is Extract<RationLine, { kgPer100KgPerDay: number }> =>
  line.kgPer100KgPerDay !== undefined;

/** One Feed Item's share of one session, for the animals actually standing in the Pen. */
export const perSessionKg = (
  kgPerAnimalPerDay: number,
  animals: number,
  sessionsPerDay: number
): number => {
  if (sessionsPerDay < 1) {
    throw new Error("A ration is fed at least once a day");
  }
  return roundFeedKg((kgPerAnimalPerDay * animals) / sessionsPerDay);
};

/** One animal as feeding weighs her: her latest Weigh-in, or what she weighed at her Intake, and when. */
export interface WeighedAnimal {
  weightKg: number | null;
  weighedAt: Date | null;
}

/**
 * What a Pen weighs, as a Ration by weight is fed on: every animal's latest weight, and an animal nobody has weighed
 * counted at the average of those who have been — so one calf born last night does not stop the Pen being fed.
 * Nothing when nobody in the Pen was ever weighed: a figure made up for the whole Pen is not a weight.
 *
 * As weighed, never projected: the oldest weight used is said beside it, so a Pen fed on last month's scale reading
 * shows it, and weighing it again is the remedy.
 */
export const herdWeightOf = (
  animals: readonly WeighedAnimal[]
): {
  weightKg: number | null;
  weighed: number;
  unweighed: number;
  oldestWeighedAt: Date | null;
} => {
  const known = animals.flatMap((one) =>
    one.weightKg !== null && one.weightKg > 0
      ? [{ weightKg: one.weightKg, weighedAt: one.weighedAt }]
      : []
  );
  const unweighed = animals.length - known.length;
  if (known.length === 0) {
    return { weightKg: null, weighed: 0, unweighed, oldestWeighedAt: null };
  }
  let total = 0;
  let oldest: Date | null = null;
  for (const one of known) {
    total += one.weightKg;
    if (one.weighedAt && (!oldest || one.weighedAt < oldest)) {
      oldest = one.weighedAt;
    }
  }
  return {
    weightKg: roundKg(total + (total / known.length) * unweighed),
    weighed: known.length,
    unweighed,
    oldestWeighedAt: oldest,
  };
};

/**
 * One Feed Item's share of one session: by the head for the animals standing there, or by weight for what the Pen
 * weighs. Nothing for a line by weight in a Pen nobody has weighed — the screen says to weigh it, rather than a zero
 * that reads as "give none".
 */
export const sessionKgOf = (
  line: RationLine,
  herd: { animals: number; weightKg: number | null },
  sessionsPerDay: number,
  /** What the Feed Item is counted in: a bundle is given whole. */
  unit: FeedUnit = "kg"
): number | null => {
  if (sessionsPerDay < 1) {
    throw new Error("A ration is fed at least once a day");
  }
  if (!isByWeight(line)) {
    return roundFeedTarget(
      (line.kgPerAnimalPerDay * herd.animals) / sessionsPerDay,
      unit
    );
  }
  if (herd.weightKg === null) {
    return null;
  }
  return roundFeedTarget(
    (line.kgPer100KgPerDay * herd.weightKg) / PER_WEIGHT_KG / sessionsPerDay,
    unit
  );
};

/**
 * The weights a Ration is written for — a grower's 150 to 250 kg, a finisher's from 250 — so a bull the scale says has
 * grown out of it, or one too small for the bulls he is penned with, is pointed out to be moved. From is where it
 * starts and To where the next one takes over: a bull of exactly 250 kg belongs to the finisher. Either end may be
 * open: a starter has no From, a last finisher no To.
 */
export interface WeightBand {
  fromKg: number | null;
  toKg: number | null;
}

/** Where a weight stands against a Ration's band: in it, grown past it, or not yet up to it. */
export type BandStanding = "fits" | "outgrown" | "too_light";

export const bandStanding = (
  weightKg: number,
  { fromKg, toKg }: WeightBand
): BandStanding => {
  if (toKg !== null && weightKg >= toKg) {
    return "outgrown";
  }
  if (fromKg !== null && weightKg < fromKg) {
    return "too_light";
  }
  return "fits";
};

/** A band that says nothing is no band; one whose From is not below its To fits nobody. */
export const findBandProblems = ({ fromKg, toKg }: WeightBand): string[] => {
  const problems: string[] = [];
  for (const [field, value] of [
    ["fromKg", fromKg],
    ["toKg", toKg],
  ] as const) {
    if (value !== null && !(Number.isFinite(value) && value > 0)) {
      problems.push(`band.${field}: a weight above nothing`);
    }
  }
  if (fromKg !== null && toKg !== null && fromKg >= toKg) {
    problems.push("band: From must be below To");
  }
  return problems;
};

/** What a line calls for in a day, and the most it may: by the head or by weight, whichever it is. */
const dailyOf = (line: RationLine) =>
  isByWeight(line)
    ? {
        amount: line.kgPer100KgPerDay,
        most: MAX_KG_PER_100KG_PER_DAY,
        field: "kgPer100KgPerDay",
        per: "per 100 kg of body weight",
      }
    : {
        amount: line.kgPerAnimalPerDay,
        most: MAX_KG_PER_ANIMAL_PER_DAY,
        field: "kgPerAnimalPerDay",
        per: "an animal",
      };

/** What is wrong with a Ration, in the Manager's terms rather than the parser's. */
export const findRationProblems = (ration: {
  items: RationLine[];
}): string[] => {
  const problems: string[] = [];
  if (ration.items.length === 0) {
    problems.push("items: a ration needs something in it");
  }
  const seen = new Set<string>();
  for (const [index, line] of ration.items.entries()) {
    if (seen.has(line.feedItemId)) {
      problems.push(`items[${index}]: that feed is already in this ration`);
    }
    seen.add(line.feedItemId);
    const { amount, most, field, per } = dailyOf(line);
    if (!Number.isFinite(amount) || amount <= 0 || amount > most) {
      problems.push(
        `items[${index}].${field}: between nothing and ${most} kg a day ${per}`
      );
    }
  }
  return problems;
};

/** What a Step that feeds a Pen says went out, per Feed Item. */
export interface FeedingEntryLine {
  feedItemId: string;
  givenKg: number;
  leftoverKg?: number;
}

export interface FeedingLine {
  feedItemId: string;
  targetKg: number;
  givenKg: number;
  /** What was left of this Feeding — found in the trough at the next feed, and written there. */
  leftoverKg: number;
  /** What was found in the trough when this feed went in: the feeding before's Leftover, as this entry said it.
   *  Missing from a Feeding written before the Leftover was the last feed's (2026-10-06), whose `leftoverKg` is what
   *  its own entry said. */
  foundKg?: number;
}

/**
 * How far under its Feeding Target a session came: the Feed Item that fell shortest.
 *
 * Item by item rather than in total, because a Feed Item is measured in its own unit — straw
 * in bales, molasses in liters — and a total that adds bales to liters is arithmetic that
 * means nothing. It is also the answer the farm wants: a Pen that got its silage and none of
 * its concentrate has a problem, and a total would average it away.
 *
 * Leftover counts against what was eaten, not against what was given: the trough is the
 * measure of the meal.
 */
export const shortfallPercent = (lines: FeedingLine[]): number => {
  let worst = 0;
  for (const line of lines) {
    if (line.targetKg <= 0) {
      continue;
    }
    const eaten = Math.max(line.givenKg - line.leftoverKg, 0);
    const short = Math.round(((line.targetKg - eaten) / line.targetKg) * 100);
    worst = Math.max(worst, short);
  }
  return Math.max(worst, 0);
};

/** Was this session short enough to be worth saying out loud? */
export const isShortFed = (lines: FeedingLine[], tolerancePercent: number) =>
  shortfallPercent(lines) > tolerancePercent;

/** More than this share of what a Pen was given of one Feed Item, left in the trough, is feed the farm paid for and
 *  the animals did not want: the Ration gives them more of it than they eat. */
export const WASTING_LEFTOVER_PERCENT = 10;

/** Fewer sessions than this — three days fed twice — say nothing about a Pen's appetite either way. */
export const SESSIONS_TO_JUDGE = 6;

/**
 * Where a Pen's Leftovers of one Feed Item stand over a period.
 *
 * - `wasting`: more than the farm's share of it left behind — give them less of it.
 * - `all_eaten`: the Pen's whole trough never left with a scrap, of anything, at any session — they may want more
 *   than they are given, or nobody is writing the Leftovers down. Either is worth a look; neither is waste. Asked of the
 *   trough rather than the item: a few grams of minerals mixed into the concentrate are never left on their own, and a
 *   Pen that clears them and leaves its napier is a Pen fed enough.
 * - `fine`: a little left now and then, which is what a Pen fed enough looks like.
 * - `too_few`: not fed often enough in the period to say.
 */
export type LeftoverStanding = "wasting" | "all_eaten" | "fine" | "too_few";

/** One Pen's feeding of one Feed Item over a period, added up. */
export interface LeftoverTally {
  givenKg: number;
  leftoverKg: number;
  /** The sessions it was fed at, and how many of them left any behind. */
  sessions: number;
  sessionsWithLeftover: number;
}

/** What share of what was given came back, as a whole percent: nothing given, nothing wasted. */
export const leftoverPercent = ({
  givenKg,
  leftoverKg,
}: Pick<LeftoverTally, "givenKg" | "leftoverKg">): number =>
  givenKg > 0 ? Math.round((leftoverKg / givenKg) * 100) : 0;

export const leftoverStanding = (
  tally: LeftoverTally,
  /** Whether the Pen left anything of any Feed Item at any session in the period. */
  { penLeftAnything }: { penLeftAnything: boolean }
): LeftoverStanding => {
  if (tally.sessions < SESSIONS_TO_JUDGE) {
    return "too_few";
  }
  if (leftoverPercent(tally) > WASTING_LEFTOVER_PERCENT) {
    return "wasting";
  }
  return penLeftAnything ? "fine" : "all_eaten";
};

/** Kilograms as maunds, to the kilo's own precision: what the trader's slip will say. */
export const maundsOf = (kg: number): number => roundKg(kg / MAUND_KG);

const MINOR_UNITS_IN_ONE = 100;
const roundMoney = (value: number): number =>
  Math.round(value * MINOR_UNITS_IN_ONE) / MINOR_UNITS_IN_ONE;

/** Something that moved feed in or out of the store, as the store's price is worked out from it. */
export type StockMovement =
  | {
      kind: "in";
      at: Date;
      quantity: number;
      /** What the lot cost; null for a Harvest from the farm's own fields. */
      priceMoney: number | null;
      /** The delivery it was, and what its bag says, for reading what is left of each. */
      lot?: { id: string; lotNumber: string | null; expiresOn: string | null };
    }
  | {
      kind: "out";
      at: Date;
      quantity: number;
      /** The Feed Making it was taken out for, where it was made into another feed rather than fed: it leaves the
       *  store all the same, but no Pen ate it, so it is not how fast the feed is fed. */
      into?: string;
      /** Gone from the store and eaten by nobody: sent back to the supplier it came from, or sold (ADR 0043). */
      gone?: "sent_back" | "sold";
    }
  /** A Stock Count: what was really there. It wins over whatever the store was thought to hold. The Step it was
   *  recorded in, where it is known, so a count being recorded again can be left out of what it is compared against. */
  | { kind: "count"; at: Date; counted: number; completionId?: string };

/** Where a movement sorts among others at the same instant: what came in, then what went out, then
 *  the count that says what was left. */
const MOVEMENT_ORDER: Record<StockMovement["kind"], number> = {
  in: 0,
  out: 1,
  count: 2,
};

/** The order a store's movements happened in: by the moment, and at the same moment feed that came in before the
 *  Feedings that took from it, and the count last. */
export const inStoreOrder = (a: StockMovement, b: StockMovement): number =>
  a.at.getTime() - b.at.getTime() ||
  MOVEMENT_ORDER[a.kind] - MOVEMENT_ORDER[b.kind];

/** A store part way through being replayed: how much is in it, what that is worth, and what a unit of it costs. */
export interface StoreState {
  onHand: number;
  value: number;
  price: number | null;
}

/** A store before anything moved in it. */
export const emptyStore = (): StoreState => ({
  onHand: 0,
  value: 0,
  price: null,
});

/** One movement taken into a store being replayed, in place: the one rule every reading of the store's price uses. */
export const stepStore = (state: StoreState, one: StockMovement): void => {
  if (one.kind === "count") {
    // The count is what is there. What it cost a unit does not change because somebody counted:
    // the store is worth what was counted, at the price it already had.
    state.onHand = one.counted;
    state.value = state.price === null ? 0 : one.counted * state.price;
  } else if (one.kind === "out") {
    const unitPrice = state.price ?? 0;
    state.onHand -= one.quantity;
    state.value =
      state.onHand > 0
        ? Math.max(0, state.value - unitPrice * one.quantity)
        : 0;
  } else {
    const cost = one.priceMoney ?? 0;
    // A store at or below nothing starts again from what came in: there is nothing left to average the
    // new lot with, and what the pens already ate of it before it was written down was charged when
    // they ate it — so only the part still standing carries its share of the cost.
    if (state.onHand <= 0) {
      const standing = Math.max(0, one.quantity + state.onHand);
      state.onHand += one.quantity;
      state.value = one.quantity > 0 ? (cost * standing) / one.quantity : 0;
    } else {
      state.onHand += one.quantity;
      state.value += cost;
    }
    if (one.priceMoney !== null || state.price !== null) {
      state.price = state.onHand > 0 ? state.value / state.onHand : state.price;
    }
  }
};

/** The store replayed, one movement at a time, in the order things happened. */
const replayStore = (
  movements: readonly StockMovement[],
  afterEach?: (at: Date, price: number | null) => void
): StoreState => {
  const state = emptyStore();
  for (const one of movements.toSorted(inStoreOrder)) {
    stepStore(state, one);
    afterEach?.(one.at, state.price);
  }
  return state;
};

/**
 * The least the store held from a moment on — at that moment, and after every movement since — as it is booked. What
 * a Feed Making may take without the store going below nothing at any time after it, a Feeding later the same week
 * included.
 */
export const leastOnHandFrom = (
  movements: readonly StockMovement[],
  from: Date
): number => {
  const state = emptyStore();
  let least = Number.POSITIVE_INFINITY;
  let reached = false;
  for (const one of movements.toSorted(inStoreOrder)) {
    if (!reached && one.at > from) {
      reached = true;
      least = state.onHand;
    }
    stepStore(state, one);
    if (reached) {
      least = Math.min(least, state.onHand);
    }
  }
  return roundKg(reached ? least : state.onHand);
};

/** A store read forward a moment at a time: its movements in order, how far it has been read, and how it stands. */
const readForward = (movements: readonly StockMovement[]) => {
  const list = movements.toSorted(inStoreOrder);
  const state = emptyStore();
  let next = 0;
  return {
    /** The store once everything up to and at a moment has happened. */
    at: (moment: number): number => {
      let one = list[next];
      while (one && one.at.getTime() <= moment) {
        stepStore(state, one);
        next += 1;
        one = list[next];
      }
      return state.onHand;
    },
    moments: list.map((one) => one.at.getTime()),
  };
};

/**
 * Whether a write took a store short: compared moment by moment from `from` on, it holds less than nothing at some
 * moment where it did not — or less than it already did, where the book was short then. A shortfall later in the
 * week is no excuse for one that starts days before it: the moments are compared, never only the lowest points.
 */
export const wentShortFrom = (
  before: readonly StockMovement[],
  after: readonly StockMovement[],
  from: Date
): boolean => {
  const was = readForward(before);
  const now = readForward(after);
  const start = from.getTime();
  const moments = [
    ...new Set([
      start,
      ...[...was.moments, ...now.moments].filter((one) => one > start),
    ]),
  ].toSorted((a, b) => a - b);
  return moments.some((moment) => {
    const held = roundKg(was.at(moment));
    const holds = roundKg(now.at(moment));
    return holds < Math.min(0, held);
  });
};

/**
 * What is in the store, and what a unit of it cost: a moving weighted average, recomputed on each
 * Purchase over what is already there (the feed decision, 2026-09-10: no FIFO).
 *
 * Replayed in the order things happened. A Purchase adds its quantity and what it cost; a Harvest adds
 * its quantity at no cost, so fodder from the farm's own fields contributes nothing to what the feed
 * it is mixed with is charged at; a Feeding takes quantity out at the price of the moment and leaves the
 * price where it was; a Stock Count sets what is there and leaves the price alone. What the pens are
 * charged for, over time, is what the farm paid.
 *
 * `asOf` reads the store as it stood then — what a Feeding that day was charged at. The price is null
 * for feed never bought; with the store empty or below nothing it is the last price it had, because a
 * price of nothing would say the next Feeding cost nothing.
 *
 * What the store is worth is the replay's own figure, rounded once to the paisa — never what is on hand times the
 * price after the price was rounded: six tonnes of concentrate at a price rounded half a paisa off is ৳30 off, and a
 * Feed Making, which only moves feed inside the store, moved the store's worth by that much (ADR 0031).
 */
export const stockLedger = (
  movements: readonly StockMovement[],
  asOf?: Date
): { onHand: number; averagePriceMoney: number | null; valueMoney: number } => {
  const { onHand, price, value } = replayStore(
    asOf ? movements.filter((one) => one.at <= asOf) : movements
  );
  return {
    onHand: roundKg(onHand),
    averagePriceMoney: price === null ? null : roundMoney(price),
    /** What is on hand is worth, at its average price: nothing for a store at or below nothing, or never priced. */
    valueMoney: onHand > 0 && price !== null ? roundMoney(value) : 0,
  };
};

/**
 * What a count found over the book: what it counted, less what the store was thought to hold — and a store thought to
 * hold less than nothing held nothing. Feed fed from a delivery nobody wrote down left the book below nothing, and a
 * count of an empty store then asked why it had found more, and booked feed found that never was.
 */
export const countedOverTheBook = (counted: number, book: number): number =>
  roundKg(counted - Math.max(0, book));

/**
 * What a Stock Count's differences come to in taka: each at the store's average price when it was counted, which is
 * the price the animals are charged at, so the figure and the costs agree. What was short and what was over are kept
 * apart and never netted: a sack found over in one feed does not pay for a sack gone from another. A feed never bought
 * has no price — the farm's own napier — and adds nothing either way.
 */
export const shortfallOf = (
  lines: readonly { difference: number; priceMoney: number | null }[]
): { shortMoney: number; overMoney: number } => {
  let short = 0;
  let over = 0;
  for (const line of lines) {
    if (line.priceMoney === null) {
      continue;
    }
    const value = line.difference * line.priceMoney;
    if (value < 0) {
      short -= value;
    } else {
      over += value;
    }
  }
  return { shortMoney: roundMoney(short), overMoney: roundMoney(over) };
};

/** One arrival of feed, as its price per unit is read: a Purchase has one, a Harvest never — its worth is the farm's
 *  own word for its fodder, not what anybody charged — and made feed never: its worth is what went into it, which is
 *  no price anybody was asked. */
export interface ArrivalPriced {
  id: string;
  feedItemId: string;
  kind: "purchase" | "harvest" | "made";
  quantity: number;
  priceMoney: number | null;
  receivedOn: Date;
}

/** What one unit of a Feed Purchase cost — a bag bought by the bag is read per kilo, as it is stored — or nothing for a
 *  Harvest, or a purchase with no price or nothing in it. */
export const unitPriceOf = (
  arrival: Pick<ArrivalPriced, "kind" | "quantity" | "priceMoney">
): number | null =>
  arrival.kind === "purchase" &&
  arrival.priceMoney !== null &&
  arrival.quantity > 0
    ? arrival.priceMoney / arrival.quantity
    : null;

/** A Feed Purchase's price per unit, beside the one before it of the same feed. */
export interface PurchasePrice {
  unitPriceMoney: number;
  /** The last Purchase of the same feed before it, by the day it came and then the order it was written; nothing for
   *  the first. */
  previousUnitPriceMoney: number | null;
  /** How far it moved on that one, to a tenth of a percent; nothing for the first. */
  changePercent: number | null;
}

/**
 * Every Feed Purchase's price per unit, beside the last Purchase of the same feed before it (the Owner, 2026-09-29:
 * against the last purchase, not an average). Read afresh from the arrivals as they stand, so one put right — or one
 * written up late and dated before another — is compared where it now falls. A Harvest is neither compared nor
 * compared against.
 */
export const purchasePricesOf = (
  arrivals: readonly ArrivalPriced[]
): Map<string, PurchasePrice> => {
  const inOrder = arrivals.toSorted(
    (a, b) =>
      a.receivedOn.getTime() - b.receivedOn.getTime() ||
      a.id.localeCompare(b.id)
  );
  const lastOf = new Map<string, number>();
  const prices = new Map<string, PurchasePrice>();
  for (const arrival of inOrder) {
    const unitPriceMoney = unitPriceOf(arrival);
    if (unitPriceMoney === null) {
      continue;
    }
    const previous = lastOf.get(arrival.feedItemId) ?? null;
    prices.set(arrival.id, {
      unitPriceMoney,
      previousUnitPriceMoney: previous,
      changePercent:
        previous === null || previous === 0
          ? null
          : Math.round(((unitPriceMoney - previous) / previous) * 1000) / 10,
    });
    lastOf.set(arrival.feedItemId, unitPriceMoney);
  }
  return prices;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** The farm days a Feed Item's rate of feeding is read over: a fortnight, long enough to take in a week's changes of
 *  Ration and short enough to follow the herd as it grows. */
export const FEED_RATE_DAYS = 14;

/**
 * What a Feed Item has been fed a day lately: everything the Feedings gave over the last `FEED_RATE_DAYS` farm days,
 * today among them, over those days — or over the farm days since it was first fed, for a feed newer than that, so a
 * feed begun on Monday is not read as lasting twice as long as it will. Nothing, for one not fed in that time.
 */
export const fedPerDayOf = (
  movements: readonly StockMovement[],
  now: Date
): number => {
  const today = farmDayOf(now);
  // The first moment of the fortnight's first farm day, worked out once: a year of Feedings is thousands, and the
  // farm's calendar day of each is the dearest thing to ask of it.
  const fortnightBegan = startOfFarmDay(
    new Date(Date.parse(`${today}T00:00:00Z`) - (FEED_RATE_DAYS - 1) * DAY_MS)
      .toISOString()
      .slice(0, "YYYY-MM-DD".length)
  );
  let firstFedAt = Number.POSITIVE_INFINITY;
  let fed = 0;
  let fedLately = false;
  for (const one of movements) {
    // Made into another feed is not fed: a day's ten tonnes packed into a silage pit is no rate anybody feeds at.
    if (
      one.kind !== "out" ||
      one.into !== undefined ||
      one.gone !== undefined ||
      one.at > now
    ) {
      continue;
    }
    firstFedAt = Math.min(firstFedAt, one.at.getTime());
    if (one.at >= fortnightBegan) {
      fed += one.quantity;
      fedLately = true;
    }
  }
  if (!fedLately) {
    return 0;
  }
  const firstFed = farmDayOf(new Date(firstFedAt));
  const days = Math.min(FEED_RATE_DAYS, farmDaysApart(firstFed, today) + 1);
  return fed / days;
};

/** How many whole days the store lasts at the rate it is fed: none left for a store at or below nothing, and nothing
 *  said of a feed nobody is fed. */
export const daysLeftOf = (
  onHand: number,
  fedPerDay: number
): number | null => {
  if (fedPerDay <= 0) {
    return null;
  }
  return onHand <= 0 ? 0 : Math.floor(onHand / fedPerDay);
};

/** How far the farm's scale came under a lot's slip, in the feed's unit — below nothing where it came over. Nothing for a
 *  lot never weighed: no difference is claimed for it. */
export const scaleShortOf = (arrival: {
  quantity: number;
  slipQuantity: number | null;
}): number | null =>
  arrival.slipQuantity === null
    ? null
    : roundKg(arrival.slipQuantity - arrival.quantity);

/** One lot weighed on arrival, as its seller's figures are read. */
export interface WeighedLot {
  sellerId: string;
  sellerName: string;
  /** What the slip said the lot weighed. */
  slipQuantity: number;
  /** What the farm's scale showed. */
  quantity: number;
  /** What the lot cost, which the slip's kilos were charged at. */
  priceMoney: number;
}

/** One seller's lots on the farm's scale: what the slips said, what the scale showed, and what was short — in kilos, as
 *  a percent of the slips, and in taka at what each lot was charged a slip kilo. */
export interface SellerOnTheScale {
  sellerId: string;
  sellerName: string;
  lots: number;
  slipKg: number;
  weighedKg: number;
  /** Below nothing where the scale came over. */
  shortKg: number;
  shortPercent: number;
  shortMoney: number;
}

/**
 * How short each seller runs on the farm's scale, from the lots that were weighed — the most taka short first. A lot
 * never weighed adds nothing: the farm claims no difference it did not see (the Owner, 2026-09-29: weighing optional).
 */
export const sellersOnTheScale = (
  lots: readonly WeighedLot[]
): SellerOnTheScale[] => {
  const bySeller = new Map<string, SellerOnTheScale>();
  for (const lot of lots) {
    if (lot.slipQuantity <= 0) {
      continue;
    }
    const seller = bySeller.get(lot.sellerId) ?? {
      sellerId: lot.sellerId,
      sellerName: lot.sellerName,
      lots: 0,
      slipKg: 0,
      weighedKg: 0,
      shortKg: 0,
      shortPercent: 0,
      shortMoney: 0,
    };
    const short = lot.slipQuantity - lot.quantity;
    seller.lots += 1;
    seller.slipKg += lot.slipQuantity;
    seller.weighedKg += lot.quantity;
    seller.shortKg += short;
    seller.shortMoney += (short * lot.priceMoney) / lot.slipQuantity;
    bySeller.set(lot.sellerId, seller);
  }
  return [...bySeller.values()]
    .map((seller) => ({
      ...seller,
      slipKg: roundKg(seller.slipKg),
      weighedKg: roundKg(seller.weighedKg),
      shortKg: roundKg(seller.shortKg),
      shortPercent: Math.round((seller.shortKg / seller.slipKg) * 1000) / 10,
      shortMoney: Math.round(seller.shortMoney),
    }))
    .toSorted(
      (a, b) =>
        b.shortMoney - a.shortMoney || a.sellerName.localeCompare(b.sellerName)
    );
};

/** Whether a Purchase's price rose on the last one by more than the Owner's line: a rise, not a fall. */
export const priceJumped = (
  price: Pick<PurchasePrice, "changePercent">,
  linePercent: number
): boolean => price.changePercent !== null && price.changePercent > linePercent;

/**
 * What a unit of a Feed Item cost at any moment, from one replay of its store: what a Feeding at that
 * moment is charged at. The same price `stockLedger` reads as of that moment, without replaying the store
 * once for every Feeding in a year — and not yet rounded, so that it is rounded once, where it is added up.
 */
export const priceHistory = (
  movements: readonly StockMovement[]
): ((at: Date) => number | null) => {
  const steps: { at: number; price: number | null }[] = [];
  replayStore(movements, (at, price) => {
    steps.push({ at: at.getTime(), price });
  });
  const priceAt = (at: Date): number | null => {
    const moment = at.getTime();
    let low = 0;
    let high = steps.length;
    // The last step at or before the moment.
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if ((steps[middle]?.at ?? 0) <= moment) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    return steps[low - 1]?.price ?? null;
  };
  return priceAt;
};

/**
 * When the store last fell below a level: the moment a movement took it from at or above the level to
 * under it. What a low-stock notice is about — once each time the store runs low, whether it was
 * brought back up by a lorry or by a count that found more than was thought. Null when it has never
 * been at the level and then fallen from it: a store that starts below it fell the moment it started.
 */
export const lastFellBelow = (
  movements: readonly StockMovement[],
  level: number
): Date | null => {
  const inOrder = movements.toSorted(inStoreOrder);
  let onHand = 0;
  let fell: Date | null = null;
  for (const one of inOrder) {
    const before = onHand;
    if (one.kind === "count") {
      onHand = one.counted;
    } else {
      onHand += one.kind === "in" ? one.quantity : -one.quantity;
    }
    if (onHand < level && (before >= level || fell === null)) {
      fell = one.at;
    }
  }
  return onHand < level ? fell : null;
};

/** How many arrivals the feed history reads at once, newest first: the screen says when there are older ones. */
export const FEED_IN_SHOWN = 200;

/** The least the store keeps of anything: a tenth of the feed's own unit. The screens and the farm read the one figure,
 *  so a box the screen takes is never one the farm refuses in English. */
export const SMALLEST_FEED_AMOUNT = 0.1;

/** The most one bag may weigh, in kilos: a sack of bran is fifty. */
export const MAX_BAG_KG = 200;
