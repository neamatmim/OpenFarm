import { readdirSync, readFileSync } from "node:fs";

import { sql } from "@OpenFarm/db/operators";
import { scratchDb, theFarm } from "@OpenFarm/test-harness";
import { describe, expect, it } from "vitest";

import { lockTheFarm } from "./farm-lock";
import { appRouter } from "./routers/index";
import { createTestClient } from "./test/client";

// Every row of the farm's names the Farm, and the database holds the Farm's key while one is written. A lock that takes
// the key as well — `for update` — makes every milking, observation and Audit Event wait on whoever holds it.

describe("the lock on the Farm", () => {
  it("lets a row that only names the Farm be written beside it", async () => {
    const owner = await createTestClient(appRouter, { as: "owner" });
    const shed = await owner.client.sheds.create({
      name: `তালা ${Date.now()}`,
    });
    const named = async (
      take: (tx: Parameters<typeof lockTheFarm>[0]) => Promise<unknown>
    ) =>
      await scratchDb().transaction(async (holding) => {
        await take(holding);
        return await scratchDb().transaction(async (beside) => {
          await beside.execute(sql`set local lock_timeout = '500ms'`);
          await beside.execute(
            sql`insert into pen (id, farm_id, shed_id, name) values (${crypto.randomUUID()}, ${theFarm().id}, ${shed.id}, ${crypto.randomUUID()})`
          );
          return "written";
        });
      });
    await expect(named((tx) => lockTheFarm(tx, theFarm().id))).resolves.toBe(
      "written"
    );
    // What it replaced, so the test is known to tell the two apart.
    await expect(
      named((tx) =>
        tx.execute(
          sql`select id from farm where id = ${theFarm().id} for update`
        )
      )
    ).rejects.toThrow();
  });

  it("is the only way anything here locks the Farm", () => {
    const source = new URL(".", import.meta.url);
    const lockers = readdirSync(source, { recursive: true, encoding: "utf-8" })
      .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
      .filter((file) =>
        /\.from\(farm\)(?:(?!;)[\s\S])*?\.for\(/u.test(
          readFileSync(new URL(file, source), "utf-8")
        )
      );
    expect(lockers).toEqual(["farm-lock.ts"]);
  });
});
