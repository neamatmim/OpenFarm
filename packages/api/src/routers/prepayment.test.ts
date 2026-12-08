import { FakeClock, scratchDb, theFarm } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { isOutsideTheResults } from "../money-store";
import { PAID_FROM_THE_ACCOUNT, putCapitalIn } from "../test/bought-by-bank";
import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// A Prepayment (the Owner, 2026-12-03; ADR 0040): keep money a Venture sends the Farm ahead of the feed and medicine it
// is for. Held, never the Farm's income or the Venture's cost; each Reimbursement takes it before anything is sent; and
// what is left goes back before the Settlement.
//
// Ten lakh of capital, half of it for cattle and half to keep them; one bull bought for ৳60,000. What he costs each
// month is the Vet's fee for a visit that named him, so every figure is the one typed.

const suffix = `prepay-${Date.now()}`;

const as = (role: "owner" | "manager" | "vet", instant: string) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

let ventureId = "";
let tagNumber = "";
/** The Farm's own bank account, where a reference may be written once: what no transfer carried needs one of its own. */
let farmAccountId = "";

const bank = (amountMoney: number, movedOn: string, reference: string) => ({
  ventureId,
  amountMoney,
  movedOn,
  paymentMethod: "bank" as const,
  reference: `${reference} ${suffix}`,
  farmAccountId,
});

const theVenture = async (instant: string) => {
  const owner = await as("owner", instant);
  const ventures = await owner.client.ventures.list();
  const found = ventures.find((one) => one.id === ventureId);
  return {
    balanceMoney: found?.balanceMoney,
    prepaidMoney: found?.prepaidMoney,
    owedTheFarmMoney: found?.owedTheFarmMoney,
  };
};

const movementsOf = async (kind: string) => {
  const owner = await as("owner", "2049-05-02T04:00:00.000Z");
  const all = await owner.client.ventures.movements.list({ ventureId });
  return all.filter((one) => one.kind === kind);
};

/** The Farm's own books for these records: what each put in, and what it took out. */
const farmsSide = async () => {
  const rows = await scratchDb().query.moneyEvent.findMany({
    where: {
      farmId: theFarm().id,
      source: {
        in: [
          "reimbursement",
          "venture_prepaid",
          "venture_prepaid_used",
          "venture_prepaid_back",
        ],
      },
    },
    columns: { direction: true, amountMoney: true },
  });
  return rows.reduce(
    (sum, one) =>
      sum + (one.direction === "in" ? one.amountMoney : -one.amountMoney),
    0
  );
};

beforeAll(async () => {
  const owner = await as("owner", "2049-03-01T04:00:00.000Z");
  const account = await owner.client.farmAccounts.create({
    kind: "bank",
    name: `চলতি ${suffix}`,
    number: "0110012345678",
  });
  farmAccountId = account.id;
  const shed = await owner.client.sheds.create({ name: suffix });
  const pen = await owner.client.sheds.pens.create({
    quarantine: true,
    shedId: shed.id,
    name: `পেন ${suffix}`,
  });
  const opened = await owner.client.ventures.open({
    name: `অগ্রিমের ভেঞ্চার ${suffix}`,
    targetCapitalMoney: 1_000_000,
    floorMoney: 0,
    decideBy: "2049-03-20",
    targetWindowStart: "2049-06-10",
    targetWindowEnd: "2049-06-12",
    unitPriceMoney: 50_000,
    units: 20,
    cattleBudgetMoney: 500_000,
  });
  ventureId = opened.id;
  await putCapitalIn(
    owner.client,
    { id: ventureId, units: 20, unitPriceMoney: 50_000 },
    suffix,
    "2049-03-01"
  );
  await owner.client.ventures.startBuying({ id: ventureId });
  const bull = await owner.client.intakes.record({
    penId: pen.id,
    sex: "male",
    seller: { name: `ব্যাপারী ${suffix}` },
    purchasePriceMoney: 60_000,
    weightKg: 200,
    estimatedAgeMonths: 20,
    ventureId,
    ...PAID_FROM_THE_ACCOUNT,
    arrivedAt: new Date("2049-03-01T04:00:00.000Z"),
    targetWindowStart: "2049-06-10",
    targetWindowEnd: "2049-06-12",
  });
  ({ tagNumber } = bull);
  const vet = await as("vet", "2049-04-12T04:00:00.000Z");
  // March's keep is ৳3,000 and April's ৳18,000.
  await vet.client.money.vetFee({
    amountMoney: 3000,
    visitedOn: "2049-03-10",
    animalTags: [tagNumber],
  });
  await vet.client.money.vetFee({
    amountMoney: 18_000,
    visitedOn: "2049-04-10",
    animalTags: [tagNumber],
  });
});

describe("a Prepayment", () => {
  it("is the Owner's, by bank, and never more than the Venture has to keep its animals with", async () => {
    const manager = await as("manager", "2049-03-05T04:00:00.000Z");
    await expect(
      manager.client.ventures.prepayments.take(bank(1000, "2049-03-05", "M"))
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    const owner = await as("owner", "2049-03-05T04:00:00.000Z");
    await expect(
      owner.client.ventures.prepayments.take({
        ...bank(1000, "2049-03-05", "C"),
        paymentMethod: "cash",
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    // The account holds ৳9,40,000, and only ৳5,00,000 of it is not for cattle.
    await expect(
      owner.client.ventures.prepayments.take(bank(500_001, "2049-03-05", "X"))
    ).rejects.toMatchObject({
      data: { refusal: "prepayment_over_keep_money", leftMoney: 500_000 },
    });
  });

  it("leaves the account and comes into the Farm's, held and not earned, once however often it is sent", async () => {
    const owner = await as("owner", "2049-03-05T04:00:00.000Z");
    const once = {
      ...bank(20_000, "2049-03-05", "PRE-1"),
      saveKey: `key-${suffix}`,
    };
    const first = await owner.client.ventures.prepayments.take(once);
    const again = await owner.client.ventures.prepayments.take(once);
    expect(again.id).toBe(first.id);
    expect(await theVenture("2049-03-06T04:00:00.000Z")).toEqual({
      balanceMoney: 920_000,
      prepaidMoney: 20_000,
      // Owed March's ৳3,000 so far, and holding twenty thousand.
      owedTheFarmMoney: -17_000,
    });
    expect(await farmsSide()).toBe(20_000);
    const held = await scratchDb().query.moneyEvent.findFirst({
      where: { farmId: theFarm().id, sourceId: first.id },
      with: { category: { columns: { key: true } } },
    });
    expect(held).toMatchObject({
      source: "venture_prepaid",
      direction: "in",
      category: { key: "venture_prepaid" },
    });
    // The Farm's register names the Venture it came from, where it names nobody else.
    const book = await owner.client.money.list({
      from: "2049-03-01",
      to: "2049-03-31",
    });
    expect(
      book.events.find((one) => one.sourceId === first.id)?.withVenture?.id
    ).toBe(ventureId);
    // Counted in the Farm's own money, as a loan is (ADR 0040), and said beside it as the Venture's until it is used.
    const own = await owner.client.cash.farmsOwnNow();
    expect(own.venturesAheadMoney).toBe(20_000);
    // In its accounts and never its income or its cost, whichever way it goes.
    expect(
      (
        [
          "venture_prepaid",
          "venture_prepaid_used",
          "venture_prepaid_back",
        ] as const
      ).every((key) => isOutsideTheResults(key))
    ).toBe(true);
  });

  it("meets a month before anything is sent, and says so first", async () => {
    const owner = await as("owner", "2049-04-02T04:00:00.000Z");
    const march = await owner.client.ventures.consumption({
      ventureId,
      month: "2049-03",
    });
    expect(march).toMatchObject({
      totalMoney: 3000,
      prepaidMoney: 20_000,
      usedMoney: 3000,
      sentMoney: 0,
    });
    const reimburse = {
      ventureId,
      month: "2049-03",
      movedOn: "2049-04-02",
      paymentMethod: "bank" as const,
      amountMoney: 3000,
      farmAccountId,
    };
    // A screen from before there were Prepayments tells her to send it all.
    await expect(
      owner.client.ventures.reimburse({ ...reimburse, reference: "REI" })
    ).rejects.toMatchObject({
      data: { refusal: "prepayment_comes_first", sentMoney: 0 },
    });
    await owner.client.ventures.reimburse({ ...reimburse, sentMoney: 0 });
    // Nothing left the bank, and the Farm earned the month out of what it held.
    expect(await theVenture("2049-04-03T04:00:00.000Z")).toMatchObject({
      balanceMoney: 920_000,
      prepaidMoney: 17_000,
    });
    expect(await farmsSide()).toBe(20_000);
    const [repaid] = await movementsOf("reimbursement");
    const [used] = await movementsOf("prepayment_used");
    // No transfer carried it, so it is under the Prepayment's own reference and the month.
    expect(repaid).toMatchObject({
      amountMoney: 3000,
      reference: `PRE-1 ${suffix}/2049-03`,
    });
    expect(used).toMatchObject({
      amountMoney: 3000,
      direction: "in",
      refundsId: repaid?.id,
      whyItStands: "made_by_the_reimbursement",
    });
  });

  it("is sent back as it is not needed, never more than is held", async () => {
    const owner = await as("owner", "2049-04-03T04:00:00.000Z");
    await expect(
      owner.client.ventures.prepayments.giveBack(
        bank(17_001, "2049-04-03", "B")
      )
    ).rejects.toMatchObject({ data: { refusal: "prepayment_back_over" } });
    await owner.client.ventures.prepayments.giveBack(
      bank(2000, "2049-04-03", "BACK-1")
    );
    expect(await theVenture("2049-04-04T04:00:00.000Z")).toMatchObject({
      balanceMoney: 922_000,
      prepaidMoney: 15_000,
    });
    expect(await farmsSide()).toBe(18_000);
  });

  it("meets what it can of a dearer month, and the rest is a transfer with its reference", async () => {
    const owner = await as("owner", "2049-05-02T04:00:00.000Z");
    const april = {
      ventureId,
      month: "2049-04",
      movedOn: "2049-05-02",
      paymentMethod: "bank" as const,
      amountMoney: 18_000,
      sentMoney: 3000,
      farmAccountId,
    };
    await expect(owner.client.ventures.reimburse(april)).rejects.toMatchObject({
      data: { refusal: "transfer_needs_reference" },
    });
    await owner.client.ventures.reimburse({
      ...april,
      reference: `REI-4 ${suffix}`,
    });
    expect(await theVenture("2049-05-03T04:00:00.000Z")).toEqual({
      balanceMoney: 919_000,
      prepaidMoney: 0,
      owedTheFarmMoney: 0,
    });
    // ৳21,000 of keep in two months, which is what reached the Farm and stayed.
    expect(await farmsSide()).toBe(21_000);
  });

  it("is put right no lower than what was used of it, and what a Reimbursement took moves with it", async () => {
    const owner = await as("owner", "2049-05-04T04:00:00.000Z");
    const [sent] = await movementsOf("prepayment");
    await expect(
      owner.client.ventures.movements.correct({
        id: sent?.id ?? "",
        reason: `কম লিখতে চাই ${suffix}`,
        changes: { amountMoney: { from: 20_000, to: 19_000 } },
      })
    ).rejects.toMatchObject({ data: { refusal: "prepayment_used_already" } });
    const repaid = await movementsOf("reimbursement");
    const april = repaid.find((one) => one.amountMoney === 18_000);
    await owner.client.ventures.movements.correct({
      id: april?.id ?? "",
      reason: `একদিন আগে গেছে ${suffix}`,
      changes: { movedOn: { from: "2049-05-02", to: "2049-05-01" } },
    });
    const used = await movementsOf("prepayment_used");
    expect(used.find((one) => one.refundsId === april?.id)?.movedOn).toBe(
      "2049-05-01"
    );
    const books = await scratchDb().query.moneyEvent.findMany({
      where: {
        farmId: theFarm().id,
        sourceId: { in: [april?.id ?? "", used.at(-1)?.id ?? ""] },
      },
      columns: { occurredAt: true },
    });
    expect(new Set(books.map((one) => one.occurredAt.toISOString())).size).toBe(
      1
    );
  });

  it("stands in the way of the Settlement until it is back, and is taken no more once it sells", async () => {
    const owner = await as("owner", "2049-05-05T04:00:00.000Z");
    await owner.client.ventures.prepayments.take(
      bank(1000, "2049-05-05", "PRE-2")
    );
    const manager = await as("manager", "2049-05-06T04:00:00.000Z");
    await manager.client.sales.record({
      tagNumber,
      buyer: { name: `ক্রেতা ${suffix}` },
      priceMoney: 120_000,
      weightKg: 300,
      destination: `ঢাকা ${suffix}`,
      vehicle: `ঢাকা মেট্রো ${suffix}`,
      driver: `চালক ${suffix}`,
      paymentMethod: "bank",
    });
    const later = await as("owner", "2049-05-07T04:00:00.000Z");
    await expect(
      later.client.ventures.prepayments.take(bank(1000, "2049-05-07", "PRE-3"))
    ).rejects.toMatchObject({ data: { refusal: "venture_wrong_state" } });
    const worked = await later.client.ventures.settlement.get({ ventureId });
    expect(worked.blocks).toContainEqual({
      word: "a_prepayment_is_out",
      prepaidMoney: 1000,
    });
    // Short by what the Farm holds, which is explained: never also money nobody can find.
    expect(worked.blocks.map((one) => one.word)).not.toContain(
      "the_account_does_not_add_up"
    );

    // Sent back in whole taka: what is left is paisa, and paisa stand in nobody's way.
    await later.client.ventures.prepayments.giveBack(
      bank(999.6, "2049-05-07", "BACK-2")
    );
    const after = await later.client.ventures.settlement.get({ ventureId });
    const words = after.blocks.map((one) => one.word);
    expect(words).not.toContain("a_prepayment_is_out");
    expect(words).not.toContain("the_account_does_not_add_up");
    // The Venture was charged its keep and nothing for the money that went ahead of it.
    expect(after.profitMoney).toBe(120_000 - 60_000 - 21_000);
  });
});
