import { FakeClock, scratchDb } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// What bringing feed here cost (the Owner, 2026-12-11): the lorry's fare and the men who unloaded it, paid to them and
// not to the seller, and carried in the price of the feed it brought — shared by how much of each came.

const suffix = `feed-carriage-${Date.now()}`;
const NOW = "2061-04-10T06:00:00.000Z";
const SELLER = `রহমান ফিডস ${suffix}`;
const DRIVER = `ট্রাক চালক ${suffix}`;

const as = (role: "owner" | "manager" | "staff") =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(NOW) });

let bran = "";
let cake = "";

const aFeed = async (name: string) => {
  const { client } = await as("manager");
  const made = await client.feed.items.create({
    name: { bn: `${name} ${suffix}` },
  });
  return made.id;
};

const bought = async (
  feedItemId: string,
  quantity: number,
  priceMoney: number,
  more: Record<string, unknown> = {}
) => {
  const { client } = await as("manager");
  return client.stock.receive({
    feedItemId,
    kind: "purchase",
    quantity,
    priceMoney,
    seller: { name: SELLER },
    receivedOn: "2061-04-09",
    ...more,
  });
};

const moneyOf = (source: "feed_in" | "feed_carriage", sourceId: string) =>
  scratchDb().query.moneyEvent.findFirst({
    where: { source, sourceId },
    columns: { amountMoney: true, direction: true },
    with: {
      counterparty: { columns: { name: true } },
      category: { columns: { nameBn: true, key: true } },
    },
  });

const carriageOf = async (lotId: string) => {
  const { client } = await as("manager");
  const lots = await client.stock.feedIn({});
  return lots.find((one) => one.id === lotId)?.carriages ?? [];
};

const pricePerKg = async (feedItemId: string) => {
  const { client } = await as("manager");
  const onHand = await client.stock.onHand();
  const line = onHand.find((one) => one.feedItemId === feedItemId);
  return line?.averagePriceMoney ?? null;
};

beforeAll(async () => {
  bran = await aFeed("ভুসি");
  cake = await aFeed("খৈল");
});

describe("what bringing feed here cost", () => {
  it("is paid to whoever brought it, and carried in the price of the feed, the seller's money untouched", async () => {
    const feed = await aFeed("ভুট্টা");
    const lot = await bought(feed, 1000, 30_000, {
      carriage: {
        amountMoney: 1500,
        note: "গাড়ি ভাড়া",
        paidTo: { name: DRIVER },
        paymentMethod: "cash",
      },
    });

    // The seller is paid for the feed, and the driver for the lorry: two people, two sums.
    expect(await moneyOf("feed_in", lot.id)).toMatchObject({
      amountMoney: 30_000,
      counterparty: { name: SELLER },
    });
    const [carriage] = await carriageOf(lot.id);
    expect(carriage).toMatchObject({
      amountMoney: 1500,
      shareMoney: 1500,
      paidTo: DRIVER,
      note: "গাড়ি ভাড়া",
      lots: 1,
    });
    expect(await moneyOf("feed_carriage", carriage?.id ?? "")).toMatchObject({
      amountMoney: 1500,
      direction: "out",
      counterparty: { name: DRIVER },
      category: { key: "feed_carriage", nameBn: "খাদ্য আনার খরচ" },
    });
    // ৳31,500 over a thousand kilos: what a kilo cost the farm to have here.
    expect(await pricePerKg(feed)).toBeCloseTo(31.5, 2);
  });

  it("brought several feeds on one lorry, is shared by how much of each came", async () => {
    const branLot = await bought(bran, 2000, 40_000);
    const cakeLot = await bought(cake, 500, 25_000);
    const { client } = await as("manager");

    const { id } = await client.stock.carry({
      lotIds: [branLot.id, cakeLot.id],
      paidOn: "2061-04-09",
      amountMoney: 2000,
      paidTo: { name: DRIVER },
      paymentMethod: "cash",
    });

    expect(await carriageOf(branLot.id)).toEqual([
      expect.objectContaining({
        id,
        amountMoney: 2000,
        shareMoney: 1600,
        lots: 2,
      }),
    ]);
    expect(await carriageOf(cakeLot.id)).toEqual([
      expect.objectContaining({ id, shareMoney: 400 }),
    ]);
    // Bran: ৳41,600 over 2,000 kg. Cake: ৳25,400 over 500 kg.
    expect(await pricePerKg(bran)).toBeCloseTo(20.8, 2);
    expect(await pricePerKg(cake)).toBeCloseTo(50.8, 2);
  });

  it("put right, is shared again and its money follows; taken away, leaves the feed at its price", async () => {
    const feed = await aFeed("চালের কুঁড়া");
    const lot = await bought(feed, 1000, 20_000, {
      carriage: {
        amountMoney: 1000,
        paidTo: { name: DRIVER },
        paymentMethod: "cash",
      },
    });
    const [carriage] = await carriageOf(lot.id);
    const id = carriage?.id ?? "";
    const { client } = await as("owner");

    await client.stock.correctCarriage({
      id,
      reason: "ভাড়া ছিল ৮০০",
      changes: { amountMoney: { from: 1000, to: 800 } },
    });
    expect(await moneyOf("feed_carriage", id)).toMatchObject({
      amountMoney: 800,
    });
    expect(await pricePerKg(feed)).toBeCloseTo(20.8, 2);

    await client.stock.correctCarriage({
      id,
      reason: "দুবার লেখা",
      changes: { voided: { from: false, to: true } },
    });
    expect(await moneyOf("feed_carriage", id)).toBeUndefined();
    expect(await carriageOf(lot.id)).toEqual([]);
    expect(await pricePerKg(feed)).toBeCloseTo(20, 2);
  });

  it("follows its lots: one taken away leaves it on the rest, and the last takes it with it", async () => {
    const feed = await aFeed("ঘাস");
    const first = await bought(feed, 300, 3000);
    const second = await bought(feed, 100, 1000);
    const { client: manager } = await as("manager");
    const { id } = await manager.stock.carry({
      lotIds: [first.id, second.id],
      paidOn: "2061-04-09",
      amountMoney: 400,
      paidTo: { name: DRIVER },
      paymentMethod: "cash",
    });
    const { client } = await as("owner");
    const takeAway = (lotId: string) =>
      client.stock.correct({
        id: lotId,
        reason: "ভুল করে লেখা",
        changes: { voided: { from: false, to: true } },
      });

    await takeAway(second.id);
    expect(await carriageOf(first.id)).toEqual([
      expect.objectContaining({ id, shareMoney: 400, lots: 1 }),
    ]);
    expect(await moneyOf("feed_carriage", id)).toMatchObject({
      amountMoney: 400,
    });

    await takeAway(first.id);
    expect(await moneyOf("feed_carriage", id)).toBeUndefined();
  });

  it("is shared again when a lot's quantity is put right", async () => {
    const branLot = await bought(bran, 100, 2000);
    const cakeLot = await bought(cake, 100, 5000);
    const { client: manager } = await as("manager");
    await manager.stock.carry({
      lotIds: [branLot.id, cakeLot.id],
      paidOn: "2061-04-09",
      amountMoney: 1000,
      paidTo: { name: DRIVER },
      paymentMethod: "cash",
    });
    const { client } = await as("owner");

    await client.stock.correct({
      id: branLot.id,
      reason: "৩০০ কেজি এসেছিল",
      changes: { quantity: { from: 100, to: 300 } },
    });

    expect(await carriageOf(branLot.id)).toEqual([
      expect.objectContaining({ shareMoney: 750 }),
    ]);
    expect(await carriageOf(cakeLot.id)).toEqual([
      expect.objectContaining({ shareMoney: 250 }),
    ]);
  });

  it("is carried only by feed bought, and only by the Manager or the Owner", async () => {
    const { client } = await as("manager");
    const cut = await client.stock.receive({
      feedItemId: bran,
      kind: "harvest",
      quantity: 100,
      receivedOn: "2061-04-09",
    });
    await expect(
      client.stock.carry({
        lotIds: [cut.id],
        paidOn: "2061-04-09",
        amountMoney: 300,
        paidTo: { name: DRIVER },
        paymentMethod: "cash",
      })
    ).rejects.toMatchObject({
      data: { refusal: "carriage_only_for_purchases" },
    });
    await expect(
      client.stock.receive({
        feedItemId: bran,
        kind: "harvest",
        quantity: 100,
        receivedOn: "2061-04-09",
        carriage: {
          amountMoney: 300,
          paidTo: { name: DRIVER },
          paymentMethod: "cash",
        },
      })
    ).rejects.toMatchObject({
      data: { refusal: "carriage_only_for_purchases" },
    });
    const lot = await bought(bran, 10, 200);
    const staff = await as("staff");
    await expect(
      staff.client.stock.carry({
        lotIds: [lot.id],
        paidOn: "2061-04-09",
        amountMoney: 50,
        paidTo: { name: DRIVER },
        paymentMethod: "cash",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
