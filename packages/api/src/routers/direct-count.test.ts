import type { SopContent } from "@OpenFarm/domain";
import { standardPlaybook } from "@OpenFarm/domain";
import {
  FakeClock,
  scratchDb,
  theFarm,
  thePerson,
} from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// Direct Entry (the Owner, 2026-12-06): a farm that runs on no procedure of the Playbook still counts its store, its
// medicine, each Pen's head and the cash in hand — each count written at the moment it was made, blind, set beside what
// the farm thought it held then.

const suffix = `direct-count-${Date.now()}`;

const at = (instant: string, role: "owner" | "manager" | "vet" = "owner") =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

/** A count of the Playbook's, raised only by hand: the standard's, with no clock of its own. */
const byHand = (content: SopContent): SopContent => ({
  ...content,
  name: { bn: `${content.name.bn} ${suffix}` },
  triggers: [],
});

const world = {
  feedId: "",
  drugId: "",
  penId: "",
  playbookPenId: "",
  stockCountId: "",
  headCountId: "",
};

beforeAll(async () => {
  const manager = await at("2091-03-01T00:00:00.000Z", "manager");
  const feed = await manager.client.feed.items.create({
    name: { bn: `দানাদার ${suffix}` },
  });
  await manager.client.stock.receive({
    feedItemId: feed.id,
    kind: "purchase",
    quantity: 100,
    priceMoney: 4000,
    seller: { name: `ডিলার ${suffix}` },
    receivedOn: "2091-03-01",
  });
  const vet = await at("2091-03-01T00:00:00.000Z", "vet");
  const drug = await vet.client.drugs.create({
    name: { bn: `কৃমিনাশক ${suffix}` },
    milkWithdrawalDays: 0,
    meatWithdrawalDays: 14,
  });
  await manager.client.drugs.purchase({
    drugProductId: drug.id,
    quantity: "১০ ডোজ",
    doses: 10,
    priceMoney: 1000,
    seller: { name: `ওষুধের দোকান ${suffix}` },
    purchasedOn: "2091-03-01",
    paymentMethod: "cash",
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
  for (const penId of [pen.id, pen.id, playbookPen.id]) {
    // oxlint-disable-next-line no-await-in-loop -- one heifer after another
    await manager.client.animals.register({
      sex: "female",
      side: "dairy",
      state: "heifer",
      penId,
      source: "born",
      aliases: [],
    });
  }
  const owner = await at("2091-03-01T00:00:00.000Z");
  const playbook = standardPlaybook();
  const stockCount = await owner.client.sops.create({
    content: byHand(playbook.stockCount),
  });
  const headCount = await owner.client.sops.create({
    content: byHand(playbook.headCount),
  });
  Object.assign(world, {
    feedId: feed.id,
    drugId: drug.id,
    penId: pen.id,
    playbookPenId: playbookPen.id,
    stockCountId: stockCount.definitionId,
    headCountId: headCount.definitionId,
  });
});

/** The work a count was written through, by the completion it was written by. */
const workOf = async (completionId: string) => {
  const completion = await scratchDb().query.stepCompletion.findFirst({
    where: { id: completionId },
    columns: { instanceId: true },
  });
  return scratchDb().query.sopInstance.findFirst({
    where: { id: completion?.instanceId ?? "" },
    columns: { state: true, dueAt: true, penId: true, definitionId: true },
    with: { definition: { columns: { directKind: true } } },
  });
};

/** Every Feed Item the farm keeps, counted: the one bought at what is said, every other at nought. */
const storeCounted = async (
  client: Awaited<ReturnType<typeof at>>["client"],
  counted: number,
  reason?: string
) => {
  const look = await client.directEntry.countLook({
    kind: "stockCount",
    day: "2091-03-05",
    time: "10:00",
  });
  return look.items.map((item) =>
    item.id === world.feedId
      ? { feedItemId: item.id, counted, ...(reason ? { reason } : {}) }
      : { feedItemId: item.id, counted: 0 }
  );
};

describe("a farm whose Playbook feeds and milks nothing", () => {
  it("writes its feeding and its milking directly", async () => {
    const { client } = await at("2091-03-05T06:00:00.000Z", "manager");
    expect(await client.directEntry.writesDirectly()).toEqual({
      feeding: true,
      milking: true,
    });
  });
});

describe("the store counted directly", () => {
  it("is set beside the book at the moment it was counted, signed off by the Owner, and in no Playbook list", async () => {
    const { client } = await at("2091-03-05T06:00:00.000Z");
    const look = await client.directEntry.countLook({
      kind: "stockCount",
      day: "2091-03-05",
      time: "10:00",
    });
    expect(look.items.map((item) => item.id)).toContain(world.feedId);
    expect([look.notCome, look.beyondReach, look.workOpen]).toEqual([
      false,
      false,
      false,
    ]);
    await client.directEntry.writeStockCount({
      day: "2091-03-05",
      time: "10:00",
      counts: await storeCounted(client, 90, `ইঁদুর ${suffix}`),
    });
    const line = await scratchDb().query.stockCount.findFirst({
      where: { farmId: theFarm().id, feedItemId: world.feedId },
      columns: {
        expected: true,
        counted: true,
        countedAt: true,
        completionId: true,
      },
    });
    expect([line?.expected, line?.counted, line?.countedAt]).toEqual([
      "100.0",
      "90.0",
      new Date("2091-03-05T04:00:00.000Z"),
    ]);
    const work = await workOf(line?.completionId ?? "");
    expect([work?.state, work?.penId, work?.definition?.directKind]).toEqual([
      "approved",
      null,
      "stockCount",
    ]);
    const playbook = await client.sops.list();
    expect(playbook.map((one) => one.id)).not.toContain(work?.definitionId);
  });

  it("is never written twice at one moment, nor at a moment to come, nor by the Manager beyond their reach", async () => {
    const owner = await at("2091-03-05T06:00:00.000Z");
    const counts = await storeCounted(owner.client, 90, `ইঁদুর ${suffix}`);
    await expect(
      owner.client.directEntry.writeStockCount({
        day: "2091-03-05",
        time: "10:00",
        counts,
      })
    ).rejects.toMatchObject({ data: { refusal: "counted_then_already" } });
    await expect(
      owner.client.directEntry.writeStockCount({
        day: "2091-03-05",
        time: "13:00",
        counts,
      })
    ).rejects.toMatchObject({ data: { refusal: "count_time_not_come" } });
    const manager = await at("2091-05-30T04:00:00.000Z", "manager");
    await expect(
      manager.client.directEntry.writeStockCount({
        day: "2091-03-05",
        time: "11:00",
        counts,
      })
    ).rejects.toMatchObject({ data: { refusal: "late_beyond_reach" } });
  });

  it("is refused on a day the Playbook's count is open, to be written there", async () => {
    const owner = await at("2091-03-06T03:00:00.000Z");
    await owner.client.work.raiseNow({ definitionId: world.stockCountId });
    const manager = await at("2091-03-06T06:00:00.000Z", "manager");
    const look = await manager.client.directEntry.countLook({
      kind: "stockCount",
      day: "2091-03-06",
      time: "11:00",
    });
    expect(look.workOpen).toBe(true);
    await expect(
      manager.client.directEntry.writeStockCount({
        day: "2091-03-06",
        time: "11:00",
        counts: await storeCounted(manager.client, 90),
      })
    ).rejects.toMatchObject({ data: { refusal: "count_work_open" } });
  });
});

describe("the medicine counted directly", () => {
  it("is set beside the doses in the book then, and waits for the Owner when the Manager writes it", async () => {
    const { client } = await at("2091-03-07T06:00:00.000Z", "manager");
    const look = await client.directEntry.countLook({
      kind: "medicineCount",
      day: "2091-03-07",
      time: "09:30",
    });
    await client.directEntry.writeMedicineCount({
      day: "2091-03-07",
      time: "09:30",
      medicineCounts: look.items.map((item) =>
        item.id === world.drugId
          ? { drugProductId: item.id, counted: 8, reason: `ভাঙা ${suffix}` }
          : { drugProductId: item.id, counted: 0 }
      ),
    });
    const line = await scratchDb().query.medicineCount.findFirst({
      where: { farmId: theFarm().id, drugProductId: world.drugId },
      columns: {
        expected: true,
        counted: true,
        countedAt: true,
        completionId: true,
      },
    });
    expect([line?.expected, line?.counted, line?.countedAt]).toEqual([
      10,
      8,
      new Date("2091-03-07T03:30:00.000Z"),
    ]);
    const work = await workOf(line?.completionId ?? "");
    expect([work?.state, work?.definition?.directKind]).toEqual([
      "completed",
      "medicineCount",
    ]);
  });
});

describe("the Pens' head counted directly", () => {
  it("writes each Pen beside the register then, and leaves a Pen whose Playbook count is open to be written there", async () => {
    const owner = await at("2091-03-08T12:00:00.000Z");
    await owner.client.work.raiseNow({
      definitionId: world.headCountId,
      penId: world.playbookPenId,
    });
    const manager = await at("2091-03-08T14:00:00.000Z", "manager");
    const look = await manager.client.directEntry.countLook({
      kind: "headCount",
      day: "2091-03-08",
      time: "19:00",
    });
    expect(look.openPenIds).toEqual([world.playbookPenId]);
    const result = await manager.client.directEntry.writeHeadCounts({
      day: "2091-03-08",
      time: "19:00",
      pens: [
        { penId: world.penId, counted: 1 },
        { penId: world.playbookPenId, counted: 1 },
      ],
    });
    expect([
      result.written,
      result.refused.map((one) => [one.penId, one.refusal]),
    ]).toEqual([[world.penId], [[world.playbookPenId, "count_work_open"]]]);
    const counted = await scratchDb().query.headCount.findMany({
      where: { farmId: theFarm().id },
      columns: { penId: true, counted: true, expected: true, countedAt: true },
    });
    expect(counted).toEqual([
      {
        penId: world.penId,
        counted: 1,
        expected: 2,
        countedAt: new Date("2091-03-08T13:00:00.000Z"),
      },
    ]);
  });
});

describe("the cash counted directly", () => {
  it("counts the writer's own hand, and two hands at one moment are two counts", async () => {
    const owner = await at("2091-03-09T13:00:00.000Z");
    const manager = await at("2091-03-09T13:00:00.000Z", "manager");
    await manager.client.directEntry.writeCashCount({
      day: "2091-03-09",
      time: "18:00",
      counted: 0,
    });
    await owner.client.directEntry.writeCashCount({
      day: "2091-03-09",
      time: "18:00",
      counted: 500,
      note: `বাক্সে পাওয়া ${suffix}`,
    });
    const counts = await scratchDb().query.cashCount.findMany({
      where: { farmId: theFarm().id },
      columns: { userId: true, counted: true, note: true, countedAt: true },
      orderBy: { counted: "asc" },
    });
    expect(counts).toEqual([
      {
        userId: thePerson("manager").id,
        counted: 0,
        note: null,
        countedAt: new Date("2091-03-09T12:00:00.000Z"),
      },
      {
        userId: thePerson("owner").id,
        counted: 500,
        note: `বাক্সে পাওয়া ${suffix}`,
        countedAt: new Date("2091-03-09T12:00:00.000Z"),
      },
    ]);
    await expect(
      owner.client.directEntry.writeCashCount({
        day: "2091-03-09",
        time: "18:00",
        counted: 500,
      })
    ).rejects.toMatchObject({ data: { refusal: "counted_then_already" } });
  });
});
