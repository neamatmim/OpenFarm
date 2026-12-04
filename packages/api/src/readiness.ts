import type { Database } from "@OpenFarm/db";
import { createDb } from "@OpenFarm/db";
import { LATEST_MIGRATION } from "@OpenFarm/db/latest-migration";
import { eq, sql } from "@OpenFarm/db/operators";
import { serverLocale } from "@OpenFarm/db/schema/scheduler";
import { env } from "@OpenFarm/env/server";

import type { LocaleAsSetUp } from "./farm-locale";
import { localeAsSetUp, localeChanges } from "./farm-locale";

/**
 * Whether the database has applied the newest migration this code expects. Reading a table only proves some
 * migrations ran; a deploy that forgot the latest one would pass that and fail on the first request that needs it.
 */
export const schemaIsCurrent = async (
  db: Pick<Database, "execute">
): Promise<boolean> => {
  const applied = await db.execute(
    sql`select 1 from drizzle.__drizzle_migrations where name = ${LATEST_MIGRATION} limit 1`
  );
  return applied.rows.length > 0;
};

/** PostgreSQL's code for a table that does not exist: here, a database no migration has ever run against. */
const UNDEFINED_TABLE = "42P01";

/** Whether PostgreSQL itself refused a query for naming a table it does not have, however deep the driver wrapped it. */
const isMissingTable = (error: unknown): boolean => {
  for (let at = error; at instanceof Error; at = at.cause) {
    if ("code" in at && at.code === UNDEFINED_TABLE) {
      return true;
    }
  }
  return false;
};

/**
 * Whether this database answers and is behind the code — the one thing a server refuses to start over. One that has
 * never been migrated is behind too: it has no record of migrations to be asked.
 *
 * A database that cannot be reached is not this question: readiness answers that, and a server that stopped whenever
 * PostgreSQL was a second slow to come up would be a worse server, not a safer one.
 */
export const isBehind = async (
  db: Pick<Database, "execute">
): Promise<boolean> => {
  try {
    return !(await schemaIsCurrent(db));
  } catch (error) {
    return isMissingTable(error);
  }
};

/** {@link isBehind}, asked of the database at this address on a connection of its own, closed before it answers. */
export const databaseIsBehind = async (url: string): Promise<boolean> => {
  const db = createDb(url, { allowExitOnIdle: true });
  try {
    return await isBehind(db);
  } finally {
    await db.$client.end();
  }
};

/** What a server started against a database that is behind says before it stops: which migration, and what to run —
 *  on the farm's server the deploy runbook's command, which names the farm's database; the development one would
 *  migrate whatever database the machine it is typed on points at. */
export const DATABASE_IS_BEHIND = `The database has not applied ${LATEST_MIGRATION}, which this code was built for. Migrate it first. On the farm's server, as the deploy runbook says: PRODUCTION_DATABASE_URL=<the farm's owner URL> pnpm --filter @OpenFarm/db db:migrate:deploy. In development: pnpm --filter @OpenFarm/db db:migrate`;

/** What a server started with a login that may not read the farm's tables says before it stops. */
export const THE_APP_HAS_NO_RIGHTS =
  "The app's database login may not read the farm's tables. Run scripts/app-login-grants.sql as the database's owner after migrating (deploy runbook, \"The app's own login\"), then start again.";

/** PostgreSQL's code for a query refused for want of rights: the app's own login given none yet. */
const INSUFFICIENT_PRIVILEGE = "42501";

/** Whether PostgreSQL refused a query for want of rights, however deep the driver wrapped it. */
const isRefusedRights = (error: unknown): boolean => {
  for (let at = error; at instanceof Error; at = at.cause) {
    if ("code" in at && at.code === INSUFFICIENT_PRIVILEGE) {
      return true;
    }
  }
  return false;
};

/** What a server started with a login that could undo what the farm keeps says before it stops, and which tables. */
export const THE_APP_COULD_UNDO_WHAT_IS_KEPT =
  "The app's database login could change or remove what the farm keeps as it was written. Sign the app in as its own login, openfarm_app, never the database's owner; and where it is, give it its rights again: PRODUCTION_DATABASE_URL=<the farm's owner URL> pnpm --filter @OpenFarm/db db:grant-app-login (deploy runbook, \"The app's own login\"). The tables:";

/**
 * The tables the database keeps as they were written that this login could still get round: its owner, or a login as
 * powerful, lifts the guard and writes what it likes; one left a right the grants take back is a step nearer to it.
 * None for the app's own login. A table whose guard lets one thing be added — a paper's review — keeps its UPDATE.
 */
export const couldUndo = async (
  db: Pick<Database, "execute">
): Promise<string[]> => {
  const found = await db.execute<{ name: string }>(sql`
    select guarded.relname as name
    from pg_trigger guard
    join pg_class guarded on guarded.oid = guard.tgrelid
    join pg_proc rule on rule.oid = guard.tgfoid
    where not guard.tgisinternal
      and guard.tgname = guarded.relname || '_kept'
      and (
        pg_has_role(current_user, guarded.relowner, 'MEMBER')
        or has_table_privilege(guarded.oid, 'DELETE')
        or has_table_privilege(guarded.oid, 'TRUNCATE')
        or (rule.proname in ('kept_as_written', 'audit_event_kept') and has_table_privilege(guarded.oid, 'UPDATE'))
      )
    order by 1`);
  return found.rows.map((row) => row.name);
};

export const THE_LOCALE_CHANGED =
  "This server is set up to say the farm is somewhere other than its records were kept: every sum, day and ended year would read anew. Put it back, or start once with OPENFARM_LOCALE_CHANGED=yes if the change is meant:";

/** The one row the server's locale is kept in. */
const THIS_SERVER = "this-server";

/**
 * Why a server set up to say the farm is somewhere else than the records were kept may not start, or nothing: changed
 * on a rebuild, every sum would read in another currency, every day on another clock, and every ended year cut anew —
 * history rewritten without a word. The first start keeps where it is; a change the Owner means is said plainly with
 * `OPENFARM_LOCALE_CHANGED=yes`, and kept from then on.
 */
const whyTheLocaleWillNotDo = async (
  db: ReturnType<typeof createDb>,
  { now, changeMeant }: { now: LocaleAsSetUp; changeMeant: boolean }
): Promise<string | null> => {
  const kept = await db.query.serverLocale.findFirst({
    where: { id: THIS_SERVER },
  });
  const row = { ...now, recordedAt: new Date() };
  if (!kept) {
    await db
      .insert(serverLocale)
      .values({ id: THIS_SERVER, ...row })
      .onConflictDoNothing();
    return null;
  }
  const changes = localeChanges(kept, now);
  if (changes.length === 0) {
    return null;
  }
  if (!changeMeant) {
    return `${THE_LOCALE_CHANGED} ${changes.join("; ")}`;
  }
  await db
    .update(serverLocale)
    .set(row)
    .where(eq(serverLocale.id, THIS_SERVER));
  return null;
};

/**
 * Why a built server may not start on this database, or nothing: behind the code; reached with a login that may not
 * read it — which used to pass as "not behind", so the server came up and failed every turn and every request; or, in
 * production, with one that could undo what the farm keeps as it was written.
 */
export const whyTheDatabaseWillNotDo = async (
  url: string,
  /** Where the farm is as this server is set up to say, and whether the Owner has said plainly a change is meant. */
  locale?: { now: LocaleAsSetUp; changeMeant: boolean },
  /** Whether the farm's own records are on it, and the app must be its own login: a development server is its owner. */
  inProduction: boolean = env.NODE_ENV === "production"
): Promise<string | null> => {
  const db = createDb(url, { allowExitOnIdle: true });
  try {
    try {
      if (!(await schemaIsCurrent(db))) {
        return DATABASE_IS_BEHIND;
      }
      const undone = inProduction ? await couldUndo(db) : [];
      if (undone.length > 0) {
        return `${THE_APP_COULD_UNDO_WHAT_IS_KEPT} ${undone.join(", ")}`;
      }
      return await whyTheLocaleWillNotDo(
        db,
        locale ?? {
          now: localeAsSetUp(),
          changeMeant: env.OPENFARM_LOCALE_CHANGED === "yes",
        }
      );
    } catch (error) {
      if (isMissingTable(error)) {
        return DATABASE_IS_BEHIND;
      }
      if (isRefusedRights(error)) {
        return THE_APP_HAS_NO_RIGHTS;
      }
      // Not reached at all: readiness answers that, and the server waits for the database rather than stopping.
      return null;
    }
  } finally {
    await db.$client.end();
  }
};
