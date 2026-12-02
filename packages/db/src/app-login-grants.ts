import type { Client, PoolClient } from "pg";

/** A name, and a piece of text, as PostgreSQL reads them quoted. */
const quotedName = (name: string) => `"${name.replaceAll('"', '""')}"`;
const quotedText = (text: string) => `'${text.replaceAll("'", "''")}'`;

/** A statement as the file writes one: up to its semicolon, or to psql's `\gexec`. */
const ONE_STATEMENT =
  /(?<asked>(?:[^;'\\]|'[^']*')*\S)\s*(?<ending>;|\\gexec)/gu;

/**
 * Gives the app's own login what `scripts/app-login-grants.sql` says it may do, and takes back the rest: the same file
 * psql runs by hand, so a deploy from a machine without psql cannot say anything else. Run as the database's owner.
 *
 * psql's own marks in it are few, and each is done here as psql does it: the login's name filled in, and `\gexec`, which
 * runs what a query answered.
 */
export const grantAppLogin = async (
  owner: Pick<Client | PoolClient, "query">,
  role: string,
  grants: string
): Promise<void> => {
  const said = grants
    .replaceAll(/^--.*$/gmu, "")
    .replaceAll(':"app_role"', () => quotedName(role))
    .replaceAll(":'app_role'", () => quotedText(role));
  for (const { groups } of said.matchAll(ONE_STATEMENT)) {
    const asked = groups?.asked?.trim() ?? "";
    // oxlint-disable-next-line no-await-in-loop -- each grant stands on the one before it
    const answered = await owner.query<Record<string, string>>(asked);
    const made =
      groups?.ending === "\\gexec"
        ? answered.rows.flatMap((row) => Object.values(row))
        : [];
    for (const statement of made) {
      // oxlint-disable-next-line no-await-in-loop -- as above
      await owner.query(statement);
    }
  }
};
