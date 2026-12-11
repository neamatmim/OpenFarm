import { FakeClock } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { PAID_FROM_THE_ACCOUNT, putCapitalIn } from "../test/bought-by-bank";
import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// A Venture's keep month by month, for the Owner to judge a Prepayment by (the Owner, 2026-12-11): each month's feed,
// medicine and the rest, over how many head, how it was paid for, and what a month comes to lately and over the run.

const suffix = `keep-months-${Date.now()}`;
const NOW = "2053-06-10T06:00:00.000Z";

const as = (role: "owner" | "manager") =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(NOW) });

let ventureId = "";

beforeAll(async () => {
  const { client: manager } = await as("manager");
  const shed = await manager.sheds.create({ name: suffix });
  const pen = await manager.sheds.pens.create({
    shedId: shed.id,
    name: `কোয়ারেন্টিন ${suffix}`,
    quarantine: true,
  });
  const { client } = await as("owner");
  const { id } = await client.ventures.open({
    name: `মাসে মাসে ${suffix}`,
    targetCapitalMoney: 500_000,
    floorMoney: 0,
    decideBy: "2053-01-31",
    targetWindowStart: "2053-09-01",
    targetWindowEnd: "2053-09-05",
    unitPriceMoney: 50_000,
    units: 10,
    openedOn: "2053-01-10",
  });
  ventureId = id;
  await putCapitalIn(
    client,
    { id, units: 10, unitPriceMoney: 50_000 },
    `মাসে মাসে ${suffix}`,
    "2053-01-20"
  );
  await client.ventures.startBuying({ id });
  // Two bulls: one here from the 1st of March, one from the 16th of March — fifteen of March's thirty-one days apart.
  const bull = (arrived: string, reference: string) =>
    client.intakes.record({
      penId: pen.id,
      sex: "male",
      seller: { name: `ব্যাপারী ${suffix}` },
      purchasePriceMoney: 60_000,
      weightKg: 200,
      estimatedAgeMonths: 20,
      ventureId: id,
      ...PAID_FROM_THE_ACCOUNT,
      reference: `${reference}-${suffix}`,
      arrivedAt: new Date(arrived),
    });
  await bull("2053-03-01T00:00:00.000+06:00", "G1");
  await bull("2053-03-16T00:00:00.000+06:00", "G2");
  // March, April and May from the Owner's paper: April paid before the app, March repaid here, May still owed.
  await client.ventures.earlierKeep.save({
    ventureId: id,
    months: [
      { month: "2053-03", feedMoney: 9000, medicineMoney: 600, paid: null },
      {
        month: "2053-04",
        feedMoney: 12_000,
        medicineMoney: 500,
        paid: { movedOn: "2053-05-04", reference: `OLD4-${suffix}` },
      },
      { month: "2053-05", feedMoney: 13_000, medicineMoney: 400, paid: null },
    ],
  });
  await client.ventures.reimburse({
    ventureId: id,
    month: "2053-03",
    movedOn: "2053-06-09",
    paymentMethod: "bank",
    reference: `R3-${suffix}`,
    amountMoney: 9600,
  });
});

describe("a Venture's keep month by month", () => {
  it("says each month it ran, its parts, its head and how it was paid for", async () => {
    const { client } = await as("owner");
    const kept = await client.ventures.keepByMonth({ ventureId });
    expect(kept.months.map((one) => one.month)).toEqual([
      "2053-01",
      "2053-02",
      "2053-03",
      "2053-04",
      "2053-05",
      "2053-06",
    ]);
    const of = (month: string) =>
      kept.months.find((one) => one.month === month);
    expect(of("2053-02")).toMatchObject({ totalMoney: 0, averageHead: 0 });
    expect(of("2053-03")).toMatchObject({
      beforeTheApp: true,
      feedMoney: 9000,
      medicineMoney: 600,
      otherMoney: 0,
      totalMoney: 9600,
      // One bull all month, the other the last sixteen days of thirty-one.
      averageHead: 1.5,
      paid: "reimbursed",
      stillOwedMoney: 0,
    });
    expect(of("2053-04")).toMatchObject({
      totalMoney: 12_500,
      averageHead: 2,
      perHeadMoney: 6250,
      paid: "before_the_app",
    });
    expect(of("2053-05")).toMatchObject({
      totalMoney: 13_400,
      paid: "not_yet",
      stillOwedMoney: 13_400,
    });
    expect(of("2053-06")).toMatchObject({
      soFar: true,
      averageHead: 2,
      perHeadMoney: null,
    });
  });

  it("averages its latest three whole months with animals, and all of them, never this one", async () => {
    const { client } = await as("owner");
    const { lately, whole } = await client.ventures.keepByMonth({ ventureId });
    // March, April, May: ৳35,500 over three months.
    expect(lately).toMatchObject({ months: 3, monthlyMoney: 11_833.33 });
    expect(whole).toEqual(lately);
    expect(lately?.perHeadMoney).toBeGreaterThan(6000);
  });

  it("is the Owner's alone", async () => {
    const { client } = await as("manager");
    await expect(
      client.ventures.keepByMonth({ ventureId })
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
