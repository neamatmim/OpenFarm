import { FakeClock, scratchDb, theFarm } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// The Farm's own Earlier Keep (the Owner, 2026-12-06): what its own fattening bulls ate and were dosed with in the
// months before the app, from the paper, charged to them by the days each stood here — and never money.

const suffix = `farm-earlier-${Date.now()}`;
const NOW = "2052-06-10T06:00:00.000Z";

const as = (role: "owner" | "manager") =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(NOW) });

const HEAD =
  "tag,sex,side,state,pen,source,birth_date,bought_on,price,buying_weight,seller";

/** Every Money Event the farm holds: the paper's months must add none. */
const moneyEvents = async () => {
  const all = await scratchDb().query.moneyEvent.findMany({
    where: { farmId: theFarm().id },
    columns: { id: true },
  });
  return all.length;
};

const costsOf = async (tagNumber: string) => {
  const { client } = await as("owner");
  return await client.costs.forAnimal({ tagNumber });
};

beforeAll(async () => {
  const { client } = await as("manager");
  const shed = await client.sheds.create({ name: suffix });
  const made = await client.sheds.pens.create({
    shedId: shed.id,
    name: `ষাঁড় ${suffix}`,
  });
  const pen = `${suffix}/${made.name ?? `ষাঁড় ${suffix}`}`;
  // One bull bought on the tenth of January, the other on the first of February: January is the first's alone.
  const taken = await client.animals.importRegister({
    csv: [
      HEAD,
      `F-8001,male,fattening,fattening,${pen},bought,2050-06-01,2052-01-10,60000,200,`,
      `F-8002,male,fattening,fattening,${pen},bought,2050-06-01,2052-02-01,55000,190,`,
    ].join("\n"),
  });
  expect(taken.failed).toEqual([]);
});

describe("the Farm's own keep before the app", () => {
  it("offers every month from the first its own fattening bulls stood here", async () => {
    const { client } = await as("owner");
    const months = await client.goingLive.earlierKeep.get();
    expect(months.map((one) => one.month)).toEqual([
      "2052-01",
      "2052-02",
      "2052-03",
      "2052-04",
      "2052-05",
      "2052-06",
    ]);
    expect(months[0]).toMatchObject({
      feedMoney: 0,
      medicineMoney: 0,
      anyStood: true,
      fedHere: false,
    });
  });

  it("falls on the Farm's own bulls by the days each stood, and books no money", async () => {
    const before = await moneyEvents();
    const { client } = await as("owner");
    await client.goingLive.earlierKeep.save({
      months: [
        { month: "2052-01", feedMoney: 3100, medicineMoney: 0 },
        { month: "2052-02", feedMoney: 5600, medicineMoney: 400 },
      ],
    });
    // January was the first bull's alone; February the two of them whole.
    expect(await costsOf("F-8001")).toMatchObject({
      feedMoney: 5900,
      medicineMoney: 200,
    });
    expect(await costsOf("F-8002")).toMatchObject({
      feedMoney: 2800,
      medicineMoney: 200,
    });
    expect(await moneyEvents()).toBe(before);
    const months = await client.goingLive.earlierKeep.get();
    expect(months.find((one) => one.month === "2052-02")).toMatchObject({
      feedMoney: 5600,
      medicineMoney: 400,
    });
  });

  it("is put right in place, and a month made nothing is taken out", async () => {
    const { client } = await as("owner");
    await client.goingLive.earlierKeep.save({
      months: [{ month: "2052-01", feedMoney: 0, medicineMoney: 0 }],
    });
    expect(await costsOf("F-8001")).toMatchObject({
      feedMoney: 2800,
      medicineMoney: 200,
    });
    const kept = await scratchDb().query.farmEarlierKeep.findMany({
      where: { farmId: theFarm().id },
      columns: { forMonth: true },
    });
    expect(kept.map((one) => one.forMonth)).toEqual(["2052-02"]);
  });

  it("is refused for a month none of them stood, and for one not come yet", async () => {
    const { client } = await as("owner");
    await expect(
      client.goingLive.earlierKeep.save({
        months: [{ month: "2051-12", feedMoney: 1000, medicineMoney: 0 }],
      })
    ).rejects.toMatchObject({
      data: { refusal: "farm_none_stood_that_month", month: "2051-12" },
    });
    await expect(
      client.goingLive.earlierKeep.save({
        months: [{ month: "2052-07", feedMoney: 1000, medicineMoney: 0 }],
      })
    ).rejects.toMatchObject({
      data: { refusal: "month_not_come_yet", month: "2052-07" },
    });
  });

  it("is the Owner's alone", async () => {
    const { client } = await as("manager");
    await expect(client.goingLive.earlierKeep.get()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(
      client.goingLive.earlierKeep.save({
        months: [{ month: "2052-03", feedMoney: 1000, medicineMoney: 0 }],
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
