import { eq } from "@OpenFarm/db/operators";
import { farm } from "@OpenFarm/db/schema/farm";
import { paperText } from "@OpenFarm/domain";
import { FakeClock, scratchDb, theFarm } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// The farm month by month, for the Owner. Nothing in it is a sum of its own: March here has to read as March does on
// Costs by Side and in the accountant's summary, and each Venture as its own plan against actual does — but for the
// Venture's own animals, which are its Settlement's and never the Farm's.
//
// Worked by hand. In March 2044 the Farm buys a bull for ৳50,000 on the 2nd, ৳6,000 of fly spray is charged to the
// fattening animals on the 10th, 100 liters of milk go at ৳60 and 50 at ৳66 on the 12th — ৳9,300, ৳62 a liter — and
// the bull is sold for ৳80,000 on the 15th. Beside him stands a bull a Venture's money bought on the 3rd and sold on
// the 16th, which takes his share of the spray, and whose money and Margin are the Venture's.

const suffix = `${Date.now()}`.slice(-7);
const NOW = "2044-03-20T04:00:00.000Z";
const MARCH = { from: "2044-03-01", to: "2044-03-31" };

const as = (role: "owner" | "manager", instant = NOW) =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(instant) });

const TERMS = {
  targetCapitalMoney: 1_000_000,
  floorMoney: 0,
  decideBy: "2044-04-20",
  unitPriceMoney: 50_000,
  units: 20,
  cattleBudgetMoney: 800_000,
  targetWindowStart: "2044-06-01",
  targetWindowEnd: "2044-06-05",
};

const PLAN = {
  lines: [
    {
      animals: 6,
      fromKg: 240,
      toKg: 260,
      buyMoneyPerKg: 500,
      dailyGainKg: 0.8,
    },
  ],
  saleLowMoneyPerKg: 600,
  saleHighMoneyPerKg: 700,
};

/** Everything charged to some animals, as Costs by Side lists it line by line. */
const charged = (costs: {
  feedMoney: number;
  medicineMoney: number;
  vetMoney: number;
  marketTollMoney: number;
  tripMoney: number;
  herdMoney: number;
}) =>
  costs.feedMoney +
  costs.medicineMoney +
  costs.vetMoney +
  costs.marketTollMoney +
  costs.tripMoney +
  costs.herdMoney;

/** Every figure of a month as the year's own month says it: all but its name and whether it is still going. */
const figuresOf = (
  month:
    | ({ month: string; soFar: boolean } & Record<string, unknown>)
    | undefined
) => {
  const {
    month: _named,
    soFar: _going,
    ...figures
  } = month ?? {
    month: "",
    soFar: false,
  };
  return figures;
};

/** A month's figures less what only a month's own page reads: where it began and ended (ADR 0023). */
const withoutItsEnds = ({
  atEnd: _atEnd,
  cashFlow: _cashFlow,
  monthsReturn: _monthsReturn,
  ...figures
}: Record<string, unknown>) => figures;

let plannedId = "";
let fundedId = "";
let farmsBull = "";

beforeAll(async () => {
  const { client: owner } = await as("owner", "2044-03-01T04:00:00.000Z");
  await owner.farm.setIdentity({
    address: `সাভার, ঢাকা ${suffix}`,
    phone: "+8801711000098",
    registrationNumber: `DLS/SAV/2044/${suffix}`,
    registrationOffice: "উপজেলা প্রাণিসম্পদ দপ্তর, সাভার",
    registrationExpiresOn: "2046-03-31",
  });
  const shed = await owner.sheds.create({ name: `মাস ${suffix}` });
  const pen = await owner.sheds.pens.create({
    quarantine: true,
    shedId: shed.id,
    name: `মোটাতাজা ${suffix}`,
  });
  const spray = await owner.money.categories.create({
    nameBn: `মাছি স্প্রে ${suffix}`,
    direction: "out",
  });
  await owner.money.categories.setChargedToAnimals({
    categoryId: spray.id,
    chargedToAnimals: true,
  });

  const { client: buying } = await as("manager", "2044-03-02T06:00:00.000Z");
  const bull = await buying.intakes.record({
    penId: pen.id,
    sex: "male",
    seller: { name: `ব্যাপারী ${suffix}` },
    purchasePriceMoney: 50_000,
    weightKg: 200,
    estimatedAgeMonths: 20,
    arrivedAt: new Date("2044-03-02T00:00:00Z"),
    targetWindowStart: "2044-06-01",
    targetWindowEnd: "2044-06-05",
  });
  const { client: spending } = await as("manager", "2044-03-10T04:00:00.000Z");
  await spending.money.enter({
    categoryId: spray.id,
    amountMoney: 6000,
    occurredOn: "2044-03-10",
    counterparty: { name: `দোকান ${suffix}` },
    paymentMethod: "cash",
    side: "fattening",
  });
  const { client: sending } = await as("manager", "2044-03-12T04:00:00.000Z");
  const buyer = {
    name: `মিল্ক ভিটা ${suffix}`,
    address: "বাঘাবাড়ী, শাহজাদপুর, সিরাজগঞ্জ",
    phone: "01711222334",
  };
  await sending.milk.dispatch({
    dispatchedAt: new Date("2044-03-12T02:30:00.000Z"),
    liters: 100,
    pricePerLiterMoney: 60,
    buyer,
  });
  await sending.milk.dispatch({
    dispatchedAt: new Date("2044-03-12T03:30:00.000Z"),
    liters: 50,
    pricePerLiterMoney: 66,
    buyer,
  });
  const { client: selling } = await as("manager", "2044-03-15T06:00:00.000Z");
  farmsBull = bull.tagNumber;
  await selling.sales.record({
    tagNumber: bull.tagNumber,
    buyer: {
      name: `কাদের কসাই ${suffix}`,
      address: "গাবতলী, ঢাকা",
      phone: "+8801711000056",
    },
    destination: "গাবতলী পশুর হাট",
    vehicle: "ঢাকা মেট্রো-ট ১১-২২৩৪",
    driver: "সোহেল",
    priceMoney: 80_000,
    weightKg: 260,
  });

  const planned = await owner.ventures.open({
    name: `জুনের ভেঞ্চার ${suffix}`,
    ...TERMS,
  });
  plannedId = planned.id;
  await owner.ventures.plan.set({ ventureId: plannedId, ...PLAN });
  const calledOff = await owner.ventures.open({
    name: `যে ভেঞ্চার হলো না ${suffix}`,
    ...TERMS,
  });
  await owner.ventures.cancel({ id: calledOff.id, reason: "টাকা ওঠেনি" });

  // A Venture signed for, paid into and buying, and a bull bought on its own Float.
  const funded = await owner.ventures.open({
    name: `ভেঞ্চারের ষাঁড় ${suffix}`,
    ...TERMS,
  });
  fundedId = funded.id;
  const investor = await owner.investors.record({
    name: `বিনিয়োগকারী ${suffix}`,
    phone: `0193${suffix}`,
  });
  const agreement = await owner.ventures.agreements.sign({
    ventureId: fundedId,
    investorId: investor.id,
    units: 20,
    investorsPercent: 60,
    arbitrator: `মাওলানা ${suffix}`,
    stampValueMoney: 300,
    stampedOn: "2044-03-01",
    stampSerial: `MB ${suffix}`,
  });
  await owner.ventures.agreements.keepPaper({
    agreementId: agreement.id,
    contentType: "image/jpeg",
    data: "aGVsbG8=",
  });
  await owner.ventures.takeCapital({
    agreementId: agreement.id,
    amountMoney: 1_000_000,
    movedOn: "2044-03-01",
    paymentMethod: "bank",
    reference: `TRF-MB-${suffix}`,
  });
  await owner.ventures.startBuying({ id: fundedId });
  const { client: toTheLivestockMarket } = await as(
    "owner",
    "2044-03-03T04:00:00.000Z"
  );
  const trip = await toTheLivestockMarket.buyingTrips.record({
    wentTo: `হাট ${suffix}`,
    wentOn: "2044-03-03",
    brokerMoney: 0,
    // Nothing spent on the lorry: what a Venture's outing costs is not what this file is about.
    transportMoney: 0,
    keepMoney: 0,
  });
  await toTheLivestockMarket.ventures.floats.draw({
    ventureId: fundedId,
    buyingTripId: trip.id,
    amountMoney: 100_000,
    movedOn: "2044-03-03",
    paymentMethod: "bank",
    reference: `FLT-MB-${suffix}`,
  });
  const { client: buyingForIt } = await as(
    "manager",
    "2044-03-03T06:00:00.000Z"
  );
  const theirs = await buyingForIt.intakes.record({
    penId: pen.id,
    sex: "male",
    seller: { name: `ব্যাপারী ${suffix}` },
    purchasePriceMoney: 70_000,
    weightKg: 210,
    estimatedAgeMonths: 20,
    buyingTripId: trip.id,
    ventureId: fundedId,
    arrivedAt: new Date("2044-03-03T00:00:00Z"),
    targetWindowStart: "2044-06-01",
    targetWindowEnd: "2044-06-05",
  });
  const { client: sellingForIt } = await as(
    "manager",
    "2044-03-16T06:00:00.000Z"
  );
  await sellingForIt.sales.record({
    tagNumber: theirs.tagNumber,
    buyer: {
      name: `কাদের কসাই ${suffix}`,
      address: "গাবতলী, ঢাকা",
      phone: "+8801711000056",
    },
    destination: "গাবতলী পশুর হাট",
    vehicle: "ঢাকা মেট্রো-ট ১১-২২৩৫",
    driver: "সোহেল",
    priceMoney: 100_000,
    weightKg: 270,
  });
});

describe("the farm month by month", () => {
  it("is the Owner's alone", async () => {
    const { client: manager } = await as("manager");
    await expect(manager.monthlyReport.get()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("reads back a year, oldest first, this month so far", async () => {
    const { client: owner } = await as("owner");
    const { months } = await owner.monthlyReport.get();

    expect(months.map((one) => one.month)).toEqual([
      "2043-04",
      "2043-05",
      "2043-06",
      "2043-07",
      "2043-08",
      "2043-09",
      "2043-10",
      "2043-11",
      "2043-12",
      "2044-01",
      "2044-02",
      "2044-03",
    ]);
    expect(months.at(-1)?.soFar).toBe(true);
    expect(months.at(-2)?.soFar).toBe(false);
    // A month nothing happened in says so, rather than a price or a Margin nobody made.
    expect(months.at(-2)).toMatchObject({
      money: { inMoney: 0, outMoney: 0, netMoney: 0 },
      dairy: { milkSoldMoney: 0, fetchedPerLiterMoney: null, chargedMoney: 0 },
      fattening: { sold: 0, marginMoney: null, chargedMoney: 0 },
    });
  });

  it("says March as the milk it sold, the accountant, and Costs by Side say it, the Venture's bull left to the Venture", async () => {
    const { client: owner } = await as("owner");
    const { months } = await owner.monthlyReport.get();
    const march = months.at(-1);
    const { summary } = await owner.reports.accountantExport({
      ...MARCH,
      format: "paper",
    });
    const sides = await owner.costs.bySide(MARCH);
    const his = await owner.costs.forAnimal({ tagNumber: farmsBull });

    expect(march?.dairy).toMatchObject({
      milkSoldMoney: 9300,
      litersSold: 150,
      fetchedPerLiterMoney: 62,
    });
    expect(march?.dairy.chargedMoney).toBe(charged(sides.dairy));
    expect(march?.money).toEqual({
      inMoney: summary?.incomeMoney,
      outMoney: summary?.expenseMoney,
      netMoney: summary?.netMoney,
      awaitingCount: summary?.awaiting.count,
    });
    // The milk and the Farm's bull in; the Farm's bull and the spray out. The Venture's bull moved its own purse.
    expect(march?.money).toMatchObject({
      inMoney: 89_300,
      outMoney: 56_000,
      netMoney: 33_300,
    });
    // Costs by Side reads the fattening side, whoever owns it: both bulls, and all the spray.
    expect(sides.soldFattening.animals).toHaveLength(2);
    expect(charged(sides.fattening)).toBeCloseTo(6000, 0);
    // The Farm's month is its own bull alone: his Margin, and his share of the spray, which the Venture's bull halved.
    expect(march?.fattening).toMatchObject({
      sold: 1,
      marginMoney: his.marginMoney,
      chargedMoney: charged(his),
    });
    expect(march?.fattening.marginMoney).toBeGreaterThan(24_000);
    expect(march?.fattening.chargedMoney).toBeLessThan(6000);
  });

  it("says the year as the accountant says the same twelve months, worked over all of them", async () => {
    const { client: owner } = await as("owner");
    const { year } = await owner.monthlyReport.get();
    const { summary } = await owner.reports.accountantExport({
      from: "2043-04-01",
      to: "2044-03-31",
      format: "paper",
    });

    expect(year.money).toMatchObject({
      inMoney: summary?.incomeMoney,
      outMoney: summary?.expenseMoney,
      netMoney: summary?.netMoney,
    });
    const his = await owner.costs.forAnimal({ tagNumber: farmsBull });
    expect(year).toMatchObject({
      money: { netMoney: 33_300 },
      dairy: { milkSoldMoney: 9300, fetchedPerLiterMoney: 62 },
      fattening: { sold: 1, marginMoney: his.marginMoney },
    });
  });

  it("reads this financial year from July to this month, as the accountant reads the same days", async () => {
    const { client: owner } = await as("owner");
    const { months, year, financialYear } = await owner.monthlyReport.get({
      financialYear: "2043-07",
    });
    const { summary } = await owner.reports.accountantExport({
      from: "2043-07-01",
      to: "2044-06-30",
      format: "paper",
    });

    expect(financialYear).toMatchObject({
      start: "2043-07",
      to: "2044-06-30",
      months: 12,
    });
    expect(months.map((one) => one.month)).toEqual([
      "2043-07",
      "2043-08",
      "2043-09",
      "2043-10",
      "2043-11",
      "2043-12",
      "2044-01",
      "2044-02",
      "2044-03",
    ]);
    expect(months.at(-1)?.soFar).toBe(true);
    expect(year.money).toMatchObject({
      inMoney: summary?.incomeMoney,
      outMoney: summary?.expenseMoney,
      netMoney: 33_300,
    });
  });

  it("reads a financial year gone by as its twelve months, July to June, none of this year's money in it", async () => {
    const { client: owner } = await as("owner");
    const { months, year, financialYear } = await owner.monthlyReport.get({
      financialYear: "2042-07",
    });

    expect(financialYear?.start).toBe("2042-07");
    expect(months.map((one) => one.month)).toEqual([
      "2042-07",
      "2042-08",
      "2042-09",
      "2042-10",
      "2042-11",
      "2042-12",
      "2043-01",
      "2043-02",
      "2043-03",
      "2043-04",
      "2043-05",
      "2043-06",
    ]);
    expect(months.some((one) => one.soFar)).toBe(false);
    expect(year.money).toMatchObject({ inMoney: 0, outMoney: 0, netMoney: 0 });
  });

  it("names the financial years there are to read, this one first, back to the first taka the purse moved", async () => {
    const { client: owner } = await as("owner");
    const lastTwelve = await owner.monthlyReport.get();
    // A year later, the March money is in the year gone by.
    const { client: aYearOn } = await as("owner", "2045-03-20T04:00:00.000Z");
    const later = await aYearOn.monthlyReport.get();

    expect(lastTwelve.financialYear).toBeNull();
    expect(lastTwelve.financialYears.map((one) => one.start)).toEqual([
      "2043-07",
    ]);
    expect(later.financialYears.map((one) => one.start)).toEqual([
      "2044-07",
      "2043-07",
    ]);
  });

  it("refuses a financial year that has not begun", async () => {
    const { client: owner } = await as("owner");

    await expect(
      owner.monthlyReport.get({ financialYear: "2044-07" })
    ).rejects.toMatchObject({
      data: { refusal: "financial_year_not_begun" },
    });
  });

  it("refuses a month no financial year begins in", async () => {
    const { client: owner } = await as("owner");

    await expect(
      owner.monthlyReport.get({ financialYear: "2043-08" })
    ).rejects.toMatchObject({
      data: { refusal: "no_such_financial_year" },
    });
  });

  it("sets each Venture that was not called off against its plan, as its own page does", async () => {
    const { client: owner } = await as("owner");
    const { ventures } = await owner.monthlyReport.get();
    const measured = await owner.ventures.plan.againstActual({
      ventureId: plannedId,
    });

    expect(ventures.map((one) => one.id)).toEqual([plannedId, fundedId]);
    expect(ventures[0]).toMatchObject({
      state: "open",
      planned: measured?.money.planned,
      projected: measured?.money.projected,
      settledProfitMoney: null,
    });
    expect(ventures[0]?.planned?.lowMoney).toBeDefined();
  });
});

describe("one month of the farm", () => {
  it("is the Owner's alone", async () => {
    const { client: manager } = await as("manager");
    await expect(
      manager.monthlyReport.month({ month: "2044-03" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("reads March beside February as the year's months say them, so far", async () => {
    const { client: owner } = await as("owner");
    const { months } = await owner.monthlyReport.get();

    const one = await owner.monthlyReport.month({ month: "2044-03" });

    expect(one.month).toBe("2044-03");
    expect(one.before).toBe("2044-02");
    expect(one.soFar).toBe(true);
    expect(withoutItsEnds(one.figures)).toEqual(figuresOf(months.at(-1)));
    expect(withoutItsEnds(one.figuresBefore)).toEqual(figuresOf(months.at(-2)));
  });

  it("says its money by Category and by Side as the accountant's summary of the same days", async () => {
    const { client: owner } = await as("owner");
    const { summary } = await owner.reports.accountantExport({
      ...MARCH,
      format: "paper",
    });

    const one = await owner.monthlyReport.month({ month: "2044-03" });

    expect(one.moneyBy.category).toEqual(summary?.byCategory);
    expect(one.moneyBy.side).toEqual(summary?.bySide);
    expect(one.moneyBy.category.length).toBeGreaterThan(0);
  });

  it("names the months there are to read, back to the first taka, and the Ventures running in it", async () => {
    const { client: owner } = await as("owner");

    const one = await owner.monthlyReport.month({ month: "2044-03" });

    expect(one.monthsKept.at(0)).toBe("2044-03");
    expect(one.monthsKept.at(-1)).toBe("2044-03");
    expect(one.ventures.map((venture) => venture.id)).toEqual([
      plannedId,
      fundedId,
    ]);
    // February: before either Venture was opened.
    const before = await owner.monthlyReport.month({ month: "2044-02" });
    expect(before.ventures).toEqual([]);
  });

  it("reads a month before the farm kept anything as nothing, not as a refusal", async () => {
    const { client: owner } = await as("owner");

    const one = await owner.monthlyReport.month({ month: "2043-01" });

    expect(one.soFar).toBe(false);
    expect(one.figures.money).toMatchObject({ inMoney: 0, outMoney: 0 });
    expect(one.moneyBy.category).toEqual([]);
  });

  it("refuses a month still to come", async () => {
    const { client: owner } = await as("owner");
    await expect(
      owner.monthlyReport.month({ month: "2044-04" })
    ).rejects.toMatchObject({ data: { refusal: "month_not_begun" } });
  });
});

describe("one month of the farm, worked by hand", () => {
  it("says March's own money as worked by hand: the milk and the Farm's bull in, its bull and the spray out", async () => {
    const { client: owner } = await as("owner");

    const one = await owner.monthlyReport.month({ month: "2044-03" });

    expect(one.figures.money).toMatchObject({
      inMoney: 89_300,
      outMoney: 56_000,
      netMoney: 33_300,
    });
    expect(one.figures.dairy).toMatchObject({
      milkSoldMoney: 9300,
      litersSold: 150,
      fetchedPerLiterMoney: 62,
    });
    expect(one.figures.fattening.sold).toBe(1);
  });

  it("sets January beside December of the year before", async () => {
    const { client: owner } = await as("owner");

    const one = await owner.monthlyReport.month({ month: "2044-01" });

    expect(one.before).toBe("2043-12");
  });
});

describe("one month of the farm on paper", () => {
  it("lays March out on the letterhead in both languages, so far, to the day it was printed", async () => {
    const { client: owner } = await as("owner");

    const { document } = await owner.monthlyReport.monthPaper({
      month: "2044-03",
    });

    const bn = paperText(document, "bn");
    expect(bn).toContain("মাসিক প্রতিবেদন — মার্চ ২০৪৪");
    expect(bn).toContain("২০ মার্চ, ২০৪৪ পর্যন্ত");
    expect(bn).toContain("৮৯,৩০০");
    expect(bn).toContain(`DLS/SAV/2044/${suffix}`);
    const en = paperText(document, "en");
    expect(en).toContain("Monthly report — March 2044");
    expect(en).toContain("Money in · 89,300 taka · 0 taka");
    expect(en).toContain("each has its own monthly report");
  });

  it("is an Export on the trail, naming the month, the days it covers and the format", async () => {
    const { client: owner } = await as("owner");

    await owner.monthlyReport.monthPaper({ month: "2044-03" });

    const exports = await scratchDb().query.auditEvent.findMany({
      where: { entity: "report", action: "export" },
    });
    const ours = exports
      .map((one) => one.after as Record<string, unknown> | null)
      .filter(
        (after) =>
          after?.report === "monthly_report" &&
          after.registrationNumber === `DLS/SAV/2044/${suffix}`
      );
    expect(ours).toContainEqual(
      expect.objectContaining({
        format: "paper",
        month: "2044-03",
        from: "2044-03-01",
        // Still going: to the day it was printed, not the month's end.
        to: "2044-03-20",
      })
    );
  });

  it("is the Owner's alone", async () => {
    const { client: manager } = await as("manager");
    await expect(
      manager.monthlyReport.monthPaper({ month: "2044-03" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("refuses a month still to come", async () => {
    const { client: owner } = await as("owner");
    await expect(
      owner.monthlyReport.monthPaper({ month: "2044-04" })
    ).rejects.toMatchObject({ data: { refusal: "month_not_begun" } });
  });

  it("is refused while the farm's DLS registration number is not written down, as every Export is", async () => {
    const db = scratchDb();
    const { id } = theFarm();
    await db
      .update(farm)
      .set({ registrationNumber: null })
      .where(eq(farm.id, id));
    try {
      // Signed in after, so the farm it reads is the one without the number.
      const { client: owner } = await as("owner");
      await expect(
        owner.monthlyReport.monthPaper({ month: "2044-03" })
      ).rejects.toMatchObject({
        data: { refusal: "farm_identity_incomplete" },
      });
    } finally {
      await db
        .update(farm)
        .set({ registrationNumber: `DLS/SAV/2044/${suffix}` })
        .where(eq(farm.id, id));
    }
  });
});

describe("one month of the farm as a CSV", () => {
  it("is a row a figure, Bangla bare and English beside it as the accountant's own file, its figures numbers", async () => {
    const { client: owner } = await as("owner");

    const { csv } = await owner.monthlyReport.monthCsv({ month: "2044-03" });

    // After the mark that tells a spreadsheet the file is UTF-8, so the Bangla reads.
    const [head, ...lines] = csv
      .replace(/^\uFEFF/u, "")
      .trim()
      .split(/\r?\n/u);
    expect(head).toBe(
      "part,part_en,line,line_en,way,this_month,month_before,before,after"
    );

    expect(lines).toContain(
      "খামারের টাকা,The farm's money,টাকা এসেছে,Money in,,89300,0,,"
    );
    expect(lines).toContain("দুগ্ধ,Dairy,লিটারে পাওয়া,Fetched a liter,,62,,,");
  });

  it("says each figure as the month's page does", async () => {
    const { client: owner } = await as("owner");
    const one = await owner.monthlyReport.month({ month: "2044-03" });

    const { csv } = await owner.monthlyReport.monthCsv({ month: "2044-03" });

    const lines = csv.split(/\r?\n/u);
    const figure = (en: string) =>
      lines.find((line) => line.split(",")[3] === en)?.split(",")[5];
    expect(figure("Money in")).toBe(
      String(Math.round(one.figures.money.inMoney))
    );
    expect(figure("Money out")).toBe(
      String(Math.round(one.figures.money.outMoney))
    );
    expect(figure("Milk sold")).toBe(
      String(Math.round(one.figures.dairy.milkSoldMoney))
    );
    expect(figure("Liters sold")).toBe(String(one.figures.dairy.litersSold));
    expect(figure("Animals sold")).toBe(String(one.figures.fattening.sold));
  });

  it("is saved under a name stamped with the farm, the days it covers and when it was made", async () => {
    const { client: owner } = await as("owner");

    const { fileName } = await owner.monthlyReport.monthCsv({
      month: "2044-03",
    });

    expect(fileName).toContain(`DLS-SAV-2044-${suffix}`);
    expect(fileName).toContain("2044-03-20-1000");
    expect(fileName).toContain("monthly-report-2044-03-01-2044-03-20");
    expect(fileName).toMatch(/\.csv$/u);
  });

  it("is an Export on the trail, the format csv and the days it covers", async () => {
    const { client: owner } = await as("owner");

    await owner.monthlyReport.monthCsv({ month: "2044-03" });

    const exports = await scratchDb().query.auditEvent.findMany({
      where: { entity: "report", action: "export" },
    });
    expect(
      exports
        .map((one) => one.after as Record<string, unknown> | null)
        .filter(
          (after) =>
            after?.report === "monthly_report" &&
            after.registrationNumber === `DLS/SAV/2044/${suffix}`
        )
    ).toContainEqual(
      expect.objectContaining({
        format: "csv",
        month: "2044-03",
        from: "2044-03-01",
        to: "2044-03-20",
      })
    );
  });

  it("is the Owner's alone", async () => {
    const { client: manager } = await as("manager");
    await expect(
      manager.monthlyReport.monthCsv({ month: "2044-03" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("is refused while the farm's DLS registration number is not written down", async () => {
    const db = scratchDb();
    const { id } = theFarm();
    await db
      .update(farm)
      .set({ registrationNumber: null })
      .where(eq(farm.id, id));
    try {
      const { client: owner } = await as("owner");
      await expect(
        owner.monthlyReport.monthCsv({ month: "2044-03" })
      ).rejects.toMatchObject({
        data: { refusal: "farm_identity_incomplete" },
      });
    } finally {
      await db
        .update(farm)
        .set({ registrationNumber: `DLS/SAV/2044/${suffix}` })
        .where(eq(farm.id, id));
    }
  });
});
