import { FakeClock, scratchDb } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// What buyers already owed the farm, and what it already owed its suppliers, when its books here began: each stands where
// one written since would, moves no money until it is paid, and is put right by the Owner alone.

const suffix = `opening-${Date.now()}`;
const NOW = "2055-06-10T06:00:00.000Z";

const as = (role: "owner" | "manager", at = NOW) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(at) });

const BUYER = `রহিম ব্যাপারী ${suffix}`;
const SUPPLIER = `করিম ফিড ${suffix}`;

const buyerOwes = async () => {
  const { client } = await as("owner");
  const list = await client.receivables.list();
  return list.find((one) => one.name === BUYER);
};

const supplierIsOwed = async () => {
  const { client } = await as("owner");
  const list = await client.suppliers.list();
  return list.find((one) => one.name === SUPPLIER);
};

const moneyEvents = () =>
  scratchDb().query.moneyEvent.findMany({ columns: { id: true } });

describe("what a buyer already owed when the books began", () => {
  const rows = [
    {
      name: BUYER,
      phone: "01711000000",
      kind: "cattle" as const,
      amountMoney: 40_000,
      owedOn: "2055-03-01",
      promisedBy: "2055-05-01",
      note: "দুটি ষাঁড়ের বাকি",
    },
    {
      name: BUYER.toUpperCase(),
      kind: "milk" as const,
      amountMoney: 1500.5,
      owedOn: "2055-05-20",
    },
  ];

  it("stands in his Receivable, one man's whatever the form calls him, and moves no money", async () => {
    const before = await moneyEvents();
    const { client } = await as("owner");
    const key = `k-${suffix}`;
    await client.receivables.writeOpening({ key, rows });
    // The same form sent again is the same form.
    await client.receivables.writeOpening({ key, rows });
    const his = await buyerOwes();
    expect(his).toMatchObject({
      owingMoney: 41_500.5,
      oldestOn: "2055-03-01",
      phone: "01711000000",
    });
    expect(
      his?.kinds.map((one) => [one.kind, one.items.length, one.owingMoney])
    ).toEqual([
      ["cattle", 1, 40_000],
      ["milk", 1, 1500.5],
    ]);
    expect(his?.kinds[0]?.items[0]).toMatchObject({
      tagNumber: null,
      promisedBy: "2055-05-01",
      opening: { note: "দুটি ষাঁড়ের বাকি" },
    });
    expect(await moneyEvents()).toEqual(before);
  });

  it("is cleared by his payment, which is money the day it comes", async () => {
    const { client } = await as("manager");
    await client.receivables.pay({
      buyer: BUYER,
      kind: "cattle",
      amountMoney: 15_000,
      paidOn: "2055-06-10",
    });
    const his = await buyerOwes();
    expect(his?.kinds[0]).toMatchObject({ owingMoney: 25_000 });
  });

  it("is written off by the Owner, and put right to no less than was paid and written off of it", async () => {
    const his = await buyerOwes();
    const item = his?.kinds[0]?.items[0];
    const { client } = await as("owner");
    await client.receivables.writeOff({
      source: "opening",
      id: item?.id ?? "",
      amountMoney: 5000,
      why: "আর দেবে না",
    });
    const change = (to: number) =>
      client.receivables.correctOpening({
        id: item?.id ?? "",
        reason: "খাতা দেখে",
        changes: { amountMoney: { from: 40_000, to } },
      });
    await expect(change(14_000)).rejects.toMatchObject({
      data: { refusal: "owed_below_paid" },
    });
    await expect(
      client.receivables.correctOpening({
        id: item?.id ?? "",
        reason: "ভুল মানুষ",
        changes: { voided: { from: false, to: true } },
      })
    ).rejects.toMatchObject({ data: { refusal: "paid_on_by_this_buyer" } });
    await change(38_000);
    const after = await buyerOwes();
    expect(after?.kinds[0]).toMatchObject({
      owingMoney: 18_000,
      writtenOffMoney: 5000,
    });
  });

  it("is taken off where nothing stands against it", async () => {
    const his = await buyerOwes();
    const milk = his?.kinds[1]?.items[0];
    const { client } = await as("owner");
    await client.receivables.correctOpening({
      id: milk?.id ?? "",
      reason: "দুবার লেখা",
      changes: { voided: { from: false, to: true } },
    });
    const after = await buyerOwes();
    expect(after?.kinds.map((one) => one.kind)).toEqual(["cattle"]);
  });

  it("is refused whole where one row is wrong, and says which", async () => {
    const { client } = await as("owner");
    const row = {
      name: `নতুন ${suffix}`,
      kind: "milk" as const,
      amountMoney: 10,
    };
    await expect(
      client.receivables.writeOpening({
        rows: [
          { ...row, owedOn: "2055-05-01" },
          { ...row, owedOn: "2055-07-01" },
        ],
      })
    ).rejects.toMatchObject({
      data: { refusal: "opening_balance_in_the_future", row: 2 },
    });
    await expect(
      client.receivables.writeOpening({
        rows: [{ ...row, owedOn: "2055-05-01", promisedBy: "2055-04-01" }],
      })
    ).rejects.toMatchObject({
      data: { refusal: "opening_balance_due_before", row: 1 },
    });
    const list = await client.receivables.list();
    expect(list.some((one) => one.name === row.name)).toBe(false);
  });

  it("is the Owner's alone to write", async () => {
    const { client } = await as("manager");
    await expect(
      client.receivables.writeOpening({ rows })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      client.suppliers.writeOpening({
        rows: [{ name: SUPPLIER, amountMoney: 10, owedOn: "2055-05-01" }],
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("what the farm already owed a supplier when the books began", () => {
  let billId = "";

  beforeAll(async () => {
    const { client } = await as("owner");
    await client.suppliers.writeOpening({
      rows: [
        {
          name: SUPPLIER,
          phone: "01811000000",
          amountMoney: 30_000,
          owedOn: "2055-04-01",
          dueOn: "2055-05-01",
        },
        {
          name: SUPPLIER,
          amountMoney: 12_000,
          owedOn: "2055-05-10",
          number: "INV-77",
        },
      ],
    });
  });

  it("is a bill of his with no load behind it, aged by its day, and no money moved", async () => {
    const his = await supplierIsOwed();
    expect(his).toMatchObject({
      owingMoney: 42_000,
      overdueMoney: 42_000,
      purchaseCount: 0,
    });
    const { client } = await as("owner");
    const bills = await client.suppliers.invoices({
      supplierId: his?.id ?? "",
    });
    expect(bills.map((one) => [one.number, one.owingMoney])).toEqual([
      ["INV-77", 12_000],
      ["OB-2055-04-01", 30_000],
    ]);
    billId = bills[1]?.id ?? "";
    const plan = await client.suppliers.paymentPlan();
    expect(JSON.stringify(plan)).toContain("OB-2055-04-01");
  });

  it("is paid as any bill is, and never for more than it comes to", async () => {
    const { client } = await as("owner");
    const pay = (amountMoney: number, paidOn = "2055-06-10") =>
      client.suppliers.pay({
        id: crypto.randomUUID(),
        invoiceId: billId,
        amountMoney,
        paidOn,
      });
    await expect(pay(30_001)).rejects.toMatchObject({
      data: { refusal: "supplier_payment_limit" },
    });
    await pay(10_000);
    const his = await supplierIsOwed();
    expect(his?.owingMoney).toBe(32_000);
  });

  it("is in what the farm owed its suppliers at a month's end, from the month it was owed", async () => {
    const { client } = await as("owner");
    const owedAt = async (month: string) => {
      const report = await client.monthlyReport.month({ month });
      return JSON.stringify(report).includes('"owingMoney":30000');
    };
    expect([await owedAt("2055-03"), await owedAt("2055-04")]).toEqual([
      false,
      true,
    ]);
  });

  it("is put right to no less than was paid on it, and not taken off once it was", async () => {
    const { client } = await as("owner");
    const correct = (
      changes: Parameters<typeof client.suppliers.correctOpening>[0]["changes"]
    ) =>
      client.suppliers.correctOpening({
        id: billId,
        reason: "খাতা দেখে",
        changes,
      });
    await expect(
      correct({ amountMoney: { from: 30_000, to: 9000 } })
    ).rejects.toMatchObject({ data: { refusal: "supplier_payment_limit" } });
    await expect(
      correct({ voided: { from: false, to: true } })
    ).rejects.toMatchObject({ data: { refusal: "opening_bill_in_use" } });
    await correct({ amountMoney: { from: 30_000, to: 28_000 } });
    const his = await supplierIsOwed();
    expect(his?.owingMoney).toBe(30_000);
  });

  it("is refused under a number that supplier has already", async () => {
    const { client } = await as("owner");
    await expect(
      client.suppliers.writeOpening({
        rows: [
          {
            name: SUPPLIER,
            amountMoney: 5,
            owedOn: "2055-05-11",
            number: "inv-77",
          },
        ],
      })
    ).rejects.toMatchObject({
      data: { refusal: "opening_bill_there_already", row: 1 },
    });
  });
});

describe("an Opening Balance in a month the Owner has closed", () => {
  it("is written by her, and told on the next paper", async () => {
    const { client } = await as("owner");
    await client.monthlyReport.close({ month: "2055-02" });
    const name = `বন্ধ মাসের ক্রেতা ${suffix}`;
    await client.receivables.writeOpening({
      rows: [{ name, kind: "milk", amountMoney: 700, owedOn: "2055-02-15" }],
    });
    const changes = await scratchDb().query.closedMonthChange.findMany({
      where: { source: "opening_balance", about: name },
      columns: { month: true, change: true, afterMoney: true },
    });
    expect(changes).toEqual([
      { month: "2055-02", change: "entered", afterMoney: 700 },
    ]);
  });
});
