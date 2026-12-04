import { cropsOver, tagNumberAsWritten } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { costsBySide, economicsOfAnimal, farmCosts } from "../cost-store";
import { cropsGaveIn } from "../crop-month-store";
import { protectedProcedure } from "../index";
import { overheadMoneyIn, overheadsOf } from "../overhead-store";
import { periodInput, periodOf } from "../period";
import { requireRole } from "../roles";
import { shortfallIn } from "../stock-store";

export const costsRouter = {
  /**
   * What one animal has cost and earned over her whole time on the farm: the feed charged to her, her
   * doses, what she was bought and sold for and the margin between, and what a liter of hers cost.
   *
   * The Owner's and the Manager's (roles matrix: finance reports — R). Barn Staff and the Vet see none of
   * it: it is money.
   */
  forAnimal: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(z.object({ tagNumber: z.string().trim().min(1).max(32) }))
    .handler(async ({ context, input }) => {
      const tagNumber = tagNumberAsWritten(input.tagNumber);
      const costs = await farmCosts(context.db, context.farm.id);
      const animal = costs.animals.find((one) => one.tagNumber === tagNumber);
      if (!animal) {
        throw new ORPCError("NOT_FOUND", {
          message: `No animal with tag ${input.tagNumber}`,
        });
      }
      return { side: animal.side, ...economicsOfAnimal(costs, animal) };
    }),

  /**
   * A period added up by Side: which side of the farm makes money. The Owner's and the Manager's.
   *
   * Beside it, apart from it, what running the place cost in the period — the Overhead — and what that came to a head
   * a day. No Side's figure carries it. And apart from both, what the Crops gave and what was spent on them (ADR 0045).
   */
  bySide: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(z.object(periodInput))
    .handler(async ({ context, input }) => {
      const range = periodOf(input);
      const costs = await farmCosts(context.db, context.farm.id);
      const [place, cropsGave, storeShortfall] = await Promise.all([
        overheadMoneyIn(context.db, context.farm.id, range),
        cropsGaveIn(context.db, context.farm.id, range),
        // What the counts found missing: feed bought and never eaten, so in no Side's costs and in no Overhead.
        shortfallIn(context.db, context.farm.id, {
          from: range.from,
          to: range.until,
        }),
      ]);
      return {
        ...costsBySide(costs, range),
        overheads: overheadsOf(
          place.overheads,
          costs.history,
          range,
          context.clock.now()
        ),
        crops: cropsOver(
          cropsGave,
          place.onCrops.map((one) => one.amount)
        ),
        storeShortfall,
      };
    }),
};
