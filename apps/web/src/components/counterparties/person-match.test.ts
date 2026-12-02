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
  }: {
    address?: string | null;
    phone?: string | null;
    sold?: number;
    bought?: number;
  } = {}
) => ({ id, name, address, phone, sold, bought });

const PEOPLE = [
  person("karim", "Karim Bepari", {
    address: "Gabtoli",
    phone: "01711000000",
    sold: 12,
  }),
  person("karim-2", "Karim (Hili)", { sold: 2, bought: 30 }),
  person("rahim", "Rahim", { address: "Shahjadpur", sold: 5 }),
];

describe("the people a picker offers", () => {
  it("finds by name or place however it was typed, the most dealt with first", () => {
    expect(
      peopleMatching(PEOPLE, "  karim ", "seller").map((one) => one.id)
    ).toEqual(["karim", "karim-2"]);
    expect(
      peopleMatching(PEOPLE, "karim", "buyer").map((one) => one.id)
    ).toEqual(["karim-2", "karim"]);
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

  it("offers the most dealt with when nothing is typed", () => {
    expect(peopleMatching(PEOPLE, "", "seller").map((one) => one.id)).toEqual([
      "karim",
      "rahim",
      "karim-2",
    ]);
  });
});
