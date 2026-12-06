import type { SopContent } from "@OpenFarm/domain";
import { NOT_IN_THE_PAPER } from "@OpenFarm/domain";
import { FakeClock, scratchDb, theFarm } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// Work written up late (the Owner, 2026-12-06): days of a Pen's feeds and its per-animal rounds, written from the paper
// in one sitting, each dated when it fell due — so the feed falls on the animals that stood there then.

const suffix = `late-${Date.now()}`;

const at = (instant: string, role: "owner" | "manager" | "staff" = "owner") =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

const feedingSop = (): SopContent => ({
  name: { bn: `খাওয়ানো ${suffix}`, en: "Feeding" },
  purpose: { bn: "পেনের পশুদের রেশন অনুযায়ী খাওয়ান" },
  triggers: [{ kind: "schedule", times: ["06:00"] }],
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 120,
  steps: [
    {
      id: "clear",
      text: { bn: "পাত্র পরিষ্কার করুন" },
      repeatPerAnimal: false,
      evidence: [{ type: "tick", required: true }],
      skipReasons: [],
    },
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

const lookSop = (): SopContent => ({
  name: { bn: `পশু দেখা ${suffix}`, en: "Look over each" },
  purpose: { bn: "প্রতিটি পশু দেখুন" },
  triggers: [{ kind: "schedule", times: ["08:00"] }],
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 120,
  steps: [
    {
      id: "look",
      text: { bn: "পশুটি দেখুন" },
      repeatPerAnimal: true,
      evidence: [{ type: "tick", required: true }],
      skipReasons: [{ bn: "অসুস্থ", en: "Unwell" }],
    },
  ],
});

const milkingSop = (): SopContent => ({
  name: { bn: `দোহন ${suffix}`, en: "Milking" },
  purpose: { bn: "প্রতিটি গাভীর দুধ" },
  triggers: [{ kind: "schedule", times: ["05:00"] }],
  appliesTo: { side: "dairy", states: ["milking"] },
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 90,
  steps: [
    {
      id: "milk",
      text: { bn: "দোহন করুন" },
      repeatPerAnimal: true,
      evidence: [
        {
          type: "number",
          required: true,
          unit: { bn: "লিটার" },
          min: 0,
          max: 40,
        },
      ],
      skipReasons: [{ bn: "অসুস্থ" }],
      effect: { kind: "milk_record" },
    },
    {
      id: "bulk",
      text: { bn: "ট্যাংকে মোট" },
      repeatPerAnimal: false,
      evidence: [
        {
          type: "number",
          required: true,
          unit: { bn: "লিটার" },
          min: 0,
          max: 5000,
        },
      ],
      skipReasons: [],
      effect: { kind: "bulk_total" },
    },
  ],
});

const world = {
  milkPenId: "",
  milkingId: "",
  cows: [] as string[],
  concentrate: "",
  penId: "",
  otherPenId: "",
  feedingId: "",
  lookId: "",
  tags: [] as string[],
};

/** The work of one procedure raised for the Pen on a farm day, by its definition. */
const workOn = async (definitionId: string, day: string) => {
  const rows = await scratchDb().query.sopInstance.findMany({
    where: { farmId: theFarm().id, definitionId, penId: world.penId },
    columns: { id: true, dueAt: true, state: true },
    orderBy: { dueAt: "asc" },
  });
  const found = rows.find(
    (row) =>
      new Date(row.dueAt.getTime() + 6 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10) === day
  );
  if (!found) {
    throw new Error(`no work on ${day}`);
  }
  return found;
};

const heifer = async (instant: string, penId: string) => {
  const { client } = await at(instant, "manager");
  const made = await client.animals.register({
    sex: "female",
    side: "dairy",
    state: "heifer",
    penId,
    source: "born",
    aliases: [],
  });
  return made.tagNumber;
};

beforeAll(async () => {
  const manager = await at("2037-02-27T00:00:00.000Z", "manager");
  const concentrate = await manager.client.feed.items.create({
    name: { bn: `দানাদার ${suffix}` },
  });
  await manager.client.stock.receive({
    feedItemId: concentrate.id,
    kind: "purchase",
    quantity: 1000,
    priceMoney: 40_000,
    seller: { name: `ডিলার ${suffix}` },
    receivedOn: "2037-02-27",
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
  const other = await manager.client.sheds.pens.create({
    shedId: shed.id,
    name: `অন্য পেন ${suffix}`,
  });
  await manager.client.feed.rations.assign({
    penId: pen.id,
    rationId: ration.rationId,
  });
  const owner = await at("2037-02-27T00:00:00.000Z");
  const feeding = await owner.client.sops.create({ content: feedingSop() });
  const look = await owner.client.sops.create({ content: lookSop() });
  Object.assign(world, {
    concentrate: concentrate.id,
    penId: pen.id,
    otherPenId: other.id,
    feedingId: feeding.definitionId,
    lookId: look.definitionId,
  });
  const first = await heifer("2037-02-28T00:00:00.000Z", pen.id);
  const second = await heifer("2037-02-28T00:00:00.000Z", pen.id);
  world.tags.push(first, second);
  // Two cows in milk in a Pen of their own, milked each morning at five, and nobody writes it down either.
  const milkPen = await manager.client.sheds.pens.create({
    shedId: shed.id,
    name: `দোহন পেন ${suffix}`,
  });
  const milking = await owner.client.sops.create({ content: milkingSop() });
  Object.assign(world, {
    milkPenId: milkPen.id,
    milkingId: milking.definitionId,
  });
  for (let one = 0; one < 2; one += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one cow after another
    const cow = await at("2037-02-28T00:00:00.000Z", "manager");
    // oxlint-disable-next-line no-await-in-loop -- as above
    const made = await cow.client.animals.register({
      sex: "female",
      side: "dairy",
      state: "heifer",
      penId: milkPen.id,
      source: "born",
      aliases: [],
    });
    // oxlint-disable-next-line no-await-in-loop -- as above
    await cow.client.animals.setState({
      tagNumber: made.tagNumber,
      state: "pregnant_heifer",
      expectedCalvingOn: "2037-03-20",
    });
    // oxlint-disable-next-line no-await-in-loop -- as above
    await cow.client.animals.setState({
      tagNumber: made.tagNumber,
      state: "milking",
    });
    world.cows.push(made.tagNumber);
  }
  // The work is raised each morning, and nobody writes it down.
  for (const day of ["2037-03-01", "2037-03-02", "2037-03-03"]) {
    // oxlint-disable-next-line no-await-in-loop -- one morning after another
    const scheduler = await at(`${day}T00:30:00.000Z`);
    // oxlint-disable-next-line no-await-in-loop -- as above
    await scheduler.client.work.ensureDue();
    if (day === "2037-03-02") {
      // A third heifer comes in at noon on the second: the third morning's feed is hers too, the first two are not.
      // oxlint-disable-next-line no-await-in-loop -- as above
      world.tags.push(await heifer("2037-03-02T06:00:00.000Z", pen.id));
    }
  }
  // The first heifer is walked to another Pen after all three mornings: she still stood in this one then.
  const walker = await at("2037-03-03T12:00:00.000Z", "manager");
  await walker.client.animals.move({
    tagNumber: world.tags[0] ?? "",
    toPenId: other.id,
  });
});

const tag = (index: number) => world.tags[index] ?? "";

const fedOn = (givenKg: number) => [
  { stepId: "clear", evidence: [true] },
  {
    stepId: "feed",
    evidence: [true],
    feeding: [{ feedItemId: world.concentrate, givenKg }],
  },
];

describe("work written up late", () => {
  it("shows what each day's work owed: the feed for those standing then, and each of them", async () => {
    const { client } = await at("2037-03-10T04:00:00.000Z", "manager");
    const open = await client.writtenUpLate.open({
      penId: world.penId,
      from: "2037-03-01",
      to: "2037-03-03",
    });
    const feeding = open.groups.find((one) =>
      one.steps.some((step) => step.effect === "feeding")
    );
    expect(feeding?.whyNot).toBeNull();
    expect(
      feeding?.work.map((one) => ({
        animals: one.feed?.animals,
        kg: one.feed?.lines[0]?.targetKg,
      }))
    ).toEqual([
      { animals: 2, kg: 6 },
      { animals: 2, kg: 6 },
      { animals: 3, kg: 9 },
    ]);
    const look = open.groups.find((one) => one.steps[0]?.id === "look");
    expect(look?.work.map((one) => one.owed.length)).toEqual([2, 2, 3]);
  });

  it("dates each feed when it fell due, charges those that stood there then, and signs it off", async () => {
    const { client } = await at("2037-03-10T04:00:00.000Z", "manager");
    const days = await Promise.all(
      ["2037-03-01", "2037-03-02", "2037-03-03"].map((day) =>
        workOn(world.feedingId, day)
      )
    );
    const result = await client.writtenUpLate.write({
      work: days.map((one, index) => ({
        instanceId: one.id,
        answers: fedOn(index === 2 ? 9 : 6),
      })),
    });
    expect(result).toEqual({ written: days.map((one) => one.id), refused: [] });
    const feedings = await scratchDb().query.feeding.findMany({
      where: { instanceId: { in: days.map((one) => one.id) } },
      columns: { instanceId: true, fedAt: true, animals: true },
    });
    for (const one of days) {
      expect(feedings.find((fed) => fed.instanceId === one.id)?.fedAt).toEqual(
        one.dueAt
      );
    }
    const after = await scratchDb().query.sopInstance.findMany({
      where: { id: { in: days.map((one) => one.id) } },
      columns: { state: true, completedAt: true, dueAt: true },
    });
    for (const one of after) {
      expect(one.state).toBe("approved");
      expect(one.completedAt).toEqual(one.dueAt);
    }
    // Three kilos a head each morning at forty taka: the third heifer ate only the third morning's.
    const owner = await at("2037-03-10T04:00:00.000Z");
    expect(
      await owner.client.costs.forAnimal({ tagNumber: tag(0) })
    ).toMatchObject({ feedMoney: 360 });
    expect(
      await owner.client.costs.forAnimal({ tagNumber: tag(2) })
    ).toMatchObject({ feedMoney: 120 });
  });

  it("is refused for work already written", async () => {
    const { client } = await at("2037-03-10T05:00:00.000Z", "manager");
    const first = await workOn(world.feedingId, "2037-03-01");
    const result = await client.writtenUpLate.write({
      work: [{ instanceId: first.id, answers: fedOn(6) }],
    });
    expect(result.refused).toMatchObject([
      { instanceId: first.id, refusal: "work_closed" },
    ]);
  });

  it("takes each animal that stood there then, wherever she is now, and one the paper does not have", async () => {
    const { client } = await at("2037-03-10T06:00:00.000Z", "manager");
    const first = await workOn(world.lookId, "2037-03-01");
    const third = await workOn(world.lookId, "2037-03-03");
    const result = await client.writtenUpLate.write({
      work: [
        {
          instanceId: first.id,
          answers: [
            { stepId: "look", animalTag: tag(0), evidence: [true] },
            {
              stepId: "look",
              animalTag: tag(1),
              evidence: [],
              skipReason: NOT_IN_THE_PAPER.bn,
            },
          ],
        },
        {
          instanceId: third.id,
          answers: [0, 1, 2].map((index) => ({
            stepId: "look",
            animalTag: tag(index),
            evidence: [true],
          })),
        },
      ],
    });
    expect(result).toEqual({ written: [first.id, third.id], refused: [] });
  });

  it("is refused while an animal that stood there is not answered for, and writes none of it", async () => {
    const { client } = await at("2037-03-10T07:00:00.000Z", "manager");
    const second = await workOn(world.lookId, "2037-03-02");
    const result = await client.writtenUpLate.write({
      work: [
        {
          instanceId: second.id,
          answers: [{ stepId: "look", animalTag: tag(0), evidence: [true] }],
        },
      ],
    });
    expect(result.refused).toMatchObject([
      {
        instanceId: second.id,
        refusal: "late_work_incomplete",
        outstanding: [`look: ${tag(1)}`],
      },
    ]);
    const written = await scratchDb().query.stepCompletion.findMany({
      where: { instanceId: second.id },
    });
    expect(written).toEqual([]);
  });

  it("keeps the paper's word to work written up late", async () => {
    const owner = await at("2037-03-10T08:00:00.000Z");
    const second = await workOn(world.lookId, "2037-03-02");
    await expect(
      owner.client.work.completeStep({
        instanceId: second.id,
        stepId: "look",
        animalTag: tag(1),
        evidence: [],
        skipReason: NOT_IN_THE_PAPER.bn,
      })
    ).rejects.toMatchObject({ data: { refusal: "skip_reason_not_offered" } });
  });

  it("writes a morning's milk on the morning it was milked, a cow the paper does not have passed", async () => {
    const { client } = await at("2037-03-10T09:00:00.000Z", "manager");
    const rows = await scratchDb().query.sopInstance.findMany({
      where: {
        farmId: theFarm().id,
        definitionId: world.milkingId,
        penId: world.milkPenId,
      },
      columns: { id: true, dueAt: true },
      orderBy: { dueAt: "asc" },
    });
    const [first] = rows;
    if (!first) {
      throw new Error("expected the milking work");
    }
    const result = await client.writtenUpLate.write({
      work: [
        {
          instanceId: first.id,
          answers: [
            {
              stepId: "milk",
              animalTag: world.cows[0] ?? "",
              evidence: [12],
            },
            {
              stepId: "milk",
              animalTag: world.cows[1] ?? "",
              evidence: [],
              skipReason: NOT_IN_THE_PAPER.bn,
            },
            { stepId: "bulk", evidence: [12] },
          ],
        },
      ],
    });
    expect(result).toEqual({ written: [first.id], refused: [] });
    const session = await scratchDb().query.milkingSession.findFirst({
      where: { instanceId: first.id },
      columns: { id: true, dueAt: true },
    });
    expect(session?.dueAt).toEqual(first.dueAt);
    const records = await scratchDb().query.milkRecord.findMany({
      where: { sessionId: session?.id ?? "" },
      columns: { liters: true },
    });
    expect(records.map((one) => Number(one.liters))).toEqual([12]);
  });

  it("is the Owner's past the Manager's window, and never Staff's", async () => {
    const second = await workOn(world.lookId, "2037-03-02");
    const answers = [0, 1].map((index) => ({
      stepId: "look",
      animalTag: tag(index),
      evidence: [true],
    }));
    const manager = await at("2037-04-20T04:00:00.000Z", "manager");
    const refused = await manager.client.writtenUpLate.write({
      work: [{ instanceId: second.id, answers }],
    });
    expect(refused.refused).toMatchObject([
      { instanceId: second.id, refusal: "late_beyond_reach" },
    ]);
    const owner = await at("2037-04-20T04:00:00.000Z");
    expect(
      await owner.client.writtenUpLate.write({
        work: [{ instanceId: second.id, answers }],
      })
    ).toEqual({ written: [second.id], refused: [] });
    const staff = await at("2037-04-20T04:00:00.000Z", "staff");
    await expect(
      staff.client.writtenUpLate.open({
        penId: world.penId,
        from: "2037-03-01",
        to: "2037-03-03",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
