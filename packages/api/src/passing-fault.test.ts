import { sql } from "@OpenFarm/db/operators";
import { scratchDb } from "@OpenFarm/test-harness";
import { ORPCError } from "@orpc/server";
import { describe, expect, it } from "vitest";

import { lateEntry } from "./late";
import { isPassingFault } from "./passing-fault";

/** What the database itself throws, wrapped as the query builder wraps it. */
const raised = async (state: string): Promise<unknown> => {
  try {
    await scratchDb().execute(
      sql.raw(
        `do $$ begin raise exception 'made to fail' using errcode = '${state}'; end $$`
      )
    );
  } catch (error) {
    return error;
  }
  throw new Error(`expected ${state} to be raised`);
};

describe("a fault that passes", () => {
  it.each(["40P01", "40001", "55P03", "57014", "08006", "53300"])(
    "is %s, as the database throws it",
    async (state) => {
      expect(isPassingFault(await raised(state))).toBe(true);
    }
  );

  it("is a pool with no connection to give, and a socket nobody answered", () => {
    expect(
      isPassingFault(new Error("timeout exceeded when trying to connect"))
    ).toBe(true);
    const refused = Object.assign(new Error("connect"), {
      code: "ECONNREFUSED",
    });
    expect(isPassingFault(new Error("query", { cause: refused }))).toBe(true);
  });

  it("is never the farm's own refusal, a row the database will not hold, or a mistake in the code", async () => {
    expect(isPassingFault(new ORPCError("FORBIDDEN"))).toBe(false);
    expect(isPassingFault(lateEntry("She has left"))).toBe(false);
    expect(isPassingFault(await raised("23505"))).toBe(false);
    expect(isPassingFault(new TypeError("undefined is not a function"))).toBe(
      false
    );
    expect(isPassingFault(null)).toBe(false);
  });
});
