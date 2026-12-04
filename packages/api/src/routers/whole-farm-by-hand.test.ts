import { standardPlaybook } from "@OpenFarm/domain";
import { FakeClock } from "@OpenFarm/test-harness";
import { describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

const AT = "2081-05-06T03:00:00.000Z";

// A farm with no Pen yet: its first counts are made the day it starts.
describe("work about the whole farm, raised by hand", () => {
  it("asks for no Pen, and is raised once a day however it is asked", async () => {
    const { client: owner } = await createTestClient(appRouter, {
      as: "owner",
      clock: new FakeClock(AT),
    });
    const { definitionId } = await owner.sops.create({
      content: standardPlaybook().cashCount,
    });
    const first = await owner.work.raiseNow({ definitionId });
    const shed = await owner.sheds.create({ name: "গোয়াল" });
    const { id: penId } = await owner.sheds.pens.create({
      shedId: shed.id,
      name: "এক",
    });
    const again = await owner.work.raiseNow({ definitionId, penIds: [penId] });

    expect([first.raised, again.raised]).toEqual([1, 0]);
    const today = await owner.work.today();
    const raised = today.filter((one) => one.definitionId === definitionId);
    expect(raised.map((one) => one.penId)).toEqual([null]);
  });

  it("still asks for a Pen for work that stands in one", async () => {
    const { client: owner } = await createTestClient(appRouter, {
      as: "owner",
      clock: new FakeClock(AT),
    });
    const { definitionId } = await owner.sops.create({
      content: standardPlaybook().headCount,
    });
    await expect(owner.work.raiseNow({ definitionId })).rejects.toMatchObject({
      data: { refusal: "choose_a_pen" },
    });
  });
});
