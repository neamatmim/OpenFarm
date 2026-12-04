import { FakeClock, scratchDb, thePerson } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { PAID_FROM_THE_ACCOUNT, putCapitalIn } from "../test/bought-by-bank";
import { createTestClient } from "../test/client";
import { A_DEATH_PHOTO } from "../test/death-photo";
import { appRouter } from "./index";

// Animals promised to a buyer before Qurbani, the earnest money he paid on them, and several of them going to him together.

const suffix = `reserved-${Date.now()}`;
const BOUGHT = "2064-01-02T05:00:00.000Z";
const NOW = "2064-04-10T06:00:00.000Z";
const BUYER = `হাজী কাদের ${suffix}`;

const as = (role: "owner" | "manager" | "staff", at = NOW) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(at) });

const LORRY = {
  destination: `মিরপুর ${suffix}`,
  vehicle: "ঢাকা মেট্রো-ট ১১",
  driver: "সোহেল",
};

/** The farm's own bulls, and the Venture's. */
const own: string[] = [];
const theirs: string[] = [];
let ventureId = "";

const price = (tagNumber: string, priceMoney: number) => ({
  tagNumber,
  priceMoney,
  perKgMoney: null,
});

const list = async () => {
  const { client } = await as("manager");
  return await client.reservations.list();
};

const reservationOf = async (id: string) => {
  const all = await list();
  const one = all.find((each) => each.id === id);
  if (!one) {
    throw new Error("No such reservation");
  }
  return one;
};

const managersHand = async () => {
  const { client } = await as("owner");
  const hands = await client.cash.inHand();
  const his = hands.find((one) => one.userId === thePerson("manager").id);
  return his?.amount ?? 0;
};

const reserve = async (
  animals: ReturnType<typeof price>[],
  more: { earnest?: number; buyer?: string; handOverOn?: string } = {}
) => {
  const { client } = await as("manager");
  const { id } = await client.reservations.create({
    buyer: { name: more.buyer ?? BUYER, phone: "01711000055" },
    animals,
    reservedOn: "2064-04-08",
    handOverOn: more.handOverOn ?? "2064-04-20",
    note: null,
    ...(more.earnest
      ? { earnest: { amountMoney: more.earnest, paymentMethod: "cash" } }
      : {}),
  });
  return id;
};

const earnestMoneyOf = (reservationId: string) =>
  scratchDb()
    .query.earnestMoney.findMany({
      where: { reservationId },
      columns: { id: true, kind: true, amountMoney: true },
    })
    .then(async (sums) => {
      const events = await scratchDb().query.moneyEvent.findMany({
        where: { sourceId: { in: sums.map((one) => one.id) } },
        columns: {
          source: true,
          direction: true,
          amountMoney: true,
          purseVentureId: true,
        },
      });
      return events
        .map((one) => `${one.source} ${one.direction} ${one.amountMoney}`)
        .toSorted();
    });

beforeAll(async () => {
  const owner = await as("owner", "2064-01-01T04:00:00.000Z");
  const venture = await owner.client.ventures.open({
    name: `ভেঞ্চার ${suffix}`,
    targetCapitalMoney: 500_000,
    floorMoney: 0,
    decideBy: "2064-01-01",
    targetWindowStart: "2064-09-01",
    targetWindowEnd: "2064-09-05",
    unitPriceMoney: 50_000,
    units: 10,
    cattleBudgetMoney: 300_000,
  });
  ventureId = venture.id;
  await putCapitalIn(
    owner.client,
    { id: ventureId, units: 10, unitPriceMoney: 50_000 },
    suffix,
    "2064-01-01"
  );
  await owner.client.ventures.startBuying({ id: ventureId });
  const shed = await owner.client.sheds.create({ name: suffix });
  const pen = await owner.client.sheds.pens.create({
    quarantine: true,
    shedId: shed.id,
    name: `পেন ${suffix}`,
  });
  const buyer = await as("owner", BOUGHT);
  const aBull = async (whose: object) => {
    const bull = await buyer.client.intakes.record({
      penId: pen.id,
      sex: "male",
      seller: { name: `হাট ${suffix}` },
      purchasePriceMoney: 80_000,
      weightKg: 300,
      estimatedAgeMonths: 24,
      arrivedAt: new Date(BOUGHT),
      ...whose,
    });
    return bull.tagNumber;
  };
  for (let count = 0; count < 7; count += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one bull after another off the gate
    own.push(await aBull({}));
  }
  for (let count = 0; count < 2; count += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one bull after another off the gate
    theirs.push(await aBull({ ventureId, ...PAID_FROM_THE_ACCOUNT }));
  }
});

const tagOf = (index: number) => own[index] ?? "";

describe("a Reservation", () => {
  let id = "";

  it("keeps animals for a buyer at what was agreed, with what he paid ahead held and not earned", async () => {
    const before = await managersHand();
    const { client } = await as("manager");
    const said = {
      key: `key-${suffix}`,
      buyer: { name: BUYER, phone: "01711000055" },
      animals: [
        price(tagOf(0), 120_000),
        { tagNumber: tagOf(1), priceMoney: null, perKgMoney: 500 },
      ],
      reservedOn: "2064-04-08",
      handOverOn: "2064-04-20",
      note: "ছেলের নামে",
      earnest: { amountMoney: 30_000, paymentMethod: "cash" as const },
    };
    ({ id } = await client.reservations.create(said));
    // The same form sent again is the same form.
    const again = await client.reservations.create(said);
    expect(again.id).toBe(id);
    expect(await reservationOf(id)).toMatchObject({
      open: true,
      heldMoney: 30_000,
      // ৳120,000, and 300 kg at ৳500.
      agreedMoney: 270_000,
      buyer: { name: BUYER },
      animals: [{ promised: true }, { promised: true, latestKg: 300 }],
    });
    expect(await managersHand()).toBe(before + 30_000);
    expect(await earnestMoneyOf(id)).toEqual(["earnest_taken in 30000"]);
    const owner = await as("owner");
    const { figures, moneyBy } = await owner.client.monthlyReport.month({
      month: "2064-04",
    });
    expect(figures.results.farm.broughtInMoney).toBe(0);
    expect(
      moneyBy.outsideTheResults.find((one) => one.nameEn?.startsWith("Earnest"))
    ).toMatchObject({ inMoney: 30_000 });
  });

  it("promises an animal to one buyer at a time, and sells her to no other", async () => {
    await expect(
      reserve([price(tagOf(0), 130_000)], { buyer: `অন্য ${suffix}` })
    ).rejects.toMatchObject({
      data: { refusal: "promised_already", buyer: BUYER },
    });
    const { client } = await as("manager");
    await expect(
      client.sales.record({
        tagNumber: tagOf(0),
        buyer: { name: `অন্য ${suffix}` },
        priceMoney: 140_000,
        weightKg: 310,
        ...LORRY,
        paymentMethod: "cash",
      })
    ).rejects.toMatchObject({
      data: { refusal: "promised_to_another", buyer: BUYER },
    });
  });

  it("is put right: one animal let go for another, and what was agreed for the one kept", async () => {
    const { client } = await as("manager");
    await client.reservations.change({
      id,
      handOverOn: "2064-04-21",
      note: null,
      animals: [price(tagOf(0), 118_000), price(tagOf(2), 90_000)],
    });
    const now = await reservationOf(id);
    expect(now).toMatchObject({
      handOverOn: "2064-04-21",
      agreedMoney: 208_000,
    });
    expect(
      now.animals.map((one) => [one.tagNumber, one.promised, one.letGoWhy])
    ).toEqual([
      [tagOf(0), true, null],
      [tagOf(1), false, "changed"],
      [tagOf(2), true, null],
    ]);
    await expect(
      client.reservations.change({
        id,
        handOverOn: "2064-04-01",
        note: null,
        animals: [],
      })
    ).rejects.toMatchObject({
      data: { refusal: "handed_over_before_promised" },
    });
  });

  it("hands them over together: each her own Sale, the earnest money met first, the rest owed", async () => {
    const before = await managersHand();
    const { client } = await as("manager");
    await client.sales.recordTogether({
      key: `together-${suffix}`,
      animals: [
        { tagNumber: tagOf(0), priceMoney: 118_000, weightKg: 320 },
        { tagNumber: tagOf(2), priceMoney: 90_000, weightKg: 290 },
      ],
      buyer: { name: BUYER },
      ...LORRY,
      paymentMethod: "cash",
      earnestMoney: 30_000,
      paidNowMoney: 150_000,
      promisedBy: "2064-04-25",
    });
    const now = await reservationOf(id);
    expect(now).toMatchObject({ open: false, heldMoney: 0 });
    // ৳208,000: ৳30,000 paid ahead and in the hand already, ৳150,000 now, ৳28,000 owed.
    expect(await managersHand()).toBe(before + 150_000);
    const owner = await as("owner");
    const { figures } = await owner.client.monthlyReport.month({
      month: "2064-04",
    });
    expect(figures.results.farm.broughtInMoney).toBe(208_000);
    const buyers = await client.receivables.list();
    expect(buyers.find((one) => one.name === BUYER)?.owingMoney).toBe(28_000);
    const day = await client.papers.day({ day: "2064-04-10" });
    const sold = day.find((one) => one.tagNumber === tagOf(0));
    const { totalMoney } = await client.papers.receipt({
      saleId: sold?.id ?? "",
    });
    expect(totalMoney).toBe(208_000);
  });

  it("puts right what he paid on the day, and charges him nothing again that he had paid ahead", async () => {
    const buyer = `আগাম ${suffix}`;
    const hers = await reserve([price(tagOf(3), 100_000)], {
      earnest: 30_000,
      buyer,
    });
    const manager = await as("manager");
    const { id: saleId } = await manager.client.sales.recordTogether({
      animals: [{ tagNumber: tagOf(3), priceMoney: 100_000, weightKg: 300 }],
      buyer: { name: buyer },
      ...LORRY,
      paymentMethod: "cash",
      earnestMoney: 30_000,
      paidNowMoney: 50_000,
      promisedBy: "2064-04-25",
    });
    const day = await manager.client.papers.day({ day: "2064-04-10" });
    const sold = day.find((one) => one.id === saleId);
    expect(sold).toMatchObject({
      earnestMoney: 30_000,
      receivableMoney: 20_000,
    });

    // ৳55,000 was in the hand, not ৳50,000: ৳15,000 is owed, with the ৳30,000 paid ahead still paid.
    const owner = await as("owner");
    await owner.client.sales.correct({
      id: saleId,
      reason: "নগদ ভুল লেখা",
      changes: { paidNowMoney: { from: 50_000, to: 55_000 } },
    });
    const buyers = await manager.client.receivables.list();
    expect(buyers.find((one) => one.name === buyer)?.owingMoney).toBe(15_000);
    await owner.client.sales.correct({
      id: saleId,
      reason: "পরের পরীক্ষার জন্য",
      changes: { voided: { from: false, to: true } },
    });
    await manager.client.reservations.callOff({
      id: hers,
      reason: "পরের পরীক্ষার জন্য",
      returned: {
        amountMoney: 30_000,
        paymentMethod: "cash",
        movedOn: "2064-04-10",
      },
    });
  });

  it("promises her again, and holds the money again, where her Sale is voided", async () => {
    const other = await reserve([price(tagOf(3), 100_000)], {
      earnest: 10_000,
      buyer: `ভুল ${suffix}`,
    });
    const manager = await as("manager");
    const { id: saleId } = await manager.client.sales.recordTogether({
      animals: [{ tagNumber: tagOf(3), priceMoney: 100_000, weightKg: 300 }],
      buyer: { name: `ভুল ${suffix}` },
      ...LORRY,
      paymentMethod: "cash",
      earnestMoney: 10_000,
    });
    const owner = await as("owner");
    // Put right to less than he had paid ahead on her, and to another buyer: both are refused.
    const correct = (changes: object) =>
      owner.client.sales.correct({ id: saleId, reason: "ভুল", changes });
    await expect(
      correct({ priceMoney: { from: 100_000, to: 9000 } })
    ).rejects.toMatchObject({
      data: { refusal: "earnest_over_what_was_paid" },
    });
    await expect(
      correct({ buyer: { from: `ভুল ${suffix}`, to: { name: BUYER } } })
    ).rejects.toMatchObject({ data: { refusal: "went_as_promised" } });
    await correct({ voided: { from: false, to: true } });
    expect(await reservationOf(other)).toMatchObject({
      heldMoney: 10_000,
      animals: [{ promised: true, state: "quarantine" }],
    });
    expect(await earnestMoneyOf(other)).toEqual(["earnest_taken in 10000"]);
  });

  it("is called off with what he is given back, and never more than is held", async () => {
    const other = await reserve([price(tagOf(4), 100_000)], {
      earnest: 20_000,
      buyer: `বাতিল ${suffix}`,
    });
    const before = await managersHand();
    const { client } = await as("manager");
    const back = (amountMoney: number) => ({
      id: other,
      reason: "ক্রেতা নেবেন না",
      returned: {
        amountMoney,
        paymentMethod: "cash" as const,
        movedOn: "2064-04-10",
      },
    });
    await expect(
      client.reservations.callOff(back(20_001))
    ).rejects.toMatchObject({ data: { refusal: "earnest_not_held" } });
    // Refused whole: she is promised still.
    expect(await reservationOf(other)).toMatchObject({
      animals: [{ promised: true }],
    });
    await client.reservations.callOff(back(15_000));
    // His till it is all given back.
    expect(await reservationOf(other)).toMatchObject({
      open: true,
      heldMoney: 5000,
    });
    await client.reservations.moveEarnest({
      reservationId: other,
      kind: "returned",
      amountMoney: 5000,
      movedOn: "2064-04-10",
      paymentMethod: "cash",
    });
    const now = await reservationOf(other);
    expect(now.open).toBe(false);
    expect(await managersHand()).toBe(before - 20_000);
    // What he was first given cannot be taken off the books while it has gone back to him.
    const owner = await as("owner");
    const taken = now.earnest.find((one) => one.kind === "taken");
    await expect(
      owner.client.reservations.correctEarnest({
        id: taken?.id ?? "",
        reason: "ভুল",
        changes: { voided: { from: false, to: true } },
      })
    ).rejects.toMatchObject({ data: { refusal: "earnest_gone_on" } });
  });

  it("lets go of one that dies, and keeps the buyer's money his", async () => {
    const other = await reserve([price(tagOf(5), 100_000)], {
      earnest: 5000,
      buyer: `মৃত ${suffix}`,
    });
    const { client } = await as("manager");
    await client.animals.recordMortality({
      photo: A_DEATH_PHOTO,
      tagNumber: tagOf(5),
      kind: "died",
      cause: "পেট ফাঁপা",
      disposal: "buried",
    });
    expect(await reservationOf(other)).toMatchObject({
      open: true,
      heldMoney: 5000,
      animals: [{ promised: false, letGoWhy: "died", letGoOn: "2064-04-10" }],
    });
  });
});

describe("several paid for by one transfer", () => {
  it("keep one reference each on the farm's account, and go into one purse", async () => {
    const owner = await as("owner");
    const account = await owner.client.farmAccounts.create({
      kind: "bank",
      name: `সোনালী ${suffix}`,
      number: "0011224321",
    });
    const buyer = `ব্যাংকের ক্রেতা ${suffix}`;
    const id = await reserve([price(tagOf(4), 100_000)], {
      earnest: 10_000,
      buyer,
    });
    const { client } = await as("manager");
    const going = (tags: string[]) => ({
      animals: tags.map((tagNumber) => ({
        tagNumber,
        priceMoney: 100_000,
        weightKg: 310,
      })),
      buyer: { name: buyer },
      ...LORRY,
      paymentMethod: "bank" as const,
      farmAccountId: account.id,
      reference: `FT9 ${suffix}`,
      earnestMoney: 10_000,
    });
    await expect(
      client.sales.recordTogether(going([tagOf(4), theirs[0] ?? ""]))
    ).rejects.toMatchObject({ data: { refusal: "one_purse_a_transfer" } });
    await client.sales.recordTogether(going([tagOf(4), tagOf(6)]));
    const events = await scratchDb().query.moneyEvent.findMany({
      where: { farmAccountId: account.id },
      columns: { source: true, amountMoney: true, reference: true },
    });
    expect(
      events
        .map((one) => `${one.source} ${one.amountMoney} ${one.reference}`)
        .toSorted()
    ).toEqual([
      `earnest_used 10000 FT9 ${suffix} · বায়না`,
      `sale 100000 FT9 ${suffix}`,
      `sale 100000 FT9 ${suffix} · ${tagOf(6)}`,
    ]);
    const now = await reservationOf(id);
    expect(now.open).toBe(false);
  });
});

describe("a Venture's animal", () => {
  it("is promised as any other, and her account gets her whole price", async () => {
    const buyer = `ভেঞ্চারের ক্রেতা ${suffix}`;
    const id = await reserve(
      [price(theirs[0] ?? "", 150_000), price(theirs[1] ?? "", 140_000)],
      { earnest: 40_000, buyer }
    );
    const { client } = await as("manager");
    const sell = (tagNumber: string, priceMoney: number, more: object) =>
      client.sales.recordTogether({
        animals: [{ tagNumber, priceMoney, weightKg: 330 }],
        buyer: { name: buyer },
        ...LORRY,
        ...more,
      } as never);
    // She leaves paid in full, what was paid ahead counted in it.
    await expect(
      sell(theirs[0] ?? "", 150_000, {
        paymentMethod: "cash",
        earnestMoney: 20_000,
        paidNowMoney: 129_999,
        promisedBy: "2064-04-20",
      })
    ).rejects.toMatchObject({ data: { refusal: "venture_paid_in_full" } });
    const before = await managersHand();
    await sell(theirs[0] ?? "", 150_000, {
      paymentMethod: "cash",
      earnestMoney: 20_000,
    });
    // The hand holds her ৳150,000 now, ৳20,000 of it what it held of his already.
    expect(await managersHand()).toBe(before + 130_000);
    // By bank, the Farm says how it handed on what it held.
    await expect(
      sell(theirs[1] ?? "", 140_000, {
        paymentMethod: "bank",
        reference: "FT-1",
        earnestMoney: 20_000,
      })
    ).rejects.toMatchObject({ data: { refusal: "earnest_handed_on_how" } });
    await sell(theirs[1] ?? "", 140_000, {
      paymentMethod: "bank",
      reference: "FT-1",
      earnestMoney: 20_000,
      earnestPassedOn: { paymentMethod: "cash" },
    });
    const owner = await as("owner");
    const moves = await owner.client.ventures.movements.list({ ventureId });
    expect(
      moves
        .filter((one) => one.kind === "sale_in")
        .map((one) => one.amountMoney)
    ).toEqual([140_000]);
    expect(await reservationOf(id)).toMatchObject({
      open: false,
      heldMoney: 0,
    });
  });

  it("is nothing to Barn Staff", async () => {
    const { client } = await as("staff");
    await expect(client.reservations.list()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
