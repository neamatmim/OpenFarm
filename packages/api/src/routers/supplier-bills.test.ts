import { FakeClock, scratchDb, theFarm } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { moneyForTheAccountant } from "../money-export-store";
import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// What the farm owes anybody, not a feed supplier alone: a bill that stands by what it says — a repair, a visiting vet, what
// was owed before the app — and medicine bought on credit. No money until it is paid, and then under what it was for.

const suffix = `bills-${Date.now()}`;
const NOW = "2056-06-10T06:00:00.000Z";

const as = (role: "owner" | "manager" | "vet", at = NOW) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(at) });

const SHOP = `মা ফার্মেসি ${suffix}`;
const MASON = `রাজমিস্ত্রি ${suffix}`;
const FEED = `করিম ফিড ${suffix}`;

const owedTo = async (name: string) => {
  const { client } = await as("owner");
  const list = await client.suppliers.list();
  return list.find((one) => one.name === name);
};

const billsOf = async (name: string) => {
  const { client } = await as("owner");
  const his = await owedTo(name);
  const details = await client.suppliers.details({ id: his?.id ?? "" });
  return details.invoices;
};

const categoryKeyed = async (key: string) => {
  const { client } = await as("owner");
  const all = await client.suppliers.billCategories();
  return all.find((one) => one.key === key)?.id ?? "";
};

const pay = async (invoiceId: string, amountMoney: number) => {
  const { client } = await as("owner");
  const id = crypto.randomUUID();
  await client.suppliers.pay({
    id,
    invoiceId,
    amountMoney,
    paidOn: "2056-06-10",
  });
  return await scratchDb().query.moneyEvent.findFirst({
    where: { source: "supplier_payment", sourceId: id },
    columns: { amountMoney: true, side: true },
    with: { category: { columns: { key: true, nameBn: true } } },
  });
};

/** The money one Medicine Purchase booked. */
const moneyOf = (sourceId: string) =>
  scratchDb().query.moneyEvent.findMany({
    where: { source: "medicine_purchase", sourceId },
    columns: { amountMoney: true },
  });

beforeAll(async () => {
  const { client } = await as("owner");
  // The standard Categories are in from the first time the farm's money is read.
  await client.money.categories.list();
});

describe("a bill that stands by what it says", () => {
  it("is a feed bill where nothing says otherwise, numbered by its day, and no money moves", async () => {
    const before = await scratchDb().query.moneyEvent.findMany({
      columns: { id: true },
    });
    const { client } = await as("owner");
    const bill = { name: FEED, amountMoney: 30_000, owedOn: "2056-04-01" };
    const rows = [
      { ...bill, phone: "01811000000", dueOn: "2056-05-01" },
      bill,
      { ...bill, amountMoney: 12_000, owedOn: "2056-05-10", number: "INV-77" },
    ];
    const key = `k-${suffix}`;
    await client.suppliers.writeBills({ key, rows });
    // The same form sent again is the same form.
    await client.suppliers.writeBills({ key, rows });
    expect(await owedTo(FEED)).toMatchObject({
      owingMoney: 72_000,
      overdueMoney: 72_000,
      purchaseCount: 0,
    });
    const bills = await billsOf(FEED);
    expect(
      bills.map((one) => [one.number, one.owingMoney, one.category])
    ).toEqual([
      ["INV-77", 12_000, null],
      ["B-2056-04-01-2", 30_000, null],
      ["B-2056-04-01", 30_000, null],
    ]);
    expect(
      await scratchDb().query.moneyEvent.findMany({ columns: { id: true } })
    ).toEqual(before);
  });

  it("is paid as any bill is, under feed, and never for more than it comes to", async () => {
    const bills = await billsOf(FEED);
    const first = bills.find((one) => one.number === "B-2056-04-01")?.id ?? "";
    await expect(pay(first, 30_001)).rejects.toMatchObject({
      data: { refusal: "supplier_payment_limit" },
    });
    expect(await pay(first, 10_000)).toMatchObject({
      amountMoney: 10_000,
      category: { key: "feed_in" },
    });
    const his = await owedTo(FEED);
    expect(his?.owingMoney).toBe(62_000);
  });

  it("is written by the Manager for a repair, paid under repairs, and is the place's cost the month it is paid", async () => {
    const manager = await as("manager");
    const repairs = await categoryKeyed("repairs");
    await manager.client.suppliers.writeBills({
      rows: [
        {
          name: MASON,
          amountMoney: 8000,
          owedOn: "2056-06-02",
          categoryId: repairs,
        },
      ],
    });
    const [bill] = await billsOf(MASON);
    // No day was named: he is not owed by tomorrow.
    expect(bill).toMatchObject({
      category: { nameBn: "মেরামত" },
      dueOn: "2056-07-02",
      aging: "current",
    });
    const { client } = await as("owner");
    const overheads = async () => {
      const report = await client.monthlyReport.month({ month: "2056-06" });
      return report.figures.overheads.amount;
    };
    const before = await overheads();
    expect(await pay(bill?.id ?? "", 5000)).toMatchObject({
      category: { key: "repairs" },
    });
    expect((await overheads()) - before).toBe(5000);
  });

  it("is in what the farm owed its suppliers at a month's end, from the month it was owed", async () => {
    const { client } = await as("owner");
    const owedAt = async (month: string) => {
      const report = await client.monthlyReport.month({ month });
      return JSON.stringify(report).includes('"owingMoney":60000');
    };
    expect([await owedAt("2056-03"), await owedAt("2056-04")]).toEqual([
      false,
      true,
    ]);
  });

  it("is put right to no less than was paid on it, and not taken off once anything stands on it", async () => {
    const { client } = await as("owner");
    const bills = await billsOf(FEED);
    const id = bills.find((one) => one.number === "B-2056-04-01")?.id ?? "";
    const correct = (
      changes: Parameters<typeof client.suppliers.correctBill>[0]["changes"]
    ) => client.suppliers.correctBill({ id, reason: "খাতা দেখে", changes });
    await expect(
      correct({ amountMoney: { from: 30_000, to: 9000 } })
    ).rejects.toMatchObject({ data: { refusal: "supplier_payment_limit" } });
    await expect(
      correct({ voided: { from: false, to: true } })
    ).rejects.toMatchObject({ data: { refusal: "bill_in_use" } });
    await correct({ amountMoney: { from: 30_000, to: 28_000 } });
    const his = await owedTo(FEED);
    expect(his?.owingMoney).toBe(60_000);
  });

  it("is refused whole under a number he has, or a Category no supplier is owed under, and says which row", async () => {
    const { client } = await as("owner");
    const row = { name: FEED, amountMoney: 5, owedOn: "2056-05-11" };
    await expect(
      client.suppliers.writeBills({
        rows: [row, { ...row, number: "inv-77" }],
      })
    ).rejects.toMatchObject({
      data: { refusal: "bill_there_already", row: 2 },
    });
    const wages = await scratchDb().query.moneyCategory.findFirst({
      where: { key: "wages" },
      columns: { id: true },
    });
    const offered = await client.suppliers.billCategories();
    expect(offered.slice(0, 2).map((one) => one.key)).toEqual([
      "feed_in",
      "medicine_purchase",
    ]);
    expect(offered.some((one) => one.id === wages?.id)).toBe(false);
    await expect(
      client.suppliers.writeBills({
        rows: [{ ...row, categoryId: wages?.id ?? "" }],
      })
    ).rejects.toMatchObject({
      data: { refusal: "category_not_on_credit", row: 1 },
    });
  });

  it("is kept for the next paper where its month is closed, and is the Owner's there", async () => {
    const { client } = await as("owner");
    await client.monthlyReport.close({ month: "2056-02" });
    const row = { name: MASON, amountMoney: 700, owedOn: "2056-02-15" };
    const manager = await as("manager");
    await expect(
      manager.client.suppliers.writeBills({ rows: [row] })
    ).rejects.toMatchObject({ data: { refusal: "month_closed" } });
    await client.suppliers.writeBills({ rows: [row] });
    const changes = await scratchDb().query.closedMonthChange.findMany({
      where: { source: "supplier_invoice", about: MASON },
      columns: { month: true, change: true, afterMoney: true },
    });
    expect(changes).toEqual([
      { month: "2056-02", change: "entered", afterMoney: 700 },
    ]);
  });
});

describe("a bill for what is charged to the animals", () => {
  it("is split over its Side's animals in the month it is paid", async () => {
    const owner = await as("owner");
    const shed = await owner.client.sheds.create({ name: suffix });
    const pen = await owner.client.sheds.pens.create({
      shedId: shed.id,
      name: `গাভী পেন ${suffix}`,
    });
    const cow = await owner.client.animals.register({
      sex: "female",
      side: "dairy",
      state: "heifer",
      penId: pen.id,
      source: "born",
    });
    const spray = await owner.client.money.categories.create({
      nameBn: `মাছির স্প্রে ${suffix}`,
      direction: "out",
    });
    await owner.client.money.categories.setChargedToAnimals({
      categoryId: spray.id,
      chargedToAnimals: true,
    });
    const name = `স্প্রে দোকান ${suffix}`;
    await owner.client.suppliers.writeBills({
      rows: [
        {
          name,
          amountMoney: 900,
          owedOn: "2056-06-03",
          categoryId: spray.id,
          side: "dairy",
        },
      ],
    });
    const cost = () =>
      owner.client.costs.forAnimal({ tagNumber: cow.tagNumber });
    expect(await cost()).toMatchObject({ herdMoney: 0 });
    const [bill] = await billsOf(name);
    expect(await pay(bill?.id ?? "", 900)).toMatchObject({ side: "dairy" });
    const after = await cost();
    expect(after).toMatchObject({ herdMoney: 900 });
    // And so the accountant reads it: that Side's, not the whole farm's.
    const rows = await moneyForTheAccountant(scratchDb(), theFarm().id, {
      from: new Date("2056-06-01T00:00:00.000Z"),
      until: new Date("2056-07-01T00:00:00.000Z"),
    });
    expect(rows.find((one) => one.counterpartyName === name)?.sides).toEqual([
      { side: "dairy", amountMoney: 900 },
    ]);
  });
});

describe("medicine bought on credit", () => {
  let productId = "";
  const buy = async (
    credit: { paidNowMoney: number; number?: string; dueOn?: string },
    priceMoney = 1000,
    {
      role = "manager",
      purchasedOn = "2056-06-05",
    }: { role?: "manager" | "owner"; purchasedOn?: string } = {}
  ) => {
    const { client } = await as(role);
    const bought = await client.drugs.purchase({
      drugProductId: productId,
      quantity: "১০ ভায়াল",
      doses: 10,
      priceMoney,
      seller: { name: SHOP },
      purchasedOn,
      expiresOn: "2057-06-05",
      credit,
    });
    return bought.id;
  };

  beforeAll(async () => {
    const { client } = await as("vet");
    const product = await client.drugs.create({
      name: { bn: `অক্সিটেট্রা ${suffix}` },
      milkWithdrawalDays: 4,
      meatWithdrawalDays: 21,
    });
    productId = product.id;
  });

  it("books only what was paid there and then, and owes the rest on the shop's bill", async () => {
    const id = await buy({ paidNowMoney: 400, dueOn: "2056-07-01" });
    expect(await moneyOf(id)).toEqual([{ amountMoney: 400 }]);
    expect(await owedTo(SHOP)).toMatchObject({
      owingMoney: 600,
      purchaseCount: 1,
    });
    const [bill] = await billsOf(SHOP);
    expect(bill).toMatchObject({
      number: "B-2056-06-05",
      dueOn: "2056-07-01",
      category: { nameBn: "ওষুধ কেনা" },
      deliveries: [
        { id, priceMoney: 1000, initialPayment: { amountMoney: 400 } },
      ],
    });
    expect(await pay(bill?.id ?? "", 600)).toMatchObject({
      category: { key: "medicine_purchase" },
    });
    const his = await owedTo(SHOP);
    expect(his?.owingMoney).toBe(0);
  });

  it("books no money at all where nothing was paid, and joins the shop's numbered bill", async () => {
    const first = await buy({ paidNowMoney: 0, number: "M-9" });
    const second = await buy({ paidNowMoney: 0, number: "m-9" }, 500);
    expect([await moneyOf(first), await moneyOf(second)]).toEqual([[], []]);
    const bills = await billsOf(SHOP);
    const bill = bills.find((one) => one.number === "M-9");
    expect([bill?.owingMoney, bill?.deliveries.length]).toEqual([1500, 2]);
  });

  it("costs its doses the whole price, and is put right with its bill", async () => {
    const id = await buy({ paidNowMoney: 100, number: "M-10" });
    const owner = await as("owner");
    const correct = (
      changes: Parameters<
        typeof owner.client.drugs.correctPurchase
      >[0]["changes"]
    ) =>
      owner.client.drugs.correctPurchase({ id, reason: "রসিদ দেখে", changes });
    await correct({ priceMoney: { from: 1000, to: 1200 } });
    // The price put right: what was paid that day is what it was.
    expect(await moneyOf(id)).toEqual([{ amountMoney: 100 }]);
    const bill = async () => {
      const bills = await billsOf(SHOP);
      return bills.find((one) => one.number === "M-10");
    };
    const now = await bill();
    expect(now?.owingMoney).toBe(1100);
    await pay(now?.id ?? "", 1000);
    await expect(
      correct({ priceMoney: { from: 1200, to: 1000 } })
    ).rejects.toMatchObject({ data: { refusal: "supplier_payment_limit" } });
    await expect(
      correct({ voided: { from: false, to: true } })
    ).rejects.toMatchObject({ data: { refusal: "supplier_payment_limit" } });
    await expect(
      correct({ seller: { from: SHOP, to: { name: `অন্য ${suffix}` } } })
    ).rejects.toMatchObject({ data: { refusal: "supplier_invoice_supplier" } });
  });

  it("does not join a bill written by its total, whose goods are owed already", async () => {
    const { client } = await as("owner");
    const medicine = await categoryKeyed("medicine_purchase");
    await client.suppliers.writeBills({
      rows: [
        {
          name: SHOP,
          amountMoney: 5000,
          owedOn: "2056-06-05",
          number: "M-TOTAL",
          categoryId: medicine,
        },
      ],
    });
    const before = await owedTo(SHOP);
    await expect(
      buy({ paidNowMoney: 0, number: "M-TOTAL" }, 5000)
    ).rejects.toMatchObject({ data: { refusal: "supplier_invoice_stated" } });
    const after = await owedTo(SHOP);
    expect(after?.owingMoney).toBe(before?.owingMoney);
  });

  it("taken wholly on credit is the Owner's in a closed month, and listed, as money would be", async () => {
    const owner = await as("owner");
    await owner.client.monthlyReport.close({ month: "2056-03" });
    const inMarch = { purchasedOn: "2056-03-12" };
    await expect(
      buy({ paidNowMoney: 0, number: "M-MAR" }, 1000, inMarch)
    ).rejects.toMatchObject({ data: { refusal: "month_closed" } });
    const id = await buy({ paidNowMoney: 0, number: "M-MAR" }, 1000, {
      ...inMarch,
      role: "owner",
    });
    const correct = (
      client: typeof owner.client,
      changes: Parameters<typeof client.drugs.correctPurchase>[0]["changes"]
    ) => client.drugs.correctPurchase({ id, reason: "রসিদ দেখে", changes });
    await correct(owner.client, { priceMoney: { from: 1000, to: 1100 } });
    await correct(owner.client, { voided: { from: false, to: true } });
    const changes = await scratchDb().query.closedMonthChange.findMany({
      where: { recordId: id },
      columns: {
        month: true,
        change: true,
        beforeMoney: true,
        afterMoney: true,
        about: true,
      },
      orderBy: { changedAt: "asc", id: "asc" },
    });
    expect(changes).toEqual(
      [
        ["entered", null, 1000],
        ["corrected", 1000, 1100],
        ["voided", 1100, null],
      ].map(([change, beforeMoney, afterMoney]) => ({
        month: "2056-03",
        change,
        beforeMoney,
        afterMoney,
        about: SHOP,
      }))
    );
  });

  it("is refused where more was paid than it cost, or on a feed bill's number", async () => {
    await expect(buy({ paidNowMoney: 1001 })).rejects.toMatchObject({
      data: { refusal: "supplier_payment_limit" },
    });
    const { client } = await as("owner");
    await client.suppliers.writeBills({
      rows: [
        {
          name: SHOP,
          amountMoney: 50,
          owedOn: "2056-06-05",
          number: "FEED-1",
        },
      ],
    });
    await expect(
      buy({ paidNowMoney: 0, number: "FEED-1" })
    ).rejects.toMatchObject({
      data: { refusal: "supplier_invoice_other_kind" },
    });
  });
});
