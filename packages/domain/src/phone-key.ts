/** Bangla digits as the farm's keyboards type them, each the digit it is. */
const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";

/** The fewest digits a number is read from: a Bangladeshi mobile without its leading 0. */
const DIGITS_COMPARED = 10;

/**
 * A phone number as two typings of one number are compared (the Owner, 2026-12-02: the same man written under two
 * names is often found by his phone): Bangla digits read as the digits they are, everything but digits dropped, and
 * only the last ten compared — so "+880 1711-000000", "01711000000" and "০১৭১১ ০০০০০০" are one number. Nothing for a
 * number too short to say whose it is.
 */
export const phoneKey = (phone: string | null | undefined): string | null => {
  if (!phone) {
    return null;
  }
  const digits = [...phone]
    .map((letter) => {
      const bangla = BANGLA_DIGITS.indexOf(letter);
      return bangla === -1 ? letter : String(bangla);
    })
    .join("")
    .replaceAll(/\D/gu, "");
  return digits.length < DIGITS_COMPARED
    ? null
    : digits.slice(-DIGITS_COMPARED);
};

/** Whether two phone numbers, however typed, are one number. */
export const samePhone = (
  one: string | null | undefined,
  other: string | null | undefined
): boolean => {
  const key = phoneKey(one);
  return key !== null && key === phoneKey(other);
};
