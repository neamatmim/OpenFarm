import { FakeClock } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// ADR 0036: on a Venture paid by the month the Owner may rescind an Agreement whose Cattle Part is not all in — every taka
// it paid sent back, its Units free — and may start buying short of the Cattle Parts, saying how much.

const suffix = `${Date.now()}`.slice(-7);
const AT = "2075-01-05T04:00:00.000Z";

const asOwner = async (at = AT) => {
  const { client } = await createTestClient(appRouter, {
    as: "owner",
    clock: new FakeClock(at),
  });
  return client;
};
type Owner = Awaited<ReturnType<typeof asOwner>>;

// A Unit of fifty thousand: forty thousand of cattle money, then 2,500 on the 10th, February to May.
const TERMS = {
  targetCapitalMoney: 1_000_000,
  floorMoney: 0,
  decideBy: "2075-01-20",
  targetWindowStart: "2075-06-01",
  targetWindowEnd: "2075-06-10",
  unitPriceMoney: 50_000,
  units: 20,
  cattleBudgetMoney: 800_000,
  capitalPaid: "by_the_month" as const,
};

let phones = 0;

/** An Investor signed for so many Units of a Venture, his stamped paper kept. */
const signed = async (owner: Owner, ventureId: string, units: number) => {
  phones += 1;
  const him = await owner.investors.record({
    name: `রদ ${phones} ${suffix}`,
    phone: `0175${suffix}${phones}`,
  });
  const agreement = await owner.ventures.agreements.sign({
    ventureId,
    investorId: him.id,
    units,
    investorsPercent: 60,
    arbitrator: `মাওলানা ${suffix}`,
    stampValueMoney: 300,
    stampedOn: "2075-01-03",
    stampSerial: `RS ${phones} ${suffix}`,
  });
  await owner.ventures.agreements.keepPaper({
    agreementId: agreement.id,
    contentType: "image/jpeg",
    data: "aGVsbG8=",
  });
  return agreement.id;
};

let transfers = 0;

const pay = async (
  owner: Owner,
  agreementId: string,
  amountMoney: number,
  movedOn = "2075-01-05"
) => {
  transfers += 1;
  return await owner.ventures.takeCapital({
    agreementId,
    amountMoney,
    movedOn,
    paymentMethod: "bank",
    reference: `TRF-RS-${amountMoney}-${transfers}-${suffix}`,
  });
};

const listed = async (owner: Owner, id: string) => {
  const all = await owner.ventures.list();
  return all.find((one) => one.id === id);
};

const opened = async (owner: Owner, name: string) => {
  const { id } = await owner.ventures.open({
    name: `${name} ${suffix}`,
    ...TERMS,
  });
  return id;
};

describe("rescinding an Agreement whose Cattle Part is not all in", () => {
  let venture = "";
  let paidUp = "";
  let short = "";
  let shortPayments: string[] = [];

  beforeAll(async () => {
    const owner = await asOwner();
    venture = await opened(owner, "রদ করা");
    paidUp = await signed(owner, venture, 10);
    short = await signed(owner, venture, 3);
    await pay(owner, paidUp, 400_000);
    // Three Units' Cattle Part is 1,20,000: seventy thousand of it in, in two transfers.
    const first = await pay(owner, short, 50_000);
    const second = await pay(owner, short, 20_000);
    shortPayments = [first.id, second.id];
  });

  const refundsFor = (ids: string[]) =>
    ids.map((movementId, at) => ({
      movementId,
      movedOn: "2075-01-06",
      reference: `BACK-${at}-${suffix}`,
    }));

  it("refuses one whose Cattle Part is all in: there is nothing unpaid to rescind it for", async () => {
    const owner = await asOwner();
    await expect(
      owner.ventures.agreements.rescind({
        agreementId: paidUp,
        reason: `পুরো দিয়েছেন ${suffix}`,
        refunds: [],
      })
    ).rejects.toMatchObject({ data: { refusal: "cattle_part_all_in" } });
  });

  it("refuses unless every taka it paid has its own refund", async () => {
    const owner = await asOwner();
    await expect(
      owner.ventures.agreements.rescind({
        agreementId: short,
        reason: `টাকা আসেনি ${suffix}`,
        refunds: refundsFor(shortPayments.slice(0, 1)),
      })
    ).rejects.toMatchObject({ data: { refusal: "capital_not_sent_back" } });
  });

  it("sends every taka back, frees its Units, and counts it for nothing more", async () => {
    const owner = await asOwner();
    const before = await listed(owner, venture);
    expect(before?.cattleMoneyShortMoney).toBe(50_000);

    await owner.ventures.agreements.rescind({
      agreementId: short,
      reason: `গরু কেনার অংশ আসেনি ${suffix}`,
      refunds: refundsFor(shortPayments),
    });

    const after = await listed(owner, venture);
    expect(after).toMatchObject({
      signedFor: { units: 10, people: 1 },
      cattleMoneyShortMoney: 0,
      balanceMoney: 400_000,
    });
    const papers = await owner.ventures.agreements.list({ ventureId: venture });
    const rescinded = papers.find((one) => one.id === short);
    expect(rescinded).toMatchObject({
      rescinded: { reason: `গরু কেনার অংশ আসেনি ${suffix}` },
      cattlePartLeftMoney: null,
      capitalLeftMoney: 0,
    });
    expect(papers.find((one) => one.id === paidUp)?.rescinded).toBeNull();
  });

  it("refuses to rescind it twice, or to take capital against it", async () => {
    const owner = await asOwner();
    await expect(
      owner.ventures.agreements.rescind({
        agreementId: short,
        reason: `আবার ${suffix}`,
        refunds: [],
      })
    ).rejects.toMatchObject({ data: { refusal: "agreement_rescinded" } });
    await expect(pay(owner, short, 10_000)).rejects.toMatchObject({
      data: { refusal: "agreement_rescinded" },
    });
  });

  it("lets its Units be signed for by somebody else", async () => {
    const owner = await asOwner();
    // Twenty Units, ten held: all ten left are free again, the three rescinded among them.
    await signed(owner, venture, 10);
    const full = await listed(owner, venture);
    expect(full?.signedFor.units).toBe(20);
  });
});

describe("rescinding once the Venture is buying (ADR 0037)", () => {
  let venture = "";
  let paidSome = "";
  let paidNothing = "";

  beforeAll(async () => {
    const owner = await asOwner();
    venture = await opened(owner, "কেনা চলছে");
    paidSome = await signed(owner, venture, 2);
    await pay(owner, paidSome, 50_000);
    paidNothing = await signed(owner, venture, 2);
    await owner.ventures.startBuying({ id: venture, shortMoney: 110_000 });
  });

  it("is refused for one that has paid: that money may be cattle by now", async () => {
    const owner = await asOwner();
    await expect(
      owner.ventures.agreements.rescind({
        agreementId: paidSome,
        reason: `দেরি ${suffix}`,
        refunds: [],
      })
    ).rejects.toMatchObject({ data: { refusal: "paid_while_buying" } });
  });

  it("frees the Units of one that has paid nothing", async () => {
    const owner = await asOwner();
    await owner.ventures.agreements.rescind({
      agreementId: paidNothing,
      reason: `কিছুই দেননি ${suffix}`,
      refunds: [],
    });
    const after = await listed(owner, venture);
    expect(after).toMatchObject({
      state: "buying",
      signedFor: { units: 2, people: 1 },
      cattleMoneyShortMoney: 30_000,
    });
  });
});

describe("rescinding, refused", () => {
  it("for the Farm's own Units", async () => {
    const owner = await asOwner();
    const venture = await opened(owner, "খামারের নিজের");
    const { id } = await owner.ventures.agreements.farmTakes({
      ventureId: venture,
      units: 2,
    });
    await expect(
      owner.ventures.agreements.rescind({
        agreementId: id,
        reason: `নিজের ${suffix}`,
        refunds: [],
      })
    ).rejects.toMatchObject({ data: { refusal: "farm_units_not_rescinded" } });
  });
});

describe("starting to buy short of the Cattle Parts", () => {
  let venture = "";
  let short = "";

  beforeAll(async () => {
    const owner = await asOwner();
    venture = await opened(owner, "কম নিয়ে শুরু");
    const paidUp = await signed(owner, venture, 5);
    short = await signed(owner, venture, 2);
    await pay(owner, paidUp, 200_000);
    await pay(owner, short, 60_000);
  });

  it("is refused unless the Owner says how much is short", async () => {
    const owner = await asOwner();
    await expect(
      owner.ventures.startBuying({ id: venture })
    ).rejects.toMatchObject({ data: { refusal: "cattle_money_short" } });
  });

  it("is refused when what the Owner said is not what is short now", async () => {
    const owner = await asOwner();
    await expect(
      owner.ventures.startBuying({ id: venture, shortMoney: 25_000 })
    ).rejects.toMatchObject({ data: { refusal: "cattle_money_short" } });
  });

  it("starts on the Cattle Parts that came, and what is short stays owed and still buys cattle", async () => {
    const owner = await asOwner();
    await owner.ventures.startBuying({ id: venture, shortMoney: 20_000 });
    expect(await listed(owner, venture)).toMatchObject({
      state: "buying",
      cattleBudgetHeldMoney: 260_000,
    });

    // The rest of his Cattle Part, paid while it buys: cattle money, not keep.
    await pay(owner, short, 20_000, "2075-01-06");
    expect(await listed(owner, venture)).toMatchObject({
      cattleBudgetHeldMoney: 280_000,
      runningBudgetHeldMoney: 0,
    });
  });
});

describe("a rescinded Agreement once its Venture is buying", () => {
  let venture = "";
  let kept = "";
  let gone = "";

  beforeAll(async () => {
    const owner = await asOwner();
    venture = await opened(owner, "রদের পরে");
    kept = await signed(owner, venture, 2);
    gone = await signed(owner, venture, 2);
    await pay(owner, kept, 80_000);
    const { id } = await pay(owner, gone, 10_000);
    await owner.ventures.agreements.rescind({
      agreementId: gone,
      reason: `আসেনি ${suffix}`,
      refunds: [
        { movementId: id, movedOn: "2075-01-06", reference: `G-${suffix}` },
      ],
    });
    await owner.ventures.startBuying({ id: venture });
  });

  it("is nobody the Owner rings about a missed Monthly Sum", async () => {
    // February's sum, missed from the 18th: the one still bound is asked for it, the rescinded one is not.
    const owner = await asOwner("2075-02-20T04:00:00.000Z");
    const { rows } = await owner.investors.monthlySums();
    const ours = rows.filter((one) => one.ventureId === venture);
    expect(ours.map((one) => one.agreementId)).toEqual([kept]);
  });
});

describe("signing while the Venture is buying (ADR 0037)", () => {
  let venture = "";
  let late = "";

  beforeAll(async () => {
    const owner = await asOwner();
    venture = await opened(owner, "দেরিতে যোগ");
    const first = await signed(owner, venture, 5);
    await pay(owner, first, 200_000);
    await owner.ventures.startBuying({ id: venture });
  });

  it("takes a new Investor for the Units left, whose Cattle Part still buys cattle", async () => {
    const owner = await asOwner();
    late = await signed(owner, venture, 2);
    expect(await listed(owner, venture)).toMatchObject({
      signedFor: { units: 7, people: 2 },
      cattleBudgetHeldMoney: 200_000,
    });
    await pay(owner, late, 80_000);
    expect(await listed(owner, venture)).toMatchObject({
      cattleBudgetHeldMoney: 280_000,
    });
  });

  it("asks for the sums gone by from the day they signed, and does not call them missed that day", async () => {
    // Signed on January 5th, their own February sum comes on the 10th as everybody's; on February 20th it is missed.
    const owner = await asOwner("2075-02-20T04:00:00.000Z");
    const late2 = await signed(owner, venture, 1);
    const { rows } = await owner.investors.monthlySums();
    const theirs = rows.find((one) => one.agreementId === late2);
    // Signed today: the Cattle Part and February's sum are due, not missed.
    expect(theirs).toMatchObject({ standing: "due", missedMoney: 0 });
  });

  it("is refused once buying has closed", async () => {
    const owner = await asOwner();
    const other = await opened(owner, "মোটাতাজাকরণে");
    const first = await signed(owner, other, 2);
    await pay(owner, first, 80_000);
    await owner.ventures.startBuying({ id: other });
    await owner.ventures.startFattening({ id: other });
    await expect(signed(owner, other, 1)).rejects.toMatchObject({
      data: { refusal: "venture_wrong_state" },
    });
  });

  it("is refused while a Venture paid before buying is buying", async () => {
    const owner = await asOwner();
    const { id } = await owner.ventures.open({
      name: `একবারে কেনা ${suffix}`,
      ...TERMS,
      capitalPaid: "before_buying",
    });
    const first = await signed(owner, id, 2);
    await pay(owner, first, 100_000);
    await owner.ventures.startBuying({ id });
    await expect(signed(owner, id, 1)).rejects.toMatchObject({
      data: { refusal: "venture_wrong_state" },
    });
  });
});
