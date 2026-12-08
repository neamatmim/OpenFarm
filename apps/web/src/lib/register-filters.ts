import type { PaymentMethod } from "@OpenFarm/domain";
import { PAYMENT_METHODS } from "@OpenFarm/domain";

/** Which way the money went, as the register narrows to it. */
export type DirectionFilter = "" | "in" | "out";
/** Where an entry stands with the Owner, as the register narrows to it. */
export type StatusFilter = "" | "awaiting" | "approved";

/** How the money was paid, as the register narrows to it: any way, one way whichever account, or one Farm Account —
 *  the money book read against one statement. */
export type PaidThrough =
  | { kind: "any" }
  | { kind: "method"; method: PaymentMethod }
  | { kind: "account"; accountId: string };

/** Whose money the register reads (the Owner, 2026-12-08): the Farm's own, one Venture's, or every purse at once —
 *  each entry saying whose, and each Venture's totals apart from the Farm's. Only the Owner is offered a Venture's. */
export type Whose =
  | { kind: "farm" }
  | { kind: "all" }
  | { kind: "venture"; ventureId: string };

export interface Filters {
  /** Whose money; the Farm's own when not said — what a phone kept from before the choice was offered. */
  whose?: Whose;
  direction: DirectionFilter;
  /** The Category's id; "" for all of them. */
  category: string;
  status: StatusFilter;
  search: string;
  paidThrough: PaidThrough;
}

export const NO_FILTERS: Filters = {
  whose: { kind: "farm" },
  direction: "",
  category: "",
  status: "",
  search: "",
  paidThrough: { kind: "any" },
};

/** What a choice of how it was paid is written as in the list a person picks from: a way and an account never read as
 *  each other, whatever an account's id looks like. */
export const paidThroughValue = (one: PaidThrough): string => {
  switch (one.kind) {
    case "method": {
      return `method:${one.method}`;
    }
    case "account": {
      return `account:${one.accountId}`;
    }
    default: {
      return "";
    }
  }
};

/** The choice a value from that list stands for; anything it does not know is no choice at all. */
export const paidThroughOf = (value: string): PaidThrough => {
  if (value.startsWith("account:")) {
    return { kind: "account", accountId: value.slice("account:".length) };
  }
  const method = PAYMENT_METHODS.find((one) => value === `method:${one}`);
  return method ? { kind: "method", method } : { kind: "any" };
};

/** The filters as the farm is asked them, with nothing said of what is not narrowed: the register with none chosen is asked
 *  for as it always was, and read from what the phone kept of it. */
export const filtersAsked = (filters: Filters) => {
  const search = filters.search.trim();
  const { paidThrough, whose } = filters;
  return {
    ...(whose?.kind === "venture" ? { ventureId: whose.ventureId } : {}),
    ...(whose?.kind === "all" ? { allPurses: true } : {}),
    ...(filters.direction ? { direction: filters.direction } : {}),
    ...(filters.category ? { categoryId: filters.category } : {}),
    ...(filters.status ? { approval: filters.status } : {}),
    ...(paidThrough.kind === "method"
      ? { paymentMethod: paidThrough.method }
      : {}),
    ...(paidThrough.kind === "account"
      ? { farmAccountId: paidThrough.accountId }
      : {}),
    ...(search ? { search } : {}),
  };
};

/** Whether the register is narrowed to some of its purse's money: whose money it reads is not a narrowing. */
export const isNarrowed = (filters: Filters): boolean =>
  Object.keys(filtersAsked({ ...filters, whose: { kind: "farm" } })).length > 0;

/** What a choice of whose money is written as in the list a person picks from. */
export const whoseValue = (whose: Whose | undefined): string => {
  if (whose?.kind === "venture") {
    return `venture:${whose.ventureId}`;
  }
  return whose?.kind === "all" ? "all" : "";
};

/** The choice a value from that list stands for; anything it does not know is the Farm's own. */
export const whoseOf = (value: string): Whose => {
  if (value.startsWith("venture:")) {
    return { kind: "venture", ventureId: value.slice("venture:".length) };
  }
  return value === "all" ? { kind: "all" } : { kind: "farm" };
};
