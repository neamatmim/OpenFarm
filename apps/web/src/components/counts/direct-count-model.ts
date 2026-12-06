// A count written directly: what each box holds as typed, and what goes to the farm.

/** Each box as typed, by what it counts. */
export type Typed = Record<string, string>;

/** Whether a box holds a figure: something said, not below nought. */
const isFigure = (typed: string | undefined) =>
  typed !== undefined &&
  typed.trim() !== "" &&
  Number.isFinite(Number(typed)) &&
  Number(typed) >= 0;

/** Whether a box holds a whole figure, as a head is counted. */
const isWholeFigure = (typed: string | undefined) =>
  isFigure(typed) && Number.isInteger(Number(typed));

/** Whether every item of the store or the medicine is counted: the farm takes a count of all of them, or none. */
export const isCounted = (items: readonly { id: string }[], counted: Typed) =>
  items.length > 0 && items.every((item) => isFigure(counted[item.id]));

/** Each item's count, and why it differs where a reason is written. */
export const countLinesOf = (
  items: readonly { id: string }[],
  counted: Typed,
  reasons: Typed
) =>
  items.map((item) => {
    const reason = reasons[item.id]?.trim();
    return {
      id: item.id,
      counted: Number(counted[item.id]),
      ...(reason ? { reason } : {}),
    };
  });

/** Whether the Pens' boxes may go: every one empty or a whole figure, and one at least counted. */
export const headsWhole = (pens: readonly { id: string }[], typed: Typed) => {
  const said = pens.map((pen) => typed[pen.id] ?? "");
  return (
    said.every((one) => one.trim() === "" || isWholeFigure(one)) &&
    said.some((one) => one.trim() !== "")
  );
};

/** The Pens counted: those with a figure, but for any whose Playbook count is open that day, to be written there. */
export const headsOf = (
  pens: readonly { id: string }[],
  typed: Typed,
  openPenIds: readonly string[]
) =>
  pens
    .filter(
      (pen) => !openPenIds.includes(pen.id) && isWholeFigure(typed[pen.id])
    )
    .map((pen) => ({ penId: pen.id, counted: Number(typed[pen.id]) }));

/** Whether the cash typed may go: a figure. */
export const isCash = (typed: string) => isFigure(typed);

/** Which items a refused count said differ without a reason: the store's or the medicine's. */
export const unexplainedIn = (error: unknown): string[] => {
  const data = (error as { data?: Record<string, unknown> } | null)?.data;
  if (data?.refusal !== "difference_needs_reason") {
    return [];
  }
  const ids = data.feedItemIds ?? data.drugProductIds;
  return Array.isArray(ids)
    ? ids.filter((one): one is string => typeof one === "string")
    : [];
};
