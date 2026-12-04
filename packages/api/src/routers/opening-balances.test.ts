import { FakeClock, scratchDb } from "@OpenFarm/test-harness";
import { describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// What buyers already owed the farm when its books here began: each stands where one written since would, moves no money
// until it is paid, and is put right by the Owner alone.

const suffix = `opening-${Date.now()}`;
const NOW = "2055-06-10T06:00:00.000Z";

const as = (role: "owner" | "manager", at = NOW) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(at) });

const BUYER = `রহিম ব্যাপারী ${suffix}`;

const buyerOwes = async () => {
  const { client } = await as("owner");
  const list = await client.receivables.list();
  return list.find((one) => one.name === BUYER);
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
