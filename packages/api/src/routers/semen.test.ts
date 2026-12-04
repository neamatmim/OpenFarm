import type { SopContent } from "@OpenFarm/domain";
import { FakeClock, scratchDb } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// The straws the farm keeps: what came, what was lost and counted, and what each Service says was given, read from the Service
// alone. And the days it puts on the breeding calendar.

const suffix = `semen-${Date.now()}`;
const TODAY = "2084-03-20";

const as = (role: "owner" | "manager" | "staff" | "vet", at = TODAY) =>
  createTestClient(appRouter, {
    as: role,
    clock: new FakeClock(`${at}T06:00:00.000Z`),
  });

/** A round that writes down which heifers were served, and with what. */
const servedRound: SopContent = {
  name: { bn: `প্রজনন লেখা ${suffix}`, en: "Served" },
  purpose: { bn: "কাকে পাল দেওয়া হলো" },
  triggers: [],
  appliesTo: { side: "dairy" },
  assignedRole: "manager",
  checkerRole: null,
  graceMinutes: 60,
  steps: [
    {
      id: "served",
      text: { bn: "প্রজনন করান" },
      repeatPerAnimal: true,
      evidence: [
        {
          type: "choice",
          required: true,
          choices: [
            { value: "ai", label: { bn: "কৃত্রিম প্রজনন" } },
            { value: "natural", label: { bn: "ষাঁড় দিয়ে" } },
          ],
        },
        { type: "note", required: true },
        { type: "note", required: false },
        { type: "datetime", required: true },
      ],
      skipReasons: [{ bn: "পাল দেয়নি" }],
      effect: { kind: "service" },
    },
  ],
};

let penId = "";
let definitionId = "";
let straw = "";
const heifers: string[] = [];

const serve = async (tagNumber: string, code: string, servedOn: string) => {
  const { client } = await as("manager", servedOn);
  await client.work.raiseNow({ definitionId, penId });
  const today = await client.work.today({ penId });
  const round = today.find((one) => one.definitionId === definitionId);
  await client.work.claim({ id: round?.id ?? "" });
  await client.work.completeStep({
    instanceId: round?.id ?? "",
    stepId: "served",
    animalTag: tagNumber,
    evidence: ["ai", code, "কালাম", `${servedOn}T05:00:00.000Z`],
  });
};

const its = async () => {
  const { client } = await as("manager");
  const all = await client.semen.list();
  const one = all.find((each) => each.id === straw);
  if (!one) {
    throw new Error("No such semen");
  }
  return one;
};

beforeAll(async () => {
  const { client } = await as("owner", "2084-01-01");
  const shed = await client.sheds.create({ name: suffix });
  const pen = await client.sheds.pens.create({
    shedId: shed.id,
    name: `বকনা ${suffix}`,
  });
  penId = pen.id;
  for (let count = 0; count < 3; count += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one heifer after another
    const her = await client.animals.register({
      sex: "female",
      side: "dairy",
      state: "heifer",
      penId,
      source: "born",
      aliases: [],
    });
    heifers.push(her.tagNumber);
  }
  const sop = await client.sops.create({ content: servedRound });
  ({ definitionId } = sop);
  const manager = await as("manager", "2084-01-01");
  const made = await manager.client.semen.add({
    code: "BRAC-102",
    about: "হলস্টেইন ১০০%",
    keepAtLeast: 9,
  });
  straw = made.id;
});

describe("the straws the farm keeps", () => {
  it("are bought with their money, which goes when they are taken back", async () => {
    const { client } = await as("manager", "2084-01-05");
    const said = {
      key: `straws-${suffix}`,
      semenId: straw,
      kind: "bought" as const,
      straws: 10,
      movedOn: "2084-01-05",
      paid: {
        seller: { name: `ব্র্যাক ${suffix}` },
        priceMoney: 3000,
        paymentMethod: "cash" as const,
      },
    };
    const { id } = await client.semen.move(said);
    const again = await client.semen.move(said);
    expect(again.id).toBe(id);
    const money = () =>
      scratchDb().query.moneyEvent.findMany({
        where: { counterparty: { name: `ব্র্যাক ${suffix}` } },
        columns: { amountMoney: true, direction: true, side: true },
        with: { category: { columns: { key: true } } },
      });
    expect(await money()).toEqual([
      {
        amountMoney: 3000,
        direction: "out",
        side: "dairy",
        category: { key: "breeding_costs" },
      },
    ]);
    expect(await its()).toMatchObject({ left: 10, low: false });
    // The money put right is what the straws came to, on their own line too.
    const [paid] = await scratchDb().query.moneyEvent.findMany({
      where: { counterparty: { name: `ব্র্যাক ${suffix}` } },
      columns: { id: true },
    });
    const correct = (from: number, to: number) =>
      client.money.correctEntered({
        id: paid?.id ?? "",
        reason: "রসিদ দেখে",
        changes: { amountMoney: { from, to } },
      });
    await correct(3000, 3200);
    const put = await its();
    expect(put?.movements[0]?.priceMoney).toBe(3200);
    await correct(3200, 3000);
    await client.semen.correctMove({
      id,
      reason: "দুবার লেখা",
      changes: { voided: { from: false, to: true } },
    });
    expect(await money()).toEqual([]);
    expect(await its()).toMatchObject({ left: 0, low: true, movements: [] });
    await client.semen.move({ ...said, key: `again-${suffix}` });
  });

  it("are given by what each Service says, however its number was written", async () => {
    await serve(heifers[0] ?? "", "হলস্টেইন, স্ট্র নং brac ১০২", "2084-02-01");
    await serve(heifers[1] ?? "", "ACI-7", "2084-02-02");
    expect(await its()).toMatchObject({
      left: 9,
      low: false,
      results: { attempts: 1, answered: 0, took: 0 },
    });
    // Back in heat three weeks on, and given it again: that Attempt did not take.
    await serve(heifers[0] ?? "", "BRAC 102", "2084-02-23");
    expect(await its()).toMatchObject({
      left: 8,
      low: true,
      results: { attempts: 2, answered: 1, took: 0 },
    });
  });

  it("are what was counted, and fewer where some were lost", async () => {
    const { client } = await as("manager");
    const move = (kind: "lost" | "counted" | "bought", straws: number) =>
      client.semen.move({ semenId: straw, kind, straws, movedOn: TODAY });
    await move("counted", 5);
    expect(await its()).toMatchObject({ left: 5 });
    const later = await createTestClient(appRouter, {
      as: "manager",
      clock: new FakeClock(`${TODAY}T08:00:00.000Z`),
    });
    await later.client.semen.move({
      semenId: straw,
      kind: "lost",
      straws: 2,
      movedOn: TODAY,
      note: "নাইট্রোজেন শেষ",
    });
    expect(await its()).toMatchObject({ left: 3 });
    await expect(move("bought", 0)).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(await client.semen.toGive()).toEqual([
      { code: "BRAC-102", about: "হলস্টেইন ১০০%", left: 3 },
    ]);
  });

  it("have each a number of their own, and are the Owner's, the Manager's and the Vet's to read", async () => {
    const { client } = await as("manager");
    await expect(
      client.semen.add({ code: "Brac 102", about: null, keepAtLeast: null })
    ).rejects.toMatchObject({ data: { refusal: "straw_exists" } });
    await expect(
      client.semen.add({ code: "--", about: null, keepAtLeast: null })
    ).rejects.toMatchObject({ data: { refusal: "straw_has_no_number" } });
    await client.semen.retire({ id: straw });
    expect(await client.semen.toGive()).toEqual([]);
    await client.semen.bringBack({ id: straw });
    const vet = await as("vet");
    const read = await vet.client.semen.list();
    expect(read).toHaveLength(1);
    // Whoever serves her may be Barn Staff, whose box offers the straws; what came of each is not theirs.
    const staff = await as("staff");
    const offered = await staff.client.semen.toGive();
    expect(offered.map((one) => one.code)).toEqual(["BRAC-102"]);
    await expect(staff.client.semen.list()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});

describe("the breeding calendar", () => {
  it("has each served heifer's return and check, and what has happened, in its month", async () => {
    const { client } = await as("vet");
    const eventsOf = async (month: string, tagNumber: string) => {
      const all = await client.breeding.calendar({ month });
      return all
        .filter((one) => one.tagNumber === tagNumber)
        .map((one) => [one.kind, one.day]);
    };
    expect(await eventsOf("2084-02", heifers[0] ?? "")).toEqual([
      ["served", "2084-02-01"],
      ["served", "2084-02-23"],
    ]);
    expect(await eventsOf("2084-03", heifers[0] ?? "")).toEqual([
      ["return_heat", "2084-03-12"],
    ]);
    // Forty-five days from the 23rd of February, in a leap year.
    expect(await eventsOf("2084-04", heifers[0] ?? "")).toEqual([
      ["pregnancy_check", "2084-04-08"],
    ]);
    expect(await eventsOf("2084-03", heifers[2] ?? "")).toEqual([]);
  });
});
