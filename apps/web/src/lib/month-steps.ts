import { monthBefore } from "@OpenFarm/domain";

/** The month before one, "YYYY-MM". */
export const theMonthBefore = (month: string): string =>
  monthBefore(`${month}-01`);

/** The month after one, "YYYY-MM". */
export const theMonthAfter = (month: string): string => {
  const [year = 0, at = 0] = month.split("-").map(Number);
  return at === 12
    ? `${year + 1}-01`
    : `${year}-${String(at + 1).padStart(2, "0")}`;
};
