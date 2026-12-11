import { FakeClock, scratchDb, theFarm } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { PAID_FROM_THE_ACCOUNT, putCapitalIn } from "../test/bought-by-bank";
import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// The hands hired to catch and load the animals (the Owner, 2026-12-11): on a buying outing and a selling one, shared by
// head as the lorry is; and at one Sale, hers alone as the broker's fee is — and what a Venture repays for its own.

const suffix = `hired-hands-${Date.now()}`;
const WINDOW = {
  targetWindowStart: "2071-06-17",
  targetWindowEnd: "2071-06-19",
};

let penId = "";
let ventureId = "";

const as = (role: "owner" | "manager", instant: string) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

beforeAll(async () => {
  const owner = await as("owner", "2071-03-01T04:00:00.000Z");
  const shed = await owner.client.sheds.create({ name: suffix });
  const pen = await owner.client.sheds.pens.create({
    quarantine: true,
    shedId: shed.id,
    name: `ফ্যাটেনিং ${suffix}`,
  });
  penId = pen.id;
  const venture = await owner.client.ventures.open({
    name: `ভেঞ্চার ${suffix}`,
    targetCapitalMoney: 1_000_000,
    floorMoney: 0,
    decideBy: "2071-03-02",
    unitPriceMoney: 50_000,
    units: 20,
    ...WINDOW,
  });
  await putCapitalIn(
    owner.client,
    { id: venture.id, units: 20, unitPriceMoney: 50_000 },
    `venture ${suffix}`,
    "2071-03-01"
  );
  await owner.client.ventures.startBuying({ id: venture.id });
  ventureId = venture.id;
});

const aBull = async (
  instant: string,
  {
    ventureFor,
    buyingTripId,
  }: { ventureFor?: string; buyingTripId?: string } = {}
) => {
  const writer = await as(ventureFor ? "owner" : "manager", instant);
  return await writer.client.intakes.record({
    penId,
    sex: "male",
    seller: { name: `ব্যাপারী ${suffix}` },
    purchasePriceMoney: 80_000,
    weightKg: 250,
    estimatedAgeMonths: 20,
    arrivedAt: new Date(instant),
    ventureId: ventureFor,
    buyingTripId,
    ...(ventureFor ? PAID_FROM_THE_ACCOUNT : {}),
    ...WINDOW,
  });
};

const sell = async (
  tagNumber: string,
  paid: { brokerMoney?: number; laborMoney?: number } = {}
) => {
  const manager = await as("manager", "2071-03-20T06:00:00.000Z");
  await manager.client.sales.record({
    tagNumber,
    buyer: { name: `করিম ব্যাপারী ${suffix}`, phone: "+8801711000079" },
    weightKg: 330,
    destination: `গাবতলী ${suffix}`,
    vehicle: "ঢাকা মেট্রো-ট ১১-৪৪৫৭",
    driver: `চালক ${suffix}`,
    priceMoney: 120_000,
    ...paid,
  });
  const her = await scratchDb().query.animal.findFirst({
    where: { farmId: theFarm().id, tagNumber },
    columns: { id: true },
    with: { sale: { columns: { id: true } } },
  });
  return her?.sale?.id ?? "";
};

const handsMoneyOf = (saleId: string) =>
  scratchDb().query.moneyEvent.findMany({
    where: { source: "sale_labor", sourceId: saleId },
    columns: { amountMoney: true, direction: true, purseVentureId: true },
  });

const herTrips = async (tagNumber: string) => {
  const owner = await as("owner", "2071-03-21T06:00:00.000Z");
  const costs = await owner.client.costs.forAnimal({ tagNumber });
  return costs.tripMoney;
};

describe("the hands hired to catch and load the animals", () => {
  it("are part of what a buying outing cost, shared by head", async () => {
    const manager = await as("manager", "2071-03-02T04:00:00.000Z");
    const trip = await manager.client.buyingTrips.record({
      wentTo: `হাট ${suffix}`,
      transportMoney: 2000,
      laborMoney: 1000,
    });
    const first = await aBull("2071-03-02T05:00:00.000Z", {
      buyingTripId: trip.id,
    });
    await aBull("2071-03-02T05:10:00.000Z", { buyingTripId: trip.id });

    const booked = await scratchDb().query.moneyEvent.findMany({
      where: { source: "buying_trip", sourceId: trip.id },
      columns: { amountMoney: true },
    });
    expect(booked.reduce((sum, one) => sum + one.amountMoney, 0)).toBe(3000);
    // ৳3,000 over two bulls.
    expect(await herTrips(first.tagNumber)).toBe(1500);
  });

  it("are part of what a selling outing cost, and are put right with it", async () => {
    const bull = await aBull("2071-03-03T04:00:00.000Z");
    const manager = await as("manager", "2071-03-19T04:00:00.000Z");
    const trip = await manager.client.sellingTrips.record({
      wentTo: `গাবতলী ${suffix}`,
      transportMoney: 1000,
      laborMoney: 600,
      animals: [bull.tagNumber],
    });
    expect(await herTrips(bull.tagNumber)).toBe(1600);

    const owner = await as("owner", "2071-03-19T06:00:00.000Z");
    await owner.client.sellingTrips.correct({
      id: trip.id,
      reason: `শ্রমিক ৮০০ নিয়েছিল ${suffix}`,
      changes: { laborMoney: { from: 600, to: 800 } },
    });
    expect(await herTrips(bull.tagNumber)).toBe(1800);
  });

  it("at a Sale are the Farm's money out and her cost, beside the broker's", async () => {
    const bull = await aBull("2071-03-04T04:00:00.000Z");
    const saleId = await sell(bull.tagNumber, {
      brokerMoney: 500,
      laborMoney: 800,
    });
    expect(await handsMoneyOf(saleId)).toEqual([
      { amountMoney: 800, direction: "out", purseVentureId: null },
    ]);
    expect(await herTrips(bull.tagNumber)).toBe(1300);

    const manager = await as("manager", "2071-03-21T06:00:00.000Z");
    await manager.client.sales.correct({
      id: saleId,
      reason: `শ্রমিক ৯০০ নিয়েছিল ${suffix}`,
      changes: { laborMoney: { from: 800, to: 900 } },
    });
    expect(await handsMoneyOf(saleId)).toEqual([
      { amountMoney: 900, direction: "out", purseVentureId: null },
    ]);
    expect(await herTrips(bull.tagNumber)).toBe(1400);
  });

  it("at a Sale book nothing where none were hired", async () => {
    const bull = await aBull("2071-03-05T04:00:00.000Z");
    const saleId = await sell(bull.tagNumber);
    expect(await handsMoneyOf(saleId)).toEqual([]);
  });

  it("at a Venture's Sale are repaid by the Venture, named by her", async () => {
    const bull = await aBull("2071-03-06T04:00:00.000Z", {
      ventureFor: ventureId,
    });
    const saleId = await sell(bull.tagNumber, { laborMoney: 700 });
    const owner = await as("owner", "2071-04-02T06:00:00.000Z");
    const consumed = await owner.client.ventures.consumption({
      ventureId,
      month: "2071-03",
    });
    expect(consumed.tripsMoney).toBe(700);
    expect(consumed.madeOf.trips).toEqual([
      {
        id: saleId,
        amount: 700,
        nameBn: `শ্রমিক · ${bull.tagNumber}`,
        nameEn: `Hands · ${bull.tagNumber}`,
      },
    ]);
  });
});
