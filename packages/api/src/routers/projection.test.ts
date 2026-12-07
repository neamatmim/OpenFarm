import { session as sessionTable } from "@OpenFarm/db/schema/auth";
import { FakeClock, scratchDb, theFarm } from "@OpenFarm/test-harness";
import { createRouterClient } from "@orpc/server";
import { beforeAll, describe, expect, it } from "vitest";

import { buildContext } from "../context";
import { PAID_FROM_THE_ACCOUNT, putCapitalIn } from "../test/bought-by-bank";
import { createTestClient } from "../test/client";
import { invitedWithConsent } from "../test/portal-client";
import { appRouter } from "./index";

// A Venture's Projection (ADR 0010): what its Settlement might come to at the Owner's low and high sale prices. The
// Owner's figures, the Owner's to set and read; shown to Investors only once the Owner turns it on, and to the Owner
// in the Portal Preview either way.
//
// Every figure is worked by hand. Both Ventures here are still gathering capital, so they are projected from the
// plan: six animals at ৳500 a kilo for 250 kg, ৳1,25,000 each and ৳7,50,000 between them, inside an ৳8,00,000 cattle
// budget. Bought on the decide-by day, 20 January 2052, each puts on 0.8 kg a day until its window opens.

const suffix = `${Date.now()}`.slice(-7);
const JANUARY = "2052-01-01T04:00:00.000Z";
const PASSWORD = "gorur-khamar-2026";

const asOwner = async () => {
  const { client } = await createTestClient(appRouter, {
    as: "owner",
    clock: new FakeClock(JANUARY),
  });
  return client;
};

type Client = Awaited<ReturnType<typeof asOwner>>;

/** A client signed in as the account an invitation opened. */
const signedInAs = async (loginEmail: string): Promise<Client> => {
  const db = scratchDb();
  const person = await db.query.user.findFirst({
    where: { email: loginEmail },
  });
  if (!person) {
    throw new Error("expected the Investor's account");
  }
  const clock = new FakeClock(JANUARY);
  const start = clock.now();
  const id = `projection-session-${person.id}`;
  await db
    .insert(sessionTable)
    .values({
      id,
      token: `projection-token-${person.id}`,
      userId: person.id,
      expiresAt: new Date(start.getTime() + 24 * 60 * 60 * 1000),
      createdAt: start,
      updatedAt: start,
    })
    .onConflictDoNothing();
  const session = await db.query.session.findFirst({ where: { id } });
  if (!session) {
    throw new Error("expected the session");
  }
  const context = await buildContext({
    session: { user: person, session },
    device: null,
    deviceStatus: "none",
    callerAddress: null,
    clock,
    db,
    farmId: theFarm().id,
  });
  return createRouterClient(appRouter, { context });
};

const TERMS = {
  targetCapitalMoney: 1_000_000,
  floorMoney: 0,
  decideBy: "2052-01-20",
  unitPriceMoney: 50_000,
  units: 20,
  cattleBudgetMoney: 800_000,
};

/** Six animals of 240 to 260 kg — 250 kg at the middle — at ৳500 a kilo, putting on 0.8 kg a day. */
const PLAN_LINE = {
  animals: 6,
  fromKg: 240,
  toKg: 260,
  buyMoneyPerKg: 500,
  dailyGainKg: 0.8,
};
/** That line, sold at ৳600 to ৳700: the Venture Plan both Ventures are projected from. */
const PLAN = {
  lines: [PLAN_LINE],
  saleLowMoneyPerKg: 600,
  saleHighMoneyPerKg: 700,
};

/** The Venture Rahim is in, whose window opens 17 March: 57 days of gain, 295.6 kg each, 1,773.6 kg. */
let hisVenture = "";
/** A Venture shown in the portal whose window opens 1 June: 133 days of gain, 356.4 kg each, 2,138.4 kg. */
let offered = "";
let agreementId = "";
let rahimId = "";
let rahimsLogin = "";

beforeAll(async () => {
  const owner = await asOwner();
  await owner.farm.setIdentity({
    address: `সাভার, ঢাকা ${suffix}`,
    phone: "+8801711000097",
    registrationNumber: `DLS/SAV/2052/${suffix}`,
    registrationOffice: "উপজেলা প্রাণিসম্পদ দপ্তর, সাভার",
    registrationExpiresOn: "2054-03-31",
  });
  const his = await owner.ventures.open({
    name: `মার্চের ভেঞ্চার ${suffix}`,
    ...TERMS,
    targetWindowStart: "2052-03-17",
    targetWindowEnd: "2052-03-19",
  });
  hisVenture = his.id;
  const shown = await owner.ventures.open({
    name: `জুনের ভেঞ্চার ${suffix}`,
    ...TERMS,
    targetWindowStart: "2052-06-01",
    targetWindowEnd: "2052-06-10",
  });
  offered = shown.id;
  await owner.ventures.showInPortal({ id: offered, words: "ঈদ ২০৫২" });

  const him = await owner.investors.record({
    name: `রহিম ${suffix}`,
    phone: `0174${suffix}`,
    address: "সাভার",
    nid: "1234567890",
    bankAccount: `01234${suffix.slice(-5)}`,
  });
  rahimId = him.id;
  const signed = await owner.ventures.agreements.sign({
    ventureId: hisVenture,
    investorId: him.id,
    units: 3,
    investorsPercent: 60,
    arbitrator: `সালিস ${suffix}`,
    stampKind: "paper",
    stampValueMoney: 300,
    stampedOn: "2052-01-01",
    stampSerial: `S-P-${suffix}`,
  });
  agreementId = signed.id;
  await owner.ventures.agreements.keepPaper({
    agreementId,
    contentType: "image/jpeg",
    data: "aGVsbG8=",
  });
  await owner.ventures.takeCapital({
    agreementId,
    amountMoney: 150_000,
    movedOn: "2052-01-03",
    paymentMethod: "bank",
    reference: `TRF-P-${suffix}`,
  });
  await owner.investors.setPortalOpen({ open: true });
  const { code } = await invitedWithConsent(owner, him.id);
  const { client: nobody } = await createTestClient(appRouter, {
    as: null,
    clock: new FakeClock(JANUARY),
  });
  const { loginEmail } = await nobody.portal.join({
    phone: `0174${suffix}`,
    code,
    password: PASSWORD,
  });
  rahimsLogin = loginEmail;
});

/** Rahim, signed in afresh: a request reads the farm's switches as they stand when it is made. */
const rahimNow = () => signedInAs(rahimsLogin);

describe("what a Venture is projected from", () => {
  it("is nothing until it has a plan", async () => {
    const owner = await asOwner();
    const read = await owner.ventures.projection({ ventureId: hisVenture });
    expect(read).toEqual({ basis: null, projection: null, onCapital: null });
  });
});

describe("a Venture still gathering capital", () => {
  it("is projected from the plan: six animals grown to the window, charged what they cost and the whole running budget, every Unit taken", async () => {
    const owner = await asOwner();
    await owner.ventures.plan.set({ ventureId: hisVenture, ...PLAN });
    const { projection } = await owner.ventures.projection({
      ventureId: hisVenture,
    });

    expect(projection?.kgAtSale).toBeCloseTo(1773.6, 6);
    expect(projection).toMatchObject({
      realizedMoney: 0,
      // Six at ৳1,25,000 is ৳7,50,000 of cattle, and the ৳2,00,000 running budget taken as spent.
      chargedMoney: 950_000,
      investorsPercent: 60,
      units: 20,
      // 1,773.6 kg at ৳600 is ৳10,64,160, a profit of ৳1,14,160: sixty per cent is ৳68,496, ৳3,424 a Unit.
      low: {
        proceedsMoney: 1_064_160,
        profitMoney: 114_160,
        perUnitMoney: 3424,
      },
      // At ৳700 it is ৳12,41,520, a profit of ৳2,91,520: ৳1,74,912 to the Investors, ৳8,745 a Unit.
      high: {
        proceedsMoney: 1_241_520,
        profitMoney: 291_520,
        perUnitMoney: 8745,
      },
    });
  });

  it("reads, for the Owner, as each end per hundred taka of its capital over the planned days", async () => {
    const owner = await asOwner();
    const { onCapital } = await owner.ventures.projection({
      ventureId: hisVenture,
    });
    // Twenty Units of ৳50,000 is ৳10,00,000 of capital: ৳68,496 on it is ৳6.8 a hundred, ৳1,74,912 is ৳17.5 — over the
    // 59 days from 20 January to the last of the window, 19 March, fewer than the floor's 60, so never put a year.
    expect(onCapital).toEqual({
      low: {
        capitalMoney: 1_000_000,
        shareMoney: 68_496,
        per100: 6.8,
        averageDays: 59,
        perYear: null,
      },
      high: {
        capitalMoney: 1_000_000,
        shareMoney: 174_912,
        per100: 17.5,
        averageDays: 59,
        perYear: null,
      },
      floorDays: 60,
      bankRate: null,
    });
  });
});

describe("a plan that spends past its cattle budget", () => {
  it("is charged what its animals cost, not only the budget", async () => {
    const owner = await asOwner();
    const over = await owner.ventures.open({
      name: `বাজেটের বাইরে ${suffix}`,
      ...TERMS,
      targetWindowStart: "2052-03-17",
      targetWindowEnd: "2052-03-19",
    });
    // Seven at ৳1,25,000 is ৳8,75,000: ৳75,000 past the ৳8,00,000 cattle budget.
    await owner.ventures.plan.set({
      ventureId: over.id,
      ...PLAN,
      lines: [{ ...PLAN_LINE, animals: 7 }],
    });
    const { projection } = await owner.ventures.projection({
      ventureId: over.id,
    });
    // Seven grown to 295.6 kg is 2,069.2 kg; charged ৳8,75,000 of cattle and the ৳2,00,000 running budget.
    expect(projection?.kgAtSale).toBeCloseTo(2069.2, 6);
    expect(projection?.chargedMoney).toBe(1_075_000);
  });
});

describe("a plan that expects some animals to die", () => {
  it("sells fewer at the low end, keeps the high end every animal living, and says so in the plan it measures", async () => {
    const owner = await asOwner();
    const run = await owner.ventures.open({
      name: `মৃত্যু ধরা ${suffix}`,
      ...TERMS,
      targetWindowStart: "2052-03-17",
      targetWindowEnd: "2052-03-19",
    });
    await owner.ventures.plan.set({
      ventureId: run.id,
      ...PLAN,
      deathsPercent: 10,
    });
    const plan = await owner.ventures.plan.get({ ventureId: run.id });
    expect(plan.latest?.deathsPercent).toBe(10);

    const { projection } = await owner.ventures.projection({
      ventureId: run.id,
    });
    // One in ten of the 1,773.6 kg does not live to be sold: 1,596.24 kg at ৳600 is ৳9,57,744, against the same
    // ৳9,50,000 charged — a profit of ৳7,744. At ৳700 every animal lives: ৳2,91,520, as without deaths.
    expect(projection?.low.kgAtSale).toBeCloseTo(1596.24, 6);
    expect(projection?.low.profitMoney).toBe(7744);
    expect(projection?.high).toMatchObject({ profitMoney: 291_520 });

    // Measured once buying begins, the plan says the same low end.
    await owner.ventures.startBuying({ id: run.id });
    const measured = await owner.ventures.plan.againstActual({
      ventureId: run.id,
    });
    expect(measured?.money.planned).toEqual({
      lowMoney: 7744,
      highMoney: 291_520,
    });
    // And what it is projected to make now is the projection's own profit at both ends. Buying has begun but nothing is
    // bought, so the plan's animals are all still to buy: charged ৳9,50,000 as before.
    const now = await owner.ventures.projection({ ventureId: run.id });
    expect(measured?.money.projected).toEqual({
      lowMoney: now.projection?.low.profitMoney,
      highMoney: now.projection?.high.profitMoney,
    });
    expect(now.projection?.chargedMoney).toBe(950_000);
  });
});

describe("a plan's refusals", () => {
  it("wants a reason once buying has begun, and spaces are not one", async () => {
    const owner = await asOwner();
    const run = await owner.ventures.open({
      name: `কারণ ${suffix}`,
      ...TERMS,
      targetWindowStart: "2052-03-17",
      targetWindowEnd: "2052-03-19",
    });
    await owner.ventures.startBuying({ id: run.id });
    // Nothing measured before there is a plan to measure against.
    expect(
      await owner.ventures.plan.againstActual({ ventureId: run.id })
    ).toBeNull();
    await expect(
      owner.ventures.plan.set({ ventureId: run.id, ...PLAN, reason: "   " })
    ).rejects.toMatchObject({
      data: { refusal: "plan_revision_needs_reason" },
    });
    const plan = await owner.ventures.plan.get({ ventureId: run.id });
    expect(plan.versions).toEqual([]);
  });

  it("has nothing left to plan once the Venture is called off", async () => {
    const owner = await asOwner();
    const run = await owner.ventures.open({
      name: `বাতিল ${suffix}`,
      ...TERMS,
      targetWindowStart: "2052-03-17",
      targetWindowEnd: "2052-03-19",
    });
    await owner.ventures.plan.set({ ventureId: run.id, ...PLAN });
    await owner.ventures.cancel({ id: run.id, reason: `মূলধন ওঠেনি ${suffix}` });
    await expect(
      owner.ventures.plan.set({
        ventureId: run.id,
        ...PLAN,
        reason: "বাতিলের পরে",
      })
    ).rejects.toMatchObject({ data: { refusal: "plan_after_the_end" } });
    const plan = await owner.ventures.plan.get({ ventureId: run.id });
    expect(plan.versions.map((one) => one.version)).toEqual([1]);
    // Nor is anything projected for it.
    const read = await owner.ventures.projection({ ventureId: run.id });
    expect(read.projection).toBeNull();
  });
});

describe("a Venture still buying", () => {
  it("stands on the animals it has bought and takes what each band has still to buy from the plan", async () => {
    const owner = await asOwner();
    const buying = await owner.ventures.open({
      name: `কেনার ভেঞ্চার ${suffix}`,
      ...TERMS,
      targetWindowStart: "2052-03-17",
      targetWindowEnd: "2052-03-19",
    });
    // Three of 240 to 260 kg at ৳500 putting on 0.8 kg a day, and two of 300 to 340 kg at ৳480 putting on 0.6.
    await owner.ventures.plan.set({
      ventureId: buying.id,
      ...PLAN,
      lines: [
        {
          animals: 3,
          fromKg: 240,
          toKg: 260,
          buyMoneyPerKg: 500,
          dailyGainKg: 0.8,
        },
        {
          animals: 2,
          fromKg: 300,
          toKg: 340,
          buyMoneyPerKg: 480,
          dailyGainKg: 0.6,
        },
      ],
    });
    // Capital in first: a bull at the gate is paid from what the account holds.
    await putCapitalIn(
      owner,
      { id: buying.id, units: 20, unitPriceMoney: 50_000 },
      `buying ${suffix}`,
      "2052-01-01"
    );
    await owner.ventures.startBuying({ id: buying.id });
    const shed = await owner.sheds.create({ name: `কেনা ${suffix}` });
    const pen = await owner.sheds.pens.create({
      quarantine: true,
      shedId: shed.id,
      name: `কেনা ${suffix}`,
    });
    // One of 250 kg, inside the first band, and one of 400 kg that no band planned.
    for (const weightKg of [250, 400]) {
      // At the gate, so the Owner's, paid from the Venture Account by bank.
      // oxlint-disable-next-line no-await-in-loop -- one beast off the lorry at a time
      await owner.intakes.record({
        penId: pen.id,
        sex: "male",
        seller: { name: `ব্যাপারী ${suffix}` },
        purchasePriceMoney: weightKg * 500,
        weightKg,
        estimatedAgeMonths: 20,
        ventureId: buying.id,
        ...PAID_FROM_THE_ACCOUNT,
        arrivedAt: new Date(JANUARY),
        targetWindowStart: "2052-03-17",
        targetWindowEnd: "2052-03-19",
      });
    }

    const { basis, projection } = await owner.ventures.projection({
      ventureId: buying.id,
    });
    // Standing: neither weighed since he came, so the 250 kg bull grows at his band's 0.8 kg a day for the 76 days
    // from 1 January to the window, 310.8 kg; the 400 kg bull has no band and no gain, 400 kg. Still to buy, on
    // 20 January and fed the 57 days to the window: two more of the first band at 250 + 45.6 = 295.6 kg, and both of
    // the second at 320 + 34.2 = 354.2 kg. 310.8 + 400 + 591.2 + 708.4 = 2,010.4 kg.
    expect(projection?.kgAtSale).toBeCloseTo(2010.4, 6);
    // And charged what those four still to buy cost: two at ৳1,25,000 and two at 320 kg for ৳480, ৳1,53,600 — ৳5,57,200
    // on top of what it has been charged and the ৳2,00,000 running budget it has not yet spent.
    const settlement = await owner.ventures.settlement.get({
      ventureId: buying.id,
    });
    expect(projection?.chargedMoney).toBe(
      settlement.chargedMoney + 200_000 + 557_200
    );
    // The plan's buying as one average, as an offer says it: ৳6,82,200 for 1,390 kg is ৳490.79 a kilo; 278 kg a head;
    // 3.6 kg a day over five head is 0.72.
    expect(basis).toMatchObject({
      planVersion: 1,
      buyMoneyPerKg: 490.79,
      buyWeightKg: 278,
      dailyGainKg: 0.72,
    });
  });
});

describe("an Investor's own Venture in the portal", () => {
  it("carries no projection while the Owner has not turned them on", async () => {
    const him = await rahimNow();
    const today = await him.portal.venture({ agreementId });
    expect(today.projection).toBeNull();
  });

  it("is shown to the Owner in the Preview either way, so it can be read before anybody else does", async () => {
    const owner = await asOwner();
    const today = await owner.portalPreview.venture({
      investorId: rahimId,
      agreementId,
    });
    expect(today.projection).not.toBeNull();
  });

  it("says what it comes to for their own three Units once it is on, at both ends", async () => {
    const owner = await asOwner();
    await owner.investors.setProjectionsShown({ shown: true });
    const him = await rahimNow();
    const today = await him.portal.venture({ agreementId });
    await owner.investors.setProjectionsShown({ shown: false });

    expect(today.projection).toMatchObject({
      saleLowMoneyPerKg: 600,
      saleHighMoneyPerKg: 700,
      kgAtSale: 1774,
      // Three Units at ৳3,424 and ৳8,745 a Unit, on top of the ৳1,50,000 they put in.
      low: { shareMoney: 10_272, payoutMoney: 160_272 },
      high: { shareMoney: 26_235, payoutMoney: 176_235 },
    });
    // Their own figures; the Venture's whole split is not theirs to read.
    const said = JSON.stringify(today.projection);
    expect(said).not.toContain("farmMoney");
    expect(said).not.toContain("investorsMoney");
  });

  it("projects an Investor signed but not yet paid on the Units signed for, while the Venture gathers", async () => {
    const owner = await asOwner();
    const her = await owner.investors.record({
      name: `রহিমা ${suffix}`,
      phone: `0175${suffix}`,
      address: "সাভার",
    });
    const signed = await owner.ventures.agreements.sign({
      ventureId: hisVenture,
      investorId: her.id,
      units: 2,
      investorsPercent: 60,
      arbitrator: `সালিস ${suffix}`,
      stampKind: "paper",
      stampValueMoney: 300,
      stampedOn: "2052-01-01",
      stampSerial: `S-Q-${suffix}`,
    });
    const today = await owner.portalPreview.venture({
      investorId: her.id,
      agreementId: signed.id,
    });
    // Two Units signed, nothing paid yet — the usual order. Her page says two Units; so does what they might come to:
    // ৳3,424 and ৳8,745 a Unit, on top of the ৳1,00,000 she has signed to put in.
    expect(today.his.units).toBe(2);
    expect(today.projection).toMatchObject({
      low: { shareMoney: 6848, payoutMoney: 106_848 },
      high: { shareMoney: 17_490, payoutMoney: 117_490 },
    });
  });
});

describe("a Venture offered in the portal", () => {
  it("carries its projection a Unit once it is on, and none while it is off", async () => {
    const owner = await asOwner();
    await owner.ventures.plan.set({ ventureId: offered, ...PLAN });

    const before = await rahimNow();
    const off = await before.portal.openVentures();
    expect(off.find((one) => one.id === offered)?.projection).toBeNull();

    await owner.investors.setProjectionsShown({ shown: true });
    const after = await rahimNow();
    const on = await after.portal.openVentures();
    await owner.investors.setProjectionsShown({ shown: false });

    expect(on.find((one) => one.id === offered)?.projection).toMatchObject({
      saleLowMoneyPerKg: 600,
      saleHighMoneyPerKg: 700,
      buyMoneyPerKg: 500,
      buyWeightKg: 250,
      dailyGainKg: 0.8,
      kgAtSale: 2138,
      // 2,138.4 kg at ৳600 makes ৳3,33,040, ৳9,991 a Unit; at ৳700, ৳5,46,880 and ৳16,406 a Unit.
      low: { profitMoney: 333_040, perUnitMoney: 9991 },
      high: { profitMoney: 546_880, perUnitMoney: 16_406 },
    });
    // What the Investor reads of it stays in taka: no share of capital, no rate a year (ADR 0012).
    expect(JSON.stringify(on)).not.toMatch(/per100|perYear|onCapital/u);
  });

  it("is put a year for the Owner past the floor, with the Bank Rate in force beside it", async () => {
    const owner = await asOwner();
    await owner.returns.setBankRate({
      perYear: 9,
      note: `মুদারাবা ${suffix}`,
      fromDay: "2052-01-01",
    });
    const { onCapital } = await owner.ventures.projection({
      ventureId: offered,
    });
    // Sixty per cent of ৳3,33,040 and of ৳5,46,880 over ৳10,00,000, for the 142 days from 20 January to 10 June.
    expect(onCapital).toMatchObject({
      low: { shareMoney: 199_824, per100: 20, averageDays: 142, perYear: 51.4 },
      high: {
        shareMoney: 328_128,
        per100: 32.8,
        averageDays: 142,
        perYear: 84.3,
      },
      bankRate: { perYear: 9, note: `মুদারাবা ${suffix}` },
    });
  });
});

describe("the switch", () => {
  it("is the Owner's, and the Owner's list says where it stands", async () => {
    const { client: manager } = await createTestClient(appRouter, {
      as: "manager",
      clock: new FakeClock(JANUARY),
    });
    await expect(
      manager.investors.setProjectionsShown({ shown: true })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    const owner = await asOwner();
    const listed = await owner.investors.list();
    expect(listed.projectionsShown).toBe(false);
  });
});
