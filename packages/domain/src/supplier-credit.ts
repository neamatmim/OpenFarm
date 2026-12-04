import { startOfFarmDay } from "./farm-clock";

const DAY_MS = 86_400_000;
const paisa = (amount: number) => Math.round(amount * 100);

/** One load that came against a bill — feed or medicine — as it is weighed: its day, its price, and what was paid there
 *  and then. */
export interface BillLoad {
  receivedOn: Date;
  priceMoney: number | null;
  paidAtDeliveryMoney: number | null;
}

/**
 * What a bill is for, as its balance and its payments are weighed: the feed and the medicine come against it and — where
 * the bill itself says a sum, with no load written here behind it — that sum, as a load of its own the day the bill is
 * dated, with nothing paid there and then.
 */
export const whatABillIsFor = (bill: {
  invoicedOn: string;
  statedMoney: number | null;
  deliveries: readonly BillLoad[];
  medicines: readonly (Omit<BillLoad, "receivedOn"> & { purchasedOn: Date })[];
}): BillLoad[] => [
  ...(bill.statedMoney === null
    ? []
    : [
        {
          receivedOn: startOfFarmDay(bill.invoicedOn),
          priceMoney: bill.statedMoney,
          paidAtDeliveryMoney: 0,
        },
      ]),
  ...bill.deliveries,
  ...bill.medicines.map(({ purchasedOn, ...one }) => ({
    ...one,
    receivedOn: purchasedOn,
  })),
];

/**
 * What was paid on a bill: each payment, and what was taken off it of what its supplier held of the farm's — an advance,
 * goods sent back, a sum let off (ADR 0042).
 */
export const whatWasPaid = (bill: {
  payments: readonly { paidOn: string; amountMoney: number }[];
  heldUses: readonly { usedOn: string; amountMoney: number }[];
}): { paidOn: string; amountMoney: number }[] => [
  ...bill.payments.map(({ paidOn, amountMoney }) => ({ paidOn, amountMoney })),
  ...bill.heldUses.map(({ usedOn, amountMoney }) => ({
    paidOn: usedOn,
    amountMoney,
  })),
];

/** What a supplier holds of the farm's: every sum he came to hold, less every one gone — all of it, or as at a day's end. */
export const heldMoneyOf = (
  came: readonly { heldOn: string; amountMoney: number }[],
  gone: readonly { usedOn: string; amountMoney: number }[],
  asOf?: string
): number =>
  (came
    .filter((one) => asOf === undefined || one.heldOn <= asOf)
    .reduce((sum, one) => sum + paisa(one.amountMoney), 0) -
    gone
      .filter((one) => asOf === undefined || one.usedOn <= asOf)
      .reduce((sum, one) => sum + paisa(one.amountMoney), 0)) /
  100;

/**
 * How much of each sum gone of what a supplier held for one thing was money the farm had given him ahead, rather than a sum
 * he let off, which the farm never paid. What he let off goes first: it is let off a bill, and most often that day's.
 */
export const givenAheadOf = (
  came: readonly { kind: string; heldOn: string; amountMoney: number }[],
  gone: readonly { id: string; usedOn: string; amountMoney: number }[]
): Map<string, number> => {
  const letOff = came.filter((one) => one.kind === "allowance");
  let taken = 0;
  const given = new Map<string, number>();
  for (const one of gone.toSorted(
    (a, b) => a.usedOn.localeCompare(b.usedOn) || a.id.localeCompare(b.id)
  )) {
    const left =
      letOff
        .filter((sum) => sum.heldOn <= one.usedOn)
        .reduce((sum, row) => sum + paisa(row.amountMoney), 0) - taken;
    const ofIt = Math.min(Math.max(0, left), paisa(one.amountMoney));
    taken += ofIt;
    given.set(one.id, (paisa(one.amountMoney) - ofIt) / 100);
  }
  return given;
};

export const supplierBalance = (
  deliveries: readonly {
    priceMoney: number | null;
    paidAtDeliveryMoney: number | null;
  }[],
  payments: readonly { amountMoney: number }[]
) => {
  const purchased = deliveries.reduce(
    (sum, row) => sum + paisa(row.priceMoney ?? 0),
    0
  );
  const paid =
    deliveries.reduce(
      (sum, row) => sum + paisa(row.paidAtDeliveryMoney ?? row.priceMoney ?? 0),
      0
    ) + payments.reduce((sum, row) => sum + paisa(row.amountMoney), 0);
  return {
    purchasedMoney: purchased / 100,
    paidMoney: paid / 100,
    owingMoney: (purchased - paid) / 100,
  };
};

/** Due today remains current; overdue bands use the farm's calendar rather than the browser's timezone. */
export const supplierAging = (
  dueOn: string,
  today: string
): "current" | "1_30" | "31_60" | "61_90" | "over_90" => {
  const days = Math.max(
    0,
    Math.floor(
      (startOfFarmDay(today).getTime() - startOfFarmDay(dueOn).getTime()) /
        DAY_MS
    )
  );
  if (days === 0) {
    return "current";
  }
  if (days <= 30) {
    return "1_30";
  }
  if (days <= 60) {
    return "31_60";
  }
  if (days <= 90) {
    return "61_90";
  }
  return "over_90";
};

/** A correction or a backdated payment may not pay for goods that had not arrived on that day. */
export const supplierPaymentsFit = (
  deliveries: readonly {
    receivedOn: string;
    priceMoney: number | null;
    paidAtDeliveryMoney: number | null;
  }[],
  payments: readonly { paidOn: string; amountMoney: number }[]
) => {
  const days = new Map<string, number>();
  for (const row of deliveries) {
    if (
      (row.paidAtDeliveryMoney ?? 0) < 0 ||
      (row.paidAtDeliveryMoney ?? 0) > (row.priceMoney ?? 0)
    ) {
      return false;
    }
    days.set(
      row.receivedOn,
      (days.get(row.receivedOn) ?? 0) +
        paisa(row.priceMoney ?? 0) -
        paisa(row.paidAtDeliveryMoney ?? 0)
    );
  }
  for (const row of payments) {
    days.set(row.paidOn, (days.get(row.paidOn) ?? 0) - paisa(row.amountMoney));
  }
  let left = 0;
  for (const [, change] of [...days].toSorted(([a], [b]) =>
    a.localeCompare(b)
  )) {
    left += change;
    if (left < 0) {
      return false;
    }
  }
  return true;
};

/** Whether nothing goes of what a supplier holds before he holds it: read day by day, as a bill's payments are. */
export const heldFits = (
  came: readonly { heldOn: string; amountMoney: number }[],
  gone: readonly { usedOn: string; amountMoney: number }[]
): boolean =>
  supplierPaymentsFit(
    came.map((one) => ({
      receivedOn: one.heldOn,
      priceMoney: one.amountMoney,
      paidAtDeliveryMoney: 0,
    })),
    gone.map((one) => ({ paidOn: one.usedOn, amountMoney: one.amountMoney }))
  );
