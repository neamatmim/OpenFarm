import { FakeClock, scratchDb } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { PAID_FROM_THE_ACCOUNT, putCapitalIn } from "../test/bought-by-bank";
import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// What a Venture's animals were kept on in the months before the farm's books here, as the Owner's paper says it: its own
// animals' cost alone, owed to the Farm like any month, and paid already where it was.

const suffix = `earlier-${Date.now()}`;
const NOW = "2053-06-10T06:00:00.000Z";

const as = (role: "owner" | "manager" | "vet") =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(NOW) });

const ventures = { one: "", other: "" };
const tags = { one: "", other: "" };
let penId = "";

const runningSince = async (name: string, arrivedAt: string) => {
  const { client } = await as("owner");
  const { id } = await client.ventures.open({
    name: `${name} ${suffix}`,
    targetCapitalMoney: 500_000,
    floorMoney: 0,
    decideBy: "2053-01-31",
    targetWindowStart: "2053-09-01",
    targetWindowEnd: "2053-09-05",
    unitPriceMoney: 50_000,
    units: 10,
    openedOn: "2053-01-10",
  });
  await putCapitalIn(
    client,
    { id, units: 10, unitPriceMoney: 50_000 },
    `${name} ${suffix}`,
    "2053-01-20"
  );
  await client.ventures.startBuying({ id });
  const taken = await client.intakes.record({
    penId,
    sex: "male",
    seller: { name: `ব্যাপারী ${suffix}` },
    purchasePriceMoney: 60_000,
    weightKg: 200,
    estimatedAgeMonths: 20,
    ventureId: id,
    ...PAID_FROM_THE_ACCOUNT,
    reference: `G-${name}-${suffix}`,
    arrivedAt: new Date(arrivedAt),
  });
  return { id, tag: taken.tagNumber };
};

interface Month {
  month: string;
  feedMoney: number;
  medicineMoney: number;
  paid: { movedOn: string; reference: string } | null;
}

const save = async (ventureId: string, ...months: Month[]) => {
  const { client } = await as("owner");
  return await client.ventures.earlierKeep.save({ ventureId, months });
};

/** A thousand of feed, in one month. */
const aThousandIn = (said: string, paid: Month["paid"] = null): Month => ({
  month: said,
  feedMoney: 1000,
  medicineMoney: 0,
  paid,
});

const consumed = async (ventureId: string, month: string) => {
  const { client } = await as("owner");
  return await client.ventures.consumption({ ventureId, month });
};

const balanceOf = async (id: string) => {
  const { client } = await as("owner");
  const all = await client.ventures.list();
  const one = all.find((each) => each.id === id);
  return { balance: one?.balanceMoney, owed: one?.owedTheFarmMoney };
};

beforeAll(async () => {
  const { client } = await as("manager");
  const shed = await client.sheds.create({ name: suffix });
  const pen = await client.sheds.pens.create({
    shedId: shed.id,
    name: `কোয়ারেন্টিন ${suffix}`,
    quarantine: true,
  });
  penId = pen.id;
  const one = await runningSince("এক", "2053-02-05T06:00:00.000Z");
  const other = await runningSince("দুই", "2053-02-05T06:00:00.000Z");
  ventures.one = one.id;
  ventures.other = other.id;
  tags.one = one.tag;
  tags.other = other.tag;
});

describe("a Venture's keep from before the app", () => {
  it("is its own animals' cost, and none of another Venture's running the same month", async () => {
    await save(ventures.one, {
      month: "2053-03",
      feedMoney: 9000,
      medicineMoney: 600,
      paid: null,
    });
    expect(await consumed(ventures.one, "2053-03")).toMatchObject({
      feedMoney: 9000,
      medicineMoney: 600,
      totalMoney: 9600,
      madeOf: {
        feed: [{ nameBn: "অ্যাপের আগের খাবার", amount: 9000 }],
        medicine: [{ nameBn: "অ্যাপের আগের ওষুধ", amount: 600 }],
      },
    });
    expect(await consumed(ventures.other, "2053-03")).toMatchObject({
      totalMoney: 0,
    });
    const { client } = await as("owner");
    expect(await client.costs.forAnimal({ tagNumber: tags.one })).toMatchObject(
      { feedMoney: 9000, medicineMoney: 600 }
    );
  });

  it("is owed until it is paid, and repaid by the month's own Reimbursement", async () => {
    const before = await balanceOf(ventures.one);
    expect(before.owed).toBe(9600);
    const { client } = await as("owner");
    await client.ventures.reimburse({
      ventureId: ventures.one,
      month: "2053-03",
      movedOn: "2053-06-09",
      paymentMethod: "bank",
      reference: `R3-${suffix}`,
      amountMoney: 9600,
    });
    const after = await balanceOf(ventures.one);
    expect(after).toEqual({ balance: (before.balance ?? 0) - 9600, owed: 0 });
  });

  it("leaves the account on its own day where it was paid before the app, and books the Farm nothing", async () => {
    const before = await balanceOf(ventures.other);
    await save(
      ventures.other,
      {
        month: "2053-03",
        feedMoney: 8000,
        medicineMoney: 0,
        paid: { movedOn: "2053-04-03", reference: `OLD3-${suffix}` },
      },
      {
        month: "2053-04",
        feedMoney: 12_000,
        medicineMoney: 500,
        paid: { movedOn: "2053-05-04", reference: `OLD4-${suffix}` },
      }
    );
    expect(await balanceOf(ventures.other)).toEqual({
      balance: (before.balance ?? 0) - 20_500,
      owed: 0,
    });
    const moved = await scratchDb().query.ventureMovement.findMany({
      where: { ventureId: ventures.other, kind: "reimbursement" },
      columns: { id: true, forMonth: true, amountMoney: true, movedOn: true },
      orderBy: { forMonth: "asc" },
    });
    expect(
      moved.map((one) => [one.forMonth, one.amountMoney, one.movedOn])
    ).toEqual([
      ["2053-03", 8000, "2053-04-03"],
      ["2053-04", 12_500, "2053-05-04"],
    ]);
    const booked = await scratchDb().query.moneyEvent.findMany({
      where: { sourceId: { in: moved.map((one) => one.id) } },
    });
    expect(booked).toEqual([]);
    // Put right with its month, and nowhere else.
    const { client } = await as("owner");
    await expect(
      client.ventures.movements.correct({
        id: moved[0]?.id ?? "",
        reason: "ভুল",
        changes: { movedOn: { from: "2053-04-03", to: "2053-04-04" } },
      })
    ).rejects.toMatchObject({
      data: { refusal: "made_by_the_earlier_keep" },
    });
  });

  it("is put right in place, its transfer with it, and taken out when it comes to nothing", async () => {
    const before = await balanceOf(ventures.other);
    await save(ventures.other, {
      month: "2053-03",
      feedMoney: 8500,
      medicineMoney: 0,
      paid: { movedOn: "2053-04-05", reference: `OLD3-${suffix}` },
    });
    expect(await balanceOf(ventures.other)).toEqual({
      balance: (before.balance ?? 0) - 500,
      owed: 0,
    });
    await save(ventures.other, {
      month: "2053-03",
      feedMoney: 0,
      medicineMoney: 0,
      paid: null,
    });
    expect(await balanceOf(ventures.other)).toEqual({
      balance: (before.balance ?? 0) + 8000,
      owed: 0,
    });
    const { client } = await as("owner");
    const months = await client.ventures.earlierKeep.get({
      ventureId: ventures.other,
    });
    expect(months.map((one) => one.month)).toEqual([
      "2053-01",
      "2053-02",
      "2053-03",
      "2053-04",
      "2053-05",
      "2053-06",
    ]);
    // It took its animal in February: nothing of January can fall on anybody, and the form says so.
    expect(months.map((one) => one.anyStood)).toEqual([
      false,
      true,
      true,
      true,
      true,
      true,
    ]);
    expect(months[3]).toMatchObject({
      feedMoney: 12_000,
      medicineMoney: 500,
      paid: { movedOn: "2053-05-04" },
    });
  });

  it("is refused for a month it did not run, none of its animals stood in, or repaid in the app", async () => {
    await expect(
      save(ventures.one, aThousandIn("2052-12"))
    ).rejects.toMatchObject({
      data: { refusal: "month_before_the_venture" },
    });
    await expect(
      save(ventures.one, aThousandIn("2053-01"))
    ).rejects.toMatchObject({
      data: { refusal: "no_animal_stood_that_month", month: "2053-01" },
    });
    await expect(
      save(
        ventures.one,
        aThousandIn("2053-03", {
          movedOn: "2053-04-01",
          reference: `X-${suffix}`,
        })
      )
    ).rejects.toMatchObject({ data: { refusal: "month_already_reimbursed" } });
    const { client } = await as("manager");
    await expect(
      client.ventures.earlierKeep.get({ ventureId: ventures.one })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("already paid for a dose of that month written up with no purchase behind it", async () => {
    const vet = await as("vet");
    const { client } = await as("manager");
    const drug = await vet.client.drugs.create({
      name: { bn: `কৃমিনাশক ${suffix}` },
    });
    await vet.client.drugs.setWithdrawal({
      id: drug.id,
      milkWithdrawalDays: 0,
      meatWithdrawalDays: 14,
    });
    const dose = (tagNumber: string, givenAt: string) =>
      client.treatments.giveNotPrescribed({
        animalTag: tagNumber,
        productId: drug.id,
        givenAt: new Date(givenAt),
        advice: "অ্যাপের আগে, খাতা থেকে",
      });
    await dose(tags.other, "2053-04-12T06:00:00.000Z");
    expect(await consumed(ventures.other, "2053-04")).toMatchObject({
      medicineMoney: 500,
      uncostedDoses: 0,
    });
    // A month nobody wrote any medicine for still waits for its price.
    await dose(tags.other, "2053-05-12T06:00:00.000Z");
    expect(await consumed(ventures.other, "2053-05")).toMatchObject({
      uncostedDoses: 1,
    });
  });

  it("is not the Farm's own months', which fall on the Farm's bulls and none of a Venture's", async () => {
    const manager = await as("manager");
    const taken = await manager.client.animals.importRegister({
      csv: [
        "tag,sex,side,state,pen,source,birth_date,bought_on,price,buying_weight,seller",
        `F-9301,male,fattening,fattening,${suffix}/কোয়ারেন্টিন ${suffix},bought,2051-06-01,2053-02-05,58000,195,`,
      ].join("\n"),
    });
    expect(taken.failed).toEqual([]);
    const { client } = await as("owner");
    const theirs = async () => {
      const month = await consumed(ventures.one, "2053-05");
      return {
        one: await client.costs.forAnimal({ tagNumber: tags.one }),
        other: await client.costs.forAnimal({ tagNumber: tags.other }),
        month: month.totalMoney,
      };
    };
    const before = await theirs();
    await client.goingLive.earlierKeep.save({
      months: [{ month: "2053-05", feedMoney: 2000, medicineMoney: 300 }],
    });
    expect(await client.costs.forAnimal({ tagNumber: "F-9301" })).toMatchObject(
      { feedMoney: 2000, medicineMoney: 300 }
    );
    // The Ventures' bulls stood in the same Pen that month, and carry none of it, nor owe the Farm any.
    const after = await theirs();
    expect(after.one.feedMoney).toBe(before.one.feedMoney);
    expect(after.other.feedMoney).toBe(before.other.feedMoney);
    expect(after.other.medicineMoney).toBe(before.other.medicineMoney);
    expect(after.month).toBe(before.month);
  });
});
