import { describe, expect, it } from "vitest";

import type { BoughtFromAnimal } from "./bought-from";
import { boughtFrom } from "./bought-from";

const day = (date: string) => new Date(`${date}T06:00:00.000Z`);
const STRETCH = { from: day("2026-01-01"), until: day("2027-01-01") };

let made = 0;
const animal = (
  seller: string | null,
  market: string | null,
  {
    priceMoney = 100_000,
    arrivalKg = 200,
    dailyGainKg = null,
    arrivedOn = "2026-06-01",
  }: {
    priceMoney?: number;
    arrivalKg?: number;
    dailyGainKg?: number | null;
    arrivedOn?: string;
  } = {}
): BoughtFromAnimal => {
  made += 1;
  return {
    animalId: `animal-${made}`,
    seller,
    livestockMarket: market,
    arrivedAt: day(arrivedOn),
    priceMoney,
    arrivalKg,
    dailyGainKg,
  };
};

describe("where the farm's animals come from", () => {
  it("names every seller and livestock market, the most bought from first, losses or none", () => {
    const bought = [
      animal("Karim Bepari", "Gabtoli"),
      animal("Karim Bepari", "Gabtoli"),
      animal("karim  bepari", "Shahjadpur"),
      animal("Rahim", "Gabtoli"),
      animal(null, null),
    ];
    const { bySeller, byLivestockMarket } = boughtFrom(bought, [], [], STRETCH);
    // Typed with other spaces and capitals, one seller; the first spelling is the one shown.
    expect(bySeller.map((one) => [one.name, one.bought])).toEqual([
      ["Karim Bepari", 3],
      ["Rahim", 1],
    ]);
    expect(byLivestockMarket.map((one) => [one.name, one.bought])).toEqual([
      ["Gabtoli", 3],
      ["Shahjadpur", 1],
    ]);
  });

  it("says what they cost a kilo, all together, and the middle one's daily gain from how many", () => {
    const bought = [
      animal("Karim", "Gabtoli", {
        priceMoney: 90_000,
        arrivalKg: 200,
        dailyGainKg: 0.8,
      }),
      animal("Karim", "Gabtoli", {
        priceMoney: 120_000,
        arrivalKg: 250,
        dailyGainKg: 1.1,
      }),
      animal("Karim", "Gabtoli", { priceMoney: 60_000, arrivalKg: 150 }),
    ];
    const [karim] = boughtFrom(bought, [], [], STRETCH).bySeller;
    // 2,70,000 for 600 kg.
    expect(karim).toMatchObject({
      moneyPerKg: 450,
      dailyGainKg: 0.95,
      gainAnimals: 2,
    });
  });

  it("has no gain to say while the scale has measured none of them", () => {
    const [rahim] = boughtFrom(
      [animal("Rahim", "Gabtoli")],
      [],
      [],
      STRETCH
    ).bySeller;
    expect(rahim).toMatchObject({ dailyGainKg: null, gainAnimals: 0 });
  });

  it("counts the early losses as the early-losses list does, and none after thirty days", () => {
    const early = animal("Karim", "Gabtoli");
    const ill = animal("Karim", "Gabtoli");
    const late = animal("Karim", "Gabtoli");
    const [karim] = boughtFrom(
      [early, ill, late],
      [
        { animalId: early.animalId, kind: "died", at: day("2026-06-10") },
        { animalId: late.animalId, kind: "died", at: day("2026-08-01") },
      ],
      [{ animalId: ill.animalId, at: day("2026-06-05") }],
      STRETCH
    ).bySeller;
    expect(karim).toMatchObject({ bought: 3, died: 1, diagnosed: 1 });
  });

  it("reads only the animals bought in the stretch asked for", () => {
    const { bySeller } = boughtFrom(
      [
        animal("Karim", "Gabtoli", { arrivedOn: "2025-12-31" }),
        animal("Karim", "Gabtoli", { arrivedOn: "2026-03-01" }),
      ],
      [],
      [],
      STRETCH
    );
    expect(bySeller[0]).toMatchObject({
      bought: 1,
      lastArrivedAt: day("2026-03-01"),
    });
  });
});
