import type { InfiniteData } from "@tanstack/react-query";
import { useState } from "react";

import type { OlderRows } from "@/components/data-table";

// A history the farm sends a part at a time, newest first (`older-rows.ts` on the farm's side). The screen reads the newest part
// as it always did; the older ones are asked for only when somebody pages past it, each after the last row read.

/** The last row of a part, as the next part is asked for after it. */
export interface Before {
  at: Date;
  id: string;
}

/** Where the part after these rows begins: after the last of them, where the farm said it has more. */
export const beforeOf = <Row extends { id: string }>(
  rows: readonly Row[],
  atOf: (row: Row) => Date | string,
  more: boolean
): Before | undefined => {
  const last = rows.at(-1);
  return more && last ? { at: new Date(atOf(last)), id: last.id } : undefined;
};

/** The same, for a part that says nothing of more: a full part may have more after it. */
export const afterAFull =
  <Row extends { id: string }>(
    size: number,
    atOf: (row: Row) => Date | string
  ) =>
  (part: readonly Row[]): Before | undefined =>
    beforeOf(part, atOf, part.length >= size);

/** Where no older part is asked for yet. */
export const NOT_YET: Before = { at: new Date(0), id: "-" };

/**
 * Whether older parts have been asked for under this reading of the list — its filter, its period — which a new reading
 * forgets, starting again from the newest part.
 */
export const useOlderAsked = (reading: unknown) => {
  const key = JSON.stringify(reading);
  const [askedUnder, setAskedUnder] = useState<string | null>(null);
  return { asked: askedUnder === key, ask: () => setAskedUnder(key) };
};

/** The older parts read so far, and what a table needs to ask for the next: none until the newest part ends full. */
export const olderParts = <Part, Row>(
  read: {
    data?: InfiniteData<Part> | undefined;
    hasNextPage: boolean;
    isFetching: boolean;
    fetchNextPage: () => Promise<unknown>;
  },
  {
    asked,
    ask,
    start,
    rowsOf,
  }: {
    asked: boolean;
    ask: () => void;
    start: Before | undefined;
    rowsOf: (part: Part) => readonly Row[];
  }
): { rows: Row[]; older: OlderRows } => ({
  rows: asked ? (read.data?.pages.flatMap(rowsOf) ?? []) : [],
  older: {
    has: asked ? read.hasNextPage || read.isFetching : start !== undefined,
    loading: asked && read.isFetching,
    onMore: () => {
      if (!asked) {
        ask();
      } else if (!read.isFetching) {
        void read.fetchNextPage();
      }
    },
  },
});
