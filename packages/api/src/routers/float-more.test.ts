import { FakeClock } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

/**
 * A Venture's Float that has run short at the livestock market (ADR 0039): a bull it cannot cover is refused, the Owner
 * sends more on the same outing, and the Float and what was sent after it are counted home as one.
 */
const suffix = `float-more-${Date.now()}`;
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

/** One bull off the lorry: the Venture's when one is named. */
const bull = async (sheet: {
  buyingTripId?: string;
  ventureId?: string;
  purchasePriceMoney?: number;
}) => {
  const manager = await as("manager", `${DAY}T05:00:00.000Z`);
  return await manager.client.intakes.record({
    penId,
    sex: "male",
    seller: { name: `ব্যাপারী ${suffix}` },
    purchasePriceMoney: 50_000,
    weightKg: 200,
    estimatedAgeMonths: 20,
    arrivedAt: new Date(`${DAY}T05:00:00.000Z`),
    targetWindowStart: "2073-07-01",
    targetWindowEnd: "2073-07-05",
    ...sheet,
  });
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

const more = async (
  owner: Owner,
  tripId: string,
  amountMoney: number,
  reference: string
) =>
  await owner.client.ventures.floats.more({
    ventureId,
    buyingTripId: tripId,
    amountMoney,
    movedOn: DAY,
    paymentMethod: "bank",
    reference: `MORE-${suffix}-${reference}`,
  });

describe("a Venture's Float that runs short at the livestock market", () => {
  let trip = "";
  let secondBull = "";

  beforeAll(async () => {
    const owner = await as("owner");
    // No lorry to share, so each bull is her price alone: 60,000 for two bulls of 50,000.
    trip = await owner.client.buyingTrips
      .record({
        wentTo: `হাট ${suffix}`,
        wentOn: DAY,
        brokerMoney: 0,
        transportMoney: 0,
        keepMoney: 0,
      })
      .then((one) => one.id);
    await drawFor(owner, trip, "short", { amountMoney: 60_000 });
    await bull({ buyingTripId: trip, ventureId });
  });

  it("refuses a bull it cannot cover, and says how much more is needed", async () => {
    await expect(bull({ buyingTripId: trip, ventureId })).rejects.toMatchObject(
      { data: { refusal: "float_spent", shortMoney: 40_000 } }
    );
  });

  it("takes her once more is sent on the outing, and lists the Float at all it was given", async () => {
    const owner = await as("owner");
    await more(owner, trip, 40_000, "one");
    const second = await bull({ buyingTripId: trip, ventureId });
    expect(second.state).toBe("quarantine");
    secondBull = second.intakeId;
    const trips = await owner.client.buyingTrips.list();
    expect(trips.find((one) => one.id === trip)?.floats[0]).toMatchObject({
      amountMoney: 100_000,
      boughtMoney: 100_000,
    });
  });

  it("refuses a dearer price put right that the Float cannot cover", async () => {
    const manager = await as("manager", `${DAY}T09:00:00.000Z`);
    await expect(
      manager.client.intakes.correct({
        id: secondBull,
        reason: `দাম বেশি ছিল ${suffix}`,
        changes: { purchasePriceMoney: { from: 50_000, to: 55_000 } },
      })
    ).rejects.toMatchObject({
      data: { refusal: "float_spent", shortMoney: 5000 },
    });
  });

  it("counts the Float and what was sent after it home as one, and closes both", async () => {
    const owner = await as("owner");
    await owner.client.ventures.floats.reconcile({
      buyingTripId: trip,
      cashBackMoney: 0,
    });
    const ventures = await owner.client.ventures.list();
    expect(ventures.find((one) => one.id === ventureId)?.openFloatMoney).toBe(
      0
    );
    // Counted, the outing takes nothing more sent on it.
    await expect(more(owner, trip, 1000, "late")).rejects.toMatchObject({
      data: { refusal: "float_already_reconciled" },
    });
  });

  it("is refused for an outing the Venture sent no Float on", async () => {
    const owner = await as("owner");
    const none = await owner.client.buyingTrips.record({
      wentTo: `অন্য হাট ${suffix}`,
      wentOn: DAY,
      brokerMoney: 0,
      transportMoney: 0,
      keepMoney: 0,
    });
    await expect(more(owner, none.id, 1000, "none")).rejects.toMatchObject({
      data: { refusal: "no_float_on_the_trip" },
    });
  });
});
