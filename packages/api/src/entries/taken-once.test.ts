import { scratchDb, theFarm } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { appRouter } from "../routers/index";
import { createTestClient } from "../test/client";

// A phone on one bar sends a sighting, waits ten seconds for an answer, keeps it in its Outbox and goes on. The first is still
// on its way: both reach the farm, in either order or together, and it is one fact.

const asOwner = () => createTestClient(appRouter, { as: "owner" });
let owner: Awaited<ReturnType<typeof asOwner>>["client"];
let tagNumber: string;
let pens: string[];
let seq = 0;

beforeAll(async () => {
  ({ client: owner } = await asOwner());
  const shed = await owner.sheds.create({ name: "গোয়াল" });
  const one = await owner.sheds.pens.create({ shedId: shed.id, name: "এক" });
  const two = await owner.sheds.pens.create({ shedId: shed.id, name: "দুই" });
  pens = [one.id, two.id];
  ({ tagNumber } = await owner.animals.register({
    sex: "female",
    side: "dairy",
    state: "heifer",
    penId: one.id,
    source: "born",
    aliases: [],
  }));
});

type Kept =
  | { kind: "observation"; tagNumber: string; saw: string }
  | { kind: "animal_move"; tagNumber: string; toPenId: string };

const fromTheOutbox = async (id: string, kept: Kept) => {
  seq += 1;
  const { results } = await owner.sync.batch({
    key: `batch-${id}-${seq}`,
    entries: [{ id, seq, recordedAt: new Date(), ...kept }],
  });
  return results[0]?.outcome;
};

const sightings = async (saw: string) => {
  const rows = await scratchDb().query.observation.findMany({
    where: { farmId: theFarm().id, saw, animal: { tagNumber } },
    columns: { id: true },
  });
  return rows.map((row) => row.id);
};

describe("a sighting sent at once and kept as well", () => {
  it("is one sighting when what was sent came first", async () => {
    const id = crypto.randomUUID();
    await owner.observations.record({ tagNumber, saw: "lame", entryId: id });
    const outcome = await fromTheOutbox(id, {
      kind: "observation",
      tagNumber,
      saw: "lame",
    });
    expect(outcome).toBe("applied");
    expect(await sightings("lame")).toEqual([id]);
  });

  it("is one sighting when the Outbox came first, or both came together", async () => {
    const late = crypto.randomUUID();
    await fromTheOutbox(late, { kind: "observation", tagNumber, saw: "cough" });
    expect(
      await owner.observations.record({
        tagNumber,
        saw: "cough",
        entryId: late,
      })
    ).toEqual({ id: late });
    expect(await sightings("cough")).toEqual([late]);

    const together = crypto.randomUUID();
    const [outcome] = await Promise.all([
      fromTheOutbox(together, {
        kind: "observation",
        tagNumber,
        saw: "off_feed",
      }),
      owner.observations.record({
        tagNumber,
        saw: "off_feed",
        entryId: together,
      }),
    ]);
    expect(outcome).toBe("applied");
    expect(await sightings("off_feed")).toEqual([together]);
  });
});

describe("a Move sent at once and kept as well", () => {
  it("is not handed back as refused for having been made", async () => {
    const id = crypto.randomUUID();
    const toPenId = pens[1] ?? "";
    await owner.animals.move({ tagNumber, toPenId, entryId: id });
    expect(
      await fromTheOutbox(id, { kind: "animal_move", tagNumber, toPenId })
    ).toBe("applied");
    const moves = await scratchDb().query.animalMove.findMany({
      where: { toPenId },
    });
    expect(moves).toHaveLength(1);
  });

  it("leaves its id free when it was refused, for the same Move put right", async () => {
    const id = crypto.randomUUID();
    const here = pens[1] ?? "";
    const back = pens[0] ?? "";
    await expect(
      owner.animals.move({ tagNumber, toPenId: here, entryId: id })
    ).rejects.toMatchObject({ data: { refusal: "already_in_that_pen" } });
    expect(
      await fromTheOutbox(id, { kind: "animal_move", tagNumber, toPenId: back })
    ).toBe("applied");
  });
});
