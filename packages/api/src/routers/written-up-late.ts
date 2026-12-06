import { farmDayOf, startOfFarmDay } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { stepCompletionInput } from "../entries/step-completion";
import { farmDay } from "../farm-clock";
import { protectedProcedure } from "../index";
import { requireRole } from "../roles";
import {
  LATE_DAYS_AT_ONCE,
  lateWorkOf,
  writeUpLate,
} from "../written-up-late-store";

const DAY_MS = 24 * 60 * 60 * 1000;

/** One Step's answer from the paper: what a phone would have sent, but never a photo, a count or a renewal. */
const lateAnswer = stepCompletionInput.omit({
  instanceId: true,
  photoSlots: true,
  counts: true,
  medicineCounts: true,
  renewal: true,
});

/** Why one piece of work was not written, as the screen says it beside its day. */
const refusalOf = (error: ORPCError<string, unknown>) => {
  const data = (error.data ?? {}) as Record<string, unknown>;
  const fallback = error.code === "NOT_FOUND" ? "not_found" : "late_entry";
  const word = typeof data.refusal === "string" ? data.refusal : fallback;
  return {
    refusal: word,
    message: error.message,
    ...(Array.isArray(data.outstanding)
      ? { outstanding: data.outstanding as string[] }
      : {}),
  };
};

/**
 * Work written up late (the Owner, 2026-12-06): days of a Pen's feeds, a month's milkings, a Campaign's doses, written
 * from the paper in one sitting, each dated when it fell due. The Owner's and the Manager's — the Manager's as far back
 * as they may put an entry right.
 */
export const writtenUpLateRouter = {
  /** The work still open in a Pen, or on the whole farm, over some days: by procedure, with what each piece owed. */
  open: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z.object({
        penId: z.string().min(1).nullable().default(null),
        from: farmDay,
        to: farmDay,
      })
    )
    .handler(({ context, input }) => {
      const now = context.clock.now();
      if (input.to < input.from) {
        throw new ORPCError("BAD_REQUEST", {
          message: "The last day comes before the first",
          data: { refusal: "late_days_backwards" },
        });
      }
      const days =
        (startOfFarmDay(input.to).getTime() -
          startOfFarmDay(input.from).getTime()) /
          DAY_MS +
        1;
      if (days > LATE_DAYS_AT_ONCE) {
        throw new ORPCError("BAD_REQUEST", {
          message: "Too many days at once",
          data: { refusal: "late_too_many_days", days: LATE_DAYS_AT_ONCE },
        });
      }
      const reachFrom = context.roles.includes("owner")
        ? null
        : new Date(now.getTime() - context.farm.managerCorrectionDays * DAY_MS);
      return lateWorkOf(context.db, context.farm.id, {
        penId: input.penId,
        from: input.from,
        to: input.to > farmDayOf(now) ? farmDayOf(now) : input.to,
        now,
        reachFrom,
      });
    }),

  /**
   * Writes the pieces of work given, each all of it or none, one after another: what was written, and why any was not.
   * A few dozen at a time, so a month goes in a handful of sends and a refusal names the day it is about.
   */
  write: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(
      z.object({
        work: z
          .array(
            z.object({
              instanceId: z.string().min(1),
              answers: z.array(lateAnswer).min(1).max(300),
            })
          )
          .min(1)
          .max(40),
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const written: string[] = [];
      const refused: ({ instanceId: string } & ReturnType<typeof refusalOf>)[] =
        [];
      for (const one of input.work) {
        try {
          // oxlint-disable-next-line no-await-in-loop -- one piece of work after another, each its own transaction
          await writeUpLate(context, one, now);
          written.push(one.instanceId);
        } catch (error) {
          if (!(error instanceof ORPCError) || error.code === "FORBIDDEN") {
            throw error;
          }
          refused.push({ instanceId: one.instanceId, ...refusalOf(error) });
        }
      }
      return { written, refused };
    }),
};
