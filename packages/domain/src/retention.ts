/**
 * How long what a Venture is made of is kept (CONTEXT.md: **Retention**): twelve years, the longest the law asks of any
 * business's books (Companies Act 1994 s.181(5)), which takes in VAT's five and what income tax may reach back through.
 */
export const RETENTION_YEARS = 12;

/** The farm day the last of somebody's Agreements has been kept long enough, from the last day anything happened under them. */
export const keptUntilDay = (lastDay: string): string => {
  const until = new Date(`${lastDay}T00:00:00.000Z`);
  until.setUTCFullYear(until.getUTCFullYear() + RETENTION_YEARS);
  return until.toISOString().slice(0, 10);
};
