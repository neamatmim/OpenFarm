import { FakeClock, scratchDb } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// Feed bought on one bill (the Owner, 2026-12-11): the seller, the day, the invoice and the way it was paid said once,
// over as many feeds as came; each its own Feed Purchase, all of them or none.

const suffix = `feed-bill-${Date.now()}`;
const NOW = "2062-03-10T06:00:00.000Z";
const SELLER = `হাজী ট্রেডার্স ${suffix}`;

const as = (role: "owner" | "manager") =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(NOW) });

let bran = "";
let cake = "";
let salt = "";

const aFeed = async (name: string, bagSizeKg?: number) => {
  const { client } = await as("manager");
  const made = await client.feed.items.create({
    name: { bn: `${name} ${suffix}` },
  });
  if (bagSizeKg !== undefined) {
    await client.feed.items.setBagSize({ feedItemId: made.id, bagSizeKg });
  }
  return made.id;
};

const lotsOf = (ids: readonly string[]) =>
  scratchDb().query.feedIn.findMany({
    where: { id: { in: [...ids] } },
    columns: {
      id: true,
      quantity: true,
      priceMoney: true,
      paidAtDeliveryMoney: true,
      supplierInvoiceId: true,
    },
  });

beforeAll(async () => {
  bran = await aFeed("ভুসি", 37);
  cake = await aFeed("খৈল");
  salt = await aFeed("লবণ");
});

describe("feed bought on one bill", () => {
  it("writes each feed as its own lot on the one invoice, the door's payment shared by price", async () => {
    const { client } = await as("manager");
    const lines = [
      {
        id: crypto.randomUUID(),
        feedItemId: bran,
        pack: { kind: "bag" as const, count: 20 },
        priceMoney: 30_000,
      },
      {
        id: crypto.randomUUID(),
        feedItemId: cake,
        pack: { kind: "maund" as const, count: 5 },
        priceMoney: 20_000,
      },
      {
        id: crypto.randomUUID(),
        feedItemId: salt,
        quantity: 100,
        priceMoney: 10_000,
        lotNumber: `L-${suffix}`,
      },
    ];

    const { ids } = await client.stock.receiveBill({
      seller: { name: SELLER },
      invoice: {
        number: `INV-1-${suffix}`,
        invoicedOn: "2062-03-09",
        dueOn: "2062-04-09",
      },
      paidAtDeliveryMoney: 6000,
      receivedOn: "2062-03-09",
      paymentMethod: "cash",
      lines,
    });

    const lots = await lotsOf(ids);
    const of = (id: string) => lots.find((one) => one.id === id);
    expect(of(ids[0] ?? "")).toMatchObject({
      // Twenty bags of thirty-seven kilos.
      quantity: "740.0",
      priceMoney: 30_000,
      paidAtDeliveryMoney: 3000,
    });
    // Five maunds of forty kilos.
    expect(of(ids[1] ?? "")).toMatchObject({
      quantity: "200.0",
      paidAtDeliveryMoney: 2000,
    });
    expect(of(ids[2] ?? "")).toMatchObject({ paidAtDeliveryMoney: 1000 });
    expect(new Set(lots.map((one) => one.supplierInvoiceId)).size).toBe(1);
    const paidAtTheDoor = await scratchDb().query.moneyEvent.findMany({
      where: { source: "feed_in", sourceId: { in: ids } },
      columns: { amountMoney: true },
    });
    expect(paidAtTheDoor.reduce((sum, one) => sum + one.amountMoney, 0)).toBe(
      6000
    );
  });

  it("shares what bringing the lorry cost over every feed on it", async () => {
    const { client } = await as("manager");
    const { ids } = await client.stock.receiveBill({
      seller: { name: SELLER },
      receivedOn: "2062-03-09",
      paymentMethod: "cash",
      lines: [
        {
          id: crypto.randomUUID(),
          feedItemId: cake,
          quantity: 300,
          priceMoney: 15_000,
        },
        {
          id: crypto.randomUUID(),
          feedItemId: salt,
          quantity: 100,
          priceMoney: 3000,
        },
      ],
      carriage: {
        amountMoney: 800,
        paidTo: { name: `ভ্যান চালক ${suffix}` },
        paymentMethod: "cash",
      },
    });

    const shares = await scratchDb().query.feedCarriageLot.findMany({
      where: { feedInId: { in: ids } },
      columns: { feedInId: true, shareMoney: true },
    });
    expect(shares.map((one) => one.shareMoney).toSorted()).toEqual([200, 600]);
    expect(new Set(shares.map((one) => one.feedInId))).toEqual(new Set(ids));
  });

  it("is the same bill when it is sent twice", async () => {
    const { client } = await as("manager");
    const bill = {
      seller: { name: SELLER },
      receivedOn: "2062-03-09",
      paymentMethod: "cash" as const,
      lines: [
        {
          id: crypto.randomUUID(),
          feedItemId: salt,
          quantity: 10,
          priceMoney: 300,
        },
        {
          id: crypto.randomUUID(),
          feedItemId: cake,
          quantity: 10,
          priceMoney: 500,
        },
      ],
      carriage: {
        amountMoney: 100,
        paidTo: { name: `ভ্যান চালক ${suffix}` },
        paymentMethod: "cash" as const,
      },
      carriageId: crypto.randomUUID(),
    };

    await client.stock.receiveBill(bill);
    await client.stock.receiveBill(bill);

    const ids = bill.lines.map((one) => one.id);
    expect(await lotsOf(ids)).toHaveLength(2);
    const carried = await scratchDb().query.feedCarriage.findMany({
      where: { id: bill.carriageId },
    });
    expect(carried).toHaveLength(1);
  });

  it("writes nothing where one feed on it is refused", async () => {
    const { client } = await as("manager");
    const fine = crypto.randomUUID();
    await expect(
      client.stock.receiveBill({
        seller: { name: SELLER },
        receivedOn: "2062-03-09",
        paymentMethod: "cash",
        lines: [
          { id: fine, feedItemId: salt, quantity: 10, priceMoney: 300 },
          // Salt has no bag weight said: its bags cannot be turned into kilos.
          {
            id: crypto.randomUUID(),
            feedItemId: salt,
            pack: { kind: "bag", count: 2 },
            priceMoney: 300,
          },
        ],
      })
    ).rejects.toMatchObject({ data: { refusal: "bag_size_unknown" } });
    expect(await lotsOf([fine])).toEqual([]);
  });

  it("is paid at the door no more than the bill comes to", async () => {
    const { client } = await as("manager");
    await expect(
      client.stock.receiveBill({
        seller: { name: SELLER },
        invoice: {
          number: `INV-2-${suffix}`,
          invoicedOn: "2062-03-09",
          dueOn: "2062-04-09",
        },
        paidAtDeliveryMoney: 900,
        receivedOn: "2062-03-09",
        paymentMethod: "cash",
        lines: [
          {
            id: crypto.randomUUID(),
            feedItemId: salt,
            quantity: 10,
            priceMoney: 300,
          },
          {
            id: crypto.randomUUID(),
            feedItemId: cake,
            quantity: 10,
            priceMoney: 500,
          },
        ],
      })
    ).rejects.toMatchObject({
      data: { refusal: "supplier_payment_limit" },
    });
  });
});
