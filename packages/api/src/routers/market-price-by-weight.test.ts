import { FakeClock, scratchDb, theFarm } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// The market price may be another for a heavier animal (the Owner, 2026-12-03): each of the farm's own is priced at the
// price her weight falls in, a sale is judged by it, and the bands are the Owner's alone to read, as the price is.

const suffix = `by-weight-${Date.now()}`;
const WINDOW = {
  targetWindowStart: "2079-06-05",
  targetWindowEnd: "2079-06-07",
};
const CAME = "2079-03-02T04:00:00.000Z";
const SOLD = "2079-03-20T06:00:00.000Z";

const as = (role: "owner" | "manager", instant = SOLD) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

/** Light ones dear, heavy ones cheaper. */
const BY_WEIGHT = {
  lowMoneyPerKg: 600,
  highMoneyPerKg: 660,
  bands: [
    { fromKg: 400, lowMoneyPerKg: 500, highMoneyPerKg: 540 },
    { fromKg: 250, lowMoneyPerKg: 560, highMoneyPerKg: 600 },
  ],
};

let penId = "";

const aBull = async (weightKg: number) => {
  const manager = await as("manager", CAME);
  return await manager.client.intakes.record({
    penId,
    sex: "male",
    seller: { name: `ব্যাপারী ${suffix}` },
    purchasePriceMoney: 50_000,
    weightKg,
    estimatedAgeMonths: 20,
    arrivedAt: new Date(CAME),
    ...WINDOW,
  });
};

const sell = async (
  tagNumber: string,
  weightKg: number,
  priceMoney: number
) => {
  const manager = await as("manager");
  await manager.client.sales.record({
    tagNumber,
    buyer: { name: `ক্রেতা ${suffix}`, phone: "+8801711000079" },
    weightKg,
    destination: `গাবতলী ${suffix}`,
    vehicle: "ঢাকা মেট্রো-ট ১১-৪৪৫৭",
    driver: `চালক ${suffix}`,
    priceMoney,
  });
  const her = await scratchDb().query.animal.findFirst({
    where: { farmId: theFarm().id, tagNumber },
    columns: { id: true },
    with: { sale: { columns: { id: true } } },
  });
  return await scratchDb().query.alert.findMany({
    where: { kind: "sold_under_cost", entityId: her?.sale?.id ?? "" },
    columns: { params: true },
  });
};

beforeAll(async () => {
  const owner = await as("owner", "2079-03-01T04:00:00.000Z");
  const shed = await owner.client.sheds.create({ name: suffix });
  const pen = await owner.client.sheds.pens.create({
    quarantine: true,
    shedId: shed.id,
    name: `ফ্যাটেনিং ${suffix}`,
  });
  penId = pen.id;
  await owner.client.fattening.setMarketPrice(BY_WEIGHT);
});

describe("the market price by weight", () => {
  it("prices each animal at the price her weight falls in", async () => {
    const light = await aBull(200);
    const middling = await aBull(250);
    const heavy = await aBull(420);
    const owner = await as("owner");
    const { animals, market } = await owner.client.fattening.prices();
    const of = (tagNumber: string) =>
      animals.find((one) => one.tagNumber === tagNumber);
    expect(of(light.tagNumber)?.low?.priceMoney).toBe(200 * 600);
    expect(of(light.tagNumber)?.high?.priceMoney).toBe(200 * 660);
    expect(of(middling.tagNumber)?.low?.priceMoney).toBe(250 * 560);
    expect(of(heavy.tagNumber)?.low?.priceMoney).toBe(420 * 500);
    // Said lightest first, whatever order it was written in.
    expect(market?.bands.map((one) => one.fromKg)).toEqual([250, 400]);
  });

  it("judges a sale by the price of her weight, and says what each weight has been fetching", async () => {
    // ৳530 a kilo: under what a light one fetches, over what a heavy one does.
    const heavy = await aBull(440);
    expect(await sell(heavy.tagNumber, 440, 440 * 530)).toEqual([]);
    const light = await aBull(220);
    expect(await sell(light.tagNumber, 220, 220 * 530)).toEqual([
      { params: expect.objectContaining({ lowMoney: 220 * 600 }) },
    ]);
    const owner = await as("owner", "2079-03-21T04:00:00.000Z");
    const { market } = await owner.client.fattening.prices();
    expect(market?.recent).toEqual({ moneyPerKg: 530, animals: 1 });
    expect(market?.bands.map((one) => one.recent)).toEqual([
      null,
      { moneyPerKg: 530, animals: 1 },
    ]);
  });

  it("judges a sale typed too light by the price of what she weighed, not of what was typed", async () => {
    const heavy = await aBull(440);
    const manager = await as("manager", "2079-03-19T06:00:00.000Z");
    await manager.client.animals.weighIn({
      tagNumber: heavy.tagNumber,
      weightKg: 440,
      weighedAt: new Date("2079-03-19T05:00:00.000Z"),
    });
    // Typed 380 kg, dearer a kilo; 440 kg less the 8% allowance is 404.8 kg, at what a heavy one fetches.
    expect(await sell(heavy.tagNumber, 380, 60_000)).toEqual([
      { params: expect.objectContaining({ lowMoney: 202_400 }) },
    ]);
  });

  it("refuses two prices from one weight, and a band whose low is over its high", async () => {
    const owner = await as("owner");
    const from300 = { fromKg: 300, lowMoneyPerKg: 500, highMoneyPerKg: 540 };
    await expect(
      owner.client.fattening.setMarketPrice({
        ...BY_WEIGHT,
        bands: [from300, { ...from300, lowMoneyPerKg: 480 }],
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      owner.client.fattening.setMarketPrice({
        ...BY_WEIGHT,
        bands: [{ fromKg: 300, lowMoneyPerKg: 600, highMoneyPerKg: 500 }],
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("keeps the bands where a screen says nothing of them, and takes them off where it says there are none", async () => {
    const owner = await as("owner");
    await owner.client.fattening.setMarketPrice({
      lowMoneyPerKg: 610,
      highMoneyPerKg: 670,
    });
    const after = await as("owner");
    const kept = await after.client.fattening.prices();
    expect(kept.market?.lowMoneyPerKg).toBe(610);
    expect(kept.market?.bands).toHaveLength(2);
    await owner.client.fattening.setMarketPrice({
      lowMoneyPerKg: 610,
      highMoneyPerKg: 670,
      bands: [],
    });
    const later = await as("owner");
    const none = await later.client.fattening.prices();
    expect(none.market?.bands).toEqual([]);
    await owner.client.fattening.setMarketPrice(BY_WEIGHT);
  });

  it("is in the Owner's trail and never the Manager's", async () => {
    const trailOf = async (role: "owner" | "manager") => {
      const reader = await as(role);
      const rows = await reader.client.audit.list({ entity: "farm" });
      return JSON.stringify(rows.map((row) => [row.before, row.after]));
    };
    expect(await trailOf("owner")).toContain("marketPriceBands");
    expect(await trailOf("manager")).not.toContain("marketPriceBands");
  });
});
