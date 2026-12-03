import { FakeClock } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// The day a Venture was opened, as the Owner says it: a Venture running before the app takes the Agreements, the money
// and the bank's months of the days they were really of.

const suffix = `opened-${Date.now()}`;
const NOW = "2050-06-10T06:00:00.000Z";

const as = (role: "owner" | "manager") =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(NOW) });

const openIt = async (name: string, openedOn?: string) => {
  const { client } = await as("owner");
  const { id } = await client.ventures.open({
    name: `${name} ${suffix}`,
    targetCapitalMoney: 500_000,
    floorMoney: 0,
    decideBy: "2050-03-01",
    targetWindowStart: "2050-09-01",
    targetWindowEnd: "2050-09-05",
    unitPriceMoney: 50_000,
    units: 10,
    ...(openedOn ? { openedOn } : {}),
  });
  return id;
};

const openedOnOf = async (id: string) => {
  const { client } = await as("owner");
  const ventures = await client.ventures.list();
  return ventures.find((one) => one.id === id)?.openedOn;
};

let people = 0;
const sign = async (ventureId: string, signedOn: string, stampedOn: string) => {
  people += 1;
  const { client } = await as("owner");
  const person = await client.investors.record({
    name: `বিনিয়োগকারী ${people} ${suffix}`,
    phone: `0188${String(Date.now()).slice(-5)}${String(people).padStart(2, "0")}`,
  });
  return await client.ventures.agreements.sign({
    ventureId,
    investorId: person.id,
    units: 2,
    investorsPercent: 60,
    arbitrator: `মাওলানা ${suffix}`,
    stampValueMoney: 300,
    stampedOn,
    stampSerial: `AB ${people} ${suffix}`,
    signedOn,
  });
};

const correct = async (id: string, from: string, to: string) => {
  const { client } = await as("owner");
  return await client.ventures.correctOpenedOn({
    id,
    reason: "অ্যাপের আগে থেকে চলছে",
    changes: { openedOn: { from, to } },
  });
};

describe("a Venture opened on a day past", () => {
  it("is opened today where no day is said, and on no day still to come", async () => {
    expect(await openedOnOf(await openIt("আজ"))).toBe("2050-06-10");
    await expect(openIt("কাল", "2050-06-11")).rejects.toMatchObject({
      data: { refusal: "opened_in_the_future" },
    });
  });

  it("takes the Agreements signed since, and none before", async () => {
    const id = await openIt("চলমান", "2050-01-15");
    await expect(sign(id, "2050-01-14", "2050-01-10")).rejects.toMatchObject({
      data: { refusal: "signed_before_opened" },
    });
    await expect(sign(id, "2050-01-20", "2050-01-18")).resolves.toMatchObject({
      id: expect.any(String),
    });
  });

  it("has its months read against the bank from the month it opened", async () => {
    const id = await openIt("ব্যাংক", "2050-01-15");
    const { client } = await as("owner");
    const read = (month: string) =>
      client.ventures.checkTheBank({ ventureId: id, month, readMoney: 0 });
    await expect(read("2049-12")).rejects.toMatchObject({
      data: { refusal: "month_before_the_venture" },
    });
    await expect(read("2050-01")).resolves.toMatchObject({
      differenceMoney: 0,
    });
  });
});

describe("the day a Venture was opened put right", () => {
  let id = "";
  let agreementId = "";

  beforeAll(async () => {
    id = await openIt("ভুল দিন");
    const signed = await sign(id, "2050-06-10", "2050-02-01");
    agreementId = signed.id;
  });

  it("lets its Agreements be put right to the day they were signed", async () => {
    const { client } = await as("owner");
    const putRight = () =>
      client.ventures.agreements.correct({
        id: agreementId,
        reason: "কাগজে সইয়ের দিন",
        changes: { signedOn: { from: "2050-06-10", to: "2050-02-03" } },
      });
    await expect(putRight()).rejects.toMatchObject({
      data: { refusal: "signed_before_opened" },
    });
    await correct(id, "2050-06-10", "2050-01-15");
    expect(await openedOnOf(id)).toBe("2050-01-15");
    await putRight();
    const listed = await client.ventures.agreements.list({ ventureId: id });
    expect(listed.find((one) => one.id === agreementId)).toMatchObject({
      signedOn: "2050-02-03",
    });
  });

  it("is never after the first thing that happened to it", async () => {
    await expect(correct(id, "2050-01-15", "2050-02-04")).rejects.toMatchObject(
      { data: { refusal: "venture_under_way_by_then", first: "2050-02-03" } }
    );
    await correct(id, "2050-01-15", "2050-02-03");
    expect(await openedOnOf(id)).toBe("2050-02-03");
  });

  it("is refused where somebody put it right since, on a day still to come, and to a Manager", async () => {
    await expect(correct(id, "2050-01-01", "2050-01-02")).rejects.toMatchObject(
      { data: { refusal: "changed_since" } }
    );
    await expect(correct(id, "2050-02-03", "2050-07-01")).rejects.toMatchObject(
      { data: { refusal: "opened_in_the_future" } }
    );
    const { client } = await as("manager");
    await expect(
      client.ventures.correctOpenedOn({
        id,
        reason: "x",
        changes: { openedOn: { from: "2050-02-03", to: "2050-02-01" } },
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
