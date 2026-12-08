import { penAssignment } from "@OpenFarm/db/schema/herd";
import type { SopContent } from "@OpenFarm/domain";
import {
  FakeClock,
  scratchDb,
  theFarm,
  thePerson,
} from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// Direct Entry (the Owner, 2026-12-06): a farm that runs on no procedure of the Playbook still writes what each Pen was
// fed, a day at a time, through a Direct Procedure the app keeps — dated on its day, charged to those that stood there.

const suffix = `direct-${Date.now()}`;

const at = (instant: string, role: "owner" | "manager" | "staff" = "owner") =>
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

/** A milking of the Playbook's, raised only by hand. */
const handMilking = (): SopContent => ({
  name: { bn: `হাতে দোহন ${suffix}` },
  purpose: { bn: "প্রতিটি গাভীর দুধ" },
  triggers: [],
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
  ],
});

const dairy = {
  milkPenId: "",
  otherPenId: "",
  cows: [] as string[],
  ids: [] as string[],
};

/** A cow brought into milk in a Pen. */
const cowIn = async (penId: string) => {
  const { client } = await at("2038-04-08T00:00:00.000Z", "manager");
  const made = await client.animals.register({
    sex: "female",
    side: "dairy",
    state: "heifer",
    penId,
    source: "born",
    aliases: [],
  });
  await client.animals.setState({
    tagNumber: made.tagNumber,
    state: "pregnant_heifer",
    expectedCalvingOn: "2038-04-20",
  });
  await client.animals.setState({
    tagNumber: made.tagNumber,
    state: "milking",
  });
  const her = await scratchDb().query.animal.findFirst({
    where: { farmId: theFarm().id, tagNumber: made.tagNumber },
    columns: { id: true },
  });
  return { tag: made.tagNumber, id: her?.id ?? "" };
};

describe("milking written directly", () => {
  beforeAll(async () => {
    const manager = await at("2038-04-08T00:00:00.000Z", "manager");
    const shed = await manager.client.sheds.create({ name: `দোহন ${suffix}` });
    const milkPen = await manager.client.sheds.pens.create({
      shedId: shed.id,
      name: `দোহন পেন ${suffix}`,
    });
    const otherPen = await manager.client.sheds.pens.create({
      shedId: shed.id,
      name: `আরেক দোহন পেন ${suffix}`,
    });
    Object.assign(dairy, { milkPenId: milkPen.id, otherPenId: otherPen.id });
    for (let one = 0; one < 2; one += 1) {
      // oxlint-disable-next-line no-await-in-loop -- one cow after another
      const cow = await cowIn(milkPen.id);
      dairy.cows.push(cow.tag);
      dairy.ids.push(cow.id);
    }
    const stranger = await cowIn(otherPen.id);
    dairy.cows.push(stranger.tag);
    dairy.ids.push(stranger.id);
  });

  it("shows the cows that stood there in milk, and writes each cow, the passed one, and the tank at the morning's time", async () => {
    const { client } = await at("2038-04-10T04:00:00.000Z");
    const seen = await client.directEntry.milkingSession({
      penId: dairy.milkPenId,
      day: "2038-04-10",
      session: "morning",
    });
    expect(seen.held).toBeNull();
    expect(seen.notCome).toBe(false);
    expect(seen.cows.map((cow) => cow.tagNumber).toSorted()).toEqual(
      dairy.cows.slice(0, 2).toSorted()
    );
    await client.directEntry.writeMilking({
      penId: dairy.milkPenId,
      day: "2038-04-10",
      session: "morning",
      cows: [
        { animalId: dairy.ids[0] ?? "", liters: 12.5 },
        { animalId: dairy.ids[1] ?? "", liters: null, skipReason: "অসুস্থ" },
      ],
      tankLiters: 12,
    });
    const session = await scratchDb().query.milkingSession.findFirst({
      where: { farmId: theFarm().id, penId: dairy.milkPenId },
      columns: { dueAt: true, instanceId: true },
      with: { records: { columns: { animalId: true, liters: true } } },
    });
    expect(session?.dueAt.toISOString()).toBe("2038-04-09T23:30:00.000Z");
    expect(
      session?.records.map((one) => [one.animalId, Number(one.liters)])
    ).toEqual([[dairy.ids[0], 12.5]]);
    const work = await scratchDb().query.sopInstance.findFirst({
      where: { id: session?.instanceId ?? "" },
      columns: { state: true },
    });
    expect(work?.state).toBe("approved");
  });

  it("never writes a session twice, nor one to come, a cow from elsewhere, or beside the Playbook's milking open", async () => {
    const { client } = await at("2038-04-10T04:00:00.000Z");
    const write = async (
      penId: string,
      session: "morning" | "evening",
      animalId: string
    ) => {
      try {
        await client.directEntry.writeMilking({
          penId,
          day: "2038-04-10",
          session,
          cows: [{ animalId, liters: 10 }],
          tankLiters: 10,
        });
        return "written";
      } catch (error) {
        return (error as { data?: { refusal?: string } }).data?.refusal;
      }
    };
    expect(await write(dairy.milkPenId, "morning", dairy.ids[0] ?? "")).toBe(
      "milked_that_session_already"
    );
    expect(await write(dairy.milkPenId, "evening", dairy.ids[0] ?? "")).toBe(
      "direct_day_not_come"
    );
    const later = await at("2038-04-10T12:00:00.000Z");
    const stranger = await later.client.directEntry
      .writeMilking({
        penId: dairy.milkPenId,
        day: "2038-04-10",
        session: "evening",
        cows: [{ animalId: dairy.ids[2] ?? "", liters: 9 }],
        tankLiters: 9,
      })
      .catch((error: { data?: { refusal?: string } }) => error.data?.refusal);
    expect(stranger).toBe("cow_not_milked_there");
    // A Pen of heifers has no cow in milk: nothing but a tank would be written.
    const empty = await later.client.directEntry
      .writeMilking({
        penId: world.penId,
        day: "2038-04-10",
        session: "morning",
        cows: [],
        tankLiters: 5,
      })
      .catch((error: { data?: { refusal?: string } }) => error.data?.refusal);
    expect(empty).toBe("no_cow_in_milk_then");
    const owner = await at("2038-04-10T00:00:00.000Z");
    const hand = await owner.client.sops.create({ content: handMilking() });
    await owner.client.work.raiseNow({
      definitionId: hand.definitionId,
      penId: dairy.otherPenId,
    });
    expect(await write(dairy.otherPenId, "morning", dairy.ids[2] ?? "")).toBe(
      "milking_work_open"
    );
  });
});

/** The Playbook's own dose procedure, published later. */
const playbookDose = (): SopContent => ({
  name: { bn: `চিকিৎসা ${suffix}` },
  purpose: { bn: "ভেটের লেখা ডোজ দিন" },
  triggers: [{ kind: "prescription" }],
  assignedRole: "staff",
  checkerRole: "manager",
  graceMinutes: 120,
  steps: [
    {
      id: "dose",
      text: { bn: "ডোজ দিন" },
      repeatPerAnimal: false,
      evidence: [{ type: "tick", required: true }],
      skipReasons: [],
      effect: { kind: "treatment" },
    },
  ],
});

describe("a prescribed dose on a farm whose Playbook raises none", () => {
  const course = async (instant: string, drug: string) => {
    const owner = await at(instant);
    const vet = await createTestClient(appRouter, {
      as: "vet",
      clock: new FakeClock(instant),
    });
    const patient = await owner.client.animals.register({
      sex: "female",
      side: "dairy",
      state: "heifer",
      penId: world.penId,
      source: "born",
      aliases: [],
    });
    const product = await vet.client.drugs.create({
      name: { bn: `${drug} ${suffix}`, en: `Course drug ${drug}` },
      milkWithdrawalDays: 2,
      meatWithdrawalDays: 7,
    });
    const diagnosis = await vet.client.diagnoses.record({
      animalTag: patient.tagNumber,
      disease: { bn: "জ্বর", en: "Fever" },
    });
    await vet.client.prescriptions.prescribe({
      animalTag: patient.tagNumber,
      diagnosisId: diagnosis.id,
      productId: product.id,
      dose: "১০ মিলি",
      route: "intramuscular",
      times: ["08:00"],
      days: 1,
    });
    const [written] = await vet.client.prescriptions.forAnimal({
      tagNumber: patient.tagNumber,
    });
    const [dose] = written?.doses ?? [];
    const work = await scratchDb().query.sopInstance.findFirst({
      where: { id: dose?.instanceId ?? "" },
      columns: { id: true, state: true },
      with: { definition: { columns: { directKind: true } } },
    });
    return { work, patient };
  };

  it("is raised of the farm's Direct Procedure, and given as the day's work", async () => {
    const { work, patient } = await course(
      "2038-04-11T00:00:00.000Z",
      "জ্বরের ওষুধ"
    );
    expect(work?.definition.directKind).toBe("dose");
    const manager = await createTestClient(appRouter, {
      as: "manager",
      clock: new FakeClock("2038-04-11T03:00:00.000Z"),
    });
    await manager.client.work.claim({ id: work?.id ?? "" });
    await manager.client.work.completeStep({
      instanceId: work?.id ?? "",
      stepId: "dose",
      evidence: [true],
    });
    const her = await scratchDb().query.animal.findFirst({
      where: { farmId: theFarm().id, tagNumber: patient.tagNumber },
      columns: { id: true },
    });
    const given = await scratchDb().query.treatment.findMany({
      where: { animalId: her?.id ?? "" },
      columns: { givenAt: true },
    });
    expect(given.map((one) => one.givenAt?.toISOString())).toEqual([
      "2038-04-11T03:00:00.000Z",
    ]);
  });

  it("is raised of the Playbook's own once the Owner publishes one", async () => {
    const owner = await at("2038-04-12T00:00:00.000Z");
    await owner.client.sops.create({ content: playbookDose() });
    const { work } = await course("2038-04-12T00:10:00.000Z", "ব্যথার ওষুধ");
    expect(work?.definition.directKind).toBeNull();
  });
});

describe("Barn Staff writing directly", () => {
  beforeAll(async () => {
    await at("2038-04-12T00:00:00.000Z", "staff");
    for (const penId of [world.penId, dairy.milkPenId]) {
      // oxlint-disable-next-line no-await-in-loop -- one Pen after another
      await scratchDb()
        .insert(penAssignment)
        .values({
          id: `pa-direct-${penId}`,
          farmId: theFarm().id,
          userId: thePerson("staff").id,
          penId,
        })
        .onConflictDoNothing();
    }
  });

  it("are offered neither form where the Playbook keeps a feeding and a milking, as here", async () => {
    const { client } = await at("2038-04-12T06:00:00.000Z", "staff");
    expect(await client.directEntry.writesDirectly()).toEqual({
      feeding: false,
      milking: false,
    });
  });

  it("write their own Pen's feed today, which waits for the Manager's check", async () => {
    const { client } = await at("2038-04-12T06:00:00.000Z", "staff");
    const [day] = await client.directEntry.feedingDays({
      penId: world.penId,
      from: "2038-04-12",
      to: "2038-04-12",
    });
    const result = await client.directEntry.writeFeeding({
      penId: world.penId,
      days: [
        {
          day: "2038-04-12",
          lines: (day?.lines ?? []).map((line) => ({
            feedItemId: line.feedItemId,
            givenKg: line.targetKg,
          })),
        },
      ],
    });
    expect(result).toEqual({ written: ["2038-04-12"], refused: [] });
    const fed = await feedingsOf(world.penId);
    const work = await scratchDb().query.sopInstance.findFirst({
      where: { id: fed.at(-1)?.instanceId ?? "" },
      columns: { state: true },
    });
    expect(work?.state).toBe("completed");
  });

  it("go back no further than yesterday, and only in their own Pens", async () => {
    const { client } = await at("2038-04-12T06:00:00.000Z", "staff");
    const old = await client.directEntry.writeFeeding({
      penId: world.penId,
      days: [{ day: "2038-04-10", lines: [] }],
    });
    expect(old.refused.map((one) => one.refusal)).toEqual([
      "direct_beyond_staff_reach",
    ]);
    await expect(
      client.directEntry.feedingDays({
        penId: world.playbookPenId,
        from: "2038-04-12",
        to: "2038-04-12",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      client.directEntry.writeFeeding({
        penId: world.playbookPenId,
        days: [{ day: "2038-04-12", lines: [] }],
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("write yesterday evening's milking in their own Pen", async () => {
    const { client } = await at("2038-04-12T06:00:00.000Z", "staff");
    await client.directEntry.writeMilking({
      penId: dairy.milkPenId,
      day: "2038-04-11",
      session: "evening",
      cows: [
        { animalId: dairy.ids[0] ?? "", liters: 9 },
        { animalId: dairy.ids[1] ?? "", liters: 7.5 },
      ],
      tankLiters: 16.5,
    });
    const session = await scratchDb().query.milkingSession.findFirst({
      where: {
        farmId: theFarm().id,
        penId: dairy.milkPenId,
        dueAt: { eq: new Date("2038-04-11T10:30:00.000Z") },
      },
      columns: { id: true },
    });
    expect(session).toBeDefined();
    await expect(
      client.directEntry.writeMilking({
        penId: dairy.otherPenId,
        day: "2038-04-11",
        session: "evening",
        cows: [],
        tankLiters: 0,
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("send from the phone a day the shed had no signal, judged at when it was written there, and only once", async () => {
    const owner = await at("2038-04-15T06:00:00.000Z");
    const [owed] = await owner.client.directEntry.feedingDays({
      penId: world.penId,
      from: "2038-04-13",
      to: "2038-04-13",
    });
    const lines = (owed?.lines ?? []).map((line) => ({
      feedItemId: line.feedItemId,
      givenKg: line.targetKg,
    }));
    const phone = await at("2038-04-15T06:00:00.000Z", "staff");
    // Written on the 14th, of the 13th — yesterday then — and heard of on the 15th.
    const held = {
      id: `direct-held-${suffix}`,
      seq: 1,
      kind: "direct_feeding" as const,
      penId: world.penId,
      day: "2038-04-13",
      lines,
      recordedAt: new Date("2038-04-14T05:00:00.000Z"),
    };
    const sent = await phone.client.sync.batch({
      key: `direct-batch-${suffix}-1`,
      entries: [held],
    });
    expect(sent.results.map((one) => one.outcome)).toEqual(["applied"]);
    const again = await phone.client.sync.batch({
      key: `direct-batch-${suffix}-2`,
      entries: [{ ...held, seq: 2 }],
    });
    expect(again.results.map((one) => one.outcome)).toEqual(["applied"]);
    const fed = await feedingsOf(world.penId);
    expect(
      fed.filter(
        (one) => one.fedAt.toISOString() === "2038-04-13T06:00:00.000Z"
      )
    ).toHaveLength(1);
    // Written on the 15th of the 13th: the day before yesterday, the Manager's.
    const late = await phone.client.sync.batch({
      key: `direct-batch-${suffix}-3`,
      entries: [
        {
          ...held,
          id: `direct-held-late-${suffix}`,
          seq: 3,
          day: "2038-04-12",
          recordedAt: new Date("2038-04-15T05:00:00.000Z"),
        },
      ],
    });
    expect(late.results[0]?.outcome).not.toBe("applied");
    expect(late.results[0]?.refusal?.word).toBe("direct_beyond_staff_reach");
  });
});
