import { FakeClock, scratchDb } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// Anything but cattle and milk sold on credit — manure, empty sacks: what the buyer paid there and then is money, the rest
// stands in his Receivable under its own Category, and his payments for one thing clear no other.

const suffix = `credit-${Date.now()}`;
const NOW = "2058-06-10T06:00:00.000Z";

const as = (role: "owner" | "manager", at = NOW) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(at) });

const BUYER = `মাটির ব্যবসায়ী ${suffix}`;

const his = async () => {
  const { client } = await as("manager");
  const list = await client.receivables.list();
  return list.find((one) => one.name === BUYER);
};

const categories = { manure: "", sacks: "", loan: "" };

const money = (source: "by_hand" | "receivable_payment") =>
  scratchDb().query.moneyEvent.findMany({
    where: { source, counterparty: { name: BUYER } },
    columns: {
      amountMoney: true,
      direction: true,
      categoryId: true,
      side: true,
    },
    orderBy: { recordedAt: "asc", id: "asc" },
  });

beforeAll(async () => {
  const { client } = await as("owner");
  const all = await client.money.categories.list();
  categories.manure = all.find((one) => one.key === "manure_sales")?.id ?? "";
  categories.loan = all.find((one) => one.key === "loan_received")?.id ?? "";
  const sacks = await client.money.categories.create({
    nameBn: `খালি বস্তা ${suffix}`,
    direction: "in",
  });
  categories.sacks = sacks.id;
});

describe("something else sold on credit", () => {
  const sold = {
    buyer: { name: BUYER, phone: "01911000000" },
    worthMoney: 5000,
    paidNowMoney: 2000,
    soldOn: "2058-06-01",
    promisedBy: "2058-06-20",
    note: "দুই ট্রলি",
  };

  it("books what he paid there and then, and leaves the rest in his Receivable under its own Category", async () => {
    const { client } = await as("manager");
    const said = {
      ...sold,
      key: `k-${suffix}`,
      categoryId: categories.manure,
      side: "dairy" as const,
    };
    await client.receivables.sellOnCredit(said);
    // The same form sent again is the same form.
    await client.receivables.sellOnCredit(said);
    expect(await money("by_hand")).toEqual([
      {
        amountMoney: 2000,
        direction: "in",
        categoryId: categories.manure,
        side: "dairy",
      },
    ]);
    const buyer = await his();
    expect(buyer).toMatchObject({ owingMoney: 3000, phone: "01911000000" });
    expect(buyer?.kinds).toMatchObject([
      {
        kind: "other",
        category: { id: categories.manure },
        owingMoney: 3000,
        soonestPromise: "2058-06-20",
        items: [{ receivableMoney: 3000, stated: { note: "দুই ট্রলি" } }],
      },
    ]);
  });

  it("books no money at all where nothing was paid, and keeps each thing apart", async () => {
    const { client } = await as("manager");
    await client.receivables.sellOnCredit({
      ...sold,
      categoryId: categories.sacks,
      worthMoney: 800,
      paidNowMoney: 0,
    });
    const booked = await money("by_hand");
    expect(booked).toHaveLength(1);
    const buyer = await his();
    expect(buyer?.kinds.map((one) => one.owingMoney).toSorted()).toEqual([
      3000, 800,
    ]);
  });

  it("is cleared by what he pays for it and no other, booked under its own Category", async () => {
    const { client } = await as("manager");
    await client.receivables.pay({
      buyer: BUYER,
      kind: "other",
      categoryId: categories.manure,
      amountMoney: 1000,
      paidOn: "2058-06-10",
    });
    expect(await money("receivable_payment")).toMatchObject([
      { amountMoney: 1000, direction: "in", categoryId: categories.manure },
    ]);
    const buyer = await his();
    const owing = (id: string) =>
      buyer?.kinds.find((one) => one.category?.id === id)?.owingMoney;
    expect([owing(categories.manure), owing(categories.sacks)]).toEqual([
      2000, 800,
    ]);
    // More than he owes for sacks, whatever he owes for manure.
    await expect(
      client.receivables.pay({
        buyer: BUYER,
        kind: "other",
        categoryId: categories.sacks,
        amountMoney: 801,
        paidOn: "2058-06-10",
      })
    ).rejects.toMatchObject({ data: { refusal: "paid_more_than_owed" } });
  });

  it("is put right by the Manager, written off by the Owner, and overdue past its day", async () => {
    const { client } = await as("manager");
    const buyer = await his();
    const sacks = buyer?.kinds.find(
      (one) => one.category?.id === categories.sacks
    )?.items[0];
    await client.receivables.correctStated({
      id: sacks?.id ?? "",
      reason: "গুনে দেখা গেল",
      changes: { amountMoney: { from: 800, to: 700 } },
    });
    const owner = await as("owner");
    await owner.client.receivables.writeOff({
      source: "stated",
      id: sacks?.id ?? "",
      amountMoney: 200,
      why: "আর দেবে না",
    });
    const after = await his();
    expect(
      after?.kinds.find((one) => one.category?.id === categories.sacks)
    ).toMatchObject({ owingMoney: 500, writtenOffMoney: 200 });
    const late = await as("manager", "2058-06-22T06:00:00.000Z");
    expect(
      await late.client.receivables.ofBuyer({ name: BUYER })
    ).toMatchObject({ overdueSince: "2058-06-21" });
  });

  it("is refused where nothing is left owing, or under a Category no buyer owes under", async () => {
    const { client } = await as("manager");
    await expect(
      client.receivables.sellOnCredit({
        ...sold,
        categoryId: categories.manure,
        paidNowMoney: 5000,
      })
    ).rejects.toMatchObject({ data: { refusal: "nothing_left_owing" } });
    await expect(
      client.receivables.sellOnCredit({
        ...sold,
        categoryId: categories.loan,
      })
    ).rejects.toMatchObject({
      data: { refusal: "category_not_sold_on_credit" },
    });
    const offered = await client.receivables.soldOtherwise();
    expect(offered.some((one) => one.id === categories.manure)).toBe(true);
    expect(offered.some((one) => one.id === categories.loan)).toBe(false);
  });

  it("may be owed from before the app, the Owner's to write", async () => {
    const { client } = await as("owner");
    const name = `পুরোনো গোবর ${suffix}`;
    await client.receivables.writeOpening({
      rows: [
        {
          name,
          kind: "other",
          categoryId: categories.manure,
          amountMoney: 600,
          owedOn: "2058-02-01",
        },
      ],
    });
    const list = await client.receivables.list();
    expect(list.find((one) => one.name === name)?.kinds).toMatchObject([
      { kind: "other", owingMoney: 600 },
    ]);
  });
});
