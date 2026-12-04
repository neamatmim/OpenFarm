import { FakeClock, scratchDb } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// The farm's paper weigh-ins, pasted from a spreadsheet at once: each written as one typed on her page is, the same sheet
// safe to send twice, and every one not taken named with its row handed back.

const suffix = `sheet-${Date.now()}`;
const NOW = "2054-06-10T06:00:00.000Z";

const as = (role: "manager" | "vet") =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(NOW) });

let one = "";
let other = "";

const boughtIn = async (penId: string, arrivedAt: string) => {
  const { client } = await as("manager");
  const taken = await client.intakes.record({
    penId,
    sex: "male",
    seller: { name: `ব্যাপারী ${suffix}` },
    purchasePriceMoney: 60_000,
    weightKg: 200,
    estimatedAgeMonths: 20,
    paymentMethod: "cash",
    arrivedAt: new Date(arrivedAt),
  });
  return taken.tagNumber;
};

const send = async (sheet: string, check = false) => {
  const { client } = await as("manager");
  return await client.animals.importWeighIns({ sheet, check });
};

const readings = async (tagNumber: string) => {
  const { client } = await as("manager");
  const her = await client.animals.get({ tagNumber });
  return her.weighIns
    .map((each) => [each.weighedAt.toISOString(), each.weightKg] as const)
    .toSorted(([a], [b]) => a.localeCompare(b));
};

beforeAll(async () => {
  const { client } = await as("manager");
  const shed = await client.sheds.create({ name: suffix });
  const pen = await client.sheds.pens.create({
    shedId: shed.id,
    name: `কোয়ারেন্টিন ${suffix}`,
    quarantine: true,
  });
  one = await boughtIn(pen.id, "2054-02-05T06:00:00.000Z");
  other = await boughtIn(pen.id, "2054-03-05T06:00:00.000Z");
});

describe("a pasted sheet of paper weigh-ins", () => {
  it("says what it would come to when checked, and keeps nothing", async () => {
    const before = await readings(one);
    expect(
      await send(`tag,20/2/2054,20/3/2054\n${one},212,231\n${other},,209`, true)
    ).toMatchObject({ checked: true, taken: 3, already: 0, refused: [] });
    expect(await readings(one)).toEqual(before);
  });

  it("writes each on its own day, with its own trail, whatever order the rows are in", async () => {
    expect(
      await send(
        `ট্যাগ\tতারিখ\tওজন\n${one}\t২০/৩/২০৫৪\t২৩১\n${one}\t20/2/2054\t212 kg\n${other}\t2054-03-20\t209`
      )
    ).toMatchObject({
      checked: false,
      taken: 3,
      doubted: [],
      refused: [],
      leftOver: "",
    });
    const hers = await readings(one);
    expect(hers.slice(-2)).toEqual([
      ["2054-02-20T01:00:00.000Z", 212],
      ["2054-03-20T01:00:00.000Z", 231],
    ]);
    const ids = await scratchDb().query.weighIn.findMany({
      where: { weightKg: "231.00" },
      columns: { id: true },
    });
    const trail = await scratchDb().query.auditEvent.findMany({
      where: { entityId: { in: ids.map((row) => row.id) } },
      columns: { action: true },
    });
    expect(trail).toEqual([{ action: "create" }]);
  });

  it("passes over what is there already, so the same sheet may be sent twice", async () => {
    const before = await readings(one);
    expect(await send(`tag,20/2/2054,20/3/2054\n${one},212,231`)).toMatchObject(
      { taken: 0, already: 2, refused: [], leftOver: "" }
    );
    expect(await readings(one)).toEqual(before);
  });

  it("takes no weight of an animal from before it was born", async () => {
    const { client } = await as("manager");
    const shed = await client.sheds.create({ name: `বাছুর ${suffix}` });
    const { id: penId } = await client.sheds.pens.create({
      shedId: shed.id,
      name: `বাছুর ${suffix}`,
    });
    const calf = await client.animals.register({
      sex: "male",
      side: "dairy",
      state: "calf",
      penId,
      source: "born",
      birthDate: new Date("2054-04-01T00:00:00.000Z"),
    });
    const sent = await send(
      [
        "tag,date,weight",
        `${calf.tagNumber},2054-03-20,30`,
        `${calf.tagNumber},2054-04-20,45`,
      ].join("\n")
    );
    expect(sent.taken).toBe(1);
    expect(sent.refused.map((row) => row.refusal)).toEqual([
      "weighed_before_born",
    ]);
  });

  it("names every one it would not take, and hands back only those rows", async () => {
    const sent = await send(
      [
        "tag,date,weight",
        `${one},2054-01-20,190`,
        `${one},2054-03-20,240`,
        "F-9999,2054-03-20,240",
        `${one},2054-04-20,250`,
        `${one},2054-07-20,260`,
        `${other},2054-04-20,মোটা`,
      ].join("\n")
    );
    expect(sent.taken).toBe(1);
    expect(sent.refused.map((row) => [row.line, row.refusal])).toEqual([
      [2, "weighed_before_arrival"],
      [3, "weighed_that_day_already"],
      [4, "no_such_animal"],
      [6, "weighed_in_the_future"],
      [7, "weigh_sheet_weight"],
    ]);
    expect(sent.leftOver.split("\n")).toEqual([
      "tag,date,weight",
      `${one},2054-01-20,190`,
      `${one},2054-03-20,240`,
      "F-9999,2054-03-20,240",
      `${one},2054-07-20,260`,
      `${other},2054-04-20,মোটা`,
    ]);
  });

  it("takes one no animal could have put on, and says it is doubted", async () => {
    expect(await send(`${other},2054-03-25,900`)).toMatchObject({
      taken: 1,
      doubted: [{ tag: other, day: "2054-03-25", weightKg: 900 }],
    });
  });

  it("knows the weight she was bought at, and stands after she came on the day she came", async () => {
    expect(await send(`${other},2054-03-05,200`)).toMatchObject({
      taken: 0,
      already: 1,
    });
    expect(await send(`${other},2054-03-05,196`)).toMatchObject({ taken: 1 });
    const [first] = await readings(other);
    expect(first).toEqual(["2054-03-05T06:00:01.000Z", 196]);
  });

  it("is for those who run the farm", async () => {
    const { client } = await as("vet");
    await expect(
      client.animals.importWeighIns({ sheet: `${one},2054-03-21,232` })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
