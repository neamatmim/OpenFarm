import { describe, expect, it } from "vitest";

import { keptUntilDay } from "./retention";

describe("how long what they signed is kept", () => {
  it("is twelve years from the last day anything happened under it", () => {
    expect(keptUntilDay("2026-12-05")).toBe("2038-12-05");
    expect(keptUntilDay("2028-02-29")).toBe("2040-02-29");
  });
});
