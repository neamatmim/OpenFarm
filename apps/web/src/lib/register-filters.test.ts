import { describe, expect, it } from "vitest";

import type { PaidThrough } from "./register-filters";
import {
  NO_FILTERS,
  filtersAsked,
  isNarrowed,
  whoseOf,
  whoseValue,
  paidThroughOf,
  paidThroughValue,
} from "./register-filters";

const through = (paidThrough: PaidThrough) => ({ ...NO_FILTERS, paidThrough });

describe("the money book read against one statement", () => {
  it("asks the farm for what went through the account chosen, or one way whichever account", () => {
    expect(
      filtersAsked(through({ kind: "account", accountId: "acc-bkash" }))
    ).toEqual({
      farmAccountId: "acc-bkash",
    });
    expect(filtersAsked(through({ kind: "method", method: "cash" }))).toEqual({
      paymentMethod: "cash",
    });
  });

  it("asks for nothing where nothing is chosen, spaces typed into the search among them", () => {
    expect(filtersAsked({ ...NO_FILTERS, search: "  " })).toEqual({});
    expect(isNarrowed({ ...NO_FILTERS, search: "  " })).toBe(false);
  });

  it("asks for each thing chosen together", () => {
    const filters = {
      ...NO_FILTERS,
      direction: "out" as const,
      category: "cat-feed",
      status: "awaiting" as const,
      search: " মতিন ",
    };
    expect(filtersAsked(filters)).toEqual({
      direction: "out",
      categoryId: "cat-feed",
      approval: "awaiting",
      search: "মতিন",
    });
    expect(isNarrowed(filters)).toBe(true);
  });

  it("keeps a way and an account apart, whatever an account's id looks like", () => {
    const account: PaidThrough = { kind: "account", accountId: "cash" };
    expect(paidThroughOf(paidThroughValue(account))).toEqual(account);
    const method: PaidThrough = { kind: "method", method: "bank" };
    expect(paidThroughOf(paidThroughValue(method))).toEqual(method);
    expect(paidThroughOf("")).toEqual({ kind: "any" });
    expect(paidThroughOf("method:cheque")).toEqual({ kind: "any" });
  });

  it("asks for one Venture's money or every purse, and is not narrowed by whose money it reads", () => {
    const venture = { ...NO_FILTERS, whose: whoseOf("venture:v-1") };
    expect(filtersAsked(venture)).toEqual({ ventureId: "v-1" });
    expect(filtersAsked({ ...NO_FILTERS, whose: whoseOf("all") })).toEqual({
      allPurses: true,
    });
    expect(filtersAsked(NO_FILTERS)).toEqual({});
    expect(isNarrowed(venture)).toBe(false);
    expect(
      ["", "all", "venture:v-1"].map((one) => whoseValue(whoseOf(one)))
    ).toEqual(["", "all", "venture:v-1"]);
    expect(whoseOf("anything else")).toEqual({ kind: "farm" });
  });
});
