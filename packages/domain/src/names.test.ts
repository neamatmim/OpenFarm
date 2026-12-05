import { describe, expect, it } from "vitest";

import { looksLikeButIsNot } from "./names";

describe("a name that looks like one the farm has", () => {
  it("is a space, a dot or a letter from it", () => {
    expect(looksLikeButIsNot("করিমট্রেডার্স", "করিম ট্রেডার্স")).toBe(true);
    expect(looksLikeButIsNot("Md. Rahim", "Md Rahim")).toBe(true);
    expect(looksLikeButIsNot("Rahim Mia", "Rahim Miah")).toBe(true);
  });

  it("is not the name itself, however it is spaced or capitalised", () => {
    expect(looksLikeButIsNot("  rahim   mia ", "Rahim Mia")).toBe(false);
  });

  it("is not a short name a letter off, nor a name two letters off", () => {
    expect(looksLikeButIsNot("Ali", "Alim")).toBe(false);
    expect(looksLikeButIsNot("Rahim", "Karima")).toBe(false);
  });
});
