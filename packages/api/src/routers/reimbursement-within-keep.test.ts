import { penAssignment } from "@OpenFarm/db/schema/herd";
import type { SopContent } from "@OpenFarm/domain";
import {
  FakeClock,
  scratchDb,
  theFarm,
  thePerson,
} from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { PAID_FROM_THE_ACCOUNT } from "../test/bought-by-bank";
import { createTestClient } from "../test/client";
import { appRouter } from "./index";

/**
 * A month's Reimbursement goes out of what the Venture has left to keep its animals with, and no further (the Owner,
 * 2026-12-06): a transfer the account cannot make is not written as if it were, and the cattle money is not the
 * Farm's to be repaid with. The Owner's Advance makes up the rest, or the month waits.
 */
const suffix = `reimburse-within-${Date.now()}`;

const as = (role: "owner" | "manager" | "staff", instant: string) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

const plan = {
  targetCapitalMoney: 1_000_000,
  floorMoney: 0,
  decideBy: "2047-05-20",
  targetWindowStart: "2047-08-17",
  targetWindowEnd: "2047-08-19",
  unitPriceMoney: 50_000,
  units: 20,
  /** Nine and a half lakh for cattle, so fifty thousand keeps them. */
  cattleBudgetMoney: 950_000,
};

const feedSop = (): SopContent => ({
  name: { bn: `খাওয়ানো ${suffix}`, en: "Feeding" },
  purpose: { bn: "পেনে খাবার দেওয়া" },
  triggers: [{ kind: "schedule", times: ["06:00"] }],
  assignedRole: "staff",
  checkerRole: null,
  graceMinutes: 120,
  steps: [
    {
      id: "feed",
      text: { bn: "খাওয়ান" },
      repeatPerAnimal: false,
      evidence: [{ type: "tick", required: true }],
      skipReasons: [],
      effect: { kind: "feeding" },
    },
  ],
});

type Owner = Awaited<ReturnType<typeof as>>;

let ventureId = "";

/** A Venture funded and buying, with its Running Budget intact. */
const funded = async (owner: Owner, which: number) => {
  const venture = await owner.client.ventures.open({
    name: `ভেঞ্চার ${which} ${suffix}`,
    ...plan,
  });
  const person = await owner.client.investors.record({
    name: `বিনিয়োগকারী ${which} ${suffix}`,
    phone: `0197${String(which).padStart(7, "0")}`,
  });
  const agreement = await owner.client.ventures.agreements.sign({
    ventureId: venture.id,
    investorId: person.id,
    units: 20,
    investorsPercent: 60,
    arbitrator: `মাওলানা ${suffix}`,
    stampValueMoney: 300,
    stampedOn: "2047-05-01",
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
    movedOn: "2047-05-03",
    paymentMethod: "bank",
    reference: `TRF-${suffix}-${which}`,
  });
  await owner.client.ventures.startBuying({ id: venture.id });
  return venture.id;
};

/** A Pen of this Venture's animals, fed enough that a month's Reimbursement bites. */
const theyEat = async (owner: Owner) => {
  const shed = await owner.client.sheds.create({ name: suffix });
  const pen = await owner.client.sheds.pens.create({
    quarantine: true,
    shedId: shed.id,
    name: `ফ্যাটেনিং ${suffix}`,
  });
  await as("staff", "2047-05-04T04:00:00.000Z");
  await scratchDb()
    .insert(penAssignment)
    .values({
      id: `pa-${suffix}`,
      farmId: theFarm().id,
      userId: thePerson("staff").id,
      penId: pen.id,
    })
    .onConflictDoNothing();

  const manager = await as("manager", "2047-05-04T05:00:00.000Z");
  const item = await manager.client.feed.items.create({
    name: { bn: `দানাদার ${suffix}` },
  });
  await manager.client.stock.receive({
    feedItemId: item.id,
    kind: "purchase",
    quantity: 10_000,
    priceMoney: 400_000,
    seller: { name: `ডিলার ${suffix}` },
    receivedOn: "2047-05-04",
  });
  const ration = await manager.client.feed.rations.save({
    name: { bn: `রেশন ${suffix}` },
    items: [{ feedItemId: item.id, kgPerAnimalPerDay: 5 }],
  });
  await manager.client.feed.rations.assign({
    penId: pen.id,
    rationId: ration.rationId,
  });
  // At the gate, so the Owner's, paid from the Venture Account by bank.
  const buyer = await as("owner", "2047-05-04T05:00:00.000Z");
  await buyer.client.intakes.record({
    penId: pen.id,
    sex: "male",
    seller: { name: `ব্যাপারী ${suffix}` },
    purchasePriceMoney: 60_000,
    weightKg: 200,
    estimatedAgeMonths: 20,
    ventureId,
    ...PAID_FROM_THE_ACCOUNT,
    arrivedAt: new Date("2047-05-04T05:00:00.000Z"),
    targetWindowStart: "2047-08-17",
    targetWindowEnd: "2047-08-19",
  });

  const sop = await owner.client.sops.create({ content: feedSop() });
  const scheduler = await as("owner", "2047-05-05T06:30:00.000Z");
  await scheduler.client.work.ensureDue();
  const today = await scheduler.client.work.today({ penId: pen.id });
  const instance = today.find((one) => one.definitionId === sop.definitionId);
  const staff = await as("staff", "2047-05-05T06:30:00.000Z");
  await staff.client.work.claim({ id: instance?.id ?? "" });
  // Four thousand one hundred kilos at forty taka: a hundred and sixty-four thousand, more than the fifty thousand
  // the Venture holds to keep them with.
  await staff.client.work.completeStep({
    instanceId: instance?.id ?? "",
    stepId: "feed",
    evidence: [true],
    feeding: [{ feedItemId: item.id, givenKg: 4100 }],
  });
};

beforeAll(async () => {
  const owner = await as("owner", "2047-05-01T04:00:00.000Z");
  ventureId = await funded(owner, 1);
  await theyEat(await as("owner", "2047-05-04T04:00:00.000Z"));
});

/** This file's Venture, out of the list. */
const theVenture = <One extends { id: string }>(ventures: readonly One[]) =>
  ventures.find((one) => one.id === ventureId);

const mayRepaid = {
  month: "2047-05",
  movedOn: "2047-06-02",
  paymentMethod: "bank",
  reference: `REI-${suffix}`,
  amountMoney: 164_000,
} as const;

describe("a month's Reimbursement", () => {
  it("is refused for more than the Venture has left to keep its animals with, the cattle money apart", async () => {
    const owner = await as("owner", "2047-06-02T04:00:00.000Z");
    const venture = theVenture(await owner.client.ventures.list());
    // The account holds far more than the month, but nearly all of it is the cattle money still buying with.
    expect(venture?.balanceMoney).toBeGreaterThan(164_000);
    expect(venture?.runningBudgetHeldMoney).toBe(50_000);
    // The sheet is told before the Owner presses anything.
    const month = await owner.client.ventures.consumption({
      ventureId,
      month: "2047-05",
    });
    expect(month).toMatchObject({
      totalMoney: 164_000,
      sentMoney: 164_000,
      keepLeftMoney: 50_000,
    });

    await expect(
      owner.client.ventures.reimburse({ ventureId, ...mayRepaid })
    ).rejects.toMatchObject({
      data: {
        refusal: "reimbursement_over_keep_money",
        leftMoney: 50_000,
        sentMoney: 164_000,
      },
    });
    // Nothing moved: the month is still owed, and the account still holds what it held.
    const after = theVenture(await owner.client.ventures.list());
    expect(after).toMatchObject({
      runningBudgetHeldMoney: 50_000,
      balanceMoney: venture?.balanceMoney,
    });
  });

  it("goes once the Owner's Advance has made up the rest", async () => {
    const owner = await as("owner", "2047-06-02T05:00:00.000Z");
    await owner.client.ventures.advance({
      ventureId,
      amountMoney: 114_000,
      movedOn: "2047-06-02",
      paymentMethod: "bank",
      reference: `ADV-${suffix}`,
    });
    const month = await owner.client.ventures.consumption({
      ventureId,
      month: "2047-05",
    });
    expect(month.keepLeftMoney).toBe(164_000);

    await owner.client.ventures.reimburse({ ventureId, ...mayRepaid });
    const after = theVenture(await owner.client.ventures.list());
    expect(after).toMatchObject({
      advancedMoney: 114_000,
      runningBudgetHeldMoney: 0,
    });
  });
});
