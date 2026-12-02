import { describe, expect, it } from "vitest";

import { phoneKey, samePhone } from "./phone-key";

describe("a phone number, however it was typed", () => {
  it("is one number with the country's code, dashes, spaces or Bangla digits", () => {
    expect(samePhone("+880 1711-000000", "01711000000")).toBe(true);
    expect(samePhone("০১৭১১ ০০০০০০", "01711-000000")).toBe(true);
    expect(samePhone("8801711000000", "01711000000")).toBe(true);
  });

  it("is two numbers when any digit differs", () => {
    expect(samePhone("01711000000", "01711000001")).toBe(false);
  });

  it("says whose it is only from enough digits", () => {
    expect(phoneKey("12345")).toBeNull();
    expect(phoneKey("")).toBeNull();
    expect(phoneKey(null)).toBeNull();
    expect(samePhone("12345", "12345")).toBe(false);
    expect(phoneKey("01711-000000")).toBe("1711000000");
  });
});
