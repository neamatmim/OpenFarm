import { FakeClock, scratchDb, theFarm } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// What the farm paid for a fattening animal it had before the app, said on the opening register: counted in what she
// cost, and never booked as money these books paid.

const suffix = `register-${Date.now()}`;
const NOW = "2052-06-10T06:00:00.000Z";

const as = (role: "owner" | "manager") =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(NOW) });

const HEAD =
  "tag,sex,side,state,pen,source,birth_date,bought_on,price,buying_weight,seller";
let pen = "";

const take = async (...rows: string[]) => {
  const { client } = await as("manager");
  return await client.animals.importRegister({
    csv: [HEAD, ...rows].join("\n"),
  });
};

beforeAll(async () => {
  const { client } = await as("manager");
  const shed = await client.sheds.create({ name: suffix });
  const made = await client.sheds.pens.create({
    shedId: shed.id,
    name: `ষাঁড় ${suffix}`,
  });
  pen = `${suffix}/${made.name ?? `ষাঁড় ${suffix}`}`;
});

describe("a fattening animal bought before the app", () => {
  it("has her price, her day and her weight, and books no money", async () => {
    const taken = await take(
      `F-7001,male,fattening,fattening,${pen},bought,2050-06-01,2052-01-10,62000,205,রহিম ব্যাপারী ${suffix}`
    );
    expect(taken.failed).toEqual([]);
    const her = await scratchDb().query.animal.findFirst({
      where: { tagNumber: "F-7001", farmId: theFarm().id },
      columns: { id: true, stateChangedAt: true },
      with: { intake: true, moves: { columns: { movedAt: true } } },
    });
    const came = new Date("2052-01-10T00:00:00.000+06:00");
    expect(her).toMatchObject({
      stateChangedAt: came,
      moves: [{ movedAt: came }],
      intake: {
        purchasePriceMoney: 62_000,
        weightKg: "205.00",
        arrivedAt: came,
        // Born in June two years before, and bought in January.
        estimatedAgeMonths: 19,
        paidBeforeTheBooks: true,
      },
    });
    const booked = await scratchDb().query.moneyEvent.findFirst({
      where: { source: "intake", sourceId: her?.intake?.id ?? "" },
    });
    expect(booked).toBeUndefined();
    const { client } = await as("owner");
    expect(await client.costs.forAnimal({ tagNumber: "F-7001" })).toMatchObject(
      { purchaseMoney: 62_000 }
    );
  });

  it("books none when her price is put right either, and is made a Venture's by a sale alone", async () => {
    await take(
      `F-7002,male,fattening,fattening,${pen},bought,2050-06-01,2052-02-01,50000,180,`
    );
    const her = await scratchDb().query.animal.findFirst({
      where: { tagNumber: "F-7002", farmId: theFarm().id },
      columns: { id: true },
      with: { intake: { columns: { id: true } } },
    });
    const id = her?.intake?.id ?? "";
    const { client } = await as("owner");
    await client.intakes.correct({
      id,
      reason: "দাম ভুল ছিল",
      changes: { purchasePriceMoney: { from: 50_000, to: 55_000 } },
    });
    expect(await client.costs.forAnimal({ tagNumber: "F-7002" })).toMatchObject(
      { purchaseMoney: 55_000 }
    );
    const booked = await scratchDb().query.moneyEvent.findFirst({
      where: { source: "intake", sourceId: id },
    });
    expect(booked).toBeUndefined();
    await expect(
      client.intakes.correct({
        id,
        reason: "ভেঞ্চারের",
        changes: { owner: { from: null, to: "some-venture" } },
      })
    ).rejects.toMatchObject({ data: { refusal: "paid_before_the_books" } });
  });

  it("is refused half said, on a day to come, and of an animal nobody bought to fatten", async () => {
    const taken = await take(
      `F-7003,male,fattening,fattening,${pen},bought,2050-06-01,2052-01-10,,205,`,
      `F-7004,male,fattening,fattening,${pen},bought,,2052-01-10,60000,205,`,
      `F-7005,male,fattening,fattening,${pen},bought,2050-06-01,2052-07-01,60000,205,`,
      `D-7006,female,dairy,heifer,${pen},bought,2050-06-01,2052-01-10,60000,205,`,
      `F-7007,male,fattening,fattening,${pen},bought,2052-01-11,2052-01-10,60000,205,`
    );
    expect(taken.failed.map((one) => [one.refusal, one.column])).toEqual([
      ["register_purchase_incomplete", "price"],
      ["register_purchase_incomplete", "birth_date"],
      ["arrived_in_the_future", "bought_on"],
      ["register_price_not_of_row", "bought_on"],
      ["register_bought_before_born", "bought_on"],
    ]);
  });
});
