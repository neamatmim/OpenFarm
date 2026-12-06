import { STAYS_A_HEIFER, standardPlaybook } from "@OpenFarm/domain";
import { FakeClock, scratchDb } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// Direct Entry (the Owner, 2026-12-07): a farm whose Playbook raises none of her breeding still records it — her
// service, the Vet's check of it, her dry-off, a calf's weaning — opened about her from her page and recorded on the
// work's own page, as her calving is.

const suffix = `direct-breeding-${Date.now()}`;
const NOW = "2093-06-10T04:00:00.000Z";

const as = (role: "owner" | "manager" | "staff" | "vet", instant = NOW) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

const world = { penId: "", fatteningPenId: "" };

const register = async (
  state: "heifer" | "pregnant_heifer" | "calf",
  sex: "female" | "male" = "female"
) => {
  const { client } = await as("owner");
  return client.animals.register({
    sex,
    side: "dairy",
    state,
    penId: world.penId,
    source: state === "calf" ? "born" : "bought",
    aliases: [],
    ...(state === "pregnant_heifer" ? { expectedCalvingOn: "2093-06-12" } : {}),
  });
};

/** The work just opened, as the farm keeps it: about whom, and of which Direct Procedure. */
const workOf = (id: string) =>
  scratchDb().query.sopInstance.findFirst({
    where: { id },
    columns: { animalId: true, cause: true, penId: true },
    with: {
      definition: { columns: { directKind: true } },
      version: { columns: { content: true } },
    },
  });

/** Records one Step of the work, claimed first, as the shed does. */
const record = async (
  role: "manager" | "vet" | "staff",
  id: string,
  step: {
    stepId: string;
    evidence: (string | number | boolean)[];
    animalTag?: string;
  },
  instant = NOW
) => {
  const { client } = await as(role, instant);
  await client.work.claim({ id });
  await client.work.completeStep({ instanceId: id, ...step });
};

beforeAll(async () => {
  const { client } = await as("owner");
  const shed = await client.sheds.create({ name: suffix });
  const pen = await client.sheds.pens.create({
    shedId: shed.id,
    name: `গাভী পেন ${suffix}`,
  });
  const fattening = await client.sheds.pens.create({
    shedId: shed.id,
    name: `ষাঁড় পেন ${suffix}`,
  });
  Object.assign(world, { penId: pen.id, fatteningPenId: fattening.id });
});

describe("her service, opened about her", () => {
  it("is opened once while it stands open, and records the service on the work's page", async () => {
    const heifer = await register("heifer");
    const manager = await as("manager");
    const { id } = await manager.client.directEntry.openBreeding({
      kind: "service",
      tagNumber: heifer.tagNumber,
    });
    const again = await manager.client.directEntry.openBreeding({
      kind: "service",
      tagNumber: heifer.tagNumber,
    });
    expect(again.id).toBe(id);
    const work = await workOf(id);
    expect([work?.animalId, work?.penId, work?.definition?.directKind]).toEqual(
      [heifer.id, world.penId, "service"]
    );
    await record("manager", id, {
      stepId: "serve",
      evidence: [
        "ai",
        `স্ট্র ${suffix}`,
        `টেকনিশিয়ান ${suffix}`,
        "2093-06-10T03:00:00.000Z",
      ],
    });
    const served = await scratchDb().query.service.findMany({
      where: { animalId: heifer.id },
      columns: { servedAt: true },
    });
    expect(served).toEqual([
      { servedAt: new Date("2093-06-10T03:00:00.000Z") },
    ]);
  });

  it("is not for a calf, nor Barn Staff's to open", async () => {
    const calf = await register("calf");
    const manager = await as("manager");
    await expect(
      manager.client.directEntry.openBreeding({
        kind: "service",
        tagNumber: calf.tagNumber,
      })
    ).rejects.toMatchObject({ data: { refusal: "breeding_not_for_her" } });
    const heifer = await register("heifer");
    const staff = await as("staff");
    await expect(
      staff.client.directEntry.openBreeding({
        kind: "service",
        tagNumber: heifer.tagNumber,
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("the Vet's check of her service, opened about her", () => {
  it("is of her latest service, and a positive makes her a pregnant heifer", async () => {
    const heifer = await register("heifer");
    const manager = await as("manager");
    const service = await manager.client.directEntry.openBreeding({
      kind: "service",
      tagNumber: heifer.tagNumber,
    });
    await record("manager", service.id, {
      stepId: "serve",
      evidence: [
        "ai",
        `স্ট্র ${suffix}`,
        `টেকনিশিয়ান ${suffix}`,
        "2093-04-01T03:00:00.000Z",
      ],
    });
    const vet = await as("vet");
    const { id } = await vet.client.directEntry.openBreeding({
      kind: "pregnancyCheck",
      tagNumber: heifer.tagNumber,
    });
    const work = await workOf(id);
    expect(work?.cause?.startsWith("service:")).toBe(true);
    await record("vet", id, { stepId: "check", evidence: ["positive"] });
    const her = await vet.client.animals.get({ tagNumber: heifer.tagNumber });
    expect(her.state).toBe("pregnant_heifer");
    expect(her.expectedCalvingAt).not.toBeNull();
  });

  it("is refused for a heifer never served, and is the Vet's alone to open", async () => {
    const heifer = await register("heifer");
    const vet = await as("vet");
    await expect(
      vet.client.directEntry.openBreeding({
        kind: "pregnancyCheck",
        tagNumber: heifer.tagNumber,
      })
    ).rejects.toMatchObject({ data: { refusal: "check_without_a_service" } });
    const manager = await as("manager");
    await expect(
      manager.client.directEntry.openBreeding({
        kind: "pregnancyCheck",
        tagNumber: heifer.tagNumber,
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("her dry-off, opened about her", () => {
  it("dries a cow in milk, and is not for one dry already", async () => {
    // In milk by her calving, recorded on the farm's own Calving record.
    const cow = await register("pregnant_heifer");
    const manager = await as("manager");
    const calving = await manager.client.work.openCalvingRecord({
      tagNumber: cow.tagNumber,
    });
    await record("manager", calving.id, {
      stepId: "calved",
      animalTag: cow.tagNumber,
      evidence: [
        "2093-06-10T02:00:00.000Z",
        "unassisted",
        "female",
        "alive",
        "",
        "",
      ],
    });
    const { id } = await manager.client.directEntry.openBreeding({
      kind: "dryOff",
      tagNumber: cow.tagNumber,
    });
    await record("manager", id, {
      stepId: "dry",
      animalTag: cow.tagNumber,
      evidence: [true],
    });
    const her = await manager.client.animals.get({ tagNumber: cow.tagNumber });
    expect(her.state).toBe("dry");
    await expect(
      manager.client.directEntry.openBreeding({
        kind: "dryOff",
        tagNumber: cow.tagNumber,
      })
    ).rejects.toMatchObject({ data: { refusal: "breeding_not_for_her" } });
  });
});

describe("a calf's weaning, opened about her", () => {
  it("walks a bull calf into the Pen chosen, of every Pen the farm keeps, and keeps a heifer calf a heifer", async () => {
    const bull = await register("calf", "male");
    const manager = await as("manager");
    const { id } = await manager.client.directEntry.openBreeding({
      kind: "weaning",
      tagNumber: bull.tagNumber,
    });
    const work = await workOf(id);
    const content = work?.version.content as
      | {
          steps: {
            id: string;
            evidence: { choices?: { value: string }[] }[];
          }[];
        }
      | undefined;
    const wean = content?.steps.find((step) => step.id === "wean");
    expect(wean?.evidence[0]?.choices?.map((one) => one.value)).toEqual(
      expect.arrayContaining([
        STAYS_A_HEIFER,
        world.penId,
        world.fatteningPenId,
      ])
    );
    await record("manager", id, {
      stepId: "weigh",
      animalTag: bull.tagNumber,
      evidence: [82],
    });
    await record("manager", id, {
      stepId: "wean",
      animalTag: bull.tagNumber,
      evidence: [world.fatteningPenId],
    });
    const him = await manager.client.animals.get({ tagNumber: bull.tagNumber });
    expect([him.side, him.penId]).toEqual(["fattening", world.fatteningPenId]);

    const heiferCalf = await register("calf");
    const opened = await manager.client.directEntry.openBreeding({
      kind: "weaning",
      tagNumber: heiferCalf.tagNumber,
    });
    await record("manager", opened.id, {
      stepId: "weigh",
      animalTag: heiferCalf.tagNumber,
      evidence: [70],
    });
    await record("manager", opened.id, {
      stepId: "wean",
      animalTag: heiferCalf.tagNumber,
      evidence: [STAYS_A_HEIFER],
    });
    const her = await manager.client.animals.get({
      tagNumber: heiferCalf.tagNumber,
    });
    expect(her.state).toBe("heifer");
  });
});

describe("beside the Playbook", () => {
  it("opens the Playbook's own check where a service raised one, never a second", async () => {
    const owner = await as("owner");
    await owner.client.sops.create({
      content: {
        ...standardPlaybook().pregnancyCheck,
        name: { bn: `গর্ভ পরীক্ষা ${suffix}` },
      },
    });
    const heifer = await register("heifer");
    const manager = await as("manager");
    const service = await manager.client.directEntry.openBreeding({
      kind: "service",
      tagNumber: heifer.tagNumber,
    });
    await record("manager", service.id, {
      stepId: "serve",
      evidence: [
        "ai",
        `স্ট্র ${suffix}`,
        `টেকনিশিয়ান ${suffix}`,
        "2093-06-10T03:30:00.000Z",
      ],
    });
    await manager.client.work.ensureDue();
    const vet = await as("vet");
    const { id } = await vet.client.directEntry.openBreeding({
      kind: "pregnancyCheck",
      tagNumber: heifer.tagNumber,
    });
    const work = await workOf(id);
    expect(work?.definition?.directKind).toBeNull();
  });

  it("records her calving on the farm's own record opened before the Playbook's was adopted, never a second", async () => {
    const cow = await register("pregnant_heifer");
    const manager = await as("manager");
    const first = await manager.client.work.openCalvingRecord({
      tagNumber: cow.tagNumber,
    });
    const owner = await as("owner");
    await owner.client.sops.create({
      content: {
        ...standardPlaybook().calvingRecord,
        name: { bn: `প্রসব রেকর্ড ${suffix}` },
      },
    });
    const again = await manager.client.work.openCalvingRecord({
      tagNumber: cow.tagNumber,
    });
    expect(again.id).toBe(first.id);
  });
});
