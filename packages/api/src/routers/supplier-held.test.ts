import { FakeClock, scratchDb } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// What a supplier holds of the farm's: money given ahead, goods sent back, a sum let off. It meets his bills for the same
// thing or comes back as money, and is never more than he holds.

const suffix = `held-${Date.now()}`;
const NOW = "2057-06-10T06:00:00.000Z";

const as = (role: "owner" | "manager" | "vet", at = NOW) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(at) });

const SELLER = `করিম ফিড ${suffix}`;
const SHOP = `মা ফার্মেসি ${suffix}`;

const supplier = async (name: string) => {
  const { client } = await as("owner");
  const list = await client.suppliers.list();
  const one = list.find((each) => each.name === name);
  if (!one) {
    throw new Error(`${name} is no supplier`);
  }
  return one;
};

const detailsOf = async (name: string) => {
  const { client } = await as("owner");
  const his = await supplier(name);
  return await client.suppliers.details({ id: his.id });
};

const heldMoney = async (name: string) => {
  const his = await supplier(name);
  return his.held.reduce((sum, one) => sum + one.heldMoney, 0);
};

const moneyOf = (
  source: "supplier_advance" | "supplier_refund",
  name: string
) =>
  scratchDb().query.moneyEvent.findMany({
    where: { source, counterparty: { name } },
    columns: { amountMoney: true, direction: true },
    with: { category: { columns: { key: true } } },
    orderBy: { recordedAt: "asc", id: "asc" },
  });

const events = () =>
  scratchDb().query.moneyEvent.findMany({ columns: { id: true } });

const aFeed = async (name: string) => {
  const { client } = await as("manager");
  const item = await client.feed.items.create({
    name: { bn: `${name} ${suffix}` },
    unit: "kg",
  });
  return item.id;
};

const onHand = async (feedItemId: string) => {
  const { client } = await as("manager");
  const list = await client.stock.onHand();
  return list.find((one) => one.feedItemId === feedItemId)?.onHand;
};

const capital = async () => {
  const { client } = await as("owner");
  const report = await client.monthlyReport.month({ month: "2057-06" });
  return report.figures.atEnd.capital;
};

beforeAll(async () => {
  const { client } = await as("owner");
  await client.money.categories.list();
});

describe("money given a supplier ahead", () => {
  it("is money out that day under what it is for, and his to hold", async () => {
    const before = await capital();
    const { client } = await as("owner");
    const said = {
      key: `k-${suffix}`,
      name: SELLER,
      amountMoney: 50_000,
      givenOn: "2057-06-01",
    };
    await client.suppliers.giveAdvance(said);
    // The same form sent again is the same form.
    await client.suppliers.giveAdvance(said);
    expect(await moneyOf("supplier_advance", SELLER)).toEqual([
      { amountMoney: 50_000, direction: "out", category: { key: "feed_in" } },
    ]);
    expect(await heldMoney(SELLER)).toBe(50_000);
    const after = await capital();
    // The farm's still, though not in its cash: what it has tied up is more by it.
    expect(after.withSuppliersMoney - before.withSuppliersMoney).toBe(50_000);
    expect(after.totalMoney - before.totalMoney).toBe(50_000);
  });

  it("is taken off his bill with no money moving, and never for more than he holds or the bill owes", async () => {
    const { client } = await as("owner");
    await client.suppliers.writeBills({
      rows: [{ name: SELLER, amountMoney: 30_000, owedOn: "2057-06-05" }],
    });
    const { invoices } = await detailsOf(SELLER);
    const invoiceId = invoices[0]?.id ?? "";
    const his = await supplier(SELLER);
    const use = (amountMoney: number, usedOn = "2057-06-06") =>
      client.suppliers.takeHeld({
        supplierId: his.id,
        categoryId: null,
        amountMoney,
        usedOn,
        becomes: { how: "bill", invoiceId },
      });
    await expect(use(30_001)).rejects.toMatchObject({
      data: { refusal: "supplier_payment_limit" },
    });
    await expect(use(50_001)).rejects.toMatchObject({
      data: { refusal: "more_than_supplier_holds" },
    });
    const before = await events();
    await use(30_000);
    expect(await events()).toEqual(before);
    expect(await supplier(SELLER)).toMatchObject({
      owingMoney: 0,
      held: [{ categoryId: null, heldMoney: 20_000 }],
    });
    const manager = await as("manager");
    await expect(
      manager.client.suppliers.takeHeld({
        supplierId: his.id,
        categoryId: null,
        amountMoney: 1,
        usedOn: "2057-06-06",
        becomes: { how: "bill", invoiceId },
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("keeps the bill it was taken off from being taken off the books", async () => {
    const { client } = await as("owner");
    const { invoices } = await detailsOf(SELLER);
    await expect(
      client.suppliers.correctBill({
        id: invoices[0]?.id ?? "",
        reason: "দুইবার লেখা",
        changes: { voided: { from: false, to: true } },
      })
    ).rejects.toMatchObject({ data: { refusal: "bill_in_use" } });
  });

  it("comes back as money, and what went of it is taken back by the Owner", async () => {
    const { client } = await as("manager");
    const his = await supplier(SELLER);
    await client.suppliers.takeHeld({
      supplierId: his.id,
      categoryId: null,
      amountMoney: 5000,
      usedOn: "2057-06-08",
      becomes: { how: "money" },
    });
    expect(await moneyOf("supplier_refund", SELLER)).toEqual([
      {
        amountMoney: 5000,
        direction: "in",
        category: { key: "supplier_refund" },
      },
    ]);
    expect(await heldMoney(SELLER)).toBe(15_000);
    const owner = await as("owner");
    const { heldCame, heldGone } = await detailsOf(SELLER);
    const reason = {
      reason: "ভুল",
      changes: { voided: { from: false, to: true as const } },
    };
    // The advance cannot be taken back while what went of it stands.
    await expect(
      owner.client.suppliers.voidHeld({ id: heldCame[0]?.id ?? "", ...reason })
    ).rejects.toMatchObject({ data: { refusal: "more_than_supplier_holds" } });
    for (const one of heldGone) {
      // oxlint-disable-next-line no-await-in-loop -- one after another
      await owner.client.suppliers.voidHeldUse({ id: one.id, ...reason });
    }
    expect(await supplier(SELLER)).toMatchObject({
      owingMoney: 30_000,
      held: [{ heldMoney: 50_000 }],
    });
    await owner.client.suppliers.voidHeld({
      id: heldCame[0]?.id ?? "",
      ...reason,
    });
    expect(await heldMoney(SELLER)).toBe(0);
    expect([
      await moneyOf("supplier_advance", SELLER),
      await moneyOf("supplier_refund", SELLER),
    ]).toEqual([[], []]);
  });

  it("is an Overhead where it was for the place, and takes itself back where it is paid back", async () => {
    const { client } = await as("owner");
    const all = await client.suppliers.billCategories();
    const repairs = all.find((one) => one.key === "repairs")?.id ?? "";
    const mason = `রাজমিস্ত্রি ${suffix}`;
    const overheads = async () => {
      const report = await client.monthlyReport.month({ month: "2057-06" });
      return report.figures.overheads.amount;
    };
    const before = await overheads();
    await client.suppliers.giveAdvance({
      name: mason,
      categoryId: repairs,
      amountMoney: 8000,
      givenOn: "2057-06-02",
    });
    expect((await overheads()) - before).toBe(8000);
    const his = await supplier(mason);
    await client.suppliers.takeHeld({
      supplierId: his.id,
      categoryId: repairs,
      amountMoney: 3000,
      usedOn: "2057-06-09",
      becomes: { how: "money" },
    });
    expect((await overheads()) - before).toBe(5000);
  });
});

describe("feed sent back to whoever sold it", () => {
  let feedItemId = "";
  let arrivalId = "";
  const back = async (
    said: Partial<{ quantity: number; amountMoney: number; sentOn: string }>,
    becomes?: { how: "money" } | { how: "bill"; invoiceId: string }
  ) => {
    const { client } = await as("manager");
    return await client.suppliers.sendBack({
      source: "feed",
      id: arrivalId,
      quantity: 100,
      amountMoney: 4000,
      sentOn: "2057-06-07",
      becomes: becomes ?? { how: "kept" },
      ...said,
    });
  };

  beforeAll(async () => {
    feedItemId = await aFeed("গমের ভুসি");
    const { client } = await as("manager");
    const came = await client.stock.receive({
      feedItemId,
      kind: "purchase",
      quantity: 500,
      priceMoney: 20_000,
      seller: { name: SELLER },
      receivedOn: "2057-06-03",
    });
    arrivalId = came.id;
  });

  it("leaves the store at the price it had, and its money is his to hold", async () => {
    const held = await heldMoney(SELLER);
    await back({});
    expect(await onHand(feedItemId)).toBe(400);
    expect((await heldMoney(SELLER)) - held).toBe(4000);
    const { client } = await as("manager");
    const list = await client.stock.onHand();
    expect(
      list.find((one) => one.feedItemId === feedItemId)?.averagePriceMoney
    ).toBe(40);
    const { heldCame } = await detailsOf(SELLER);
    expect(heldCame[0]).toMatchObject({
      kind: "returned",
      goods: { quantity: 100, unit: "kg" },
    });
  });

  it("is paid back there and then, or taken off his bill", async () => {
    const held = await heldMoney(SELLER);
    await back({ quantity: 50, amountMoney: 2000 }, { how: "money" });
    expect(await heldMoney(SELLER)).toBe(held);
    const refunds = await moneyOf("supplier_refund", SELLER);
    expect(refunds.map((one) => one.amountMoney)).toEqual([2000]);
    const { invoices } = await detailsOf(SELLER);
    const owed = invoices[0]?.owingMoney ?? 0;
    await back(
      { quantity: 50, amountMoney: 2000 },
      { how: "bill", invoiceId: invoices[0]?.id ?? "" }
    );
    const after = await detailsOf(SELLER);
    expect(after.invoices[0]?.owingMoney).toBe(owed - 2000);
    expect(await heldMoney(SELLER)).toBe(held);
  });

  it("is refused for more than is there, for more than it cost, or before it came", async () => {
    await expect(back({ quantity: 301 })).rejects.toMatchObject({
      data: { refusal: "more_than_there_is_to_send_back", most: 300 },
    });
    await expect(back({ amountMoney: 12_001 })).rejects.toMatchObject({
      data: { refusal: "sent_back_for_more_than_it_cost" },
    });
    await expect(back({ sentOn: "2057-06-02" })).rejects.toMatchObject({
      data: { refusal: "sent_back_before_it_came" },
    });
  });

  it("goes back to the last of it, by the tenth of a kilo", async () => {
    const salt = await aFeed("লবণ");
    const { client } = await as("manager");
    const came = await client.stock.receive({
      feedItemId: salt,
      kind: "purchase",
      quantity: 50.3,
      priceMoney: 50.3,
      seller: { name: SELLER },
      receivedOn: "2057-06-03",
    });
    const send = (quantity: number) =>
      client.suppliers.sendBack({
        source: "feed",
        id: came.id,
        quantity,
        amountMoney: quantity,
        sentOn: "2057-06-07",
        becomes: { how: "kept" },
      });
    await send(20.1);
    await send(30.2);
    expect(await onHand(salt)).toBe(0);
  });

  it("keeps its purchase from being put right below what went back, or taken off the books", async () => {
    const { client } = await as("owner");
    const correct = (
      changes: Parameters<typeof client.stock.correct>[0]["changes"]
    ) => client.stock.correct({ id: arrivalId, reason: "রসিদ দেখে", changes });
    await expect(
      correct({ quantity: { from: 500, to: 199 } })
    ).rejects.toMatchObject({ data: { refusal: "some_of_it_sent_back" } });
    await expect(
      correct({ voided: { from: false, to: true } })
    ).rejects.toMatchObject({ data: { refusal: "some_of_it_sent_back" } });
    await correct({ quantity: { from: 500, to: 480 } });
    expect(await onHand(feedItemId)).toBe(280);
  });
});

describe("medicine sent back to the shop", () => {
  it("comes out of the store in doses, and meets the shop's bill for medicine and no other", async () => {
    const vet = await as("vet");
    const product = await vet.client.drugs.create({
      name: { bn: `অক্সিটেট্রা ${suffix}` },
      milkWithdrawalDays: 4,
      meatWithdrawalDays: 21,
    });
    const manager = await as("manager");
    const bought = await manager.client.drugs.purchase({
      drugProductId: product.id,
      quantity: "১০ ভায়াল",
      doses: 10,
      priceMoney: 1000,
      seller: { name: SHOP },
      purchasedOn: "2057-06-04",
      expiresOn: "2058-06-04",
      credit: { paidNowMoney: 0 },
    });
    const { invoices } = await detailsOf(SHOP);
    const back = (quantity: number, invoiceId: string) =>
      manager.client.suppliers.sendBack({
        source: "medicine",
        id: bought.id,
        quantity,
        amountMoney: quantity * 100,
        sentOn: "2057-06-06",
        becomes: { how: "bill", invoiceId },
      });
    const feedBill = await detailsOf(SELLER);
    await expect(back(4, feedBill.invoices[0]?.id ?? "")).rejects.toMatchObject(
      { data: { refusal: "held_for_another_kind" } }
    );
    await expect(back(1.5, invoices[0]?.id ?? "")).rejects.toMatchObject({
      data: { refusal: "doses_are_whole" },
    });
    await back(4, invoices[0]?.id ?? "");
    const drugs = await manager.client.drugs.list();
    expect(drugs.find((one) => one.id === product.id)?.stock.onHand).toBe(6);
    const after = await supplier(SHOP);
    expect(after).toMatchObject({ owingMoney: 600, held: [] });
    await expect(back(7, invoices[0]?.id ?? "")).rejects.toMatchObject({
      data: { refusal: "more_than_there_is_to_send_back", most: 6 },
    });
  });
});

describe("a sum a supplier let off", () => {
  it("lowers his bill with no goods and no money", async () => {
    const { client } = await as("manager");
    const before = await detailsOf(SELLER);
    const [bill] = before.invoices;
    await client.suppliers.letOff({
      supplierId: before.supplier.id,
      amountMoney: 500,
      letOffOn: "2057-06-09",
      note: "ওজনে কম ছিল",
      becomes: { how: "bill", invoiceId: bill?.id ?? "" },
    });
    const after = await detailsOf(SELLER);
    expect((bill?.owingMoney ?? 0) - (after.invoices[0]?.owingMoney ?? 0)).toBe(
      500
    );
  });
});
