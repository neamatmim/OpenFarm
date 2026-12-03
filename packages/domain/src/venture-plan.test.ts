import { describe, expect, it } from "vitest";

import { farmDaysApart } from "./farm-clock";
import { kgOf } from "./price-by-weight";
import {
  baselineOf,
  buyingAgainstPlan,
  lineFor,
  planAverages,
  planTotals,
  plannedHeadKg,
  plannedResult,
  stillToBuyOf,
} from "./venture-plan";

const LINES = [
  // Eight bulls of 200 to 250 kg at ৳480 a kilo, putting on 0.9 kg a day.
  {
    animals: 8,
    fromKg: 200,
    toKg: 250,
    buyMoneyPerKg: 480,
    dailyGainKg: 0.9,
    breedId: null,
  },
  // Four of 250 to 300 kg at ৳470, putting on 0.8 kg a day.
  {
    animals: 4,
    fromKg: 250,
    toKg: 300,
    buyMoneyPerKg: 470,
    dailyGainKg: 0.8,
    breedId: null,
  },
];

describe("what a Venture Plan comes to", () => {
  it("buys each line at the middle of its band, and grows it to the window at its own gain", () => {
    // 8 × 225 kg = 1,800 kg at ৳480 is ৳8,64,000; 4 × 275 kg = 1,100 kg at ৳470 is ৳5,17,000. Over 100 days the
    // first line reaches 225 + 90 = 315 kg a head, the second 275 + 80 = 355 kg.
    const totals = planTotals({
      lines: LINES,
      cattleBudgetMoney: 1_400_000,
      daysOnFeed: 100,
    });
    expect(totals.lines).toEqual([
      { boughtKg: 1800, costMoney: 864_000, saleKgEach: 315, saleKg: 2520 },
      { boughtKg: 1100, costMoney: 517_000, saleKgEach: 355, saleKg: 1420 },
    ]);
    expect(totals).toMatchObject({
      animals: 12,
      boughtKg: 2900,
      costMoney: 1_381_000,
      saleKg: 3940,
      overBudgetMoney: 0,
    });
  });

  it("says by how much it spends past the cattle budget, without refusing it", () => {
    const totals = planTotals({
      lines: LINES,
      cattleBudgetMoney: 1_300_000,
      daysOnFeed: 100,
    });
    expect(totals.overBudgetMoney).toBe(81_000);
  });
});

describe("the band an animal was bought in", () => {
  it("is the line whose weights she came in at, the lower weight in and the upper out", () => {
    expect(lineFor(LINES, { weightKg: 200, breedId: null })).toBe(0);
    expect(lineFor(LINES, { weightKg: 249.9, breedId: null })).toBe(0);
    expect(lineFor(LINES, { weightKg: 250, breedId: null })).toBe(1);
  });

  it("is none for one lighter or heavier than every line", () => {
    expect(lineFor(LINES, { weightKg: 180, breedId: null })).toBeNull();
    expect(lineFor(LINES, { weightKg: 300, breedId: null })).toBeNull();
  });
});

describe("the line a bull of a Breed was bought in", () => {
  const PABNA = "breed-pabna";
  const SAHIWAL_CROSS = "breed-sahiwal-cross";
  const BRAHMAN = "breed-brahman";
  // One weight band, two Breeds and any other: ten Pabna bulls at 0.55 a day, ten Sahiwal crosses at 0.8, and four of
  // whatever else the livestock market has. Then a heavier band of Pabna only.
  const LIGHT = { fromKg: 200, toKg: 250, buyMoneyPerKg: 480 };
  const HEAVY = { fromKg: 250, toKg: 300, buyMoneyPerKg: 470 };
  const BY_BREED = [
    { ...LIGHT, animals: 10, dailyGainKg: 0.55, breedId: PABNA },
    { ...LIGHT, animals: 10, dailyGainKg: 0.8, breedId: SAHIWAL_CROSS },
    { ...LIGHT, animals: 4, dailyGainKg: 0.7, breedId: null },
    { ...HEAVY, animals: 6, dailyGainKg: 0.6, breedId: PABNA },
  ];

  it("is the line of his own Breed that holds his weight, before an any-Breed one", () => {
    expect(lineFor(BY_BREED, { weightKg: 220, breedId: PABNA })).toBe(0);
    expect(lineFor(BY_BREED, { weightKg: 220, breedId: SAHIWAL_CROSS })).toBe(
      1
    );
    expect(lineFor(BY_BREED, { weightKg: 260, breedId: PABNA })).toBe(3);
  });

  it("is an any-Breed line of his weight for a Breed no line names, or one nobody wrote down", () => {
    expect(lineFor(BY_BREED, { weightKg: 220, breedId: BRAHMAN })).toBe(2);
    expect(lineFor(BY_BREED, { weightKg: 220, breedId: null })).toBe(2);
  });

  it("is none where only other Breeds' lines hold his weight", () => {
    expect(lineFor(BY_BREED, { weightKg: 260, breedId: BRAHMAN })).toBeNull();
  });

  it("counts what was bought line by line, and what has still to buy at each line's own gain", () => {
    const bought = [
      { weightKg: 220, priceMoney: 105_600, breedId: PABNA },
      { weightKg: 230, priceMoney: 110_400, breedId: SAHIWAL_CROSS },
      { weightKg: 260, priceMoney: 122_200, breedId: BRAHMAN },
    ];
    const against = buyingAgainstPlan(BY_BREED, bought);
    expect(against.bands.map((one) => one.bought.animals)).toEqual([
      1, 1, 0, 0,
    ]);
    // The Brahman bull at 260 kg: only Pabna is planned that heavy, so he was not planned.
    expect(against.outside.animals).toBe(1);
    // Left: 9 Pabna at 225 + 0.55 × 10, 9 Sahiwal crosses at 225 + 0.8 × 10, 4 of any at 225 + 0.7 × 10 and 6 Pabna
    // at 275 + 0.6 × 10 — 9 × 230.5 + 9 × 233 + 4 × 232 + 6 × 281 = 6,785.5 kg.
    expect(kgOf(stillToBuyOf({ lines: BY_BREED, bought, days: 10 }).herd)).toBe(
      6785.5
    );
  });
});

describe("the baseline a Venture is measured against", () => {
  it("is the last version saved while it was still gathering capital", () => {
    expect(
      baselineOf([
        { version: 1, madeWhile: "open" },
        { version: 2, madeWhile: "open" },
        { version: 3, madeWhile: "buying" },
      ])
    ).toBe(2);
  });

  it("is the first there is, for a plan first made after buying began", () => {
    expect(
      baselineOf([
        { version: 1, madeWhile: "fattening" },
        { version: 2, madeWhile: "selling" },
      ])
    ).toBe(1);
    expect(baselineOf([])).toBeNull();
  });
});

describe("what was bought against the plan", () => {
  it("counts each animal in the band she was bought in, and any outside every band apart", () => {
    // Bought: 210 kg for ৳1,00,800 and 240 kg for ৳1,15,200 (৳480 a kilo, both in the first band), 260 kg for ৳1,22,200
    // (the second band), and a 320 kg bull for ৳1,50,000 that no band planned.
    const bought = buyingAgainstPlan(LINES, [
      { weightKg: 210, priceMoney: 100_800, breedId: null },
      { weightKg: 240, priceMoney: 115_200, breedId: null },
      { weightKg: 260, priceMoney: 122_200, breedId: null },
      { weightKg: 320, priceMoney: 150_000, breedId: null },
    ]);
    expect(bought.bands[0]).toEqual({
      line: { fromKg: 200, toKg: 250, breedId: null },
      planned: { animals: 8, kg: 1800, costMoney: 864_000, moneyPerKg: 480 },
      bought: { animals: 2, kg: 450, costMoney: 216_000, moneyPerKg: 480 },
    });
    expect(bought.bands[1]?.bought).toEqual({
      animals: 1,
      kg: 260,
      costMoney: 122_200,
      moneyPerKg: 470,
    });
    expect(bought.outside).toEqual({
      animals: 1,
      kg: 320,
      costMoney: 150_000,
      moneyPerKg: 468.75,
    });
    expect(bought.total).toMatchObject({ animals: 4, costMoney: 488_200 });
  });

  it("says no price a kilo for a band nothing was bought in", () => {
    const bought = buyingAgainstPlan(LINES, []);
    expect(bought.bands[0]?.bought).toEqual({
      animals: 0,
      kg: 0,
      costMoney: 0,
      moneyPerKg: null,
    });
  });
});

describe("what the plan says a head weighs by a day", () => {
  it("grows each band from its middle at its own gain, and weighs the herd by its animals", () => {
    // Fifty days on: the first band's 8 at 225 + 45 = 270 kg, the second's 4 at 275 + 40 = 315 kg — 285 kg a head.
    expect(plannedHeadKg(LINES, 50)).toBe(285);
    // Nothing before they are bought.
    expect(plannedHeadKg(LINES, -5)).toBe(241.7);
  });
});

describe("what the plan says the Venture makes", () => {
  // The lines a hundred days on: 8 × 315 kg and 4 × 355 kg, 3,940 kg between them.
  const HERD = [
    { animals: 8, kgEach: 315 },
    { animals: 4, kgEach: 355 },
  ];

  it("sells the herd's weight at both prices, less the cattle it buys and the whole running budget", () => {
    // 3,940 kg at ৳520 is ৳20,48,800 and at ৳600 ৳23,64,000; less ৳13,81,000 of cattle and ৳4,00,000 of running.
    expect(
      plannedResult({
        herd: HERD,
        cattleMoney: 1_381_000,
        runningBudgetMoney: 400_000,
        sale: { lowMoneyPerKg: 520, highMoneyPerKg: 600, bands: [] },
      })
    ).toEqual({ lowMoney: 267_800, highMoney: 583_000 });
  });

  it("sells fewer at the low end by the share the plan expects to die", () => {
    // Five per cent of 3,940 kg does not live to be sold: 3,743 kg at ৳520 is ৳19,46,360, less the same ৳17,81,000.
    expect(
      plannedResult({
        herd: HERD,
        cattleMoney: 1_381_000,
        runningBudgetMoney: 400_000,
        sale: { lowMoneyPerKg: 520, highMoneyPerKg: 600, bands: [] },
        deathsPercent: 5,
      })
    ).toEqual({ lowMoney: 165_360, highMoney: 583_000 });
  });
});

describe("what a plan priced by weight makes", () => {
  it("sells each line at the price for what its head weighs at the window", () => {
    // 8 × 315 = 2,520 kg at ৳520 to ৳600 and 4 × 355 = 1,420 kg at ৳480 to ৳560, less nothing spent.
    expect(
      plannedResult({
        herd: [
          { animals: 8, kgEach: 315 },
          { animals: 4, kgEach: 355 },
        ],
        cattleMoney: 0,
        runningBudgetMoney: 0,
        sale: {
          lowMoneyPerKg: 520,
          highMoneyPerKg: 600,
          bands: [{ fromKg: 350, lowMoneyPerKg: 480, highMoneyPerKg: 560 }],
        },
      })
    ).toEqual({
      lowMoney: 2520 * 520 + 1420 * 480,
      highMoney: 2520 * 600 + 1420 * 560,
    });
  });
});

describe("a plan's buying as one average", () => {
  it("weighs the price by kilos, and the weight and gain by head", () => {
    // 8 × 225 kg = 1,800 kg at ৳480 and 4 × 275 kg = 1,100 kg at ৳470: ৳13,81,000 for 2,900 kg is ৳476.21 a kilo;
    // 2,900 kg over 12 head is 241.7 kg; 8 × 0.9 + 4 × 0.8 = 10.4 kg a day over 12 is 0.87.
    expect(planAverages(LINES)).toEqual({
      buyMoneyPerKg: 476.21,
      buyWeightKg: 241.7,
      dailyGainKg: 0.87,
    });
    expect(planAverages([])).toEqual({
      buyMoneyPerKg: null,
      buyWeightKg: null,
      dailyGainKg: null,
    });
  });
});

describe("what a plan has still to buy", () => {
  it("is each band less what was bought in it, grown to the window and paid for at the band's price", () => {
    // Two of the first band bought, and one past every band that fills nothing. Left: six at 225 kg and four at 275,
    // fed 50 days — 6 × 270 + 4 × 315 = 2,880 kg — costing 6 × 225 × ৳480 + 4 × 275 × ৳470 = ৳6,48,000 + ৳5,17,000.
    expect(
      stillToBuyOf({
        lines: LINES,
        bought: [
          { weightKg: 210, priceMoney: 100_800, breedId: null },
          { weightKg: 240, priceMoney: 115_200, breedId: null },
          { weightKg: 320, priceMoney: 150_000, breedId: null },
        ],
        days: 50,
      })
    ).toEqual({
      herd: [
        { animals: 6, kgEach: 270 },
        { animals: 4, kgEach: 315 },
      ],
      costMoney: 1_165_000,
    });
  });

  it("never goes below nothing in a band bought past its plan", () => {
    const over = Array.from({ length: 10 }, () => ({
      weightKg: 230,
      priceMoney: 110_000,
      breedId: null,
    }));
    expect(
      stillToBuyOf({ lines: LINES.slice(0, 1), bought: over, days: 50 })
    ).toEqual({ herd: [], costMoney: 0 });
  });
});

describe("the farm days between two days", () => {
  it("counts whole days, and backwards as fewer than none", () => {
    expect(farmDaysApart("2052-01-03", "2052-04-01")).toBe(89);
    expect(farmDaysApart("2052-04-01", "2052-01-03")).toBe(-89);
  });
});
