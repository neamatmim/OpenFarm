import { FakeClock } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// The money register narrowed by the farm: what is shown and what it comes to are of the same entries, and what there is to
// narrow by stays the whole period's.

const suffix = `register-${Date.now()}`;
const DAY = "2085-05-10";
const MAY = { from: "2085-05-01", to: "2085-05-31" };

const as = (role: "owner" | "manager", instant = `${DAY}T06:00:00.000Z`) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

const category = { manure: "", repairs: "" };
let tag = "";

const enter = async (said: {
  categoryId: string;
  amountMoney: number;
  name: string;
  note?: string;
}) => {
  const { client } = await as("manager");
  const { name, ...rest } = said;
  await client.money.enter({
    ...rest,
    occurredOn: DAY,
    counterparty: { name },
    paymentMethod: "cash",
  });
};

const listed = async (
  narrowed: Partial<
    Parameters<Awaited<ReturnType<typeof as>>["client"]["money"]["list"]>[0]
  > = {}
) => {
  const { client } = await as("owner");
  const read = await client.money.list({ ...MAY, ...narrowed });
  return {
    sums: read.events.map((one) => one.amountMoney).toSorted((a, b) => a - b),
    in: read.totals.inMoney,
    out: read.totals.outMoney,
    categories: read.categories.length,
    waiting: read.waiting,
  };
};

beforeAll(async () => {
  const { client } = await as("owner", `${DAY}T02:00:00.000Z`);
  const all = await client.money.categories.list();
  category.manure = all.find((one) => one.key === "manure_sales")?.id ?? "";
  category.repairs = all.find((one) => one.key === "repairs")?.id ?? "";
  const shed = await client.sheds.create({ name: suffix });
  const pen = await client.sheds.pens.create({
    quarantine: true,
    shedId: shed.id,
    name: `খাতা ${suffix}`,
  });
  const manager = await as("manager", `${DAY}T03:00:00.000Z`);
  const bull = await manager.client.intakes.record({
    penId: pen.id,
    sex: "male",
    seller: { name: `গাবতলী ${suffix}` },
    purchasePriceMoney: 90_000,
    weightKg: 250,
    estimatedAgeMonths: 20,
    paymentMethod: "bank",
  });
  tag = bull.tagNumber;
  await enter({
    categoryId: category.manure,
    amountMoney: 700,
    name: `মতিন ${suffix}`,
    note: "১০০% শুকনা",
  });
  await enter({
    categoryId: category.manure,
    amountMoney: 1300,
    name: `রহিম ${suffix}`,
  });
  await enter({
    categoryId: category.repairs,
    amountMoney: 2500,
    name: `মতিন ${suffix}`,
  });
});

describe("the money register, narrowed", () => {
  it("shows and totals the same entries, and still offers the whole period's Categories", async () => {
    const whole = await listed();
    expect(whole).toMatchObject({
      sums: [700, 1300, 2500, 90_000],
      in: 2000,
      out: 92_500,
      categories: 3,
    });
    expect(await listed({ categoryId: category.manure })).toEqual({
      ...whole,
      sums: [700, 1300],
      in: 2000,
      out: 0,
    });
    expect(
      await listed({ direction: "out", paymentMethod: "cash" })
    ).toMatchObject({ sums: [2500], in: 0, out: 2500, categories: 3 });
    const waiting = await listed({ approval: "awaiting" });
    expect(waiting.waiting).toEqual(whole.waiting);
    expect(waiting.sums).toHaveLength(whole.waiting.count);
  });

  it("finds an entry by whom it was with, its Category in either language, its note, its animal or the sum", async () => {
    const found = async (search: string) => {
      const read = await listed({ search });
      return read.sums;
    };
    expect(await found("মতিন")).toEqual([700, 2500]);
    expect(await found("গোবর")).toEqual([700, 1300]);
    expect(await found("REPAIR")).toEqual([2500]);
    expect(await found(tag.toLowerCase())).toEqual([90_000]);
    expect(await found("৯০,০০০")).toEqual([90_000]);
    expect(await found("শুকনা")).toEqual([700]);
    // A percent sign is what it says, not everything.
    expect(await found("%")).toEqual([700]);
    expect(await found("নেই এমন কেউ")).toEqual([]);
  });

  it("says what has waited for the Owner since before the period shown", async () => {
    const { client } = await as("owner");
    await client.farm.setParameters({ approvalThresholdMoney: 50_000 });
    const { client: manager } = await as("manager");
    await manager.money.enter({
      categoryId: category.repairs,
      amountMoney: 60_000,
      occurredOn: "2085-04-20",
      counterparty: { name: `শেড মিস্ত্রি ${suffix}` },
      paymentMethod: "cash",
    });
    const may = await client.money.list(MAY);
    expect(may.waiting.since).toBe("2085-04-20");
    expect(may.waiting.count).toBe(may.totals.awaiting + 1);
  });
});
