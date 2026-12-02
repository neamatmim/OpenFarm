import { eq } from "@OpenFarm/db/operators";
import { auditEvent } from "@OpenFarm/db/schema/audit";
import { moneyEvent } from "@OpenFarm/db/schema/money";
import { savedOnce } from "@OpenFarm/db/schema/sync";
import {
  FakeClock,
  scratchDb,
  theFarm,
  thePerson,
} from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// The save went in and its answer was lost on a weak signal: the form is still open, what was typed is still in it, and
// whoever is holding the phone presses again. Each of these once made a second record, and its money a second time.

const suffix = `saved-once-${Date.now()}`;
const AT = "2095-03-10T04:00:00.000Z";
const A_MINUTE_LATER = "2095-03-10T04:01:00.000Z";
const TODAY = "2095-03-10";

const as = (role: "owner" | "manager" | "vet", instant = AT) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

const MILK_BUYER = `মিষ্টির দোকান ${suffix}`;
let productId = "";

type Client = Awaited<ReturnType<typeof as>>["client"];

beforeAll(async () => {
  const vet = await as("vet");
  const product = await vet.client.drugs.create({
    name: { bn: `ওষুধ ${suffix}` },
    milkWithdrawalDays: 0,
    meatWithdrawalDays: 0,
  });
  productId = product.id;
  // The cash is handed to the Owner, who holds the Role from here.
  await as("owner");
  const manager = await as("manager", "2095-03-09T04:00:00.000Z");
  // Milk on credit, so there is something for the buyer to pay; and paid for, so there is cash in hand to hand over.
  await manager.client.milk.dispatch({
    liters: 100,
    buyer: { name: MILK_BUYER },
    pricePerLiterMoney: 60,
    paidNowMoney: 0,
  });
  await manager.client.milk.dispatch({
    liters: 100,
    buyer: { name: `নগদ ক্রেতা ${suffix}` },
    pricePerLiterMoney: 60,
  });
});

/** Each save that could be made twice: pressed with a key, and with a figure somebody might put right between presses. */
const SAVES: Record<
  string,
  (
    client: Client,
    key: string | undefined,
    figure: number
  ) => Promise<{ id: string }>
> = {
  "milk handed to a buyer": (client, key, figure) =>
    client.milk.dispatch({
      key,
      liters: figure,
      buyer: { name: `গেটের ক্রেতা ${suffix}` },
      pricePerLiterMoney: 55,
    }),
  "cash handed over": (client, key, figure) =>
    client.cash.handOver({
      key,
      from: { userId: thePerson("manager").id },
      to: { userId: thePerson("owner").id },
      amountMoney: figure,
    }),
  "a buyer's payment": (client, key, figure) =>
    client.receivables.pay({
      key,
      buyer: MILK_BUYER,
      kind: "milk",
      amountMoney: figure,
      paidOn: TODAY,
      paymentMethod: "cash",
    }),
  "medicine bought": (client, key, figure) =>
    client.drugs.purchase({
      key,
      drugProductId: productId,
      quantity: "১ বোতল",
      doses: 10,
      priceMoney: figure,
      seller: { name: `ওষুধের দোকান ${suffix}` },
      purchasedOn: TODAY,
      paymentMethod: "cash",
    }),
};

/** What the farm holds altogether, so a second record anywhere shows. */
const heldByTheFarm = async () => {
  const db = scratchDb();
  const farmId = theFarm().id;
  const [trail, money, saves] = await Promise.all([
    db.$count(auditEvent, eq(auditEvent.farmId, farmId)),
    db.$count(moneyEvent, eq(moneyEvent.farmId, farmId)),
    db.$count(savedOnce, eq(savedOnce.farmId, farmId)),
  ]);
  return { trail, money, saves };
};

const refusalOf = async (act: Promise<unknown>) => {
  try {
    await act;
  } catch (error) {
    return (error as { data?: { refusal?: string } }).data?.refusal ?? "other";
  }
  return "saved";
};

describe.each(Object.entries(SAVES))("%s", (_, save) => {
  it("is saved once when the same save is pressed again, and answers the same", async () => {
    const key = crypto.randomUUID();
    const now = await as("manager");
    const later = await as("manager", A_MINUTE_LATER);
    const first = await save(now.client, key, 10);
    const held = await heldByTheFarm();
    const again = await save(later.client, key, 10);
    expect(again).toEqual(first);
    expect(await heldByTheFarm()).toEqual(held);
  });

  it("is saved once when two presses arrive together", async () => {
    const key = crypto.randomUUID();
    const { client } = await as("manager");
    const before = await heldByTheFarm();
    const [one, other] = await Promise.all([
      save(client, key, 11),
      save(client, key, 11),
    ]);
    expect(other).toEqual(one);
    const after = await heldByTheFarm();
    expect(after.saves).toBe(before.saves + 1);
    expect(after.money - before.money).toBeLessThanOrEqual(1);
  });

  it("is not called saved when a figure was changed in between", async () => {
    const key = crypto.randomUUID();
    const { client } = await as("manager");
    await save(client, key, 12);
    const held = await heldByTheFarm();
    expect(await refusalOf(save(client, key, 13))).toBe("saved_otherwise");
    expect(await heldByTheFarm()).toEqual(held);
  });

  it("is two where it truly was two, and as it always was for a phone that sends no key", async () => {
    const { client } = await as("manager");
    const ids = [
      await save(client, crypto.randomUUID(), 14),
      await save(client, crypto.randomUUID(), 14),
      await save(client, undefined, 14),
      await save(client, undefined, 14),
    ].map((one) => one.id);
    expect(new Set(ids).size).toBe(4);
  });
});

describe("a save the farm refused", () => {
  it("leaves its key free for the same form put right", async () => {
    const key = crypto.randomUUID();
    const { client } = await as("manager");
    const pay = (note?: string) =>
      client.receivables.pay({
        key,
        buyer: MILK_BUYER,
        kind: "milk",
        amountMoney: 900_000,
        paidOn: TODAY,
        paymentMethod: "cash",
        note,
      });
    // More than he owes, with nothing said of why.
    expect(await refusalOf(pay())).not.toBe("saved");
    expect(await refusalOf(pay("আগাম দিলেন"))).toBe("saved");
  });
});
