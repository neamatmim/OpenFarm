/** Any run of spaces, as one. */
const SPACES = /\s+/gu;

/** A name as two spellings of it are compared: in one Unicode form — ড় or য় typed as one letter or as the letter and its
 *  nukta, as two Bangla keyboards do, is one name — with its spaces as one, trimmed, whatever the capitals. Kept here
 *  so the farm's refusal and a screen's "already have it" ask the same question. */
export const nameAsCompared = (name: string): string =>
  name.normalize("NFC").replace(SPACES, " ").trim().toLowerCase();

/** Whether two names are one name, as the farm compares them. */
export const sameName = (one: string, other: string): boolean =>
  nameAsCompared(one) === nameAsCompared(other);

/** A name as two typings of one man are compared for looking alike: no spaces, dots or dashes. */
export const bareName = (name: string): string =>
  nameAsCompared(name).replaceAll(/[\s.\-_,()]/gu, "");

/** Whether two bare names are one letter apart at most: a letter left out, put in or typed wrong. */
export const oneLetterApart = (one: string, other: string): boolean => {
  if (Math.abs(one.length - other.length) > 1) {
    return false;
  }
  const [shorter, longer] =
    one.length <= other.length ? [one, other] : [other, one];
  let at = 0;
  let skipped = 0;
  for (const letter of longer) {
    if (shorter[at] === letter) {
      at += 1;
      continue;
    }
    skipped += 1;
    if (skipped > 1) {
      return false;
    }
    if (shorter.length === longer.length) {
      at += 1;
    }
  }
  return true;
};

/** Whether two bare names look like one man's: the same letters, or one letter apart where long enough to tell. */
export const bareNamesLookAlike = (one: string, other: string): boolean =>
  one === other || (one.length >= 4 && oneLetterApart(one, other));

/**
 * Whether a typed name looks like one the farm has without being it — a space, a dot or a letter apart — so a screen
 * can ask whether it is him before a second record is made of one man. The same rule the people list marks with.
 */
export const looksLikeButIsNot = (typed: string, known: string): boolean =>
  !sameName(typed, known) &&
  bareNamesLookAlike(bareName(typed), bareName(known));
