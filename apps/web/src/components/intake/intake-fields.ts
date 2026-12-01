import type { PaymentMethod } from "@OpenFarm/domain";
import type { MessageKey } from "@OpenFarm/i18n";

/** What is typed into the intake form, before it is an animal on the farm. */
export interface IntakeFields {
  penId: string;
  sex: "male" | "female";
  sellerName: string;
  sellerPlace: string;
  sellerPhone: string;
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

/** An outing as the form sees it: whose Float, if anybody's, went to the livestock market on it. */
export interface OutingFunds {
  id: string;
  float: { ventureId: string } | null;
  /** The Farm's own Float went on it. Missing from an answer cached before it was said. */
  farmFloat?: boolean;
}

/**
 * Whose she is, as the outing she came on allows: the Venture whose Float paid for it; the Farm's on an outing the
 * Farm's Float paid for, or one no Float paid for at all — a Venture pays for a bull on an outing only with its own
 * Float, and the server refuses any other; with no outing, whoever the form names. An outing not read yet leaves the
 * form's answer for the server to judge.
 */
export const whoseOnTheOuting = (
  fields: Pick<IntakeFields, "buyingTripId" | "ventureId">,
  trips: readonly OutingFunds[]
): string => {
  if (fields.buyingTripId === "") {
    return fields.ventureId;
  }
  const trip = trips.find((one) => one.id === fields.buyingTripId);
  if (!trip) {
    return fields.ventureId;
  }
  return trip.float?.ventureId ?? "";
};

/** An outing no Float went on: what she was bought with there is the Farm's, and no Venture may be named for her. */
export const unfundedOuting = (trip?: OutingFunds): boolean =>
  trip !== undefined && trip.float === null && trip.farmFloat !== true;

/**
 * The outing she is put on, and whose she is with it: an outing on a Venture's Float bought for that Venture; one on
 * the Farm's, or on nobody's, for the Farm — she is the purse's that paid, and nobody else's. Off a Float's outing
 * onto no outing, the Float's Venture goes with it: it was never chosen, and its box was hidden.
 */
export const outingChosen = (
  trips: readonly OutingFunds[],
  wasId: string,
  pickedId: string
): Partial<IntakeFields> => {
  const picked = trips.find((one) => one.id === pickedId);
  const was = trips.find((one) => one.id === wasId);
  if (picked) {
    return { buyingTripId: pickedId, ventureId: picked.float?.ventureId ?? "" };
  }
  return {
    buyingTripId: pickedId,
    ...(was?.float ? { ventureId: "" } : {}),
  };
};

/**
 * The Venture she is being taken in for: the one whose Float paid for her outing, else the one named on the form
 * where she came on no outing. Nothing for the Farm's own.
 */
export const owningVenture = (
  fields: IntakeFields,
  trips: readonly {
    id: string;
    float: { ventureId: string; ventureName: string } | null;
    farmFloat?: boolean;
  }[],
  ventures: readonly {
    id: string;
    name: string;
    targetWindow?: { start: string; end: string };
  }[]
): OwningVenture | null => {
  const float =
    trips.find((one) => one.id === fields.buyingTripId)?.float ?? null;
  const id = whoseOnTheOuting(fields, trips);
  if (id === "") {
    return null;
  }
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
