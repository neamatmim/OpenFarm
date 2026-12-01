/** An outing counted home once, for every purse whose Float went on it (ADR 0038), as the Owner types the cash. */

/** What every Float together should bring back, and how far the cash typed is from it — short positive. */
export const outingSumOf = (
  floats: readonly { dueMoney: number }[],
  cashBack: string
) => {
  const due = Math.round(
    floats.reduce((sum, one) => sum + one.dueMoney, 0) * 100
  );
  const typed = cashBack.trim() !== "";
  const cash = Math.round(Number(cashBack) * 100);
  return {
    dueMoney: due / 100,
    cashMoney: cash / 100,
    typed,
    shortMoney: (due - cash) / 100,
    balances: typed && due === cash,
  };
};
