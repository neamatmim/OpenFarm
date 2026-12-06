import { standardPlaybook } from "@OpenFarm/domain";
import { FakeClock, scratchDb, theFarm } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// The Playbook's first step (the Owner, 2026-12-06): the herd's vaccinations come round in the months of the year they
// are given in, and a heifer calf's brucellosis vaccine is hers alone, never a bull calf's.

const suffix = `playbook-first-${Date.now()}`;

const as = (role: "owner" | "manager" | "vet", instant: string) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

const world = { penId: "", hsId: "", brucellaId: "", heifer: "", bull: "" };

/** A product on the Drug List, with the withdrawal days a campaign needs before it can be published. */
const product = async (name: string) => {
  const vet = await as("vet", "2047-01-01T00:00:00.000Z");
  const made = await vet.client.drugs.create({
    name: { bn: `${name} ${suffix}` },
  });
  await vet.client.drugs.setWithdrawal({
    id: made.id,
    milkWithdrawalDays: 0,
    meatWithdrawalDays: 21,
  });
  return made.id;
};

const work = (definitionId: string) =>
  scratchDb().query.sopInstance.findMany({
    where: { farmId: theFarm().id, definitionId },
    columns: { dueAt: true, penId: true, animalId: true },
    orderBy: { dueAt: "asc" },
  });

beforeAll(async () => {
  const manager = await as("manager", "2047-01-01T00:00:00.000Z");
  const shed = await manager.client.sheds.create({ name: suffix });
  const pen = await manager.client.sheds.pens.create({
    shedId: shed.id,
    name: `বাছুর ${suffix}`,
  });
  world.penId = pen.id;
  const playbook = standardPlaybook({
    hsVaccine: await product("গলাফোলা"),
    brucellaVaccine: await product("ব্রুসেলা"),
  });
  const owner = await as("owner", "2047-01-01T00:00:00.000Z");
  const hs = await owner.client.sops.create({
    content: playbook.herdHsVaccination,
  });
  const brucella = await owner.client.sops.create({
    content: playbook.calfBrucella,
  });
  world.hsId = hs.definitionId;
  world.brucellaId = brucella.definitionId;
  // A heifer and her herd-mate, both past calfhood, for the herd's vaccination; then a heifer calf and a bull calf born.
  for (const state of ["heifer", "heifer"] as const) {
    // oxlint-disable-next-line no-await-in-loop -- one after another
    await manager.client.animals.register({
      sex: "female",
      side: "dairy",
      state,
      penId: pen.id,
      source: "born",
      aliases: [],
    });
  }
  const born = await as("manager", "2047-01-02T04:00:00.000Z");
  const heifer = await born.client.animals.register({
    sex: "female",
    side: "dairy",
    state: "calf",
    penId: pen.id,
    source: "born",
    aliases: [],
  });
  const bull = await born.client.animals.register({
    sex: "male",
    side: "dairy",
    state: "calf",
    penId: pen.id,
    source: "born",
    aliases: [],
  });
  world.heifer = heifer.id;
  world.bull = bull.id;
});

describe("the Playbook's first step", () => {
  it("raises the herd's HS vaccination on the first Saturday of April, and not of May", async () => {
    const april = await as("owner", "2047-04-06T01:00:00.000Z");
    await april.client.work.ensureDue();
    const may = await as("owner", "2047-05-04T01:00:00.000Z");
    await may.client.work.ensureDue();
    const raised = await work(world.hsId);
    expect(
      raised.map((one) => ({ penId: one.penId, due: one.dueAt.toISOString() }))
    ).toEqual([{ penId: world.penId, due: "2047-04-06T03:00:00.000Z" }]);
  });

  it("gives a heifer calf her brucellosis vaccine, and a bull calf none", async () => {
    const later = await as("owner", "2047-06-01T01:00:00.000Z");
    await later.client.work.ensureDue();
    const raised = await work(world.brucellaId);
    // Every female calf or heifer the farm took in is hers to be given it, on the Vet's word; never the bull calf.
    expect(raised.map((one) => one.animalId)).toContain(world.heifer);
    expect(raised.map((one) => one.animalId)).not.toContain(world.bull);
  });
});
