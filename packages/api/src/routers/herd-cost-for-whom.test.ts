import { FakeClock } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { PAID_FROM_THE_ACCOUNT, putCapitalIn } from "../test/bought-by-bank";
import { createTestClient } from "../test/client";
import { appRouter } from "./index";

/**
 * A Herd Cost of one owner's animals alone (the Owner, 2026-12-12): money spent on the Fattening side that is the Farm's
 * own bulls' only, or one Venture's only, split across theirs and nobody else's — the rest of the Side carrying none of it.
 */
const suffix = `for-whom-${Date.now()}`;

const as = (role: "owner" | "manager", instant: string) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

let ventureId = "";
let sprayId = "";
let bitsId = "";
let penId = "";
/** The Farm's own bull and the Venture's, in the one Pen all January. */
let farmsBull = "";
let venturesBull = "";

const spend = async (
  amountMoney: number,
  said: {
    chargedTo?: { ventureId: string | null };
    side?: "fattening";
    categoryId?: string;
  } = {}
) => {
  const manager = await as("manager", "2081-01-25T06:00:00.000Z");
  return await manager.client.money.enter({
    categoryId: said.categoryId ?? sprayId,
    amountMoney,
    occurredOn: "2081-01-20",
    counterparty: { name: `দোকান ${suffix}` },
    paymentMethod: "cash",
    side: "side" in said ? said.side : "fattening",
    note: `${amountMoney} ${suffix}`,
    ...(said.chargedTo ? { chargedTo: said.chargedTo } : {}),
  });
};

/** What each bull carries of the month's Herd Costs. */
const carried = async () => {
  const owner = await as("owner", "2081-02-02T04:00:00.000Z");
  const [farms, ventures] = await Promise.all([
    owner.client.costs.forAnimal({ tagNumber: farmsBull }),
    owner.client.costs.forAnimal({ tagNumber: venturesBull }),
  ]);
  return { farms: farms.herdMoney, ventures: ventures.herdMoney };
};

/** What the Venture owes the Farm back for January. */
const owedBack = async () => {
  const owner = await as("owner", "2081-02-02T04:00:00.000Z");
  const figure = await owner.client.ventures.consumption({
    ventureId,
    month: "2081-01",
  });
  return figure.totalMoney;
};

beforeAll(async () => {
  const owner = await as("owner", "2081-01-01T04:00:00.000Z");
  const venture = await owner.client.ventures.open({
    name: `ভেঞ্চার ${suffix}`,
    targetCapitalMoney: 1_000_000,
    floorMoney: 0,
    decideBy: "2081-01-01",
    targetWindowStart: "2081-09-01",
    targetWindowEnd: "2081-09-05",
    unitPriceMoney: 50_000,
    units: 20,
    cattleBudgetMoney: 800_000,
  });
  ventureId = venture.id;
  await putCapitalIn(
    owner.client,
    { id: ventureId, units: 20, unitPriceMoney: 50_000 },
    suffix,
    "2081-01-01"
  );
  await owner.client.ventures.startBuying({ id: ventureId });
  const shed = await owner.client.sheds.create({ name: suffix });
  const pen = await owner.client.sheds.pens.create({
    quarantine: true,
    shedId: shed.id,
    name: `ফ্যাটেনিং ${suffix}`,
  });
  penId = pen.id;
  const spray = await owner.client.money.categories.create({
    nameBn: `মাছি স্প্রে ${suffix}`,
    direction: "out",
  });
  sprayId = spray.id;
  await owner.client.money.categories.setChargedToAnimals({
    categoryId: sprayId,
    chargedToAnimals: true,
  });
  const bits = await owner.client.money.categories.create({
    nameBn: `টুকিটাকি ${suffix}`,
    direction: "out",
  });
  bitsId = bits.id;
  const bull = {
    sex: "male" as const,
    weightKg: 200,
    estimatedAgeMonths: 20,
    arrivedAt: new Date("2081-01-01T00:00:00.000Z"),
  };
  const buyer = await as("owner", "2081-01-01T06:00:00.000Z");
  const ventures = await buyer.client.intakes.record({
    ...bull,
    penId,
    seller: { name: `প্রতিবেশী ${suffix}` },
    purchasePriceMoney: 60_000,
    ventureId,
    ...PAID_FROM_THE_ACCOUNT,
  });
  venturesBull = ventures.tagNumber;
  const farms = await buyer.client.intakes.record({
    ...bull,
    penId,
    seller: { name: `ব্যাপারী ${suffix}` },
    purchasePriceMoney: 50_000,
    targetWindowStart: "2081-09-01",
    targetWindowEnd: "2081-09-05",
  });
  farmsBull = farms.tagNumber;
});

describe("a Herd Cost of one owner's animals alone", () => {
  it("is every owner's on the Side where nobody is named, as it always was", async () => {
    await spend(4000);
    expect(await carried()).toEqual({ farms: 2000, ventures: 2000 });
    expect(await owedBack()).toBe(2000);
  });

  it("is the Farm's own bulls' alone, the Venture owing none of it", async () => {
    await spend(3000, { chargedTo: { ventureId: null } });
    expect(await carried()).toEqual({ farms: 5000, ventures: 2000 });
    expect(await owedBack()).toBe(2000);
  });

  it("is one Venture's bulls' alone, and owed back by it", async () => {
    await spend(5000, { chargedTo: { ventureId } });
    expect(await carried()).toEqual({ farms: 5000, ventures: 7000 });
    expect(await owedBack()).toBe(7000);
  });

  it("moves to whose animals a Correction says", async () => {
    const entered = await spend(1000, { chargedTo: { ventureId } });
    expect(await carried()).toEqual({ farms: 5000, ventures: 8000 });
    const manager = await as("manager", "2081-01-25T07:00:00.000Z");
    await manager.client.money.correctEntered({
      id: entered.id,
      changes: { chargedTo: { from: { ventureId }, to: { ventureId: null } } },
      reason: "স্প্রে খামারের ষাঁড়ে দেওয়া হয়েছিল",
    });
    expect(await carried()).toEqual({ farms: 6000, ventures: 7000 });
  });

  it("is let go when a Correction takes the money off the Side", async () => {
    const entered = await spend(600, { chargedTo: { ventureId: null } });
    const manager = await as("manager", "2081-01-25T07:00:00.000Z");
    await manager.client.money.correctEntered({
      id: entered.id,
      changes: { side: { from: "fattening", to: null } },
      reason: "পুরো খামারের খরচ",
    });
    // Reaching no animal, it is an Overhead: neither bull carries it.
    expect(await carried()).toEqual({ farms: 6000, ventures: 7000 });
    // Put back on the Side, it is every owner's again, as the sheet starts a Side chosen afresh: the Farm's-own it was
    // said to be went when it left the Side.
    await manager.client.money.correctEntered({
      id: entered.id,
      changes: { side: { from: null, to: "fattening" } },
      reason: "মোটাতাজাকরণের খরচই ছিল",
    });
    expect(await carried()).toEqual({ farms: 6300, ventures: 7300 });
  });

  it("is read in the register, and put right from what the register says", async () => {
    const entered = await spend(200, { chargedTo: { ventureId } });
    const manager = await as("manager", "2081-01-25T07:00:00.000Z");
    const { events } = await manager.client.money.list({
      from: "2081-01-01",
      to: "2081-01-31",
    });
    const row = events.find((one) => one.id === entered.id);
    expect(row).toMatchObject({
      side: "fattening",
      chargedToAnimals: true,
      chargedTo: { ventureId },
      chargedVentureName: `ভেঞ্চার ${suffix}`,
    });
    // What the dialog sends: the register's own values as "from".
    await manager.client.money.correctEntered({
      id: entered.id,
      changes: {
        side: { from: row?.side ?? null, to: "fattening" },
        chargedTo: { from: row?.chargedTo ?? null, to: null },
      },
      reason: "সবার খরচ",
    });
    // Every owner's now: a hundred each.
    expect(await carried()).toEqual({ farms: 6400, ventures: 7400 });
  });

  it("is said only of money charged to the animals of a Side", async () => {
    await expect(
      spend(100, { chargedTo: { ventureId: null }, side: undefined })
    ).rejects.toMatchObject({
      data: { refusal: "charged_to_needs_a_herd_cost" },
    });
    await expect(
      spend(100, { chargedTo: { ventureId: null }, categoryId: bitsId })
    ).rejects.toMatchObject({
      data: { refusal: "charged_to_needs_a_herd_cost" },
    });
  });

  it("names only a Venture keeping animals", async () => {
    const owner = await as("owner", "2081-01-25T05:00:00.000Z");
    const gathering = await owner.client.ventures.open({
      name: `আরেক ভেঞ্চার ${suffix}`,
      targetCapitalMoney: 1_000_000,
      floorMoney: 0,
      decideBy: "2081-03-01",
      targetWindowStart: "2081-09-01",
      targetWindowEnd: "2081-09-05",
      unitPriceMoney: 50_000,
      units: 20,
      cattleBudgetMoney: 800_000,
    });
    await expect(
      spend(100, { chargedTo: { ventureId: gathering.id } })
    ).rejects.toMatchObject({ data: { refusal: "venture_keeps_no_animals" } });
    await expect(
      spend(100, { chargedTo: { ventureId: "no-such-venture" } })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await carried()).toEqual({ farms: 6400, ventures: 7400 });
  });
});
