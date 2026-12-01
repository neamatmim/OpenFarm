import { FakeClock, thePerson } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

/**
 * One lorry, several purses (ADR 0038): the Farm and any number of Ventures may each send a Float on one outing. Each
 * animal is the purse's whose Float paid for her; what the outing cost is shared by head; and the cash comes home in
 * one count, split by the app between the purses.
 */
const suffix = `shared-outing-${Date.now()}`;
const DAY = "2073-03-05";

const as = (role: "owner" | "manager", instant = `${DAY}T04:00:00.000Z`) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

type Owner = Awaited<ReturnType<typeof as>>;

let ventureId = "";
let otherVentureId = "";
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

/** One outing the farm wrote up, with a lorry to pay for. */
const outing = async (owner: Owner, which: string) => {
  const trip = await owner.client.buyingTrips.record({
    wentTo: `হাট ${which} ${suffix}`,
    wentOn: DAY,
    brokerMoney: 0,
    transportMoney: 2000,
    keepMoney: 0,
  });
  return trip.id;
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

/** The Farm's own Float for an outing: cash from the Owner's hand into the Manager's. */
const farmFloatFor = async (
  owner: Owner,
  tripId: string,
  amountMoney = 100_000
) =>
  await owner.client.cash.handOver({
    from: { userId: thePerson("owner").id },
    to: { userId: thePerson("manager").id },
    amountMoney,
    buyingTripId: tripId,
  });

beforeAll(async () => {
  const owner = await as("owner");
  // The Manager is on the farm before anybody hands her a Float.
  await as("manager");
  ventureId = await funded(owner, "এক", "01930000073");
  otherVentureId = await funded(owner, "দুই", "01930000074");
  const shed = await owner.client.sheds.create({ name: suffix });
  const pen = await owner.client.sheds.pens.create({
    quarantine: true,
    shedId: shed.id,
    name: `ফ্যাটেনিং ${suffix}`,
  });
  penId = pen.id;
});

/** What an outing booked in one purse: its share of the lorry, or nothing. */
const shareIn = async (owner: Owner, tripId: string, purse?: string) => {
  const money = await owner.client.money.list({
    from: DAY,
    to: DAY,
    ...(purse ? { ventureId: purse } : {}),
  });
  return money.events
    .filter((one) => one.sourceId === tripId)
    .map((one) => one.amountMoney);
};

describe("an outing several purses buy on", () => {
  it("takes the Farm's Float and two Ventures' on one lorry, but one Float per Venture", async () => {
    const owner = await as("owner");
    const trip = await outing(owner, "three-purses");
    await farmFloatFor(owner, trip);
    await drawFor(owner, trip, "three-1");
    await drawFor(owner, trip, "three-2", { forVenture: otherVentureId });
    await expect(drawFor(owner, trip, "three-again")).rejects.toMatchObject({
      data: { refusal: "float_already_drawn" },
    });
    const trips = await owner.client.buyingTrips.list();
    const listed = trips.find((one) => one.id === trip);
    expect(listed?.farmFloat).toBe(true);
    expect(listed?.floats.map((one) => one.ventureId).toSorted()).toEqual(
      [ventureId, otherVentureId].toSorted()
    );
  });

  it("lets a Venture's Float join an outing already bringing the Farm's animals home", async () => {
    const owner = await as("owner");
    const trip = await outing(owner, "farm-first");
    await bull({ buyingTripId: trip });
    await drawFor(owner, trip, "farm-first");
    await bull({ buyingTripId: trip, ventureId });
    // Two heads, one each: the lorry's 2,000 is a thousand to each purse.
    expect(await shareIn(owner, trip)).toEqual([1000]);
    expect(await shareIn(owner, trip, ventureId)).toEqual([1000]);
  });

  it("shares the lorry by head, and moves the shares when a bull changes purse", async () => {
    const owner = await as("owner");
    const trip = await outing(owner, "by-head");
    await farmFloatFor(owner, trip);
    // Enough for two of the bulls and their lorry: one moves to it below, and its Float must still cover her.
    await drawFor(owner, trip, "by-head", { amountMoney: 110_000 });
    const hers = await bull({ buyingTripId: trip });
    await bull({ buyingTripId: trip });
    await bull({ buyingTripId: trip, ventureId });
    // Three heads: two the Farm's, one the Venture's.
    expect(await shareIn(owner, trip)).toEqual([1333.33]);
    expect(await shareIn(owner, trip, ventureId)).toEqual([666.67]);
    const manager = await as("manager", `${DAY}T09:00:00.000Z`);
    await manager.client.intakes.correct({
      id: hers.intakeId,
      reason: `ভেঞ্চারের গরু ছিল ${suffix}`,
      changes: { owner: { from: null, to: ventureId } },
    });
    // One the Farm's now, two the Venture's: the shares follow her.
    expect(await shareIn(owner, trip)).toEqual([666.67]);
    expect(await shareIn(owner, trip, ventureId)).toEqual([1333.33]);
  });

  it("refuses a Venture's animal on an outing no Float of that Venture's went on", async () => {
    const owner = await as("owner");
    const trip = await outing(owner, "other-ventures");
    await drawFor(owner, trip, "other-ventures", {
      forVenture: otherVentureId,
    });
    await expect(bull({ buyingTripId: trip, ventureId })).rejects.toMatchObject(
      { data: { refusal: "no_float_on_the_trip" } }
    );
    // The Farm's own may come home on it, paid from the hand that carried the Farm's cash.
    await expect(bull({ buyingTripId: trip })).resolves.toMatchObject({
      state: "quarantine",
    });
  });
});

describe("counting a shared outing home once", () => {
  let trip = "";

  beforeAll(async () => {
    const owner = await as("owner");
    trip = await outing(owner, "count-home");
    // The Farm sends a lakh and a half, the Venture a lakh.
    await farmFloatFor(owner, trip, 150_000);
    await drawFor(owner, trip, "count-home");
    await bull({ buyingTripId: trip });
    await bull({ buyingTripId: trip });
    await bull({ buyingTripId: trip, ventureId });
  });

  it("says what each Float bought and should bring back", async () => {
    const owner = await as("owner");
    const floats = await owner.client.buyingTrips.floatsToCount({
      tripId: trip,
    });
    // Two bulls at fifty thousand and two thirds of the lorry; one bull and a third.
    expect(floats).toEqual([
      expect.objectContaining({
        ventureId: null,
        handedMoney: 150_000,
        boughtMoney: 101_333.33,
        dueMoney: 48_666.67,
      }),
      expect.objectContaining({
        ventureId,
        handedMoney: 100_000,
        boughtMoney: 50_666.67,
        dueMoney: 49_333.33,
      }),
    ]);
  });

  it("refuses cash short of every Float together, with the gap", async () => {
    const owner = await as("owner");
    await expect(
      owner.client.buyingTrips.countHome({
        tripId: trip,
        cashBackMoney: 97_000,
        slips: [{ ventureId, movedOn: DAY, reference: `SLIP-${suffix}` }],
      })
    ).rejects.toMatchObject({
      data: { refusal: "float_short", gapMoney: 1000 },
    });
  });

  it("refuses a Venture's part with no deposit slip", async () => {
    const owner = await as("owner");
    await expect(
      owner.client.buyingTrips.countHome({
        tripId: trip,
        cashBackMoney: 98_000,
      })
    ).rejects.toMatchObject({
      data: { refusal: "cash_back_needs_a_slip", ventureId },
    });
  });

  it("closes every Float at once: the Venture's part into its account, the Farm's to the Owner's hand", async () => {
    const owner = await as("owner");
    const { parts } = await owner.client.buyingTrips.countHome({
      tripId: trip,
      cashBackMoney: 98_000,
      slips: [{ ventureId, movedOn: DAY, reference: `SLIP-${suffix}` }],
    });
    expect(parts).toEqual([
      { ventureId: null, backMoney: 48_666.67 },
      { ventureId, backMoney: 49_333.33 },
    ]);
    const trips = await owner.client.buyingTrips.list();
    const listed = trips.find((one) => one.id === trip);
    expect(listed?.countedHome).toBe(true);
    expect(listed?.floats[0]?.reconciledAt).not.toBeNull();
    const farmsOut = await owner.client.cash.tripFloats();
    expect(farmsOut.map((one) => one.tripId)).not.toContain(trip);
    // Counted, the outing takes no further bull, whoever's.
    await expect(bull({ buyingTripId: trip })).rejects.toMatchObject({
      data: { refusal: "float_already_reconciled" },
    });
  });

  it("refuses a Float the lorry's cost put right has taken past what it was given, though the pocket adds up", async () => {
    const owner = await as("owner");
    const borrowed = await outing(owner, "overspent");
    await farmFloatFor(owner, borrowed, 150_000);
    await drawFor(owner, borrowed, "overspent", { amountMoney: 40_000 });
    await bull({ buyingTripId: borrowed });
    // Thirty-nine thousand and a thousand of the lorry: forty thousand, all the Venture's Float.
    await bull({
      buyingTripId: borrowed,
      ventureId,
      purchasePriceMoney: 39_000,
    });
    // The lorry turns out to have cost 22,000, not 2,000: eleven thousand each, and the Venture's bull now cost
    // ten thousand more than its Float held — the Farm's notes paid it.
    const manager = await as("manager", `${DAY}T10:00:00.000Z`);
    await manager.client.buyingTrips.correct({
      id: borrowed,
      reason: `লরির ভাড়া বেশি ছিল ${suffix}`,
      changes: { transportMoney: { from: 2000, to: 22_000 } },
    });
    await expect(
      owner.client.buyingTrips.countHome({
        tripId: borrowed,
        cashBackMoney: 79_000,
        slips: [],
      })
    ).rejects.toMatchObject({
      data: { refusal: "float_overspent", ventureId, overMoney: 10_000 },
    });
  });
});
