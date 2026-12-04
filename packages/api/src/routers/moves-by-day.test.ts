import { FakeClock, scratchDb, theFarm } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { A_DEATH_PHOTO } from "../test/death-photo";
import { appRouter } from "./index";

// An animal walked, or let out of Quarantine, on a day past and written up later: a bull bought months before he was in
// the app stands in his Pen history where he really stood.

const suffix = `moved-on-${Date.now()}`;
const NOW = "2051-06-10T06:00:00.000Z";

const as = (role: "owner" | "manager" | "staff" | "vet") =>
  createTestClient(appRouter, { as: role, clock: new FakeClock(NOW) });

const pens = { quarantine: "", first: "", second: "" };

beforeAll(async () => {
  const { client } = await as("manager");
  const shed = await client.sheds.create({ name: suffix });
  const pen = async (name: string, quarantine = false) => {
    const made = await client.sheds.pens.create({
      shedId: shed.id,
      name: `${name} ${suffix}`,
      quarantine,
    });
    return made.id;
  };
  pens.quarantine = await pen("কোয়ারেন্টিন", true);
  pens.first = await pen("প্রথম");
  pens.second = await pen("দ্বিতীয়");
});

/** A bull who came off the lorry on the 10th of January, written up in June. */
const bull = async () => {
  const { client } = await as("manager");
  const taken = await client.intakes.record({
    penId: pens.quarantine,
    sex: "male",
    seller: { name: `ব্যাপারী ${suffix}` },
    purchasePriceMoney: 60_000,
    weightKg: 200,
    estimatedAgeMonths: 20,
    arrivedAt: new Date("2051-01-10T08:00:00.000Z"),
    targetWindowStart: "2051-09-01",
    targetWindowEnd: "2051-09-05",
  });
  return taken.tagNumber;
};

const release = async (tagNumber: string, on: string) => {
  const { client } = await as("manager");
  return await client.animals.setState({ tagNumber, state: "fattening", on });
};

const walk = async (tagNumber: string, toPenId: string, movedOn?: string) => {
  const { client } = await as("manager");
  return await client.animals.move({ tagNumber, toPenId, movedOn });
};

/** Her Pen history, oldest first: each Pen she went to and the farm day she went. */
const history = async (tagNumber: string) => {
  const { client } = await as("manager");
  const her = await client.animals.get({ tagNumber });
  return her.moves
    .map((one) => [
      one.toPenId,
      new Date(new Date(one.movedAt).getTime() + 6 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10),
    ])
    .toReversed();
};

describe("a Move written up by its day", () => {
  it("stands where she really stood, let out of Quarantine on its own day", async () => {
    const tag = await bull();
    await release(tag, "2051-02-09");
    await walk(tag, pens.first, "2051-02-09");
    await walk(tag, pens.second, "2051-04-01");
    expect(await history(tag)).toEqual([
      [pens.quarantine, "2051-01-10"],
      [pens.first, "2051-02-09"],
      [pens.second, "2051-04-01"],
    ]);
    const her = await scratchDb().query.animal.findFirst({
      where: { tagNumber: tag, farmId: theFarm().id },
      columns: { state: true, stateChangedAt: true },
    });
    expect(her).toEqual({
      state: "fattening",
      stateChangedAt: new Date("2051-02-08T18:00:00.000Z"),
    });
  });

  it("is made the day she came as well as after it, and never before", async () => {
    const tag = await bull();
    await release(tag, "2051-01-10");
    await walk(tag, pens.first, "2051-01-10");
    expect(await history(tag)).toEqual([
      [pens.quarantine, "2051-01-10"],
      [pens.first, "2051-01-10"],
    ]);
    const other = await bull();
    await expect(release(other, "2051-01-09")).rejects.toMatchObject({
      data: { refusal: "state_since_then" },
    });
    await release(other, "2051-02-09");
    await expect(walk(other, pens.first, "2051-01-09")).rejects.toMatchObject({
      data: { refusal: "before_she_was_here" },
    });
  });

  it("is refused before a later Move, and on a day still to come", async () => {
    const tag = await bull();
    await release(tag, "2051-02-09");
    await walk(tag, pens.first, "2051-04-01");
    await expect(walk(tag, pens.second, "2051-03-01")).rejects.toMatchObject({
      data: { refusal: "before_she_was_here" },
    });
    await expect(walk(tag, pens.second, "2051-06-11")).rejects.toMatchObject({
      data: { refusal: "moved_in_the_future" },
    });
  });

  it("is let out of Quarantine on a day gone by by the Owner and the Manager alone", async () => {
    const tag = await bull();
    const vet = await as("vet");
    await expect(
      vet.client.animals.setState({
        tagNumber: tag,
        state: "fattening",
        on: "2051-02-09",
      })
    ).rejects.toMatchObject({ data: { refusal: "manager_only" } });
  });

  it("has its day said by the Owner and the Manager alone", async () => {
    const tag = await bull();
    const { client } = await as("staff");
    await expect(
      client.animals.move({
        tagNumber: tag,
        toPenId: pens.quarantine,
        movedOn: "2051-02-09",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("the day of a Move put right", () => {
  const putRight = async (id: string, from: string, to: string) => {
    const { client } = await as("owner");
    return await client.animals.correctMove({
      id,
      reason: "আগে সরানো হয়েছিল",
      changes: { movedOn: { from, to } },
    });
  };

  it("moves it between the ones beside it, and nowhere else", async () => {
    const tag = await bull();
    await release(tag, "2051-02-09");
    await walk(tag, pens.first);
    const { client } = await as("owner");
    const her = await client.animals.get({ tagNumber: tag });
    const [walked, came] = her.moves;
    const id = walked?.id ?? "";
    await putRight(id, "2051-06-10", "2051-02-09");
    expect(await history(tag)).toEqual([
      [pens.quarantine, "2051-01-10"],
      [pens.first, "2051-02-09"],
    ]);
    await expect(
      putRight(id, "2051-02-09", "2051-01-05")
    ).rejects.toMatchObject({ data: { refusal: "move_out_of_order" } });
    await expect(
      putRight(id, "2051-06-10", "2051-03-01")
    ).rejects.toMatchObject({ data: { refusal: "changed_since" } });
    // Gone, he was walked nowhere after it; on the day itself, just before.
    await client.animals.recordMortality({
      tagNumber: tag,
      kind: "died",
      cause: "ফুড পয়জনিং",
      disposal: "buried",
      happenedAt: new Date("2051-03-10T04:00:00.000Z"),
      photo: A_DEATH_PHOTO,
    });
    await expect(
      putRight(id, "2051-02-09", "2051-03-20")
    ).rejects.toMatchObject({ data: { refusal: "moved_after_she_left" } });
    await putRight(id, "2051-02-09", "2051-03-10");
    expect(await history(tag)).toEqual([
      [pens.quarantine, "2051-01-10"],
      [pens.first, "2051-03-10"],
    ]);
    await putRight(id, "2051-03-10", "2051-02-09");
    // How she came is her Intake's to say.
    await expect(
      putRight(came?.id ?? "", "2051-01-10", "2051-01-05")
    ).rejects.toMatchObject({ data: { refusal: "move_day_is_fixed" } });
  });
});
