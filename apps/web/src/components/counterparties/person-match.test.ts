import { describe, expect, it } from "vitest";

import { peopleMatching } from "./person-match";

const person = (
  id: string,
  name: string,
  {
    address = null,
    phone = null,
    sold = 0,
    bought = 0,
    supplies = 0,
  }: {
    address?: string | null;
    phone?: string | null;
    sold?: number;
    bought?: number;
    supplies?: number;
  } = {}
) => ({ id, name, address, phone, sold, bought, supplies });

const PEOPLE = [
  person("karim", "Karim Bepari", {
    address: "Gabtoli",
    phone: "01711000000",
    sold: 12,
  }),
  person("karim-2", "Karim (Hili)", { sold: 2, bought: 30 }),
  person("rahim", "Rahim", { address: "Shahjadpur", sold: 5 }),
  person("pharmacy", "Karim Pharmacy", { supplies: 9 }),
];

describe("the people a picker offers", () => {
  it("finds by name or place however it was typed, the most dealt with first", () => {
    expect(
      peopleMatching(PEOPLE, "  karim ", "seller").map((one) => one.id)
    ).toEqual(["karim", "karim-2", "pharmacy"]);
    expect(
      peopleMatching(PEOPLE, "karim", "buyer").map((one) => one.id)
    ).toEqual(["karim-2", "karim", "pharmacy"]);
    expect(
      peopleMatching(PEOPLE, "shahjad", "seller").map((one) => one.id)
    ).toEqual(["rahim"]);
  });

  it("finds by phone digits, Bangla ones too, from four of them", () => {
    expect(
      peopleMatching(PEOPLE, "০১৭১১", "seller").map((one) => one.id)
    ).toEqual(["karim"]);
    expect(peopleMatching(PEOPLE, "017", "seller")).toHaveLength(0);
  });

  it("puts the medicine and feed sellers first when a supplier is chosen", () => {
    expect(
      peopleMatching(PEOPLE, "karim", "supplier").map((one) => one.id)[0]
    ).toBe("pharmacy");
  });

  it("finds a man by any of his numbers, not only his main one", () => {
    const withAnother = [
      person("rahim", "Rahim", {
        address: "Shahjadpur",
        sold: 5,
      }),
    ].map((one) => ({ ...one, otherPhones: ["01933-445566"] }));
    expect(
      peopleMatching(
        [...withAnother, ...PEOPLE.slice(0, 2)],
        "৪৪৫৫৬৬",
        "seller"
      ).map((one) => one.id)
    ).toEqual(["rahim"]);
  });

  it("offers the most dealt with when nothing is typed", () => {
    expect(peopleMatching(PEOPLE, "", "seller").map((one) => one.id)).toEqual([
      "karim",
      "rahim",
      "karim-2",
      "pharmacy",
    ]);
  });

  it("puts whom money under the chosen Category was written with first, then whoever money was written with most", () => {
    const withMoney = [
      ...PEOPLE,
      { ...person("bamboo", "Bamboo Karim"), money: 2 },
      { ...person("power", "Palli Bidyut"), money: 20 },
    ];
    // Nothing under this Category yet: whoever money was written with most.
    expect(peopleMatching(withMoney, "", "money")[0]?.id).toBe("power");
    // Under Repairs, the bamboo man, however seldom money was written with him otherwise.
    const repairs = new Map([["bamboo", 3]]);
    expect(
      peopleMatching(withMoney, "", "money", repairs)
        .slice(0, 2)
        .map((one) => one.id)
    ).toEqual(["bamboo", "power"]);
    // What is typed still decides who is offered at all.
    expect(
      peopleMatching(withMoney, "palli", "money", repairs).map((one) => one.id)
    ).toEqual(["power"]);
  });
});
