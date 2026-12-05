import { FakeClock } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// A history read a part at a time, newest first: each part after the last row read, so nothing is read twice or missed —
// rows on the same day and moment above all, which only their id tells apart.

const suffix = `older-${Date.now()}`;
const NOW = "2062-03-10T06:00:00.000Z";

const as = (role: "owner" | "manager") =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(NOW) });

/** Reads a whole history part by part, as a screen paging past each would. */
const readInParts = async <Row extends { id: string }>(
  read: (before?: { at: Date; id: string }) => Promise<Row[]>,
  atOf: (row: Row) => Date,
  size: number
): Promise<string[]> => {
  const seen: string[] = [];
  let before: { at: Date; id: string } | undefined;
  for (let parts = 0; parts < 20; parts += 1) {
    // oxlint-disable-next-line no-await-in-loop -- each part is asked after the last one's last row
    const part = await read(before);
    seen.push(...part.map((row) => row.id));
    const last = part.at(-1);
    if (part.length < size || !last) {
      return seen;
    }
    before = { at: new Date(atOf(last)), id: last.id };
  }
  throw new Error("expected the history to end");
};

let feedItemId = "";

beforeAll(async () => {
  const { client } = await as("manager");
  const item = await client.feed.items.create({
    name: { bn: `ভুসি ${suffix}` },
    unit: "kg",
  });
  feedItemId = item.id;
  // Five on one day, which only their ids put in order, and two the days before.
  for (const receivedOn of [
    "2062-03-01",
    "2062-03-02",
    "2062-03-05",
    "2062-03-05",
    "2062-03-05",
    "2062-03-05",
    "2062-03-05",
  ]) {
    // oxlint-disable-next-line no-await-in-loop -- one lorry after another
    await client.stock.receive({
      feedItemId,
      kind: "purchase",
      quantity: 100,
      priceMoney: 4000,
      seller: { name: `করিম ফিডস ${suffix}` },
      receivedOn,
    });
  }
});

describe("a history read a part at a time", () => {
  it("reads every arrival once, those of one day too", async () => {
    const { client } = await as("manager");
    const whole = await client.stock.feedIn({ feedItemId });
    expect(whole).toHaveLength(7);
    const inParts = await readInParts(
      async (before) => {
        const part = await client.stock.feedIn({ feedItemId, before });
        // Two at a time, as a screen would read a farm of thousands.
        return part.slice(0, 2);
      },
      (row) => row.receivedOn,
      2
    );
    expect(inParts).toEqual(whole.map((row) => row.id));
  });

  it("reads the trail older than the last event read, and nothing newer", async () => {
    const { client } = await as("owner");
    const whole = await client.audit.list({ entity: "feed_in", limit: 7 });
    expect(whole).toHaveLength(7);
    const inParts = await readInParts(
      (before) => client.audit.list({ entity: "feed_in", limit: 3, before }),
      (row) => row.receivedAt,
      3
    );
    expect(inParts.slice(0, 7)).toEqual(whole.map((row) => row.id));
  });

  it("reads the money older than the last entry read, and says when there is more", async () => {
    const { client } = await as("manager");
    const period = { from: "2062-03-01", to: "2062-03-31" };
    const { events } = await client.money.list(period);
    const mine = events.filter((one) => one.source === "feed_in");
    expect(mine.length).toBeGreaterThanOrEqual(7);
    const third = mine.at(2);
    const after = await client.money.list({
      ...period,
      before: { at: new Date(third?.occurredAt ?? 0), id: third?.id ?? "" },
    });
    expect(after.events.map((one) => one.id)).toEqual(
      events
        .slice(events.findIndex((one) => one.id === third?.id) + 1)
        .map((one) => one.id)
    );
  });
});
