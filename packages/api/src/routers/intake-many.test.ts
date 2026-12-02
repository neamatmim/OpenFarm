import { FakeClock } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

/**
 * Several animals off one lorry written up together (the Owner, 2026-12-02): taken in as each would be alone, in one
 * write — all of them, or, refused for any one, none.
 */
const suffix = `intake-many-${Date.now()}`;
const DAY = "2073-03-05";

const as = (role: "owner" | "manager", instant = `${DAY}T04:00:00.000Z`) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

type Owner = Awaited<ReturnType<typeof as>>;

let ventureId = "";
let penId = "";

/** A Venture with capital in it, buying. */
const funded = async (owner: Owner, which: string, phone: string) => {
  const venture = await owner.client.ventures.open({
    name: `ভেঞ্চার ${which} ${suffix}`,
    targetCapitalMoney: 1_000_000,
    floorMoney: 0,
    decideBy: "2073-03-01",
    targetWindowStart: "2073-07-01",
    targetWindowEnd: "2073-07-05",
    unitPriceMoney: 50_000,
    units: 20,
    cattleBudgetMoney: 750_000,
  });
  const person = await owner.client.investors.record({
    name: `বিনিয়োগকারী ${which} ${suffix}`,
    phone,
  });
  const agreement = await owner.client.ventures.agreements.sign({
    ventureId: venture.id,
    investorId: person.id,
    units: 20,
    investorsPercent: 60,
    arbitrator: `মাওলানা ${suffix}`,
    stampValueMoney: 300,
    stampedOn: "2073-02-02",
    stampSerial: `AA ${which} ${suffix}`,
  });
  await owner.client.ventures.agreements.keepPaper({
    agreementId: agreement.id,
    contentType: "image/jpeg",
    data: "aGVsbG8=",
  });
  await owner.client.ventures.takeCapital({
    agreementId: agreement.id,
    amountMoney: 1_000_000,
    movedOn: "2073-02-03",
    paymentMethod: "bank",
    reference: `TRF-${which}-${suffix}`,
  });
  await owner.client.ventures.startBuying({ id: venture.id });
  return venture.id;
};

const drawFor = async (
  owner: Owner,
  tripId: string,
  reference: string,
  { forVenture = ventureId, amountMoney = 100_000 } = {}
) =>
  await owner.client.ventures.floats.draw({
    ventureId: forVenture,
    buyingTripId: tripId,
    amountMoney,
    movedOn: DAY,
    paymentMethod: "bank",
    reference: `FLT-${suffix}-${reference}`,
  });

beforeAll(async () => {
  const owner = await as("owner");
  // The Manager is on the farm before anybody hands her a Float.
  await as("manager");
  ventureId = await funded(owner, "এক", "01930000073");
  const shed = await owner.client.sheds.create({ name: suffix });
  const pen = await owner.client.sheds.pens.create({
    quarantine: true,
    shedId: shed.id,
    name: `ফ্যাটেনিং ${suffix}`,
  });
  penId = pen.id;
});

/** What a lorry of several says once, on an outing this Venture's Float went on. */
const lorryOf = (tripId: string) => ({
  penId,
  seller: { name: `ব্যাপারী ${suffix}` },
  buyingTripId: tripId,
  ventureId,
  arrivedAt: new Date(`${DAY}T05:00:00.000Z`),
  targetWindowStart: "2073-07-01",
  targetWindowEnd: "2073-07-05",
});

const animal = (purchasePriceMoney: number) => ({
  sex: "male" as const,
  purchasePriceMoney,
  weightKg: 200,
  estimatedAgeMonths: 20,
});

describe("several animals off one lorry, written up together", () => {
  let trip = "";

  beforeAll(async () => {
    const owner = await as("owner");
    trip = await owner.client.buyingTrips
      .record({
        wentTo: `হাট ${suffix}`,
        wentOn: DAY,
        brokerMoney: 0,
        transportMoney: 0,
        keepMoney: 0,
      })
      .then((one) => one.id);
    await drawFor(owner, trip, "many", { amountMoney: 100_000 });
  });

  it("refuses them all when one cannot be taken in, saying which row", async () => {
    const manager = await as("manager", `${DAY}T05:00:00.000Z`);
    // The third would take the Venture's Float twenty thousand past what it was given.
    await expect(
      manager.client.intakes.recordMany({
        ...lorryOf(trip),
        animals: [animal(40_000), animal(40_000), animal(40_000)],
      })
    ).rejects.toMatchObject({
      data: { refusal: "float_spent", shortMoney: 20_000, row: 3 },
    });
    const owner = await as("owner");
    const trips = await owner.client.buyingTrips.list();
    expect(trips.find((one) => one.id === trip)?.animals).toBe(0);
  });

  it("takes them all in, each her own tag number, the lorry's answers said once", async () => {
    const manager = await as("manager", `${DAY}T05:00:00.000Z`);
    const { tagNumbers } = await manager.client.intakes.recordMany({
      ...lorryOf(trip),
      animals: [animal(30_000), animal(30_000), animal(40_000)],
    });
    expect(new Set(tagNumbers).size).toBe(3);
    const owner = await as("owner");
    const trips = await owner.client.buyingTrips.list();
    expect(trips.find((one) => one.id === trip)).toMatchObject({
      animals: 3,
      floats: [expect.objectContaining({ boughtMoney: 100_000 })],
    });
  });
});
