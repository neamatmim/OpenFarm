import { correct } from "../corrections/correction";
import {
  sightingCorrection,
  sightingCorrectionInput,
} from "../corrections/sighting";
import { recordNowOnce } from "../entries/entry";
import { observationEntry, observationInput } from "../entries/observation";
import { entryIdInput } from "../entries/taken-once";
import { MAX_SEEN_ROWS, seenLately, seenLatelyInput } from "../health-store";
import { protectedProcedure } from "../index";
import { outcomesOf } from "../observation-outcome";
import { requireRole } from "../roles";

/** A week is the Manager's question: which cows were seen bulling since Friday. */
const MANAGER_WINDOW_DAYS = 7;

export const observationsRouter = {
  /**
   * What the rounds have noticed lately, newest first — every animal at once, which is the
   * point: the Manager wants the cows seen bulling this week without opening seven
   * Instances and remembering what was in them.
   */
  list: protectedProcedure
    .use(requireRole("owner", "manager", "vet"))
    .input(seenLatelyInput(MANAGER_WINDOW_DAYS))
    .handler(async ({ context, input }) => {
      const rows = await context.db.query.observation.findMany({
        where: seenLately({
          farmId: context.farm.id,
          saw: input.saw,
          days: input.days,
          now: context.clock.now(),
        }),
        // Two seen at one moment — a Correction's and the one it replaced — in the order they were written.
        orderBy: { seenAt: "desc", id: "desc" },
        limit: MAX_SEEN_ROWS,
        with: {
          animal: { columns: { tagNumber: true, penId: true } },
          observer: { columns: { name: true } },
          completion: { columns: { instanceId: true } },
        },
      });
      // What became of each: the work it raised, and what was done.
      const outcomes = await outcomesOf(
        context.db,
        context.farm.id,
        rows.map((row) => ({ id: row.id, animalId: row.animalId }))
      );
      return rows.map(({ animal, observer, completion, ...seen }) => ({
        ...seen,
        tagNumber: animal.tagNumber,
        penId: animal.penId,
        seenByName: observer?.name ?? null,
        instanceId: completion?.instanceId ?? null,
        outcome: outcomes.get(seen.id) ?? null,
      }));
    }),

  /** A sighting off the round withdrawn: the wrong cow, seen wrong (`sightingCorrection`). */
  withdraw: protectedProcedure
    .use(requireRole(...sightingCorrection.roles, { visitingVet: true }))
    .input(sightingCorrectionInput)
    .handler(async ({ context, input }) => {
      await correct(context, sightingCorrection, input);
      return { id: input.id };
    }),

  /**
   * Something seen of an animal with no round asking — a limp at the gate, a cow bulling in the yard. Anybody who
   * handles the animals may say so; Barn Staff for the Pens they work.
   */
  record: protectedProcedure
    .use(
      requireRole(...observationEntry.roles, {
        visitingVet: observationEntry.visitingVet,
      })
    )
    .input(observationInput.extend({ entryId: entryIdInput }))
    .handler(async ({ context, input: { entryId, ...said } }) => {
      const seen = await recordNowOnce(
        context,
        observationEntry,
        said,
        entryId
      );
      return { id: seen?.id ?? entryId ?? "" };
    }),

  /** The words the farm's rounds have actually used lately, for the filter to offer. */
  kinds: protectedProcedure
    .use(requireRole("owner", "manager", "vet"))
    .input(seenLatelyInput(MANAGER_WINDOW_DAYS))
    .handler(async ({ context, input }) => {
      const rows = await context.db.query.observation.findMany({
        where: seenLately({
          farmId: context.farm.id,
          days: input.days,
          now: context.clock.now(),
        }),
        columns: { saw: true, sawLabel: true },
        limit: MAX_SEEN_ROWS,
      });
      const seen = new Map<string, string>();
      for (const row of rows) {
        seen.set(row.saw, row.sawLabel);
      }
      return [...seen].map(([saw, label]) => ({ saw, label }));
    }),
};
