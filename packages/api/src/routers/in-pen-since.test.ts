import { FakeClock } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

/**
 * When an Animal came into the Pen she stands in, said where she is about to be moved (the Owner, 2026-12-13): her
 * latest Move, which is her arrival where she has never been moved since.
 */
const suffix = `in-pen-${Date.now()}`;
const ARRIVED = "2082-03-01T04:00:00.000Z";

const as = (role: "owner" | "manager", instant: string) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

let stayed = "";
let moved = "";

beforeAll(async () => {
  const manager = await as("manager", ARRIVED);
  const shed = await manager.client.sheds.create({ name: suffix });
  const quarantine = await manager.client.sheds.pens.create({
    quarantine: true,
    shedId: shed.id,
    name: `কোয়ারেন্টিন ${suffix}`,
  });
  const other = await manager.client.sheds.pens.create({
    quarantine: true,
    shedId: shed.id,
    name: `আরেক কোয়ারেন্টিন ${suffix}`,
  });
  const bull = async () => {
    const taken = await manager.client.intakes.record({
      penId: quarantine.id,
      sex: "male",
      seller: { name: `ব্যাপারী ${suffix}` },
      purchasePriceMoney: 50_000,
      weightKg: 200,
      estimatedAgeMonths: 20,
      arrivedAt: new Date(ARRIVED),
      targetWindowStart: "2082-09-01",
      targetWindowEnd: "2082-09-05",
    });
    return taken.tagNumber;
  };
  stayed = await bull();
  moved = await bull();
  const later = await as("manager", "2082-03-09T05:00:00.000Z");
  await later.client.animals.move({ tagNumber: moved, toPenId: other.id });
});

describe("when she came into her Pen", () => {
  it("is her arrival where she has never been moved, and her latest Move where she has", async () => {
    const manager = await as("manager", "2082-03-10T05:00:00.000Z");
    const [still, since] = await Promise.all([
      manager.client.animals.get({ tagNumber: stayed }),
      manager.client.animals.get({ tagNumber: moved }),
    ]);
    expect(still.inPenSince?.toISOString()).toBe(ARRIVED);
    expect(since.inPenSince?.toISOString()).toBe("2082-03-09T05:00:00.000Z");
  });

  it("is said of each on the herd list", async () => {
    const manager = await as("manager", "2082-03-10T05:00:00.000Z");
    const herd = await manager.client.animals.list();
    const sinceOf = (tag: string) =>
      herd.find((one) => one.tagNumber === tag)?.inPenSince?.toISOString();
    expect(sinceOf(stayed)).toBe(ARRIVED);
    expect(sinceOf(moved)).toBe("2082-03-09T05:00:00.000Z");
  });
});
