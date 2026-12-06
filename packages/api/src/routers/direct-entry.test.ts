import type { SopContent } from "@OpenFarm/domain";
import { FakeClock, scratchDb, theFarm } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// Direct Entry (the Owner, 2026-12-06): a farm that runs on no procedure of the Playbook still writes what each Pen was
// fed, a day at a time, through a Direct Procedure the app keeps — dated on its day, charged to those that stood there.

const suffix = `direct-${Date.now()}`;

const at = (instant: string, role: "owner" | "manager" = "owner") =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

/** A feeding of the Playbook's, raised only by hand, for the Pen that has one. */
const handFeeding = (): SopContent => ({
  name: { bn: `হাতে খাওয়ানো ${suffix}` },
  purpose: { bn: "পেনের পশুদের রেশন অনুযায়ী খাওয়ান" },
  triggers: [],
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 120,
  steps: [
    {
      id: "feed",
      text: { bn: "রেশন অনুযায়ী খাওয়ান" },
      repeatPerAnimal: false,
      evidence: [{ type: "tick", required: true }],
      skipReasons: [],
      effect: { kind: "feeding" },
    },
  ],
});

const world = {
  penId: "",
  playbookPenId: "",
  concentrate: "",
  handId: "",
  rationId: "",
};

const heifer = async (instant: string, penId: string) => {
  const { client } = await at(instant, "manager");
  await client.animals.register({
    sex: "female",
    side: "dairy",
    state: "heifer",
    penId,
    source: "born",
    aliases: [],
  });
};

const feedingsOf = (penId: string) =>
  scratchDb().query.feeding.findMany({
    where: { farmId: theFarm().id, penId },
    columns: {
      fedAt: true,
      animals: true,
      sessionsPerDay: true,
      lines: true,
      instanceId: true,
    },
    orderBy: { fedAt: "asc" },
  });

beforeAll(async () => {
  const manager = await at("2038-04-01T00:00:00.000Z", "manager");
  const concentrate = await manager.client.feed.items.create({
    name: { bn: `দানাদার ${suffix}` },
  });
  await manager.client.stock.receive({
    feedItemId: concentrate.id,
    kind: "purchase",
    quantity: 1000,
    priceMoney: 40_000,
    seller: { name: `ডিলার ${suffix}` },
    receivedOn: "2038-04-01",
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
  const playbookPen = await manager.client.sheds.pens.create({
    shedId: shed.id,
    name: `প্লেবুক পেন ${suffix}`,
  });
  for (const one of [pen, playbookPen]) {
    // oxlint-disable-next-line no-await-in-loop -- one Pen after another
    await manager.client.feed.rations.assign({
      penId: one.id,
      rationId: ration.rationId,
    });
  }
  await heifer("2038-04-01T01:00:00.000Z", pen.id);
  await heifer("2038-04-01T01:00:00.000Z", pen.id);
  await heifer("2038-04-01T01:00:00.000Z", playbookPen.id);
  // A third heifer comes in on the second day's evening: the second day's feed is not hers, the third day's is.
  await heifer("2038-04-02T12:00:00.000Z", pen.id);
  const owner = await at("2038-04-01T00:00:00.000Z");
  const hand = await owner.client.sops.create({ content: handFeeding() });
  Object.assign(world, {
    penId: pen.id,
    playbookPenId: playbookPen.id,
    concentrate: concentrate.id,
    handId: hand.definitionId,
    rationId: ration.rationId,
  });
});

describe("feeding written directly", () => {
  it("shows what the Ration owed each day all day, for those standing in the Pen that day", async () => {
    const { client } = await at("2038-04-05T04:00:00.000Z");
    const days = await client.directEntry.feedingDays({
      penId: world.penId,
      from: "2038-04-02",
      to: "2038-04-03",
    });
    expect(
      days.map((one) => [
        one.day,
        one.held,
        one.animals,
        one.lines[0]?.targetKg,
      ])
    ).toEqual([
      ["2038-04-02", null, 2, 6],
      ["2038-04-03", null, 3, 9],
    ]);
  });

  it("writes each day at its noon, charged to those that stood there, signed off, and in no Playbook list", async () => {
    const { client } = await at("2038-04-05T04:00:00.000Z");
    const result = await client.directEntry.writeFeeding({
      penId: world.penId,
      days: [
        {
          day: "2038-04-02",
          lines: [{ feedItemId: world.concentrate, givenKg: 6 }],
        },
        {
          day: "2038-04-03",
          lines: [{ feedItemId: world.concentrate, givenKg: 8.5 }],
        },
      ],
    });
    expect(result).toEqual({
      written: ["2038-04-02", "2038-04-03"],
      refused: [],
    });
    const fed = await feedingsOf(world.penId);
    expect(
      fed.map((one) => [
        one.fedAt.toISOString(),
        one.animals,
        one.sessionsPerDay,
        (one.lines as { givenKg: number; targetKg: number }[]).map((line) => [
          line.givenKg,
          line.targetKg,
        ]),
      ])
    ).toEqual([
      ["2038-04-02T06:00:00.000Z", 2, 1, [[6, 6]]],
      ["2038-04-03T06:00:00.000Z", 3, 1, [[8.5, 9]]],
    ]);
    const work = await scratchDb().query.sopInstance.findMany({
      where: { id: { in: fed.map((one) => one.instanceId ?? "") } },
      columns: { state: true, definitionId: true },
    });
    expect(work.map((one) => one.state)).toEqual(["approved", "approved"]);
    // One Direct Procedure, however many days it wrote, and never shown in the Playbook.
    expect(new Set(work.map((one) => one.definitionId)).size).toBe(1);
    // Published once, however many days it wrote: what it says has not moved on between them.
    const versions = await scratchDb().query.sopVersion.findMany({
      where: { definitionId: work[0]?.definitionId ?? "" },
      columns: { number: true },
    });
    expect(versions.map((one) => one.number)).toEqual([1]);
    const playbook = await client.sops.list();
    expect(playbook.map((one) => one.id)).not.toContain(work[0]?.definitionId);
  });

  it("never writes a Pen's day twice, nor beside the Playbook's feeding open that day", async () => {
    const owner = await at("2038-04-04T03:00:00.000Z");
    await owner.client.work.raiseNow({
      definitionId: world.handId,
      penId: world.playbookPenId,
    });
    const { client } = await at("2038-04-05T04:00:00.000Z");
    const again = await client.directEntry.writeFeeding({
      penId: world.penId,
      days: [
        {
          day: "2038-04-03",
          lines: [{ feedItemId: world.concentrate, givenKg: 9 }],
        },
      ],
    });
    expect(again.refused.map((one) => one.refusal)).toEqual([
      "fed_that_day_already",
    ]);
    const beside = await client.directEntry.writeFeeding({
      penId: world.playbookPenId,
      days: [
        {
          day: "2038-04-04",
          lines: [{ feedItemId: world.concentrate, givenKg: 3 }],
        },
      ],
    });
    expect(beside.refused.map((one) => one.refusal)).toEqual([
      "feeding_work_open",
    ]);
    expect(await feedingsOf(world.playbookPenId)).toEqual([]);
    const days = await client.directEntry.feedingDays({
      penId: world.penId,
      from: "2038-04-03",
      to: "2038-04-03",
    });
    expect(days[0]?.held).toBe("fed_that_day_already");
  });

  it("refuses a day not come yet, and the Manager a day beyond their reach", async () => {
    const owner = await at("2038-04-05T04:00:00.000Z");
    const ahead = await owner.client.directEntry.writeFeeding({
      penId: world.penId,
      days: [{ day: "2038-04-06", lines: [] }],
    });
    expect(ahead.refused.map((one) => one.refusal)).toEqual([
      "direct_day_not_come",
    ]);
    const manager = await at("2038-05-30T04:00:00.000Z", "manager");
    const old = await manager.client.directEntry.writeFeeding({
      penId: world.penId,
      days: [
        {
          day: "2038-04-04",
          lines: [{ feedItemId: world.concentrate, givenKg: 9 }],
        },
      ],
    });
    expect(old.refused.map((one) => one.refusal)).toEqual([
      "late_beyond_reach",
    ]);
  });

  it("owes the Ration the Pen was on that day, though it has changed since", async () => {
    const manager = await at("2038-04-06T02:00:00.000Z", "manager");
    await manager.client.feed.rations.save({
      rationId: world.rationId,
      name: { bn: `রেশন ${suffix}` },
      items: [{ feedItemId: world.concentrate, kgPerAnimalPerDay: 5 }],
    });
    const { client } = await at("2038-04-06T04:00:00.000Z");
    await client.directEntry.writeFeeding({
      penId: world.penId,
      days: [
        {
          day: "2038-04-01",
          lines: [{ feedItemId: world.concentrate, givenKg: 6 }],
        },
      ],
    });
    const [first] = await feedingsOf(world.penId);
    expect(
      ((first?.lines ?? []) as { targetKg: number }[]).map(
        (line) => line.targetKg
      )
    ).toEqual([6]);
  });
});
