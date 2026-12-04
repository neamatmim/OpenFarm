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

export interface Filters {
  direction: DirectionFilter;
  /** The Category's id; "" for all of them. */
  category: string;
  status: StatusFilter;
  search: string;
  paidThrough: PaidThrough;
}

export const NO_FILTERS: Filters = {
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
  const { paidThrough } = filters;
  return {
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

/** Whether the register is narrowed to anything at all. */
export const isNarrowed = (filters: Filters): boolean =>
  Object.keys(filtersAsked(filters)).length > 0;
