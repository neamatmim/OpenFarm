import type { PaymentMethod } from "@OpenFarm/domain";
import { sameName } from "@OpenFarm/domain";
import type { MessageKey } from "@OpenFarm/i18n";

/** What is typed into the intake form, before it is an animal on the farm. */
export interface IntakeFields {
  penId: string;
  sex: "male" | "female";
  sellerName: string;
  sellerPlace: string;
  sellerPhone: string;
  /** The seller chosen from the farm's list, where he was: that man, whatever the name box says. Blank for a name
   *  typed and not chosen, which the farm finds by its spelling. */
  sellerId: string;
  purchasePriceMoney: string;
  /** The livestock market's toll on this beast, as its slip gives it. Blank at a farm-gate sale. */
  marketTollMoney: string;
  /** The outing she came home on, chosen from the ones the farm has written up lately. Blank for an
   *  animal bought at the farm gate, or one nobody wrote a Trip for. */
  buyingTripId: string;
  /** The Venture whose money bought her, or empty for the Farm's own. */
  ventureId: string;
  weightKg: string;
  estimatedAgeMonths: string;
  /** From the farm's list of breeds; empty when nobody knows it. */
  breedId: string;
  targetWeightKg: string;
  targetWindowStart: string;
  targetWindowEnd: string;
  paymentMethod: PaymentMethod;
  /** A Venture's bull with no outing, paid from its account by bank: the transfer or check, and the day it moved. */
  reference: string;
  paidOn: string;
  /** Which Farm Account the Farm's own bull was paid from by mobile money or the bank. */
  farmAccountId: string;
  /** When she came off the lorry, in a date-and-time box: a lorry written up the next morning keeps its own day.
   *  Empty for now. */
  arrivedAt: string;
  /** Whose hand paid her in cash, where the Owner names another's; empty for the writer's own. */
  heldBy: string;
}

/** The Venture an animal is being taken in for, when she is one's: her Target Window is its, not the form's. */
export interface OwningVenture {
  name: string;
  /** As its Amendments leave it today. Null from an answer cached before the server said it. */
  targetWindow: { start: string; end: string } | null;
}

/** An outing as the form sees it: whose Floats went to the livestock market on it — the Farm's, and any Ventures'. */
export interface OutingFunds {
  id: string;
  /** The Ventures' Floats on it. Missing from an answer cached before an outing could carry several. */
  floats?: readonly { ventureId: string }[];
  /** The Farm's own Float went on it. Missing from an answer cached before it was said. */
  farmFloat?: boolean;
}

/** The Ventures whose Floats went on an outing: the only ones a bull on it may be bought for (ADR 0038). */
export const venturesOnTheOuting = (trip?: OutingFunds): string[] =>
  (trip?.floats ?? []).map((one) => one.ventureId);

/**
 * Whose she is, as the outing she came on allows (ADR 0038): on an outing, the Farm's or a Venture whose Float went on
 * it — a Venture pays for a bull on an outing only with its own Float, and the server refuses any other — so a
 * Venture the form named that sent no Float there is read as the Farm's; with no outing, whoever the form names. An
 * outing not read yet leaves the form's answer for the server to judge.
 */
export const whoseOnTheOuting = (
  fields: Pick<IntakeFields, "buyingTripId" | "ventureId">,
  trips: readonly OutingFunds[]
): string => {
  if (fields.buyingTripId === "" || fields.ventureId === "") {
    return fields.ventureId;
  }
  const trip = trips.find((one) => one.id === fields.buyingTripId);
  if (!trip) {
    return fields.ventureId;
  }
  return venturesOnTheOuting(trip).includes(fields.ventureId)
    ? fields.ventureId
    : "";
};

/** An outing no Float went on: what she was bought with there is the Farm's, and no Venture may be named for her. */
export const unfundedOuting = (trip?: OutingFunds): boolean =>
  trip !== undefined &&
  venturesOnTheOuting(trip).length === 0 &&
  trip.farmFloat !== true;

/**
 * Whose she is first taken to be on an outing just chosen: its one Venture, where only one Venture's Float and not the
 * Farm's went on it — the lorry that went on one Venture's money brings that Venture's bulls home; else the Venture the
 * form already named, where its Float went too; else the Farm's.
 */
const firstOwnerOn = (trip: OutingFunds, named: string): string => {
  const ventures = venturesOnTheOuting(trip);
  const [only] = ventures;
  if (only !== undefined && ventures.length === 1 && trip.farmFloat !== true) {
    return only;
  }
  return ventures.includes(named) ? named : "";
};

/** Where she came from and whose she is: the two things choosing her outing reads and changes. */
type OutingAndOwner = Pick<IntakeFields, "buyingTripId" | "ventureId">;

/**
 * The outing she is put on, and whose she is with it (`firstOwnerOn`). Off a Float's outing onto no outing, a Venture
 * the outing chose for her goes with it: it was never chosen on the form.
 */
export const outingChosen = (
  trips: readonly OutingFunds[],
  fields: OutingAndOwner,
  pickedId: string
): Partial<OutingAndOwner> => {
  const picked = trips.find((one) => one.id === pickedId);
  const was = trips.find((one) => one.id === fields.buyingTripId);
  if (picked) {
    return {
      buyingTripId: pickedId,
      ventureId: firstOwnerOn(picked, fields.ventureId),
    };
  }
  return {
    buyingTripId: pickedId,
    ...(venturesOnTheOuting(was).length > 0 ? { ventureId: "" } : {}),
  };
};

/**
 * The Venture she is being taken in for, as her outing allows (`whoseOnTheOuting`). Nothing for the Farm's own.
 */
export const owningVenture = (
  fields: IntakeFields,
  trips: readonly {
    id: string;
    farmFloat?: boolean;
    floats?: readonly { ventureId: string; ventureName: string }[];
  }[],
  ventures: readonly {
    id: string;
    name: string;
    targetWindow?: { start: string; end: string };
  }[]
): OwningVenture | null => {
  const id = whoseOnTheOuting(fields, trips);
  if (id === "") {
    return null;
  }
  const float = trips
    .find((one) => one.id === fields.buyingTripId)
    ?.floats?.find((one) => one.ventureId === id);
  const named = ventures.find((one) => one.id === id);
  return {
    name: named?.name ?? float?.ventureName ?? "",
    targetWindow: named?.targetWindow ?? null,
  };
};

export const EMPTY: IntakeFields = {
  penId: "",
  sex: "male",
  sellerName: "",
  sellerPlace: "",
  sellerPhone: "",
  sellerId: "",
  purchasePriceMoney: "",
  marketTollMoney: "",
  buyingTripId: "",
  ventureId: "",
  weightKg: "",
  estimatedAgeMonths: "",
  breedId: "",
  targetWeightKg: "",
  targetWindowStart: "",
  targetWindowEnd: "",
  paymentMethod: "cash",
  reference: "",
  paidOn: "",
  farmAccountId: "",
  arrivedAt: "",
  heldBy: "",
};

/**
 * The form as it stands for the next beast off the same lorry: the pen, the seller, the outing, whose money bought
 * her, how she was paid for and the window she is fed for are the lorry's, and stay. Her price, her Market Toll (the
 * livestock market's slip is per beast), her weight, age and breed, and the target weight suggested from them are hers,
 * and so is a transfer's reference, since no two bulls are paid by one transfer. Fifteen bulls off one lorry are fifteen
 * sets of what only the Manager standing there can know, never fifteen sellers typed.
 */
export const nextOffTheLorry = (fields: IntakeFields): IntakeFields => ({
  ...fields,
  purchasePriceMoney: "",
  marketTollMoney: "",
  weightKg: "",
  estimatedAgeMonths: "",
  breedId: "",
  targetWeightKg: "",
  reference: "",
});

/**
 * Whether anything has been typed since the form was left as it is: blank, or holding the lorry's answers for the
 * next beast. Only then is there work to lose by leaving, or a draft worth keeping on the phone — a seller and an
 * outing kept for the next bull are not, and a visit days later must not find them waiting.
 */
export const typedSince = (
  fields: IntakeFields,
  startedFrom: IntakeFields
): boolean => JSON.stringify(fields) !== JSON.stringify(startedFrom);

/** A seller the farm buys from often: what the Intake sheet offers as the name is typed (`intakes.regulars`). */
export interface RegularSeller {
  name: string;
  address: string | null;
  phone: string | null;
  bought: number;
  lastArrivedAt: Date;
}

/** The regular seller this name is, however it is spaced or capitalised; nothing for a name the farm does not know. */
export const regularNamed = (
  name: string,
  sellers: readonly RegularSeller[]
): RegularSeller | undefined =>
  name.trim() === ""
    ? undefined
    : sellers.find((one) => sameName(one.name, name));

/** How to reach the seller, as the Intake sheet holds it: his place and his phone. */
type SellerReached = Pick<IntakeFields, "sellerPlace" | "sellerPhone">;

/**
 * The seller's name as it is typed, and — once it is a seller the farm keeps buying from — his place and phone where
 * they are still blank. What the Manager typed is never written over: the man at the lorry today may give another
 * number.
 */
export const sellerTyped = (
  fields: SellerReached,
  name: string,
  sellers: readonly RegularSeller[]
): Partial<IntakeFields> => {
  const known = regularNamed(name, sellers);
  return {
    sellerName: name,
    // Typed over, the man chosen is let go: the name is what stands now.
    sellerId: "",
    ...(known?.address && fields.sellerPlace.trim() === ""
      ? { sellerPlace: known.address }
      : {}),
    ...(known?.phone && fields.sellerPhone.trim() === ""
      ? { sellerPhone: known.phone }
      : {}),
  };
};

/** A Venture's bull with no outing: paid straight from its account by bank, the Owner's to take in. */
export const boughtFromTheAccount = (fields: IntakeFields): boolean =>
  fields.ventureId !== "" && fields.buyingTripId === "";

/** A blank field means "the farm's own answer", never zero. */
export const orNothing = (value: string) =>
  value.trim() === "" ? undefined : Number(value);

/** The four things only the person standing by the lorry can know, and the Pen it goes into — each named by its
 *  label, so the form can say which are still to fill in. */
export const missingFrom = (fields: IntakeFields): MessageKey[] => {
  const missing: MessageKey[] = [];
  if (fields.penId === "") {
    missing.push("intake.pen");
  }
  if (boughtFromTheAccount(fields) && fields.reference.trim() === "") {
    missing.push("intake.reference");
  }
  if (fields.sellerName.trim() === "") {
    missing.push("intake.sellerName");
  }
  if (!(Number(fields.purchasePriceMoney) > 0)) {
    missing.push("intake.price");
  }
  if (!(Number(fields.weightKg) > 0)) {
    missing.push("intake.weight");
  }
  if (
    fields.estimatedAgeMonths.trim() === "" ||
    !Number.isInteger(Number(fields.estimatedAgeMonths)) ||
    Number(fields.estimatedAgeMonths) < 0
  ) {
    missing.push("intake.age");
  }
  return missing;
};

/** Half a Target Window is not a window, and one that ends before it begins is not one either. */
export const windowIsWhole = (fields: IntakeFields): boolean =>
  (fields.targetWindowStart === "") === (fields.targetWindowEnd === "") &&
  (fields.targetWindowStart === "" ||
    fields.targetWindowStart <= fields.targetWindowEnd);

/** One animal's own row, when several off one lorry are written up together: as typed. */
export interface LorryRow {
  sex: "male" | "female";
  purchasePriceMoney: string;
  marketTollMoney: string;
  weightKg: string;
  estimatedAgeMonths: string;
  breedId: string;
  /** What she is fed towards, where somebody has a figure for her; blank for what the farm's Rations suggest. */
  targetWeightKg: string;
}

/** A row nothing has been typed in yet: a bull, as most off a lorry are, or as the row above was. */
export const blankRowAfter = (above?: LorryRow): LorryRow => ({
  sex: above?.sex ?? "male",
  purchasePriceMoney: "",
  marketTollMoney: "",
  weightKg: "",
  estimatedAgeMonths: "",
  breedId: above?.breedId ?? "",
  targetWeightKg: "",
});

/** Whether a row has all an animal needs: her price, her weight and her age, each a figure. */
export const rowIsWhole = (row: LorryRow): boolean =>
  Number(row.purchasePriceMoney) > 0 &&
  Number(row.weightKg) > 0 &&
  row.estimatedAgeMonths.trim() !== "" &&
  Number(row.estimatedAgeMonths) >= 0;

/** A row left wholly blank: the spare one at the foot of the table, never sent. */
export const rowIsBlank = (row: LorryRow): boolean =>
  row.purchasePriceMoney.trim() === "" &&
  row.marketTollMoney.trim() === "" &&
  row.weightKg.trim() === "" &&
  row.estimatedAgeMonths.trim() === "" &&
  row.targetWeightKg.trim() === "";

/** The rows that are animals: every one with something typed in it. */
export const rowsTyped = (rows: readonly LorryRow[]): LorryRow[] =>
  rows.filter((row) => !rowIsBlank(row));

/** One row as the farm takes it. */
export const rowSent = (row: LorryRow) => ({
  sex: row.sex,
  purchasePriceMoney: Number(row.purchasePriceMoney),
  marketTollMoney: orNothing(row.marketTollMoney),
  weightKg: Number(row.weightKg),
  estimatedAgeMonths: Number(row.estimatedAgeMonths),
  breedId: row.breedId || undefined,
  targetWeightKg: orNothing(row.targetWeightKg),
});

/** What the lorry's animals cost all together, with their tolls: the figure the seller's slip is checked against. */
export const lorryMoneyOf = (rows: readonly LorryRow[]): number =>
  rowsTyped(rows).reduce(
    (sum, row) =>
      sum +
      (Number(row.purchasePriceMoney) || 0) +
      (Number(row.marketTollMoney) || 0),
    0
  );
