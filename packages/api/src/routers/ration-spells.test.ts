import { FakeClock, scratchDb } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// Which Ration a Pen was on, from which day to which: read, written up later, put right and taken out — and the Ration
// the Pen is on now, with the day it went on it, always the spell still open.

const suffix = `spells-${Date.now()}`;

const as = (role: "owner" | "manager" | "staff", day: string) =>
  createTestClient(appRouter, {
    as: role,
    clock: new FakeClock(`${day}T06:00:00.000Z`),
  });

const TODAY = "2049-03-20";
const rations: Record<"a" | "b" | "c", string> = { a: "", b: "", c: "" };
let shedId = "";
let feedItemId = "";

const pen = async (name: string) => {
  const { client } = await as("manager", "2049-03-01");
  const made = await client.sheds.pens.create({
    shedId,
    name: `${name} ${suffix}`,
  });
  return made.id;
};

const putOn = async (
  penId: string,
  rationId: string,
  day: string,
  fromDay?: string
) => {
  const { client } = await as("manager", day);
  return await client.feed.rations.assign({ penId, rationId, fromDay });
};

/** The history as the page reads it, oldest first: each Ration's letter, its first day and its last. */
const history = async (penId: string) => {
  const { client } = await as("manager", TODAY);
  const listed = await client.feed.rations.spells.list({ penId });
  const letter = (id: string) =>
    Object.entries(rations).find(([, one]) => one === id)?.[0];
  return listed
    .map((one) => [letter(one.rationId), one.fromDay, one.untilDay])
    .toReversed();
};

const spellOf = async (penId: string, rationId: string) => {
  const { client } = await as("manager", TODAY);
  const listed = await client.feed.rations.spells.list({ penId });
  const found = listed.find((one) => one.rationId === rationId);
  if (!found) {
    throw new Error("no such spell");
  }
  return found;
};

/** The Ration the Pen is on now and the day it went on it, as every other figure reads it. */
const onNow = async (penId: string) => {
  const row = await scratchDb().query.penRation.findFirst({
    where: { penId },
    columns: { rationId: true, assignedAt: true },
  });
  return row ? [row.rationId, row.assignedAt.toISOString()] : null;
};

const midnight = (day: string) =>
  new Date(`${day}T00:00:00.000+06:00`).toISOString();

beforeAll(async () => {
  const { client } = await as("manager", "2049-03-01");
  const shed = await client.sheds.create({ name: suffix });
  shedId = shed.id;
  const straw = await client.feed.items.create({
    name: { bn: `খড় ${suffix}` },
  });
  feedItemId = straw.id;
  for (const key of ["a", "b", "c"] as const) {
    // oxlint-disable-next-line no-await-in-loop -- three Rations, one after another
    const made = await client.feed.rations.save({
      name: { bn: `রেশন ${key} ${suffix}` },
      items: [{ feedItemId, kgPerAnimalPerDay: 3 }],
    });
    rations[key] = made.rationId;
  }
});

describe("a Pen put on a Ration", () => {
  it("ends the one before, from today or from a day past", async () => {
    const penId = await pen("বদল");
    await putOn(penId, rations.a, "2049-03-01");
    await putOn(penId, rations.b, "2049-03-10");
    // Changed on the 16th and written up on the 20th.
    await putOn(penId, rations.c, TODAY, "2049-03-16");

    expect(await history(penId)).toEqual([
      ["a", "2049-03-01", "2049-03-10"],
      ["b", "2049-03-10", "2049-03-15"],
      ["c", "2049-03-16", null],
    ]);
    expect(await onNow(penId)).toEqual([rations.c, midnight("2049-03-16")]);
  });

  it("is refused from a day before it went on the one it is on, and a day to come", async () => {
    const penId = await pen("আগে");
    await putOn(penId, rations.a, "2049-03-10");
    await expect(
      putOn(penId, rations.b, TODAY, "2049-03-05")
    ).rejects.toMatchObject({ data: { refusal: "pen_put_on_ration_since" } });
    await expect(
      putOn(penId, rations.b, TODAY, "2049-03-25")
    ).rejects.toMatchObject({ data: { refusal: "ration_spell_not_yet" } });
    expect(await history(penId)).toEqual([["a", "2049-03-10", null]]);
  });
});

describe("a Pen's Ration history put right", () => {
  it("takes a Ration from before anybody wrote it down, and leaves the Pen on the one it is on", async () => {
    const penId = await pen("পুরোনো");
    await putOn(penId, rations.b, "2049-03-10");
    const before = await onNow(penId);
    const { client } = await as("manager", TODAY);
    await client.feed.rations.spells.add({
      penId,
      rationId: rations.a,
      fromDay: "2048-12-01",
    });
    expect(await history(penId)).toEqual([
      // To the moment the next began.
      ["a", "2048-12-01", "2049-03-10"],
      ["b", "2049-03-10", null],
    ]);
    expect(await onNow(penId)).toEqual(before);

    await expect(
      client.feed.rations.spells.add({
        penId,
        rationId: rations.c,
        fromDay: "2049-01-01",
        untilDay: "2049-01-05",
      })
    ).rejects.toMatchObject({ data: { refusal: "pen_on_another_ration" } });
  });

  it("moves the day a Ration began, the one before with it, and what its gains are counted from", async () => {
    const penId = await pen("তারিখ");
    await putOn(penId, rations.a, "2049-03-01");
    await putOn(penId, rations.b, "2049-03-10");
    const spell = await spellOf(penId, rations.b);
    const { client } = await as("owner", TODAY);
    await client.feed.rations.spells.correct({
      id: spell.id,
      reason: "তিন দিন আগে বদলেছিল",
      changes: { fromDay: { from: "2049-03-10", to: "2049-03-07" } },
    });
    expect(await history(penId)).toEqual([
      ["a", "2049-03-01", "2049-03-06"],
      ["b", "2049-03-07", null],
    ]);
    expect(await onNow(penId)).toEqual([rations.b, midnight("2049-03-07")]);

    // And it is in the trail, with why.
    const trail = await client.audit.list({
      entity: "pen",
      entityId: penId,
    } as never);
    expect(JSON.stringify(trail)).toContain("তিন দিন আগে বদলেছিল");
  });

  it("is refused where it was put right since the page was drawn", async () => {
    const penId = await pen("দুজন");
    await putOn(penId, rations.a, "2049-03-01");
    const spell = await spellOf(penId, rations.a);
    const { client } = await as("manager", TODAY);
    await expect(
      client.feed.rations.spells.correct({
        id: spell.id,
        reason: "ভুল",
        changes: { fromDay: { from: "2049-02-20", to: "2049-02-21" } },
      })
    ).rejects.toMatchObject({ data: { refusal: "changed_since" } });
  });

  it("puts the Pen back on the one before when the one it is on never was", async () => {
    const penId = await pen("ভুল");
    await putOn(penId, rations.a, "2049-03-01");
    const was = await onNow(penId);
    await putOn(penId, rations.b, "2049-03-10");
    const spell = await spellOf(penId, rations.b);
    const { client } = await as("manager", TODAY);
    await client.feed.rations.spells.remove({
      id: spell.id,
      reason: "ভুল পেনে দেওয়া",
    });
    expect(await history(penId)).toEqual([["a", "2049-03-01", null]]);
    expect(await onNow(penId)).toEqual(was);
  });

  it("leaves a Pen on no Ration once its last is ended, and on it again when the end is taken away", async () => {
    const penId = await pen("খালি");
    await putOn(penId, rations.a, "2049-03-01");
    const spell = await spellOf(penId, rations.a);
    const { client } = await as("manager", TODAY);
    const ends = (from: string | null, to: string | null) =>
      client.feed.rations.spells.correct({
        id: spell.id,
        reason: "পেন খালি",
        changes: { untilDay: { from, to } },
      });
    await ends(null, "2049-03-12");
    expect(await history(penId)).toEqual([["a", "2049-03-01", "2049-03-12"]]);
    expect(await onNow(penId)).toBeNull();
    await ends("2049-03-12", null);
    expect(await onNow(penId)).toMatchObject([rations.a, expect.any(String)]);
  });

  it("never puts a Pen back on a Ration retired since", async () => {
    const penId = await pen("বাদ");
    const { client } = await as("manager", "2049-03-01");
    const old = await client.feed.rations.save({
      name: { bn: `পুরোনো রেশন ${suffix}` },
      items: [{ feedItemId, kgPerAnimalPerDay: 2 }],
    });
    await putOn(penId, old.rationId, "2049-03-01");
    await putOn(penId, rations.b, "2049-03-10");
    await client.feed.rations.retire({ id: old.rationId });
    const spell = await spellOf(penId, rations.b);
    const { client: later } = await as("manager", TODAY);
    await expect(
      later.feed.rations.spells.remove({ id: spell.id, reason: "ভুল" })
    ).rejects.toMatchObject({ data: { refusal: "ration_retired" } });
  });

  it("is the Owner's and the Manager's", async () => {
    const penId = await pen("কর্মী");
    const { client } = await as("staff", TODAY);
    await expect(
      client.feed.rations.spells.list({ penId })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      client.feed.rations.spells.add({
        penId,
        rationId: rations.a,
        fromDay: "2049-03-01",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
