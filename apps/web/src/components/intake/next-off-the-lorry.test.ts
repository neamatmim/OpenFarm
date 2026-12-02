import { describe, expect, it } from "vitest";

import type { IntakeFields } from "./intake-fields";
import {
  EMPTY,
  blankRowAfter,
  lorryMoneyOf,
  rowIsWhole,
  rowSent,
  rowsTyped,
  missingFrom,
  nextOffTheLorry,
  regularNamed,
  sellerTyped,
  typedSince,
} from "./intake-fields";

/** The third bull off a Gabtoli lorry, as the Manager left the form once he was taken in. */
const thirdBull: IntakeFields = {
  ...EMPTY,
  penId: "quarantine-1",
  sex: "male",
  sellerName: "Karim Bepari",
  sellerPlace: "Gabtoli",
  sellerPhone: "01711000000",
  purchasePriceMoney: "92000",
  marketTollMoney: "1500",
  buyingTripId: "trip-1",
  ventureId: "venture-1",
  weightKg: "212",
  estimatedAgeMonths: "22",
  breedId: "pabna",
  targetWeightKg: "320",
  targetWindowStart: "2027-05-14",
  targetWindowEnd: "2027-05-17",
  paymentMethod: "cash",
  reference: "TRX-1",
  paidOn: "2026-10-13",
  farmAccountId: "account-1",
  arrivedAt: "2026-10-13T16:30",
  heldBy: "manager-1",
};

describe("the next beast off the same lorry", () => {
  it("keeps where she came from, who sold her, how she was paid for and what she is fed for", () => {
    expect(nextOffTheLorry(thirdBull)).toMatchObject({
      penId: "quarantine-1",
      sex: "male",
      sellerName: "Karim Bepari",
      sellerPlace: "Gabtoli",
      sellerPhone: "01711000000",
      buyingTripId: "trip-1",
      ventureId: "venture-1",
      targetWindowStart: "2027-05-14",
      targetWindowEnd: "2027-05-17",
      paymentMethod: "cash",
      paidOn: "2026-10-13",
      farmAccountId: "account-1",
      arrivedAt: "2026-10-13T16:30",
      heldBy: "manager-1",
    });
  });

  it("asks again for what only this beast can say: her price, toll, weight, age, breed and target, and the transfer that paid for her", () => {
    const next = nextOffTheLorry(thirdBull);

    expect(next).toMatchObject({
      purchasePriceMoney: "",
      marketTollMoney: "",
      weightKg: "",
      estimatedAgeMonths: "",
      breedId: "",
      targetWeightKg: "",
      reference: "",
    });
    expect(missingFrom(next)).toEqual([
      "intake.price",
      "intake.weight",
      "intake.age",
    ]);
  });
});

describe("what the form holds for the next beast", () => {
  it("is nothing typed, until somebody types her own figures", () => {
    const held = nextOffTheLorry(thirdBull);

    expect(typedSince(held, held)).toBe(false);
    expect(typedSince({ ...held, weightKg: "198" }, held)).toBe(true);
    expect(typedSince(thirdBull, EMPTY)).toBe(true);
  });
});

describe("a seller the farm keeps buying from", () => {
  const karim = {
    name: "Karim Bepari",
    address: "Gabtoli",
    phone: "01711000000",
    bought: 12,
    lastArrivedAt: new Date("2026-11-03T05:00:00.000Z"),
  };

  it("fills in his place and phone once his name is typed, however it is spaced", () => {
    expect(
      sellerTyped({ sellerPlace: "", sellerPhone: "" }, "karim  bepari", [
        karim,
      ])
    ).toEqual({
      sellerName: "karim  bepari",
      sellerId: "",
      sellerPlace: "Gabtoli",
      sellerPhone: "01711000000",
    });
  });

  it("never writes over what was typed, nor fills anything for a name it does not know", () => {
    expect(
      sellerTyped({ sellerPlace: "Hili", sellerPhone: "" }, "Karim Bepari", [
        karim,
      ])
    ).toEqual({
      sellerName: "Karim Bepari",
      sellerId: "",
      sellerPhone: "01711000000",
    });
    expect(
      sellerTyped({ sellerPlace: "", sellerPhone: "" }, "Rahim", [karim])
    ).toEqual({ sellerName: "Rahim", sellerId: "" });
    expect(regularNamed("  ", [karim])).toBeUndefined();
  });
});

/** One row off a lorry, as typed. */
const row = (price: string, weight: string, age: string, toll = "") => ({
  ...blankRowAfter(),
  purchasePriceMoney: price,
  weightKg: weight,
  estimatedAgeMonths: age,
  marketTollMoney: toll,
});

describe("several off one lorry, written up together", () => {
  it("sends only the rows with something in them, and asks each for its price, weight and age", () => {
    const rows = [
      row("92000", "212", "22"),
      row("", "", ""),
      row("80000", "", "20"),
    ];
    expect(rowsTyped(rows)).toHaveLength(2);
    expect(rowsTyped(rows).map(rowIsWhole)).toEqual([true, false]);
    // An age of nothing is a calf's, and still a figure.
    expect(rowIsWhole(row("5000", "40", "0"))).toBe(true);
  });

  it("sends her own target where one is typed, and nothing for the Rations' suggestion where it is blank", () => {
    expect(
      rowSent({ ...row("92000", "212", "22"), targetWeightKg: "380" })
    ).toMatchObject({
      targetWeightKg: 380,
    });
    expect(rowSent(row("92000", "212", "22")).targetWeightKg).toBeUndefined();
    // A target typed alone is a row somebody started, never the spare one at the foot.
    expect(
      rowsTyped([{ ...blankRowAfter(), targetWeightKg: "380" }])
    ).toHaveLength(1);
  });

  it("adds up what the lorry cost, tolls and all", () => {
    expect(
      lorryMoneyOf([
        row("92000", "212", "22", "1500"),
        row("80000", "200", "20"),
      ])
    ).toBe(173_500);
  });

  it("starts a new row as the one above it was: the same sex and breed, nothing else", () => {
    expect(
      blankRowAfter({
        ...row("92000", "212", "22"),
        sex: "female",
        breedId: "pabna",
      })
    ).toEqual({ ...blankRowAfter(), sex: "female", breedId: "pabna" });
  });
});
