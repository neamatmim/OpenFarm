import { penAssignment } from "@OpenFarm/db/schema/herd";
import {
  FakeClock,
  scratchDb,
  theFarm,
  thePerson,
} from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// A Pen's day of feed written directly and held by a phone (the Owner, 2026-12-07; found in the survey of 2026-12-08): sent at
// once and kept too it is one fact, and a phone whose clock is behind reaches no further back than the farm's yesterday.

const suffix = `direct-review-${Date.now()}`;

const at = (instant: string, role: "owner" | "manager" | "staff" = "owner") =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

const world = { penId: "", concentrate: "" };

beforeAll(async () => {
  const manager = await at("2039-04-01T00:00:00.000Z", "manager");
  const concentrate = await manager.client.feed.items.create({
    name: { bn: `দানাদার ${suffix}` },
  });
  await manager.client.stock.receive({
    feedItemId: concentrate.id,
    kind: "purchase",
    quantity: 1000,
    priceMoney: 40_000,
    seller: { name: `ডিলার ${suffix}` },
    receivedOn: "2039-04-01",
  });
  const ration = await manager.client.feed.rations.save({
    name: { bn: `রেশন ${suffix}` },
    items: [{ feedItemId: concentrate.id, kgPerAnimalPerDay: 3 }],
  });
  const shed = await manager.client.sheds.create({ name: suffix });
  const pen = await manager.client.sheds.pens.create({
    shedId: shed.id,
    name: `পেন ${suffix}`,
  });
  await manager.client.feed.rations.assign({
    penId: pen.id,
    rationId: ration.rationId,
  });
  await manager.client.animals.register({
    sex: "female",
    side: "dairy",
    state: "heifer",
    penId: pen.id,
    source: "born",
    aliases: [],
  });
  await at("2039-04-01T00:00:00.000Z", "staff");
  await scratchDb()
    .insert(penAssignment)
    .values({
      id: `pa-review-${pen.id}`,
      farmId: theFarm().id,
      userId: thePerson("staff").id,
      penId: pen.id,
    })
    .onConflictDoNothing();
  Object.assign(world, { penId: pen.id, concentrate: concentrate.id });
});

describe("direct feeding, sent and kept", () => {
  it("is taken once, the Outbox's copy told it was applied rather than refused", async () => {
    const phone = await at("2039-04-10T04:00:00.000Z", "staff");
    const entryId = `direct-sent-kept-${suffix}`;
    const lines = [{ feedItemId: world.concentrate, givenKg: 3 }];
    const sent = await phone.client.directEntry.writeFeeding({
      penId: world.penId,
      days: [{ day: "2039-04-10", lines, entryId }],
    });
    expect(sent).toEqual({ written: ["2039-04-10"], refused: [] });
    // The answer never reached the phone, so it kept the same day under the same id and sent it later.
    const kept = await phone.client.sync.batch({
      key: `direct-review-batch-${suffix}-1`,
      entries: [
        {
          id: entryId,
          seq: 1,
          kind: "direct_feeding" as const,
          penId: world.penId,
          day: "2039-04-10",
          lines,
          recordedAt: new Date("2039-04-10T04:00:00.000Z"),
        },
      ],
    });
    expect(kept.results[0]?.refusal?.word ?? null).toBeNull();
    expect(kept.results[0]?.outcome).toBe("applied");
  });
});

describe("direct feeding from a phone whose clock is behind", () => {
  it("is judged at the farm's time too: no further back than yesterday by the farm", async () => {
    const phone = await at("2039-04-20T06:00:00.000Z", "staff");
    // The phone's clock reads the 18th when the farm's is the 20th: the 17th is its 'yesterday', the farm's three days
    // ago.
    const phoneNow = new Date("2039-04-18T06:00:00.000Z");
    const sent = await phone.client.sync.batch({
      key: `direct-review-batch-${suffix}-skew`,
      sentAt: phoneNow,
      entries: [
        {
          id: `direct-skew-${suffix}`,
          seq: 2,
          kind: "direct_feeding" as const,
          penId: world.penId,
          day: "2039-04-17",
          lines: [{ feedItemId: world.concentrate, givenKg: 3 }],
          recordedAt: phoneNow,
        },
      ],
    });
    expect(sent.results[0]?.outcome).not.toMatch(/applied|flagged/u);
  });
});
