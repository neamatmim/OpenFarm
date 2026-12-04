import { FakeClock, scratchDb } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// What the Crops came to in a month: what was spent on them leaves the Overheads and goes nowhere else, and what they gave is
// the farm's at the price its animals are charged for it.

const suffix = `crops-month-${Date.now()}`;
const NOW = "2062-05-20T06:00:00.000Z";
const SHOP = `বীজ ঘর ${suffix}`;

const as = (role: "owner" | "manager") =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(NOW) });

let napier = "";
let grass = "";
let inputs = "";

const monthOf = async (month: string) => {
  const { client } = await as("owner");
  const { figures } = await client.monthlyReport.month({ month });
  return {
    overheads: figures.overheads.amount,
    crops: figures.crops,
    results: figures.results,
  };
};

const say = async (
  role: "owner" | "manager",
  cropId: string | null,
  ...records: { what: "money" | "bill" | "cut"; id: string }[]
) => {
  const { client } = await as(role);
  return await client.crops.say({ cropId, records });
};

beforeAll(async () => {
  const manager = await as("manager");
  const owner = await as("owner");
  const item = await manager.client.feed.items.create({
    name: { bn: `নেপিয়ার ${suffix}` },
    unit: "kg",
  });
  grass = item.id;
  await owner.client.feed.items.setFodderPrice({
    feedItemId: grass,
    fodderPriceMoney: 5,
  });
  const categories = await manager.client.money.categories.list();
  inputs = categories.find((one) => one.key === "crop_inputs")?.id ?? "";
  const made = await manager.client.crops.create({
    name: `নেপিয়ার ২০৬২ ${suffix}`,
    field: null,
    landDecimals: null,
    startedOn: "2062-03-01",
    endedOn: null,
    note: null,
  });
  napier = made.id;
});

let spent = "";

describe("the Crops in a month", () => {
  it("take what was spent on them out of the Overheads, and leave the farm's result where it was", async () => {
    const { client } = await as("manager");
    const { id } = await client.money.enter({
      categoryId: inputs,
      amountMoney: 1500,
      occurredOn: "2062-04-05",
      counterparty: { name: SHOP },
    });
    spent = id;
    const before = await monthOf("2062-04");
    expect(before).toMatchObject({
      overheads: 1500,
      crops: { costMoney: 0, gaveMoney: 0 },
    });
    await say("manager", napier, { what: "money", id });
    const after = await monthOf("2062-04");
    expect(after).toMatchObject({
      overheads: 0,
      crops: { costMoney: 1500, resultMoney: -1500 },
    });
    expect(after.results.farm.afterOverheadsMoney).toBe(
      before.results.farm.afterOverheadsMoney
    );
  });

  it("give the farm their cuts at the Fodder Price, and what a sale fetched over it", async () => {
    const { client } = await as("manager");
    await client.stock.receive({
      feedItemId: grass,
      kind: "harvest",
      quantity: 1000,
      receivedOn: "2062-04-10",
      cropId: napier,
    });
    // Cut, but nobody's: nothing is said of it here.
    await client.stock.receive({
      feedItemId: grass,
      kind: "harvest",
      quantity: 300,
      receivedOn: "2062-04-11",
    });
    await client.farmProducts.sell({
      source: "feed",
      id: grass,
      quantity: 200,
      worthMoney: 1800,
      buyer: { name: `ঘাস ক্রেতা ${suffix}` },
      soldOn: "2062-05-02",
      cropId: napier,
    });
    const april = await monthOf("2062-04");
    expect(april.crops).toMatchObject({
      cutWorthMoney: 5000,
      broughtInMoney: 0,
      resultMoney: 3500,
    });
    expect(april.results.farm).toMatchObject({
      broughtInMoney: 0,
      afterOverheadsMoney: 3500,
    });
    const may = await monthOf("2062-05");
    expect(may.crops).toMatchObject({
      cutWorthMoney: 0,
      soldMoney: 1800,
      soldOverMoney: 800,
      broughtInMoney: 1800,
      resultMoney: 800,
    });
    // The two months are what the Crop's own page says.
    const crop = await client.crops.read({ id: napier });
    expect(crop.resultMoney).toBe(3500 + 800);
  });

  it("count a bill as it is paid, and money given ahead the day it meets the bill", async () => {
    const { client } = await as("owner");
    await client.suppliers.giveAdvance({
      key: `advance-${suffix}`,
      name: SHOP,
      categoryId: inputs,
      amountMoney: 1000,
      givenOn: "2062-04-15",
    });
    const { id: invoiceId } = await client.suppliers.writeBills({
      rows: [
        {
          name: SHOP,
          amountMoney: 900,
          owedOn: "2062-04-20",
          categoryId: inputs,
        },
      ],
    });
    const suppliers = await client.suppliers.list();
    const supplierId = suppliers.find((one) => one.name === SHOP)?.id ?? "";
    await say("owner", napier, { what: "bill", id: invoiceId });
    // Given before anybody knew what it would buy, it is the place's; a bill nobody has paid is nothing yet.
    expect(await monthOf("2062-04")).toMatchObject({
      overheads: 1000,
      crops: { costMoney: 1500 },
    });
    await client.suppliers.pay({
      id: crypto.randomUUID(),
      invoiceId,
      amountMoney: 500,
      paidOn: "2062-05-03",
      paymentMethod: "cash",
    });
    await client.suppliers.takeHeld({
      supplierId,
      categoryId: inputs,
      amountMoney: 400,
      usedOn: "2062-05-04",
      becomes: { how: "bill", invoiceId },
    });
    expect(await monthOf("2062-05")).toMatchObject({
      overheads: -400,
      crops: { costMoney: 900 },
    });
    const bySide = await client.costs.bySide({
      from: "2062-04-01",
      to: "2062-05-20",
    });
    expect(bySide.overheads.totalMoney).toBe(600);
    expect(bySide.crops).toMatchObject({ costMoney: 2400, gaveMoney: 5800 });
    // Nobody's again, it is the place's cost as it was.
    await say("owner", null, { what: "bill", id: invoiceId });
    expect(await monthOf("2062-05")).toMatchObject({
      overheads: 500,
      crops: { costMoney: 0 },
    });
  });

  it("change a closed month by the Owner's word alone, which is kept", async () => {
    const { client } = await as("owner");
    await client.monthlyReport.close({ month: "2062-04" });
    const money = { what: "money", id: spent } as const;
    await expect(say("manager", null, money)).rejects.toMatchObject({
      data: { refusal: "month_closed" },
    });
    const closed = await monthOf("2062-04");
    expect(closed.crops.costMoney).toBe(1500);
    await say("owner", null, money);
    const changed = await monthOf("2062-04");
    expect(changed.crops.costMoney).toBe(0);
    const kept = await scratchDb().query.closedMonthChange.findMany({
      where: { recordId: spent },
      columns: { month: true, source: true, change: true },
    });
    expect(kept).toEqual([
      { month: "2062-04", source: "by_hand", change: "corrected" },
    ]);
    // From one Crop to another the month reads the same, and nothing is asked.
    const other = await client.crops.create({
      name: `ভুট্টা ২০৬২ ${suffix}`,
      field: null,
      landDecimals: null,
      startedOn: "2062-03-01",
      endedOn: null,
      note: null,
    });
    const cuts = await client.crops.read({ id: napier });
    const sale = cuts.entries.filter((one) => one.what === "sale");
    await client.crops.say({
      cropId: null,
      records: sale.map(({ what, id }) => ({ what, id })),
    });
    const cut = cuts.entries.find((one) => one.what === "cut")?.id ?? "";
    await say("manager", other.id, { what: "cut", id: cut });
    await expect(
      say("manager", null, { what: "cut", id: cut })
    ).rejects.toMatchObject({ data: { refusal: "month_closed" } });
  });
});
