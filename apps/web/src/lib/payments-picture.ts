import type { MonthlyPaymentAllocation, SumState } from "@OpenFarm/domain";
import { roundMoney, sumStateOf } from "@OpenFarm/domain";

/**
 * Where one Agreement of a Venture paid by the month stands today, as the Owner rings about it: its Cattle Part and each
 * Monthly Sum with its standing (`sumStateOf`), what is owed now and how much of that is missed, and the next sum.
 *
 * The Cattle Part has no day of its own: it is owed before the buying starts, so while the Venture gathers it is due,
 * and once buying has started without it, missed — as `askThisMonth` counts it.
 */
export const paymentsPictureOf = (
  allocation: MonthlyPaymentAllocation,
  /** The farm day, "YYYY-MM-DD". */
  today: string,
  /** The Venture is still Open. */
  gathering: boolean
) => {
  const cattleLeftMoney = roundMoney(
    allocation.cattleRequiredMoney - allocation.cattlePaidMoney
  );
  let cattleState: SumState = "paid";
  if (cattleLeftMoney > 0) {
    cattleState = gathering ? "due" : "missed";
  }
  const sums = allocation.sums.map((one) => ({
    ...one,
    state: sumStateOf(one, today),
  }));
  const leftWhere = (wanted: readonly SumState[]) =>
    roundMoney(
      sums
        .filter((one) => wanted.includes(one.state))
        .reduce((sum, one) => sum + one.leftMoney, 0)
    );
  const next = sums.find((one) => one.state === "coming") ?? null;
  return {
    cattleLeftMoney,
    cattleState,
    sums,
    monthlyTotalMoney: roundMoney(
      sums.reduce((sum, one) => sum + one.amountMoney, 0)
    ),
    /** Everything fallen due and not paid: the Cattle Part not in, and every sum due, late or missed. */
    owedNowMoney: roundMoney(
      leftWhere(["missed", "late", "due"]) + cattleLeftMoney
    ),
    missedMoney: roundMoney(
      leftWhere(["missed"]) + (cattleState === "missed" ? cattleLeftMoney : 0)
    ),
    /** The next sum still to pay and not yet due: its day, and what of it is left. */
    next: next ? { dueOn: next.dueOn, leftMoney: next.leftMoney } : null,
  };
};

/**
 * The same for every Agreement of a Venture at once: their Cattle Parts still to come, what is owed now and missed, and
 * the soonest next due day with what all of them pay on it.
 */
export const venturePaymentsPictureOf = (
  allocations: readonly MonthlyPaymentAllocation[],
  today: string,
  gathering: boolean
) => {
  const each = allocations.map((one) =>
    paymentsPictureOf(one, today, gathering)
  );
  const add = (pick: (one: (typeof each)[number]) => number) =>
    roundMoney(each.reduce((sum, one) => sum + pick(one), 0));
  const soonest =
    each
      .map((one) => one.next?.dueOn)
      .filter((day): day is string => day !== undefined)
      .toSorted()[0] ?? null;
  return {
    cattleLeftMoney: add((one) => one.cattleLeftMoney),
    owedNowMoney: add((one) => one.owedNowMoney),
    missedMoney: add((one) => one.missedMoney),
    owedMoney: roundMoney(
      allocations.reduce((sum, one) => sum + one.owedMoney, 0)
    ),
    next:
      soonest === null
        ? null
        : {
            dueOn: soonest,
            leftMoney: add((one) =>
              one.next?.dueOn === soonest ? one.next.leftMoney : 0
            ),
          },
  };
};
