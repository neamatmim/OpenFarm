import { FakeClock } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { PAID_FROM_THE_ACCOUNT, putCapitalIn } from "../test/bought-by-bank";
import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// A Venture Plan may expect a heavier animal's kilo to sell at another price (the Owner, 2026-12-03): its Projection
// sells each at the price for what she will weigh, the plan it is measured against does too, its animals are priced at
// it today, and an Investor is told only what a kilo comes to over the whole herd.
//
// Six bought at 250 kg and two at 350, all putting on 0.8 kg a day for the 57 days from 20 January to the window: 295.6
// kg each, 1,773.6 kg, at ৳600 to ৳700; and 395.6 kg each, 791.2 kg, at ৳500 to ৳580.

const suffix = `${Date.now()}`.slice(-7);
const JANUARY = "2052-01-01T04:00:00.000Z";
const WINDOW = {
  targetWindowStart: "2052-03-17",
  targetWindowEnd: "2052-03-19",
};

const asOwner = async () => {
  const { client } = await createTestClient(appRouter, {
    as: "owner",
    clock: new FakeClock(JANUARY),
  });
  return client;
};

const HEAVY = { fromKg: 380, lowMoneyPerKg: 500, highMoneyPerKg: 580 };
const PLAN = {
  lines: [
    {
      animals: 6,
      fromKg: 240,
      toKg: 260,
      buyMoneyPerKg: 500,
      dailyGainKg: 0.8,
    },
    {
      animals: 2,
      fromKg: 340,
      toKg: 360,
      buyMoneyPerKg: 480,
      dailyGainKg: 0.8,
    },
  ],
  saleLowMoneyPerKg: 600,
  saleHighMoneyPerKg: 700,
  // Heaviest first: which is typed first is no part of it.
  saleBands: [{ fromKg: 900, lowMoneyPerKg: 400, highMoneyPerKg: 450 }, HEAVY],
};
const LOW = Math.round(1773.6 * 600 + 791.2 * 500);
const HIGH = Math.round(1773.6 * 700 + 791.2 * 580);

let ventureId = "";

beforeAll(async () => {
  const owner = await asOwner();
  const opened = await owner.ventures.open({
    name: `ওজনের দামে ${suffix}`,
    targetCapitalMoney: 1_400_000,
    floorMoney: 0,
    decideBy: "2052-01-20",
    ...WINDOW,
    unitPriceMoney: 50_000,
    units: 28,
    cattleBudgetMoney: 1_200_000,
  });
  ventureId = opened.id;
  await owner.ventures.plan.set({ ventureId, ...PLAN });
});

describe("a plan that sells by weight", () => {
  it("is kept with its version, lightest first, and a version saved without is one price again", async () => {
    const owner = await asOwner();
    const plan = await owner.ventures.plan.get({ ventureId });
    expect(plan.latest?.saleBands).toEqual([HEAVY, PLAN.saleBands[0]]);

    const other = await owner.ventures.open({
      name: `এক দামে ${suffix}`,
      targetCapitalMoney: 1_400_000,
      floorMoney: 0,
      decideBy: "2052-01-20",
      ...WINDOW,
      unitPriceMoney: 50_000,
      units: 28,
      cattleBudgetMoney: 1_200_000,
    });
    await owner.ventures.plan.set({ ventureId: other.id, ...PLAN });
    await owner.ventures.plan.set({
      ventureId: other.id,
      ...PLAN,
      saleBands: [],
    });
    const one = await owner.ventures.plan.get({ ventureId: other.id });
    expect(one.latest).toMatchObject({ version: 2, saleBands: [] });
  });

  it("refuses two prices from one weight", async () => {
    const owner = await asOwner();
    await expect(
      owner.ventures.plan.set({
        ventureId,
        ...PLAN,
        saleBands: [HEAVY, { ...HEAVY, lowMoneyPerKg: 450 }],
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("is projected with each animal sold at the price for what she will weigh", async () => {
    const owner = await asOwner();
    const { projection } = await owner.ventures.projection({ ventureId });
    expect(projection?.low.proceedsMoney).toBe(LOW);
    expect(projection?.high.proceedsMoney).toBe(HIGH);
    expect(projection?.low.saleMoneyPerKg).toBeCloseTo(LOW / 2564.8, 2);
  });

  it("tells an Investor what a kilo comes to over the herd, and never the plan's own list", async () => {
    const owner = await asOwner();
    await owner.ventures.showInPortal({ id: ventureId, words: "ঈদ ২০৫২" });
    const him = await owner.investors.record({
      name: `রহিম ${suffix}`,
      phone: `0174${suffix}`,
    });
    const offers = await owner.portalPreview.openVentures({
      investorId: him.id,
    });
    const offer = offers.find((one) => one.id === ventureId)?.projection;
    expect(offer?.saleLowMoneyPerKg).toBeCloseTo(LOW / 2564.8, 2);
    expect(offer?.saleHighMoneyPerKg).toBeCloseTo(HIGH / 2564.8, 2);
    expect(JSON.stringify(offers)).not.toContain("saleBands");
  });

  it("is measured against the same sum, and prices its animals today by what each weighs", async () => {
    const owner = await asOwner();
    await putCapitalIn(
      owner,
      { id: ventureId, units: 28, unitPriceMoney: 50_000 },
      `by weight ${suffix}`,
      "2052-01-01"
    );
    await owner.ventures.startBuying({ id: ventureId });
    const measured = await owner.ventures.plan.againstActual({ ventureId });
    // Less the ৳7,50,000 and ৳3,36,000 of cattle and the ৳2,00,000 running budget.
    expect(measured?.money.planned).toEqual({
      lowMoney: LOW - 1_286_000,
      highMoney: HIGH - 1_286_000,
    });

    const shed = await owner.sheds.create({ name: `ওজন ${suffix}` });
    const pen = await owner.sheds.pens.create({
      quarantine: true,
      shedId: shed.id,
      name: `ওজন ${suffix}`,
    });
    // The farm's own market price is no part of what a Venture's animal is priced at.
    await owner.fattening.setMarketPrice({
      lowMoneyPerKg: 100,
      highMoneyPerKg: 110,
      bands: [{ fromKg: 300, lowMoneyPerKg: 90, highMoneyPerKg: 95 }],
    });
    const worth: (number | undefined)[] = [];
    for (const weightKg of [250, 400]) {
      // oxlint-disable-next-line no-await-in-loop -- one beast off the lorry at a time
      const bull = await owner.intakes.record({
        penId: pen.id,
        sex: "male",
        seller: { name: `ব্যাপারী ${suffix}` },
        purchasePriceMoney: weightKg * 500,
        weightKg,
        estimatedAgeMonths: 20,
        ventureId,
        ...PAID_FROM_THE_ACCOUNT,
        arrivedAt: new Date(JANUARY),
        ...WINDOW,
      });
      // oxlint-disable-next-line no-await-in-loop -- priced as he came
      const { animals } = await owner.fattening.prices();
      worth.push(
        animals.find((one) => one.tagNumber === bull.tagNumber)?.low?.priceMoney
      );
    }
    expect(worth).toEqual([250 * 600, 400 * 500]);
  });
});
