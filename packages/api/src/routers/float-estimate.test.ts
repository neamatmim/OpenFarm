import { FakeClock } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// How much to send with an outing, suggested before the lorry goes (the Owner, 2026-12-01): read from what the farm's
// own buys at that livestock market cost a kilo and weighed lately.

const suffix = `float-estimate-${Date.now()}`;
const CAME = "2085-03-01T04:00:00.000Z";
const LATER = "2085-03-20T04:00:00.000Z";
const MARKET = `গাবতলী হাট ${suffix}`;

const as = (role: "owner" | "manager", instant: string) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

let nextOuting = "";

beforeAll(async () => {
  const owner = await as("owner", "2085-02-28T04:00:00.000Z");
  const shed = await owner.client.sheds.create({ name: suffix });
  const pen = await owner.client.sheds.pens.create({
    quarantine: true,
    shedId: shed.id,
    name: `কোয়ারেন্টাইন ${suffix}`,
  });
  const manager = await as("manager", CAME);
  const went = await manager.client.buyingTrips.record({
    wentTo: MARKET,
    brokerMoney: 1000,
    transportMoney: 5000,
    wentOn: new Date(CAME),
  });
  // Three bulls at four hundred and fifty a kilo, the middle one 250 kg, each with a thousand of toll.
  for (const [weightKg, purchasePriceMoney] of [
    [200, 90_000],
    [250, 112_500],
    [300, 135_000],
  ] as const) {
    // oxlint-disable-next-line no-await-in-loop -- one bull off the lorry after the other
    await manager.client.intakes.record({
      penId: pen.id,
      sex: "male",
      seller: { name: `ব্যাপারী ${suffix}` },
      purchasePriceMoney,
      marketTollMoney: 1000,
      weightKg,
      estimatedAgeMonths: 20,
      arrivedAt: new Date(CAME),
      buyingTripId: went.id,
      targetWindowStart: "2085-06-01",
      targetWindowEnd: "2085-06-03",
    });
  }
  const later = await as("manager", LATER);
  const next = await later.client.buyingTrips.record({
    wentTo: MARKET,
    brokerMoney: 0,
    transportMoney: 0,
    wentOn: new Date(LATER),
  });
  nextOuting = next.id;
});

describe("the Float suggested before an outing", () => {
  it("reads the market's own recent buys and its last outing's cost, with a tenth more", async () => {
    const owner = await as("owner", LATER);
    const estimate = await owner.client.buyingTrips.floatEstimate({
      tripId: nextOuting,
      heads: 4,
    });
    // 4 × 250 kg × 450 = 4,50,000; toll 4,000; the last outing there cost 6,000; a tenth more is 46,000.
    expect(estimate).toMatchObject({
      animalsMoney: 450_000,
      tollMoney: 4000,
      outingMoney: 6000,
      cushionMoney: 46_000,
      totalMoney: 506_000,
      basis: { livestockMarket: MARKET, buys: 3, outingFrom: "recent" },
    });
  });

  it("is the Manager's to read too: she takes the cash to the livestock market", async () => {
    const manager = await as("manager", LATER);
    await expect(
      manager.client.buyingTrips.floatEstimate({ tripId: nextOuting, heads: 1 })
    ).resolves.toMatchObject({ basis: { buys: 3 } });
  });
});
