import { NOT_IN_THE_PAPER } from "@OpenFarm/domain";

/** One session as the sheet holds it: each cow's liters as typed, why one left empty was passed, and the tank. */
export interface MilkingTyped {
  liters: Record<string, string>;
  why: Record<string, string>;
  /** The tank as typed; nothing while it follows what the cows add up to. */
  tank: string | null;
}

export const NOTHING_TYPED: MilkingTyped = { liters: {}, why: {}, tank: null };

/** Whether a box holds a figure: something said, not below nought. */
const isFigure = (typed: string) =>
  typed.trim() !== "" && Number.isFinite(Number(typed)) && Number(typed) >= 0;

/** What the cows typed add up to, to a tenth. */
export const cowsAddUpTo = (
  cows: readonly { id: string }[],
  typed: MilkingTyped
): number => {
  let sum = 0;
  for (const cow of cows) {
    const said = typed.liters[cow.id] ?? "";
    sum += isFigure(said) ? Number(said) : 0;
  }
  return Math.round(sum * 10) / 10;
};

/** The tank as it goes: as typed, or what the cows add up to. */
export const tankOf = (
  cows: readonly { id: string }[],
  typed: MilkingTyped
): string => typed.tank ?? String(cowsAddUpTo(cows, typed));

/** How a cow left empty is passed: as not in the paper, for one written up from it, or — for Barn Staff writing what
 *  they milked — only for the reason they choose. */
export type PassedAs = "paper" | "chosen";

/** Whether the session is ready to send: every cow's box a figure or empty, a cow given, the tank a figure, and — where
 *  a reason must be chosen — one chosen for each cow left empty. */
export const isWhole = (
  cows: readonly { id: string }[],
  typed: MilkingTyped,
  passedAs: PassedAs = "paper"
): boolean => {
  const said = cows.map((cow) => typed.liters[cow.id] ?? "");
  return (
    said.every((one) => one.trim() === "" || isFigure(one)) &&
    said.some((one) => one.trim() !== "") &&
    isFigure(tankOf(cows, typed)) &&
    (passedAs === "paper" ||
      cows.every(
        (cow) =>
          (typed.liters[cow.id] ?? "").trim() !== "" ||
          (typed.why[cow.id] ?? "") !== ""
      ))
  );
};

/** What the session sends: each cow by her liters, or passed — as not in the paper unless another reason is chosen. */
export const cowsOf = (cows: readonly { id: string }[], typed: MilkingTyped) =>
  cows.map((cow) => {
    const said = typed.liters[cow.id] ?? "";
    return said.trim() === ""
      ? {
          animalId: cow.id,
          liters: null,
          skipReason: typed.why[cow.id] || NOT_IN_THE_PAPER.bn,
        }
      : { animalId: cow.id, liters: Number(said) };
  });
