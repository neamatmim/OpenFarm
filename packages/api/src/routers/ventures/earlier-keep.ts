import { farmDayOf } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { audited } from "../../audit";
import {
  earlierKeepOf,
  whetherAnyStood,
  writeEarlierKeep,
} from "../../earlier-keep-store";
import { farmDay, farmMonth } from "../../farm-clock";
import { lockTheFarm } from "../../farm-lock";
import { protectedProcedure } from "../../index";
import { OWNER_ONLY, requireOnly, requirePersonalSession } from "../../roles";
import { assertNotSettledUp, ours } from "../../venture-act";
import { money } from "./shared";

// The Venture router's part for its Earlier Keep: the months before the farm's books here, as the Owner's paper says them.

/** Enough months for any run written up at once. */
const MONTHS_AT_ONCE = 36;

export const earlierKeepProcedures = {
  earlierKeep: {
    /** Every month the Venture has run, with what was written of its keep before the app. */
    get: protectedProcedure
      .use(requireOnly("owner", OWNER_ONLY))
      .use(requirePersonalSession())
      .input(z.object({ ventureId: z.string() }))
      .handler(async ({ context, input }) => {
        const row = await ours(context, input.ventureId);
        const months = await earlierKeepOf(
          context.db,
          context.farm.id,
          row,
          farmDayOf(context.clock.now())
        );
        const anyStood = await whetherAnyStood(context.db, context.farm.id);
        return months.map((one) => ({
          ...one,
          /** Whether any of its animals stood here that month: where none did, there is nobody for its cost to fall on. */
          anyStood: anyStood(row.id, one.month),
        }));
      }),

    /**
     * Writes the months given, all of them in one write or none: what each cost, and the transfer that had already paid
     * the Farm for it. A month left unpaid is owed as any month is, and repaid by its Reimbursement.
     */
    save: protectedProcedure
      .use(requireOnly("owner", OWNER_ONLY))
      .use(requirePersonalSession())
      .input(
        z.object({
          ventureId: z.string(),
          months: z
            .array(
              z.object({
                month: farmMonth,
                feedMoney: money.multipleOf(0.01),
                medicineMoney: money.multipleOf(0.01),
                paid: z
                  .object({
                    movedOn: farmDay,
                    reference: z.string().trim().min(1).max(120),
                  })
                  .nullable(),
              })
            )
            .min(1)
            .max(MONTHS_AT_ONCE)
            .refine(
              (all) => new Set(all.map((one) => one.month)).size === all.length,
              { message: "Each month once" }
            ),
        })
      )
      .handler(async ({ context, input }) => {
        const now = context.clock.now();
        const farmId = context.farm.id;
        const row = await ours(context, input.ventureId);
        const asWritten = async (tx: Parameters<typeof earlierKeepOf>[0]) => ({
          earlierKeep: await earlierKeepOf(
            tx,
            farmId,
            row,
            farmDayOf(now)
          ).then((months) =>
            months
              .filter((one) => one.feedMoney + one.medicineMoney > 0)
              .map(({ month, feedMoney, medicineMoney, paid }) => ({
                month,
                feedMoney,
                medicineMoney,
                paid,
              }))
          ),
        });
        await audited(context).write(
          {
            entity: "venture",
            entityId: row.id,
            action: "update",
            before: asWritten,
            after: asWritten,
          },
          async (tx) => {
            await lockTheFarm(tx, farmId);
            await assertNotSettledUp(tx, farmId, row.id);
            const standing = await tx.query.venture.findFirst({
              where: { id: row.id, farmId },
              columns: { state: true },
            });
            if (
              standing?.state === "settled" ||
              standing?.state === "canceled"
            ) {
              throw new ORPCError("BAD_REQUEST", {
                message: "A Venture whose run is over pays for nothing more",
                data: { refusal: "venture_wrong_state" },
              });
            }
            await writeEarlierKeep(tx, {
              farmId,
              run: row,
              months: input.months,
              recordedBy: context.actor.id,
              now,
            });
          }
        );
        return { ventureId: row.id };
      }),
  },
};
