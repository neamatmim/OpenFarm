import { readFile } from "node:fs/promises";

import { Client } from "pg";

import { grantAppLogin } from "../src/app-login-grants.ts";

// Gives the app's own login its rights again, after a migration: one that guards another table leaves the login able to
// change what the database now keeps, and the new release would refuse to start on it. Read from the same file psql runs.

const url = process.env.PRODUCTION_DATABASE_URL;
if (!url) {
  throw new Error(
    "Name the farm's database, as its owner: PRODUCTION_DATABASE_URL=postgresql://…"
  );
}
const role = process.env.OPENFARM_APP_ROLE ?? "openfarm_app";
// Encrypted unless the address says otherwise itself.
process.env.PGSSLMODE ??= "require";

const owner = new Client({ connectionString: url });
await owner.connect();
try {
  const found = await owner.query("select 1 from pg_roles where rolname = $1", [
    role,
  ]);
  if (found.rows.length === 0) {
    console.log(
      `There is no login '${role}' on this database yet: make it before the app starts (docs/runbooks/deploy.md, "The app's own login").`
    );
  } else {
    const grants = new URL(
      "../../../scripts/app-login-grants.sql",
      import.meta.url
    );
    await grantAppLogin(owner, role, await readFile(grants, "utf-8"));
    console.log(`'${role}' has what it may do, and nothing more.`);
  }
} finally {
  await owner.end();
}
