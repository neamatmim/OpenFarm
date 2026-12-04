import { FakeClock, scratchDb } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// What each sowing cost and gave, read off the farm's own records: money by hand, a bill, a cut, feed sold, manure on it.

const suffix = `crops-${Date.now()}`;
const NOW = "2060-03-10T06:00:00.000Z";

const as = (role: "owner" | "manager" | "staff", at = NOW) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(at) });

const SAID = {
  field: "উত্তরের জমি",
  landDecimals: 33,
  startedOn: "2059-11-15",
  endedOn: null,
  note: null,
};

let maize = "";
let silage = "";
let inputs = "";
let wages = "";

const readIt = async (id = maize) => {
  const { client } = await as("manager");
  return await client.crops.read({ id });
};

const spend = async (
  amountMoney: number,
  more: { cropId?: string; side?: "dairy"; who?: string } = {}
) => {
  const { client } = await as("manager");
  const { who, ...rest } = more;
  return await client.money.enter({
    categoryId: inputs,
    amountMoney,
    occurredOn: "2059-12-01",
    counterparty: { name: who ?? `সার দোকান ${amountMoney} ${suffix}` },
    ...rest,
  });
};

const cut = async (quantity: number, cropId?: string) => {
  const { client } = await as("manager");
  return await client.stock.receive({
    feedItemId: silage,
    kind: "harvest",
    quantity,
    receivedOn: "2060-03-01",
    cropId,
  });
};

beforeAll(async () => {
  const { client } = await as("manager");
  const item = await client.feed.items.create({
    name: { bn: `সবুজ ভুট্টা ${suffix}` },
    unit: "kg",
  });
  silage = item.id;
  const owner = await as("owner");
  await owner.client.feed.items.setFodderPrice({
    feedItemId: silage,
    fodderPriceMoney: 5,
  });
  const categories = await client.money.categories.list();
  inputs = categories.find((one) => one.key === "crop_inputs")?.id ?? "";
  wages = categories.find((one) => one.key === "wages")?.id ?? "";
  const made = await client.crops.create({ ...SAID, name: `ভুট্টা ${suffix}` });
  maize = made.id;
});

describe("a Crop", () => {
  it("is what was cut at the Fodder Price, less the money written as its", async () => {
    await spend(1500, { cropId: maize });
    // Another field's, or nobody's, is not in it.
    await spend(700);
    await cut(1000, maize);
    expect(await readIt()).toMatchObject({
      costMoney: 1500,
      cutWorthMoney: 5000,
      resultMoney: 3500,
      costPerUnitMoney: 1.5,
      costsByCategory: [{ amountMoney: 1500 }],
    });
  });

  it("gives more where it is sold for more, and no more of it than it gave", async () => {
    const { client } = await as("manager");
    const sell = (quantity: number, worthMoney: number) =>
      client.farmProducts.sell({
        source: "feed",
        id: silage,
        quantity,
        worthMoney,
        buyer: { name: `ক্রেতা ${suffix}` },
        soldOn: "2060-03-05",
        cropId: maize,
      });
    await sell(200, 1800);
    // 800 kg kept at ৳5, and what 200 kg fetched.
    expect(await readIt()).toMatchObject({
      soldOverMoney: 800,
      gaveMoney: 5800,
      resultMoney: 4300,
    });
    await cut(500);
    await expect(sell(801, 8000)).rejects.toMatchObject({
      data: { refusal: "more_than_the_crop_gave", most: 800 },
    });
  });

  it("takes in records written before it, and lets them go, a record being one Crop's or none", async () => {
    const { client } = await as("manager");
    const bill = await client.suppliers.writeBills({
      rows: [
        {
          name: `বীজ ঘর ${suffix}`,
          amountMoney: 900,
          owedOn: "2059-12-10",
          categoryId: inputs,
        },
      ],
    });
    const offered = await client.crops.toAdd({ id: maize });
    expect(
      offered.map((one) => [one.what, one.amountMoney]).toSorted()
    ).toEqual(
      [
        ["bill", 900],
        ["cut", 2500],
        ["money", 700],
      ].toSorted()
    );
    await client.crops.say({
      cropId: maize,
      records: offered.map(({ what, id }) => ({ what, id })),
    });
    expect(await readIt()).toMatchObject({
      costMoney: 3100,
      cutWorthMoney: 7500,
      entries: expect.arrayContaining([
        expect.objectContaining({ what: "bill", id: bill.id }),
      ]),
    });
    expect(await client.crops.toAdd({ id: maize })).toEqual([]);
    const napier = await client.crops.create({
      ...SAID,
      name: `নেপিয়ার ${suffix}`,
    });
    // Moved to another Crop, it leaves the first.
    await client.crops.say({
      cropId: napier.id,
      records: [{ what: "bill", id: bill.id }],
    });
    const other = await readIt(napier.id);
    expect(other.costMoney).toBe(900);
    const first = await readIt();
    expect(first.costMoney).toBe(2200);
    await client.crops.say({
      cropId: null,
      records: [{ what: "bill", id: bill.id }],
    });
    const gone = await readIt(napier.id);
    expect(gone.costMoney).toBe(0);
  });

  it("keeps a cut its sales were of, and forgets a record taken off the books", async () => {
    const { client } = await as("manager");
    const now = await readIt();
    const cuts = now.entries.filter((one) => one.what === "cut");
    await expect(
      client.crops.say({
        cropId: null,
        records: cuts.map(({ what, id }) => ({ what, id })),
      })
    ).rejects.toMatchObject({ data: { refusal: "the_crop_sold_of_it" } });
    // Let go with what was sold of them, whichever is named first, and given back the same way.
    const its = [...cuts, ...now.entries.filter((one) => one.what === "sale")];
    const records = its.map(({ what, id }) => ({ what, id }));
    await client.crops.say({ cropId: null, records });
    const without = await readIt();
    expect(without.gaveMoney).toBe(0);
    await client.crops.say({ cropId: maize, records: records.toReversed() });
    const again = await readIt();
    expect(again.gaveMoney).toBe(now.gaveMoney);
    const spent = now.entries.find((one) => one.amountMoney === 700);
    await client.money.correctEntered({
      id: spent?.id ?? "",
      reason: "দুবার লেখা",
      changes: { voided: { from: false, to: true } },
    });
    expect(await readIt()).toMatchObject({ costMoney: 1500 });
  });

  it("has no wage, no Side's money and no feed that was bought", async () => {
    const { client } = await as("manager");
    const notIts = { data: { refusal: "not_a_crops_money" } };
    await expect(
      client.money.enter({
        categoryId: wages,
        amountMoney: 9000,
        occurredOn: "2059-12-01",
        counterparty: { name: `শ্রমিক ${suffix}` },
        wageMonth: "2059-11",
        cropId: maize,
      })
    ).rejects.toMatchObject(notIts);
    await expect(
      spend(50, { cropId: maize, side: "dairy" })
    ).rejects.toMatchObject(notIts);
    // Nothing refused was written.
    const left = await scratchDb().query.moneyEvent.findMany({
      where: { categoryId: wages, wageMonth: "2059-11" },
    });
    expect(left).toEqual([]);
    await expect(
      client.stock.receive({
        feedItemId: silage,
        kind: "purchase",
        quantity: 10,
        priceMoney: 80,
        seller: { name: `বিক্রেতা ${suffix}` },
        receivedOn: "2060-03-01",
        cropId: maize,
      })
    ).rejects.toMatchObject({ data: { refusal: "not_a_cut" } });
    // Nor is its money put right into a Side's.
    const its = await readIt();
    const spent = its.entries.find((one) => one.what === "money");
    await expect(
      client.money.correctEntered({
        id: spent?.id ?? "",
        reason: "দুধের",
        changes: { side: { from: null, to: "dairy" } },
      })
    ).rejects.toMatchObject(notIts);
  });

  it("says the manure put on its land, and what was taken for it standing, the part left owing with it", async () => {
    const { client } = await as("manager");
    const before = await readIt();
    const manure = await client.farmProducts.create({
      nameBn: `জৈব সার ${suffix}`,
      unit: "sack",
    });
    await client.farmProducts.move({
      productId: manure.id,
      kind: "made",
      quantity: 40,
      movedOn: "2059-11-16",
    });
    await client.farmProducts.move({
      productId: manure.id,
      kind: "used",
      quantity: 30,
      movedOn: "2059-11-20",
      cropId: maize,
    });
    const categories = await client.money.categories.list();
    await client.receivables.sellOnCredit({
      buyer: { name: `ক্ষেতের ক্রেতা ${suffix}` },
      categoryId:
        categories.find((one) => one.key === "manure_sales")?.id ?? "",
      worthMoney: 1000,
      paidNowMoney: 400,
      soldOn: "2060-03-06",
      cropId: maize,
    });
    const after = await readIt();
    expect(after.takingsMoney).toBe(1000);
    expect(after.resultMoney).toBe(before.resultMoney + 1000);
    expect(after.entries.find((one) => one.what === "manure")).toMatchObject({
      quantity: 30,
      unit: "sack",
      amountMoney: null,
    });
  });

  it("is ended and begun again, its days in order and its name its own", async () => {
    const { client } = await as("manager");
    const said = { ...SAID, name: `ভুট্টা ${suffix}` };
    await client.crops.update({ ...said, id: maize, endedOn: "2060-03-08" });
    const list = await client.crops.list();
    expect(list.at(-1)).toMatchObject({ id: maize, endedOn: "2060-03-08" });
    await client.crops.update({ ...said, id: maize });
    await expect(
      client.crops.update({ ...said, id: maize, endedOn: "2059-11-14" })
    ).rejects.toMatchObject({
      data: { refusal: "crop_ended_before_it_began" },
    });
    await expect(client.crops.create(said)).rejects.toMatchObject({
      data: { refusal: "crop_exists" },
    });
  });

  it("is not Barn Staff's to read", async () => {
    const { client } = await as("staff");
    await expect(client.crops.list()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
