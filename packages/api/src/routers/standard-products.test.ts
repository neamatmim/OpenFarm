import { STANDARD_FARM_PRODUCTS } from "@OpenFarm/domain";
import { scratchDb } from "@OpenFarm/test-harness";
import { describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

describe("the standard Farm Products", () => {
  it("are offered until the farm has them, and a name it already uses stays the farm's", async () => {
    const { client: manager } = await createTestClient(appRouter, {
      as: "manager",
    });
    const { manure, wormCompost, dungCakes } = STANDARD_FARM_PRODUCTS;
    // Sold by the sack here, whatever the standard says.
    await manager.farmProducts.create({ nameBn: manure.bn, unit: "sack" });

    const offered = await manager.farmProducts.standardMissing();
    expect(offered.map((one) => one.bn)).toEqual([
      wormCompost.bn,
      dungCakes.bn,
    ]);

    const added = await manager.farmProducts.addStandard({
      keys: ["manure", "wormCompost"],
    });
    expect(added.added).toEqual([wormCompost.bn]);
    const listed = await manager.farmProducts.list();
    expect(
      listed.filter((one) => one.nameBn === manure.bn).map((one) => one.unit)
    ).toEqual(["sack"]);
    const compost = listed.find((one) => one.nameBn === wormCompost.bn);
    const trail = await scratchDb().query.auditEvent.findMany({
      where: { entity: "farm_product", entityId: compost?.id ?? "" },
      columns: { action: true },
    });
    expect(trail).toEqual([{ action: "create" }]);
  });

  it("are the Owner's and the Manager's to add", async () => {
    const { client: staff } = await createTestClient(appRouter, {
      as: "staff",
    });
    await expect(
      staff.farmProducts.addStandard({ keys: ["dungCakes"] })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
