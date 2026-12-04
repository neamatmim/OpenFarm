import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { grantAppLogin } from "@OpenFarm/db/app-login-grants";
import { LATEST_MIGRATION } from "@OpenFarm/db/latest-migration";
import { sql } from "@OpenFarm/db/operators";
import { scratchDb } from "@OpenFarm/test-harness";
import { describe, expect, it } from "vitest";

import {
  THE_APP_COULD_UNDO_WHAT_IS_KEPT,
  THE_APP_HAS_NO_RIGHTS,
  databaseIsBehind,
  isBehind,
  schemaIsCurrent,
  THE_LOCALE_CHANGED,
  whyTheDatabaseWillNotDo,
} from "./readiness";
import { causesOf } from "./thrown";

// A server is ready when its database has every table the code was built for. The check has to know which migration
// is newest, and a constant that falls behind the folder would pass every database that is itself behind.

const MIGRATIONS = fileURLToPath(
  new URL("../../db/src/migrations", import.meta.url)
);

class RolledBackError extends Error {
  override name = "RolledBackError";
}

describe("whether the database is the one this code was built for", () => {
  it("names the newest migration there is", () => {
    const folders = readdirSync(MIGRATIONS, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .toSorted();
    expect(LATEST_MIGRATION).toBe(folders.at(-1));
  });

  it("is ready once every migration is applied", async () => {
    expect(await schemaIsCurrent(scratchDb())).toBe(true);
  });

  it("is not ready when the newest migration was never applied", async () => {
    let seen: boolean | undefined;
    // Forgotten inside a transaction that is then thrown away, so no other test file sees the database behind.
    await expect(
      scratchDb().transaction(async (tx) => {
        await tx.execute(
          sql`delete from drizzle.__drizzle_migrations where name = ${LATEST_MIGRATION}`
        );
        seen = await schemaIsCurrent(tx);
        throw new RolledBackError();
      })
    ).rejects.toBeInstanceOf(RolledBackError);
    expect(seen).toBe(false);
  });
});

// A server refuses to start against a database behind its code, and only that: one it cannot reach still starts, and
// readiness says so, as before.

const NOBODY_LISTENS = "postgresql://postgres:password@127.0.0.1:1/nowhere";

describe("whether a server refuses its database", () => {
  it("starts against a database that has every migration", async () => {
    expect(await isBehind(scratchDb())).toBe(false);
  });

  it("refuses a database the newest migration was never applied to", async () => {
    let behind: boolean | undefined;
    await expect(
      scratchDb().transaction(async (tx) => {
        await tx.execute(
          sql`delete from drizzle.__drizzle_migrations where name = ${LATEST_MIGRATION}`
        );
        behind = await isBehind(tx);
        throw new RolledBackError();
      })
    ).rejects.toBeInstanceOf(RolledBackError);
    expect(behind).toBe(true);
  });

  it("refuses a database no migration has ever run against", async () => {
    let behind: boolean | undefined;
    // The record of migrations taken away, as a database that never had one: the question then fails, and that failure
    // is itself the answer.
    await expect(
      scratchDb().transaction(async (tx) => {
        await tx.execute(
          sql`alter table drizzle.__drizzle_migrations rename to forgotten`
        );
        behind = await isBehind(tx);
        throw new RolledBackError();
      })
    ).rejects.toBeInstanceOf(RolledBackError);
    expect(behind).toBe(true);
  });

  it("does not refuse a database it cannot reach", async () => {
    expect(await databaseIsBehind(NOBODY_LISTENS)).toBe(false);
  });

  it("asks the database at an address, on its own connection", async () => {
    expect(await databaseIsBehind(process.env.DATABASE_URL ?? "")).toBe(false);
  });
});

describe("why a built server will not start on its database", () => {
  it("says the app's login may not read the farm, rather than starting and failing every turn", async () => {
    const role = `no_rights_${Date.now()}`;
    await scratchDb().execute(
      sql.raw(`create role ${role} login password 'not-a-real-secret'`)
    );
    const address = new URL(process.env.DATABASE_URL ?? "");
    address.username = role;
    address.password = "not-a-real-secret";
    expect(await whyTheDatabaseWillNotDo(address.toString())).toBe(
      THE_APP_HAS_NO_RIGHTS
    );
  });

  it("starts in production as the app's own login, with the rights the deploy gives it", async () => {
    const role = `its_own_login_${Date.now()}`;
    await scratchDb().execute(
      sql.raw(`create role ${role} login password 'not-a-real-secret'`)
    );
    const grants = readFileSync(
      new URL("../../../scripts/app-login-grants.sql", import.meta.url),
      "utf-8"
    );
    const owner = await scratchDb().$client.connect();
    try {
      await grantAppLogin(owner, role, grants);
    } finally {
      owner.release();
    }
    const address = new URL(process.env.DATABASE_URL ?? "");
    address.username = role;
    address.password = "not-a-real-secret";
    expect(
      await whyTheDatabaseWillNotDo(address.toString(), undefined, true)
    ).toBeNull();

    // It may have somebody who asked erased from the trail, by the database's own act: nobody else may.
    const { rows } = await scratchDb().execute<{ its: boolean; all: boolean }>(
      sql`select has_function_privilege(${role}, 'erase_from_the_trail(text)', 'EXECUTE') as its,
                 has_function_privilege('public', 'erase_from_the_trail(text)', 'EXECUTE') as all`
    );
    expect(rows).toEqual([{ its: true, all: false }]);

    // Guarded since the grants were last given: the login still has the right, and the start says which table.
    await scratchDb().execute(
      sql.raw(`grant update on audit_event to ${role}`)
    );
    const said = await whyTheDatabaseWillNotDo(
      address.toString(),
      undefined,
      true
    );
    expect(said).toBe(`${THE_APP_COULD_UNDO_WHAT_IS_KEPT} audit_event`);
  });

  it("will not start in production as the database's owner, who could lift every guard", async () => {
    const said = await whyTheDatabaseWillNotDo(
      process.env.DATABASE_URL ?? "",
      undefined,
      true
    );
    expect(said).toContain(THE_APP_COULD_UNDO_WHAT_IS_KEPT);
    for (const kept of [
      "animal_feed_plan",
      "audit_event",
      "paper_template_version",
      "ration_version",
      "signing_proof",
      "sop_version",
    ]) {
      expect(said).toContain(kept);
    }
  });

  it("starts on a database it may read that has every migration", async () => {
    expect(
      await whyTheDatabaseWillNotDo(process.env.DATABASE_URL ?? "")
    ).toBeNull();
  });
});

describe("where the farm is, as a server starting says it", () => {
  const url = process.env.DATABASE_URL ?? "";
  const dhaka = { currency: "BDT", timeZone: "Asia/Dhaka", yearStarts: 7 };

  it("is kept at the first start, and a server set up to say otherwise is refused unless the change is meant", async () => {
    expect(
      await whyTheDatabaseWillNotDo(url, { now: dhaka, changeMeant: false })
    ).toBeNull();

    const april = { ...dhaka, yearStarts: 4 };
    const refused = await whyTheDatabaseWillNotDo(url, {
      now: april,
      changeMeant: false,
    });
    expect(refused).toContain(THE_LOCALE_CHANGED);
    expect(refused).toContain("OPENFARM_YEAR_STARTS 7 → 4");

    // Said plainly, the change is kept from then on — and going back is a change too.
    expect(
      await whyTheDatabaseWillNotDo(url, { now: april, changeMeant: true })
    ).toBeNull();
    expect(
      await whyTheDatabaseWillNotDo(url, { now: dhaka, changeMeant: false })
    ).toContain("OPENFARM_YEAR_STARTS 4 → 7");
    expect(
      await whyTheDatabaseWillNotDo(url, { now: dhaka, changeMeant: true })
    ).toBeNull();
  });
});

describe("a turn that failed, as the Owner reads it", () => {
  it("keeps what lay under the failure, less the values the query was sent", () => {
    const underneath = Object.assign(
      new Error("permission denied for table scheduler_state"),
      { code: "42501" }
    );
    const failed = new Error(
      "Failed query: select * from scheduler_state where id = $1\nparams: farm-day",
      { cause: underneath }
    );
    const said = causesOf(failed);
    expect(said).toContain("permission denied for table scheduler_state");
    expect(said).not.toContain("farm-day");
  });
});
