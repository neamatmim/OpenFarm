import { FakeClock, scratchDb } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// Grass, silage and organic manure sold out of the farm's stores: one record takes it out, books what was paid, and leaves
// the rest in the buyer's Receivable. And a Farm Product's own store: made, put on the land, counted.

const suffix = `store-sale-${Date.now()}`;
const NOW = "2059-06-10T06:00:00.000Z";

const as = (role: "owner" | "manager" | "staff", at = NOW) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(at) });

const BUYER = `পাশের খামার ${suffix}`;

let silage = "";
let manure = "";

const line = async () => {
  const { client } = await as("manager");
  const list = await client.stock.onHand();
  return list.find((one) => one.feedItemId === silage);
};

const product = async () => {
  const { client } = await as("manager");
  const list = await client.farmProducts.list();
  return list.find((one) => one.id === manure);
};

const owes = async () => {
  const { client } = await as("manager");
  const list = await client.receivables.list();
  return list.find((one) => one.name === BUYER)?.owingMoney ?? 0;
};

const money = (source: "feed_sale" | "product_sale") =>
  scratchDb().query.moneyEvent.findMany({
    // This file's own: the database is every file's.
    where: { source, counterparty: { name: BUYER } },
    columns: { amountMoney: true, direction: true },
    with: { category: { columns: { key: true } } },
    orderBy: { recordedAt: "asc", id: "asc" },
  });

const sell = async (
  said: {
    source?: "feed" | "product";
    quantity: number;
    worthMoney: number;
    soldOn?: string;
    credit?: { paidNowMoney: number; promisedBy?: string };
  },
  key?: string
) => {
  const { client } = await as("manager");
  return await client.farmProducts.sell({
    key,
    source: "feed",
    id: said.source === "product" ? manure : silage,
    buyer: { name: BUYER },
    soldOn: "2059-06-09",
    ...said,
  });
};

beforeAll(async () => {
  const { client } = await as("manager");
  const item = await client.feed.items.create({
    name: { bn: `ভুট্টার সাইলেজ ${suffix}` },
    unit: "kg",
  });
  silage = item.id;
  const owner = await as("owner");
  await owner.client.feed.items.setFodderPrice({
    feedItemId: silage,
    fodderPriceMoney: 5,
  });
  await client.stock.receive({
    feedItemId: silage,
    kind: "harvest",
    quantity: 1000,
    receivedOn: "2059-06-01",
  });
  const made = await client.farmProducts.create({
    nameBn: `জৈব সার ${suffix}`,
    unit: "sack",
  });
  manure = made.id;
});

describe("feed sold out of the store", () => {
  it("is less in the store at the price it had, and money that day under its own Category", async () => {
    const said = { quantity: 200, worthMoney: 1800 };
    await sell(said, `k-${suffix}`);
    // The same form sent again is the same form.
    await sell(said, `k-${suffix}`);
    expect(await line()).toMatchObject({
      onHand: 800,
      averagePriceMoney: 5,
      valueMoney: 4000,
      // Sold is not fed: it says nothing of how long the rest will last.
      fedPerDay: null,
    });
    expect(await money("feed_sale")).toEqual([
      { amountMoney: 1800, direction: "in", category: { key: "feed_sale" } },
    ]);
    expect(await owes()).toBe(0);
  });

  it("is left owing in the buyer's Receivable, and no money where nothing was paid", async () => {
    await sell({
      quantity: 100,
      worthMoney: 900,
      credit: { paidNowMoney: 300, promisedBy: "2059-06-30" },
    });
    await sell({
      quantity: 50,
      worthMoney: 450,
      credit: { paidNowMoney: 0 },
    });
    expect(await owes()).toBe(1050);
    const booked = await money("feed_sale");
    expect(booked.map((one) => one.amountMoney)).toEqual([1800, 300]);
    const { client } = await as("manager");
    const list = await client.receivables.list();
    const his = list.find((one) => one.name === BUYER);
    expect(his?.kinds[0]?.category?.nameBn).toBe("ঘাস ও খাবার বিক্রি");
  });

  it("is refused for more than the store held from that day on, or more paid than it came to", async () => {
    await expect(
      sell({ quantity: 651, worthMoney: 100 })
    ).rejects.toMatchObject({
      data: { refusal: "not_that_much_in_the_store", most: 650 },
    });
    await expect(
      sell({ quantity: 1, worthMoney: 100, soldOn: "2059-05-30" })
    ).rejects.toMatchObject({
      data: { refusal: "not_that_much_in_the_store", most: 0 },
    });
    await expect(
      sell({
        quantity: 1,
        worthMoney: 100,
        credit: { paidNowMoney: 101 },
      })
    ).rejects.toMatchObject({ data: { refusal: "paid_more_than_price" } });
  });

  it("is put right by taking it back, and not once he has paid towards it", async () => {
    const { client } = await as("manager");
    const sales = await client.farmProducts.sales();
    const reason = {
      reason: "ভুল লেখা",
      changes: { voided: { from: false, to: true as const } },
    };
    const wholly = sales.find((one) => one.leftOwingMoney === 450);
    const partly = sales.find((one) => one.leftOwingMoney === 600);
    // How much was left owing is the sale's to say, not the Receivable's.
    const list = await client.receivables.list();
    const owed = list
      .find((one) => one.name === BUYER)
      ?.kinds[0]?.items.find((one) => one.receivableMoney === 450);
    await expect(
      client.receivables.correctStated({
        id: owed?.id ?? "",
        reason: "কম",
        changes: { amountMoney: { from: 450, to: 400 } },
      })
    ).rejects.toMatchObject({ data: { refusal: "its_store_sale_says" } });
    await client.receivables.pay({
      buyer: BUYER,
      kind: "other",
      categoryId: list.find((one) => one.name === BUYER)?.kinds[0]?.category
        ?.id,
      amountMoney: 100,
      paidOn: "2059-06-10",
    });
    await expect(
      client.farmProducts.correctSale({ id: partly?.id ?? "", ...reason })
    ).rejects.toMatchObject({ data: { refusal: "paid_on_by_this_buyer" } });
    await client.farmProducts.correctSale({ id: wholly?.id ?? "", ...reason });
    expect(await owes()).toBe(500);
    const after = await line();
    expect(after?.onHand).toBe(700);
  });

  it("keeps the cut it was sold from as big as what was sold of it", async () => {
    const { client } = await as("manager");
    const grass = await client.feed.items.create({
      name: { bn: `নেপিয়ার ${suffix}` },
      unit: "kg",
    });
    const cut = await client.stock.receive({
      feedItemId: grass.id,
      kind: "harvest",
      quantity: 1000,
      receivedOn: "2059-06-01",
    });
    await client.farmProducts.sell({
      source: "feed",
      id: grass.id,
      buyer: { name: BUYER },
      soldOn: "2059-06-09",
      quantity: 800,
      worthMoney: 4000,
    });
    const correct = (
      changes: Parameters<typeof client.stock.correct>[0]["changes"]
    ) => client.stock.correct({ id: cut.id, reason: "ভুল লেখা", changes });
    const gone = { data: { refusal: "gone_since_it_was_made" } };
    await expect(
      correct({ quantity: { from: 1000, to: 100 } })
    ).rejects.toMatchObject(gone);
    await expect(
      correct({ voided: { from: false, to: true } })
    ).rejects.toMatchObject(gone);
    await expect(
      correct({ receivedOn: { from: "2059-06-01", to: "2059-06-10" } })
    ).rejects.toMatchObject(gone);
    await correct({ quantity: { from: 1000, to: 800 } });
    const list = await client.stock.onHand();
    expect(list.find((one) => one.feedItemId === grass.id)?.onHand).toBe(0);
  });

  it("is not for Barn Staff", async () => {
    const { client } = await as("staff");
    await expect(client.farmProducts.sales()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});

describe("a Farm Product", () => {
  const move = async (
    kind: "made" | "used" | "counted",
    quantity: number,
    movedOn: string
  ) => {
    const { client } = await as("manager");
    return await client.farmProducts.move({
      productId: manure,
      kind,
      quantity,
      movedOn,
    });
  };

  it("is made, put on the farm's land and sold, and a count wins over the book", async () => {
    await move("made", 100, "2059-06-01");
    await move("used", 30, "2059-06-03");
    await sell({ source: "product", quantity: 20, worthMoney: 4000 });
    const now = await product();
    expect(now?.onHand).toBe(50);
    // What was sold stands among what became of it, with who took it.
    expect(now?.moves.map((one) => [one.kind, one.quantity, one.note])).toEqual(
      [
        ["sold", 20, BUYER],
        ["used", 30, null],
        ["made", 100, null],
      ]
    );
    expect(await money("product_sale")).toEqual([
      { amountMoney: 4000, direction: "in", category: { key: "product_sale" } },
    ]);
    await move("counted", 47, "2059-06-10");
    expect(await product()).toMatchObject({ onHand: 47 });
  });

  it("is never used or sold beyond what there was, nor its making taken back from under what went", async () => {
    await expect(move("used", 48, "2059-06-10")).rejects.toMatchObject({
      data: { refusal: "not_that_much_in_the_store", most: 47 },
    });
    const now = await product();
    const made = now?.moves.find((one) => one.kind === "made");
    const { client } = await as("manager");
    await expect(
      client.farmProducts.correctMove({
        id: made?.id ?? "",
        reason: "ভুল",
        changes: { voided: { from: false, to: true } },
      })
    ).rejects.toMatchObject({ data: { refusal: "gone_since_it_was_made" } });
    const counted = now?.moves.find((one) => one.kind === "counted");
    await client.farmProducts.correctMove({
      id: counted?.id ?? "",
      reason: "ভুল গোনা",
      changes: { voided: { from: false, to: true } },
    });
    expect(await product()).toMatchObject({ onHand: 50 });
  });

  it("is written once, however often the same form arrives", async () => {
    const { client } = await as("manager");
    const said = {
      key: `made-${suffix}`,
      productId: manure,
      kind: "made" as const,
      quantity: 5,
      movedOn: "2059-06-10",
    };
    const { id } = await client.farmProducts.move(said);
    const again = await client.farmProducts.move(said);
    expect(again.id).toBe(id);
    expect(await product()).toMatchObject({ onHand: 55 });
    await client.farmProducts.correctMove({
      id,
      reason: "পরীক্ষা",
      changes: { voided: { from: false, to: true } },
    });
  });

  it("is written once, and retired without losing what became of it", async () => {
    const { client } = await as("manager");
    await expect(
      client.farmProducts.create({ nameBn: `জৈব সার ${suffix}`, unit: "kg" })
    ).rejects.toMatchObject({ data: { refusal: "farm_product_exists" } });
    await client.farmProducts.retire({ id: manure });
    await expect(move("made", 1, "2059-06-10")).rejects.toMatchObject({
      data: { refusal: "farm_product_retired" },
    });
    await client.farmProducts.restore({ id: manure });
    expect(await product()).toMatchObject({ onHand: 50, retiredAt: null });
  });
});
