import { FakeClock } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// Most of the farm's animals come from a few sellers and a few livestock markets (the Owner, 2026-12-01). The Intake
// and outing sheets offer those first, with a known seller's place and phone; and the Owner reads them compared.

const suffix = `bought-from-${Date.now()}`;
const CAME = "2084-03-01T04:00:00.000Z";
const LATER = "2084-05-10T04:00:00.000Z";
const WINDOW = {
  targetWindowStart: "2084-06-01",
  targetWindowEnd: "2084-06-03",
};
const KARIM = `করিম ব্যাপারী ${suffix}`;
const RAHIM = `রহিম ব্যাপারী ${suffix}`;
const GABTOLI = `গাবতলী হাট ${suffix}`;
const SHAHJADPUR = `শাহজাদপুর হাট ${suffix}`;

const as = (role: "owner" | "manager", instant: string) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

const karimsTags: string[] = [];

beforeAll(async () => {
  const owner = await as("owner", "2084-02-28T04:00:00.000Z");
  const shed = await owner.client.sheds.create({ name: suffix });
  const pen = await owner.client.sheds.pens.create({
    quarantine: true,
    shedId: shed.id,
    name: `কোয়ারেন্টাইন ${suffix}`,
  });
  const manager = await as("manager", CAME);
  const outing = async (wentTo: string) =>
    await manager.client.buyingTrips.record({
      wentTo,
      brokerMoney: 0,
      transportMoney: 0,
      wentOn: new Date(CAME),
    });
  const gabtoli = await outing(GABTOLI);
  // The same livestock market written up again with other spaces: one market.
  const again = await outing(`  গাবতলী  হাট ${suffix}`);
  const shahjadpur = await outing(SHAHJADPUR);
  const bulls: [string, string, number, string | null][] = [
    [KARIM, gabtoli.id, 90_000, "০১৭১১০০০০০০"],
    [KARIM, again.id, 110_000, null],
    [KARIM, gabtoli.id, 100_000, null],
    [RAHIM, shahjadpur.id, 80_000, null],
  ];
  for (const [seller, buyingTripId, purchasePriceMoney, phone] of bulls) {
    // oxlint-disable-next-line no-await-in-loop -- one bull off the lorry after the other
    const bull = await manager.client.intakes.record({
      penId: pen.id,
      sex: "male",
      seller: {
        name: seller,
        address: "সিরাজগঞ্জ",
        ...(phone ? { phone } : {}),
      },
      purchasePriceMoney,
      weightKg: 250,
      estimatedAgeMonths: 20,
      arrivedAt: new Date(CAME),
      buyingTripId,
      ...WINDOW,
    });
    if (seller === KARIM) {
      karimsTags.push(bull.tagNumber);
    }
  }
  // Two of Karim's bulls weighed after their settling in, thirty-five days apart: one put on 35 kg, the other 49 kg.
  const scale = await as("manager", LATER);
  const gained = [35, 49];
  for (const [index, kg] of gained.entries()) {
    const tagNumber = karimsTags[index] ?? "";
    // oxlint-disable-next-line no-await-in-loop -- one bull on the scale after the other
    await scale.client.animals.weighIn({
      tagNumber,
      weightKg: 280,
      weighedAt: new Date("2084-03-26T04:00:00.000Z"),
    });
    // oxlint-disable-next-line no-await-in-loop -- as above
    await scale.client.animals.weighIn({
      tagNumber,
      weightKg: 280 + kg,
      weighedAt: new Date("2084-04-30T04:00:00.000Z"),
    });
  }
});

describe("the sellers and livestock markets the farm buys from most", () => {
  it("offers them most often first, a seller with his place and phone", async () => {
    const manager = await as("manager", LATER);
    const { sellers, livestockMarkets } =
      await manager.client.intakes.regulars();
    const ours = sellers.filter((one) => one.name.endsWith(suffix));
    expect(ours).toEqual([
      expect.objectContaining({
        name: KARIM,
        bought: 3,
        address: "সিরাজগঞ্জ",
        phone: "০১৭১১০০০০০০",
      }),
      expect.objectContaining({ name: RAHIM, bought: 1 }),
    ]);
    const markets = livestockMarkets.filter((one) => one.name.endsWith(suffix));
    expect(markets.map((one) => [one.name, one.outings])).toEqual([
      [GABTOLI, 2],
      [SHAHJADPUR, 1],
    ]);
  });
});

describe("where the farm's animals come from, compared", () => {
  it("says how many, what they cost a kilo, and the middle one's gain since", async () => {
    const owner = await as("owner", LATER);
    const { bySeller, byLivestockMarket } =
      await owner.client.intakes.boughtFrom();
    // Three bulls at 250 kg for 3,00,000: four hundred a kilo. Gains of a kilo and 1.4 a day: the middle is 1.2.
    expect(bySeller.find((one) => one.name === KARIM)).toMatchObject({
      bought: 3,
      moneyPerKg: 400,
      dailyGainKg: 1.2,
      gainAnimals: 2,
      died: 0,
    });
    expect(bySeller.find((one) => one.name === RAHIM)).toMatchObject({
      bought: 1,
      moneyPerKg: 320,
      dailyGainKg: null,
      gainAnimals: 0,
    });
    expect(byLivestockMarket.find((one) => one.name === GABTOLI)).toMatchObject(
      { bought: 3 }
    );
  });

  it("is the Owner's alone", async () => {
    const manager = await as("manager", LATER);
    await expect(manager.client.intakes.boughtFrom()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
