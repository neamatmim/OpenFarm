import { FakeClock, scratchDb } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// Who the farm pays for their work, which days each worked, and the wage a month of them comes to.

const suffix = `attendance-${Date.now()}`;
const RAHIM = `রহিম ${suffix}`;
const JABBAR = `জব্বার ${suffix}`;
const SELIM = `সেলিম ${suffix}`;
const TODAY = "2078-06-20";

const as = (role: "owner" | "manager" | "staff", day = TODAY) =>
  createTestClient(appRouter, {
    as: role,
    clock: new FakeClock(`${day}T06:00:00.000Z`),
  });

const MONTHLY = {
  work: "দুধ দোহন",
  side: "dairy",
  paidBy: "month",
  rateMoney: 15_000,
  paidDaysOff: 1,
  startedOn: "2078-05-01",
} as const;
const DAILY = {
  work: null,
  side: null,
  paidBy: "day",
  rateMoney: 600,
  paidDaysOff: null,
  startedOn: "2078-06-01",
} as const;

let rahim = "";
let jabbar = "";
let wagesId = "";

const mark = async (
  day: string,
  marks: {
    wageEarnerId: string;
    mark: "present" | "half" | "off" | "absent" | null;
    dayMoney?: number;
    note?: string;
  }[],
  today = TODAY
) => {
  const { client } = await as("manager", today);
  await client.attendance.mark({ day, marks });
};

const monthOf = async (id: string, month = "2078-06") => {
  const { client } = await as("manager");
  const all = await client.attendance.month({ month });
  return all.find((one) => one.id === id);
};

beforeAll(async () => {
  const { client } = await as("manager");
  const categories = await client.money.categories.list();
  wagesId = categories.find((one) => one.key === "wages")?.id ?? "";
  const { ids } = await client.attendance.add({
    people: [
      { name: RAHIM, ...MONTHLY },
      { name: JABBAR, ...DAILY },
    ],
  });
  [rahim = "", jabbar = ""] = ids;
});

describe("Attendance", () => {
  it("marks a day for everybody at work on it, over the last mark or taken back", async () => {
    await mark("2078-06-02", [
      { wageEarnerId: rahim, mark: "present" },
      { wageEarnerId: jabbar, mark: "present", dayMoney: 700, note: "ধান কাটা" },
    ]);
    const { client } = await as("manager");
    const day = await client.attendance.day({ day: "2078-06-02" });
    expect(day.find((one) => one.id === rahim)).toMatchObject({
      name: RAHIM,
      mark: "present",
      // Paid by the month, a day has no price of its own.
      dayMoney: null,
    });
    expect(day.find((one) => one.id === jabbar)).toMatchObject({
      mark: "present",
      dayMoney: 700,
      note: "ধান কাটা",
    });
    await mark("2078-06-02", [{ wageEarnerId: rahim, mark: "absent" }]);
    await mark("2078-06-03", [{ wageEarnerId: rahim, mark: "half" }]);
    await mark("2078-06-03", [{ wageEarnerId: rahim, mark: null }]);
    expect(await monthOf(rahim)).toMatchObject({
      absent: 1,
      half: 0,
      days: [{ day: "2078-06-02", mark: "absent" }],
    });
    // Before he began, he is on no day's list.
    const before = await client.attendance.day({ day: "2078-05-31" });
    expect(before.some((one) => one.id === jabbar)).toBe(false);
  });

  it("is of days that have come, but for leave given ahead", async () => {
    const notYet = { data: { refusal: "attendance_not_yet" } };
    await expect(
      mark("2078-06-21", [{ wageEarnerId: rahim, mark: "present" }])
    ).rejects.toMatchObject(notYet);
    await expect(
      mark("2078-12-21", [{ wageEarnerId: rahim, mark: "off" }])
    ).rejects.toMatchObject(notYet);
    await mark("2078-06-21", [{ wageEarnerId: rahim, mark: "off" }]);
  });

  it("offers the month's wage as it comes to, with what was drawn ahead taken off", async () => {
    await mark("2078-06-04", [{ wageEarnerId: jabbar, mark: "half" }]);
    await mark("2078-06-05", [{ wageEarnerId: jabbar, mark: "present" }]);
    const { client } = await as("manager");
    await client.money.drawWage({
      counterparty: { name: JABBAR },
      amountMoney: 1000,
      drawnOn: "2078-06-06",
    });
    // ৳700, half of ৳600 and ৳600; and ৳15,000 less one day of the two he did not work.
    expect(await monthOf(jabbar)).toMatchObject({
      daysWorked: 2.5,
      wageMoney: 1600,
      drawnMoney: 1000,
      wagePaid: false,
    });
    expect(await monthOf(rahim)).toMatchObject({
      daysNotWorked: 2,
      cutMoney: 500,
      wageMoney: 14_500,
    });
    const run = await client.money.wageRun({ month: "2078-06" });
    expect(run.rows.find((one) => one.name === JABBAR)).toMatchObject({
      wageMoney: 1600,
      drawsTakenMoney: 1000,
      paidNowMoney: 600,
      attendance: { paidBy: "day", daysWorked: 2.5 },
    });
    expect(run.rows.find((one) => one.name === RAHIM)).toMatchObject({
      wageMoney: 14_500,
      side: "dairy",
      attendance: { paidBy: "month", cutMoney: 500 },
    });
  });

  it("stands as it was paid for, once the month's wage is paid", async () => {
    const { client } = await as("manager");
    const run = await client.money.wageRun({ month: "2078-06" });
    const his = run.rows.find((one) => one.name === JABBAR);
    const { ids } = await client.money.payWages({
      month: "2078-06",
      occurredOn: TODAY,
      paymentMethod: "cash",
      wages: [{ personId: his?.personId ?? "", amountMoney: 1600 }],
    });
    await expect(
      mark("2078-06-07", [{ wageEarnerId: jabbar, mark: "present" }])
    ).rejects.toMatchObject({
      data: { refusal: "attendance_wage_paid", name: JABBAR },
    });
    // Saved again as it stands, the day asks nothing.
    await mark("2078-06-05", [
      { wageEarnerId: jabbar, mark: "present" },
      { wageEarnerId: rahim, mark: "present" },
    ]);
    const paid = await scratchDb().query.moneyEvent.findFirst({
      where: { id: ids[0] ?? "" },
      columns: { amountMoney: true },
    });
    expect(paid?.amountMoney).toBe(600);
  });
});

describe("the list of Wage Earners", () => {
  it("pays a month gone by at what it was worked for, where the wage is put up after it", async () => {
    const { client } = await as("manager");
    const put = (
      said: Partial<Parameters<typeof client.attendance.change>[0]>
    ) =>
      client.attendance.change({
        id: rahim,
        ...MONTHLY,
        leftOn: null,
        ...said,
      });
    const each = async () => {
      const may = await monthOf(rahim, "2078-05");
      const june = await monthOf(rahim);
      return [may?.rateMoney, june?.rateMoney];
    };
    await put({ rateMoney: 18_000, rateFromMonth: "2078-06" });
    expect(await each()).toEqual([15_000, 18_000]);
    const may = await monthOf(rahim, "2078-05");
    expect(may?.wageMoney).toBe(15_000);
    // Something else put right leaves it as it is.
    await put({ rateMoney: 18_000, work: "রাখাল" });
    expect(await each()).toEqual([15_000, 18_000]);
    // Written wrong from the start is wrong for every month.
    await put({ rateMoney: 16_000 });
    expect(await each()).toEqual([16_000, 16_000]);
    await put({});
  });

  it("has each once, and starts from whoever was paid a wage lately", async () => {
    const { client } = await as("manager");
    await expect(
      client.attendance.add({ people: [{ name: RAHIM, ...MONTHLY }] })
    ).rejects.toMatchObject({
      data: { refusal: "wage_earner_listed", name: RAHIM },
    });
    await client.money.enter({
      categoryId: wagesId,
      amountMoney: 11_000,
      occurredOn: "2078-06-01",
      counterparty: { name: SELIM },
      wageMonth: "2078-05",
    });
    const offered = await client.attendance.notListed();
    const names = offered.map((one) => one.name);
    expect(names).toContain(SELIM);
    expect(names).not.toContain(JABBAR);
    expect(offered.find((one) => one.name === SELIM)?.wageMoney).toBe(11_000);
  });

  it("says when somebody left, after the last day marked, and offers them no wage after it", async () => {
    const { client } = await as("manager");
    const leave = (leftOn: string) =>
      client.attendance.change({ id: rahim, ...MONTHLY, leftOn });
    await expect(leave("2078-06-10")).rejects.toMatchObject({
      data: { refusal: "marked_outside_their_days", day: "2078-06-21" },
    });
    await leave("2078-06-21");
    expect(await monthOf(rahim, "2078-07")).toBeUndefined();
    // June was paid him, and July's run does not offer him June's again.
    const run = await client.money.wageRun({ month: "2078-07" });
    expect(run.rows.some((one) => one.name === RAHIM)).toBe(false);
  });

  it("is the Owner's and the Manager's: wages are on it", async () => {
    const { client } = await as("staff");
    await expect(client.attendance.day({ day: TODAY })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
