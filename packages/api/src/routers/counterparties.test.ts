import { FakeClock, scratchDb } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// A seller is found again by the name he was written under; a name typed wrong once is a second man. The farm puts that
// right (the Owner, 2026-12-02): a name, place or phone put right, and two records of one man made one.

const suffix = `counterparties-${Date.now()}`;
const CAME = "2086-03-01T04:00:00.000Z";
const KARIM = `করিম ব্যাপারী ${suffix}`;
// The same man, one letter typed wrong.
const KARIM_TYPO = `করিম ব্যাপারি ${suffix}`;
const RAHIM = `রহিম ${suffix}`;

const as = (role: "owner" | "manager", instant = CAME) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

let penId = "";

/** One bull bought from a seller, in cash. */
const boughtFrom = async (name: string, phone?: string) => {
  const manager = await as("manager");
  return await manager.client.intakes.record({
    penId,
    sex: "male",
    seller: { name, ...(phone ? { phone } : {}) },
    purchasePriceMoney: 50_000,
    weightKg: 200,
    estimatedAgeMonths: 20,
    arrivedAt: new Date(CAME),
    targetWindowStart: "2086-06-01",
    targetWindowEnd: "2086-06-03",
  });
};

/** Our three, as the list has them. */
const listed = async () => {
  const owner = await as("owner");
  const all = await owner.client.counterparties.list();
  return all.filter((one) => one.name.endsWith(suffix));
};

const idOf = async (name: string) => {
  const people = await listed();
  return people.find((one) => one.name === name)?.id ?? "";
};

beforeAll(async () => {
  const owner = await as("owner", "2086-02-28T04:00:00.000Z");
  const shed = await owner.client.sheds.create({ name: suffix });
  const pen = await owner.client.sheds.pens.create({
    quarantine: true,
    shedId: shed.id,
    name: `কোয়ারেন্টাইন ${suffix}`,
  });
  penId = pen.id;
  await boughtFrom(KARIM, "01711000001");
  await boughtFrom(KARIM);
  await boughtFrom(KARIM_TYPO);
  await boughtFrom(RAHIM);
});

describe("the people the farm has a record of", () => {
  it("says what each is to the farm, and which names look like whose", async () => {
    const people = await listed();
    const karim = people.find((one) => one.name === KARIM);
    const typo = people.find((one) => one.name === KARIM_TYPO);
    expect(karim).toMatchObject({ sold: 2, phone: "01711000001" });
    expect(karim?.lookAlike).toEqual([typo?.id]);
    expect(people.find((one) => one.name === RAHIM)?.lookAlike).toEqual([]);
  });

  it("puts a phone right, and refuses a name another record already goes by", async () => {
    const manager = await as("manager");
    const rahim = await idOf(RAHIM);
    await manager.client.counterparties.putRight({
      id: rahim,
      name: RAHIM,
      address: "শাহজাদপুর",
      phone: "01722000002",
      reason: `নম্বর বদলেছে ${suffix}`,
    });
    const people = await listed();
    expect(people.find((one) => one.id === rahim)).toMatchObject({
      address: "শাহজাদপুর",
      phone: "01722000002",
    });
    const karim = await idOf(KARIM);
    await expect(
      manager.client.counterparties.putRight({
        id: rahim,
        name: ` ${KARIM.toUpperCase()} `,
        address: null,
        phone: null,
        reason: `ভুল ${suffix}`,
      })
    ).rejects.toMatchObject({
      data: { refusal: "name_taken", otherId: karim },
    });
  });
});

describe("a person written down before anything is bought from him", () => {
  it("is found by the sheets under the name he was added by, his phone with him", async () => {
    const manager = await as("manager");
    const name = `নতুন ব্যাপারী ${suffix}`;
    const added = await manager.client.counterparties.add({
      name: ` ${name} `,
      address: "গাবতলী",
      phone: "01733000003",
    });
    expect(added).toMatchObject({ name, phone: "01733000003" });
    const { sellers } = await manager.client.intakes.regulars();
    // Not a regular yet: nothing bought from him. But the next Intake under his name is his.
    expect(sellers.map((one) => one.name)).not.toContain(name);
    await boughtFrom(name.toUpperCase());
    const afterwards = await listed();
    expect(afterwards.find((one) => one.id === added.id)).toMatchObject({
      sold: 1,
      address: "গাবতলী",
    });
  });

  it("refuses a name another record already goes by", async () => {
    const manager = await as("manager");
    await expect(
      manager.client.counterparties.add({
        name: RAHIM,
        address: null,
        phone: null,
      })
    ).rejects.toMatchObject({ data: { refusal: "name_taken" } });
  });
});

describe("a phone number the farm already has", () => {
  it("finds whose it is however it was typed, and marks two records sharing it", async () => {
    const manager = await as("manager");
    const other = `অন্য নামে করিম ${suffix}`;
    await boughtFrom(other, "+880 1711-000001");
    const known = await manager.client.counterparties.byPhone({
      phone: "০১৭১১০০০০০১",
    });
    // The first written under it.
    expect(known?.name).toBe(KARIM);
    const people = await listed();
    const karim = people.find((one) => one.name === KARIM);
    const him = people.find((one) => one.name === other);
    expect(karim?.samePhone).toEqual([him?.id]);
    expect(him?.samePhone).toEqual([karim?.id]);
    await expect(
      manager.client.counterparties.byPhone({ phone: "123" })
    ).resolves.toBeNull();
  });
});

describe("a seller chosen from the list", () => {
  it("is that man whatever the name box says, and never a new record", async () => {
    const rahim = await idOf(RAHIM);
    const already = await listed();
    const before = already.length;
    const manager = await as("manager");
    await manager.client.intakes.record({
      penId,
      sex: "male",
      // Chosen, then the box typed over by a slip of the thumb.
      seller: { id: rahim, name: `রহিমম ${suffix}` },
      purchasePriceMoney: 50_000,
      weightKg: 200,
      estimatedAgeMonths: 20,
      arrivedAt: new Date(CAME),
      targetWindowStart: "2086-06-01",
      targetWindowEnd: "2086-06-03",
    });
    const after = await listed();
    expect(after).toHaveLength(before);
    expect(after.find((one) => one.id === rahim)?.sold).toBe(2);
  });
});

describe("a milk buyer chosen from the list", () => {
  it("is handed the milk whatever the name box says", async () => {
    const rahim = await idOf(RAHIM);
    const already = await listed();
    const manager = await as("manager");
    await manager.client.milk.dispatch({
      dispatchedAt: new Date(CAME),
      liters: 10,
      // Chosen, then the box typed over by a slip of the thumb.
      buyer: { id: rahim, name: `রহিমম ${suffix}` },
      deliveryNote: `CH-${suffix}`,
      pricePerLiterMoney: 55,
    });
    const after = await listed();
    expect(after).toHaveLength(already.length);
    expect(after.find((one) => one.id === rahim)?.bought).toBeGreaterThan(0);
  });
});

describe("a medicine seller chosen from the list", () => {
  it("is who the medicine was bought from whatever the name box says", async () => {
    const vet = await createTestClient(appRouter, {
      as: "vet",
      clock: new FakeClock(CAME),
    });
    const product = await vet.client.drugs.create({
      name: { bn: `ওষুধ ${suffix}` },
      milkWithdrawalDays: 0,
      meatWithdrawalDays: 0,
    });
    const rahim = await idOf(RAHIM);
    const already = await listed();
    const manager = await as("manager");
    await manager.client.drugs.purchase({
      drugProductId: product.id,
      quantity: "১০ ডোজ",
      doses: 10,
      priceMoney: 1000,
      // Chosen, then the box typed over by a slip of the thumb.
      seller: { id: rahim, name: `রহিমম ${suffix}` },
      purchasedOn: "2086-03-01",
      paymentMethod: "cash",
    });
    const after = await listed();
    expect(after).toHaveLength(already.length);
    expect(after.find((one) => one.id === rahim)?.supplies).toBe(1);
  });
});

describe("two records of one man made one", () => {
  it("is the Owner's alone", async () => {
    const manager = await as("manager");
    await expect(
      manager.client.counterparties.merge({
        fromId: await idOf(KARIM_TYPO),
        intoId: await idOf(KARIM),
        reason: `একই লোক ${suffix}`,
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("moves everything to the one kept, his money too, and the other is gone", async () => {
    const owner = await as("owner");
    const typo = await idOf(KARIM_TYPO);
    const karim = await idOf(KARIM);
    const { moved } = await owner.client.counterparties.merge({
      fromId: typo,
      intoId: karim,
      reason: `একই লোক ${suffix}`,
    });
    // His Intake and its Money Event.
    expect(moved).toBe(2);
    const people = await listed();
    const names = people.map((one) => one.name);
    expect(names).toContain(KARIM);
    expect(names).not.toContain(KARIM_TYPO);
    expect(people.find((one) => one.id === karim)).toMatchObject({
      sold: 3,
      lookAlike: [],
    });
    const leftOver = await scratchDb().query.moneyEvent.findMany({
      where: { counterpartyId: typo },
      columns: { id: true },
    });
    expect(leftOver).toEqual([]);
  });

  it("refuses making one record one with itself", async () => {
    const owner = await as("owner");
    const karim = await idOf(KARIM);
    await expect(
      owner.client.counterparties.merge({
        fromId: karim,
        intoId: karim,
        reason: `ভুল ${suffix}`,
      })
    ).rejects.toMatchObject({ data: { refusal: "merge_into_himself" } });
  });
});

describe("a man with more than one number", () => {
  const HANIF = `হানিফ ${suffix}`;
  const HANIF_AGAIN = `হানিফ ভাই ${suffix}`;

  it("keeps his others beside the main one, each once, and is found by any of them", async () => {
    const manager = await as("manager");
    const added = await manager.client.counterparties.add({
      name: HANIF,
      address: null,
      phone: "01811000001",
    });
    await manager.client.counterparties.putRight({
      id: added.id,
      name: HANIF,
      address: null,
      phone: "01811000001",
      // His main number again, and one number typed twice in two ways: neither kept twice.
      otherPhones: ["01911000002", "01811-000001", "+8801911000002", ""],
      reason: `দ্বিতীয় নম্বর ${suffix}`,
    });
    const people = await listed();
    expect(people.find((one) => one.id === added.id)?.otherPhones).toEqual([
      "01911000002",
    ]);
    const found = await manager.client.counterparties.byPhone({
      phone: "০১৯১১০০০০০২",
    });
    expect(found?.id).toBe(added.id);
  });

  it("takes a number a sheet asked about as another of his, and the same number once only", async () => {
    const manager = await as("manager");
    const hanif = await idOf(HANIF);
    const first = await manager.client.counterparties.addPhone({
      id: hanif,
      phone: "01611000003",
    });
    const again = await manager.client.counterparties.addPhone({
      id: hanif,
      phone: "০১৬১১-০০০০০৩",
    });
    expect([first.became, again.became]).toEqual(["other", "already"]);
    const people = await listed();
    expect(people.find((one) => one.id === hanif)?.otherPhones).toEqual([
      "01911000002",
      "01611000003",
    ]);
  });

  it("keeps every number of both when two records of him are made one", async () => {
    const manager = await as("manager");
    const owner = await as("owner");
    const again = await manager.client.counterparties.add({
      name: HANIF_AGAIN,
      address: null,
      phone: "01511000004",
    });
    await manager.client.counterparties.addPhone({
      id: again.id,
      phone: "01911000002",
    });
    const hanif = await idOf(HANIF);
    await owner.client.counterparties.merge({
      fromId: again.id,
      intoId: hanif,
      reason: `একই হানিফ ${suffix}`,
    });
    const people = await listed();
    const kept = people.find((one) => one.id === hanif);
    expect(kept?.phone).toBe("01811000001");
    expect(kept?.otherPhones).toEqual([
      "01911000002",
      "01611000003",
      "01511000004",
    ]);
  });
});
