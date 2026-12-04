import { FakeClock } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// The farm's own money over the weeks ahead: what is owed and agreed on its day, what comes and goes at its pace, and what the
// Owner plans.

const suffix = `forecast-${Date.now()}`;
const TODAY = "2082-06-10";

const as = (role: "owner" | "manager", day = TODAY) =>
  createTestClient(appRouter, {
    as: role,
    clock: new FakeClock(`${day}T06:00:00.000Z`),
  });

const forecast = async (weeks = 8) => {
  const { client } = await as("owner");
  return await client.cashForecast.get({ weeks });
};

const datedOf = async (kind: string) => {
  const said = await forecast();
  return said.weeks
    .flatMap((week) => week.dated)
    .filter((one) => one.kind === kind)
    .map((one) => [one.day, one.amountMoney, one.nameBn] as const);
};

const keyed = async (key: string) => {
  const { client } = await as("manager");
  const all = await client.money.categories.list();
  const one = all.find((each) => each.key === key);
  if (!one) {
    throw new Error(`No category ${key}`);
  }
  return one;
};

const enter = async (
  key: string,
  amountMoney: number,
  occurredOn: string,
  more: { wageMonth?: string; name?: string } = {}
) => {
  const { client } = await as("manager", occurredOn);
  const category = await keyed(key);
  return await client.money.enter({
    categoryId: category.id,
    amountMoney,
    occurredOn,
    counterparty: { name: more.name ?? `কেউ ${key} ${suffix}` },
    ...(more.wageMonth ? { wageMonth: more.wageMonth } : {}),
  });
};

const RAHIM = `রহিম ${suffix}`;
const SHOP = `দোকান ${suffix}`;
const BUYER = `ক্রেতা ${suffix}`;

beforeAll(async () => {
  const owner = await as("owner");
  const manager = await as("manager");
  const electricity = await keyed("utilities");
  await owner.client.money.categories.setPaidMonthly({
    categoryId: electricity.id,
    paidMonthly: true,
  });
  // The first money kept: the pace is read over the days since.
  await enter("owner_money_in", 200_000, "2082-03-12");
  await enter("utilities", 3000, "2082-05-05");
  await manager.client.attendance.add({
    people: [
      {
        name: RAHIM,
        work: null,
        side: null,
        paidBy: "month",
        rateMoney: 15_000,
        paidDaysOff: null,
        startedOn: "2082-01-01",
      },
    ],
  });
  await enter("wages", 15_000, "2082-06-03", {
    wageMonth: "2082-05",
    name: RAHIM,
  });
  // ৳9,000 of repairs over ninety days.
  await enter("repairs", 5000, "2082-04-20");
  await enter("repairs", 4000, "2082-05-20", { name: `মিস্ত্রি ${suffix}` });
  await owner.client.suppliers.writeBills({
    rows: [
      {
        name: SHOP,
        amountMoney: 8000,
        owedOn: "2082-06-01",
        dueOn: "2082-06-20",
      },
    ],
  });
  const manure = await keyed("manure_sales");
  const sell = (worthMoney: number, soldOn: string, promisedBy: string) =>
    manager.client.receivables.sellOnCredit({
      buyer: { name: BUYER },
      categoryId: manure.id,
      worthMoney,
      paidNowMoney: 0,
      soldOn,
      promisedBy,
    });
  await sell(6000, "2082-06-05", "2082-06-18");
  await sell(2500, "2082-05-01", "2082-05-20");
});

describe("the Cash Forecast", () => {
  it("begins with the Farm's own money now", async () => {
    const { client } = await as("owner");
    const now = await client.cash.farmsOwnNow();
    const said = await forecast();
    expect(said.openingMoney).toBe(now.farmsOwnMoney);
    expect(said.weeks).toHaveLength(8);
    expect(said.weeks[0]).toMatchObject({ from: TODAY, to: "2082-06-16" });
  });

  it("counts what is owed on its day, and leaves out what is past it", async () => {
    expect(await datedOf("suppliers")).toEqual([["2082-06-20", 8000, SHOP]]);
    expect(await datedOf("buyers")).toEqual([["2082-06-18", 6000, BUYER]]);
    const said = await forecast();
    expect(said.leftOut.overdueMoney).toBe(2500);
  });

  it("pays wages on the day they were last paid, and the month's costs as they last came", async () => {
    // May's is paid; June's falls on the 3rd of July, and July's on the 3rd of August.
    expect(await datedOf("wages")).toEqual([
      ["2082-07-03", 15_000, null],
      ["2082-08-03", 15_000, null],
    ]);
    // June's electricity was looked for on the 5th and is not entered: still to pay.
    const costs = await datedOf("monthly_costs");
    expect(costs.map(([day, money]) => [day, money])).toEqual([
      [TODAY, 3000],
      ["2082-07-05", 3000],
    ]);
  });

  it("lets the rest go at its pace, without what has a line of its own", async () => {
    const said = await forecast();
    expect(said.pace).toEqual([
      { kind: "other_out", perDayMoney: 100, atOnce: 1, afterDays: 0 },
    ]);
    expect(said.paceOverDays).toBe(56);
    // ৳6,000 in; out ৳8,000, two wages, two months' electricity, and 55 days at ৳100.
    expect(said.endMoney).toBe(
      said.openingMoney + 6000 - 8000 - 30_000 - 6000 - 5500
    );
  });

  it("counts a cost paid every month once where its bill is in hand already", async () => {
    const owner = await as("owner");
    const electricity = await keyed("utilities");
    const before = await forecast();
    const { client } = owner;
    await client.suppliers.writeBills({
      rows: [
        {
          name: `বিদ্যুৎ অফিস ${suffix}`,
          amountMoney: 2600,
          owedOn: "2082-06-08",
          dueOn: "2082-06-25",
          categoryId: electricity.id,
        },
      ],
    });
    const bill = await datedOf("suppliers");
    expect(bill.map(([day, money]) => [day, money])).toContainEqual([
      "2082-06-25",
      2600,
    ]);
    // June's is the bill; what it leaves of June's usual ৳3,000 is the water's, and July's is looked for as before.
    const costs = await datedOf("monthly_costs");
    expect(costs.map(([day, money]) => [day, money])).toEqual([
      [TODAY, 400],
      ["2082-07-05", 3000],
    ]);
    const after = await forecast();
    expect(after.endMoney).toBe(before.endMoney);
  });

  it("has what the Owner plans, until its day goes by or it is taken off", async () => {
    const { client } = await as("owner");
    const before = await forecast();
    const bulls = await client.cashForecast.plan({
      name: "৫টি ষাঁড় বিক্রি",
      direction: "in",
      amountMoney: 700_000,
      plannedOn: "2082-06-25",
    });
    const past = await client.cashForecast.plan({
      name: "ঘাস কাটার মেশিন",
      direction: "out",
      amountMoney: 60_000,
      plannedOn: "2082-06-01",
    });
    const now = await forecast();
    expect(now.endMoney).toBe(before.endMoney + 700_000);
    expect(now.planned.map((one) => [one.name, one.past])).toEqual([
      ["ঘাস কাটার মেশিন", true],
      ["৫টি ষাঁড় বিক্রি", false],
    ]);
    await client.cashForecast.change({
      id: past.id,
      name: "ঘাস কাটার মেশিন",
      direction: "out",
      amountMoney: 1_000_000,
      plannedOn: "2082-06-24",
    });
    const short = await forecast();
    expect(short.shortFrom).toBe("2082-06-24");
    expect(short.lowest.day).toBe("2082-06-24");
    await client.cashForecast.drop({ id: bulls.id });
    await client.cashForecast.drop({ id: past.id });
    const after = await forecast();
    expect(after.endMoney).toBe(before.endMoney);
  });

  it("counts the milk at what it fetches a day, and a promised animal the day she goes, less what was paid ahead", async () => {
    const before = await forecast();
    const manager = await as("manager");
    const owner = await as("owner");
    // ৳5,600 over the eight weeks: ৳100 a day, half of it at the gate and half ten days later.
    await manager.client.milk.dispatch({
      dispatchedAt: new Date("2082-06-08T02:00:00.000Z"),
      liters: 100,
      pricePerLiterMoney: 56,
      buyer: { name: `দুধের ক্রেতা ${suffix}`, address: "সাভার" },
      paidNowMoney: 2800,
      promisedBy: "2082-06-18",
    });
    const shed = await owner.client.sheds.create({ name: suffix });
    const pen = await owner.client.sheds.pens.create({
      quarantine: true,
      shedId: shed.id,
      name: `পেন ${suffix}`,
    });
    const bull = await manager.client.intakes.record({
      penId: pen.id,
      sex: "male",
      seller: { name: `হাট ${suffix}` },
      purchasePriceMoney: 80_000,
      weightKg: 300,
      estimatedAgeMonths: 24,
    });
    await manager.client.reservations.create({
      buyer: { name: `কোরবানির ক্রেতা ${suffix}` },
      animals: [
        { tagNumber: bull.tagNumber, priceMoney: 120_000, perKgMoney: null },
      ],
      reservedOn: TODAY,
      handOverOn: "2082-06-30",
      note: null,
      earnest: { amountMoney: 20_000, paymentMethod: "cash" },
    });
    const now = await forecast();
    expect(now.pace.find((one) => one.kind === "milk")).toEqual({
      kind: "milk",
      perDayMoney: 100,
      atOnce: 0.5,
      afterDays: 10,
    });
    expect(await datedOf("reservations")).toEqual([
      ["2082-06-30", 100_000, `কোরবানির ক্রেতা ${suffix}`],
    ]);
    // Fifty-five days of milk at the gate, forty-five of them paid for later in time, and the ৳2,800 owed.
    const milk = 55 * 50 + 45 * 50 + 2800;
    expect(now.endMoney - now.openingMoney).toBe(
      before.endMoney - before.openingMoney + milk + 100_000
    );
  });

  it("says no pace of a farm that has kept money for a few days only", async () => {
    const { client } = await as("owner", "2082-03-20");
    const said = await client.cashForecast.get({ weeks: 2 });
    expect(said).toMatchObject({ pace: [], paceOverDays: null });
  });

  it("is the Owner's alone", async () => {
    const { client } = await as("manager");
    await expect(client.cashForecast.get({ weeks: 4 })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
