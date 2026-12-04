import {
  addDays,
  atFarmTime,
  farmDayOf,
  roundKg,
  startOfFarmDay,
  tagNumberAsWritten,
} from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import { audited } from "./audit";
import type { Context } from "./context";
import { assertWeighableAt, weighHerByHand } from "./effects/weigh-in";
import { loadLiveAnimal, requireAnimal } from "./herd-store";
import { refusedOne } from "./one-of-several";
import { readWeighSheet } from "./weigh-sheet";

// Weigh-ins from the farm's paper: one typed on an animal's page, or a whole sheet of them pasted at once. Each is the
// same audited write either way.

/** Somebody signed in to a farm, as a personal session is. */
type Acting = Context & { farm: { id: string }; actor: { id: string } };

/** One reading from the farm's paper, written with its moment: alone from her page, or with a whole sheet of them. */
export const weighedOnPaper = async (
  context: Acting,
  input: { tagNumber: string; weightKg: number; weighedAt: Date },
  now: Date
): Promise<{ id: string; flaggedNote: string | null }> => {
  const tagNumber = tagNumberAsWritten(input.tagNumber);
  // Known once the reading is written; the trail entry and its snapshot are read after `apply`.
  let reading = { id: "", flaggedNote: null as string | null };
  await audited(context).write(
    {
      entity: "weigh_in",
      entityId: () => reading.id,
      action: "create",
      after: async (tx) =>
        (await tx.query.weighIn.findFirst({
          where: { id: reading.id },
          columns: { weightKg: true, weighedAt: true, flaggedNote: true },
        })) ?? null,
    },
    async (tx) => {
      const her = await loadLiveAnimal(tx, context.farm.id, tagNumber);
      await assertWeighableAt(
        tx,
        { farmId: context.farm.id, animalId: her.id },
        input.weighedAt,
        now
      );
      reading = await weighHerByHand(tx, {
        farmId: context.farm.id,
        animalId: her.id,
        weightKg: input.weightKg,
        weighedAt: input.weighedAt,
        recordedBy: context.actor.id,
        now,
      });
    }
  );
  return reading;
};

/** The most readings one sheet takes: a hundred bulls weighed fifteen times. */
const WEIGH_SHEET_MOST = 1500;
/** The hour a paper weigh-in is put at, when the paper says only its day: the morning, as the round is walked. */
const PAPER_WEIGHED_AT = "07:00";

/** Why one reading of a sheet was not taken, with its line and her tag: the cell nobody could read as it was written, or
 *  the day and the weight of one that was read and refused. */
export interface WeighingRefused {
  line: number;
  tag: string;
  value?: string;
  day?: string;
  weightKg?: number;
  refusal: string;
}

/** When a paper reading stands: that morning — after she came, on the day she came, and never later than now. */
const paperMoment = (
  day: string,
  cameThatDay: Date | null,
  now: Date
): Date => {
  const morning = atFarmTime(day, PAPER_WEIGHED_AT);
  const at =
    cameThatDay && cameThatDay > morning
      ? new Date(cameThatDay.getTime() + 1000)
      : morning;
  return day === farmDayOf(now) && at > now ? now : at;
};

/** What the farm already has of her that day: the weight she was bought at, where it is the day she came, and any
 *  reading. A sheet whose first column is the buying weight says nothing new. */
const thatDay = async (context: Acting, animalId: string, day: string) => {
  const [bought, readings] = await Promise.all([
    context.db.query.intake.findFirst({
      where: { farmId: context.farm.id, animalId },
      columns: { arrivedAt: true, weightKg: true },
    }),
    context.db.query.weighIn.findMany({
      where: {
        animalId,
        weighedAt: {
          gte: startOfFarmDay(day),
          lt: startOfFarmDay(addDays(day, 1)),
        },
      },
      columns: { weightKg: true },
    }),
  ]);
  const came =
    bought && farmDayOf(bought.arrivedAt) === day ? bought : undefined;
  return {
    cameAt: came?.arrivedAt ?? null,
    weighedKg: readings.map((one) => Number(one.weightKg)),
    boughtAtKg: came ? Number(came.weightKg) : null,
  };
};

/** Takes a pasted sheet of weights, oldest reading first, and says what became of each. */
export const takeWeighSheet = async (context: Acting, text: string) => {
  const now = context.clock.now();
  const sheet = readWeighSheet(text);
  if (sheet.readings.length > WEIGH_SHEET_MOST) {
    throw new ORPCError("BAD_REQUEST", {
      message: `At most ${WEIGH_SHEET_MOST} readings at a time`,
      data: { refusal: "weigh_sheet_too_long", most: WEIGH_SHEET_MOST },
    });
  }
  const refused: WeighingRefused[] = [...sheet.unread];
  const doubted: { tag: string; day: string; weightKg: number }[] = [];
  let taken = 0;
  let already = 0;
  for (const one of sheet.readings.toSorted((a, b) =>
    a.day.localeCompare(b.day)
  )) {
    const tagNumber = tagNumberAsWritten(one.tag);
    try {
      // Deliberately one after another: each is judged against the readings before it, and one refused stops nobody else.
      // oxlint-disable-next-line no-await-in-loop
      const her = await requireAnimal(context.db, context.farm.id, tagNumber);
      // oxlint-disable-next-line no-await-in-loop -- as above
      const had = await thatDay(context, her.id, one.day);
      if ([...had.weighedKg, had.boughtAtKg].includes(roundKg(one.weightKg))) {
        already += 1;
        continue;
      }
      if (had.weighedKg.length > 0) {
        throw new ORPCError("BAD_REQUEST", {
          message: "She has another weight that day",
          data: { refusal: "weighed_that_day_already" },
        });
      }
      // oxlint-disable-next-line no-await-in-loop -- as above
      const reading = await weighedOnPaper(
        context,
        {
          tagNumber,
          weightKg: one.weightKg,
          weighedAt: paperMoment(one.day, had.cameAt, now),
        },
        now
      );
      taken += 1;
      if (reading.flaggedNote !== null) {
        doubted.push({
          tag: tagNumber,
          day: one.day,
          weightKg: one.weightKg,
        });
      }
    } catch (error) {
      refused.push({
        line: one.line,
        tag: tagNumber,
        day: one.day,
        weightKg: one.weightKg,
        refusal: refusedOne(tagNumber, error).refusal,
      });
    }
  }
  const back = [...new Set(refused.map((one) => one.line))].toSorted(
    (a, b) => a - b
  );
  return {
    taken,
    already,
    /** Taken, and not believed: kept and flagged, as any reading the farm doubts is. */
    doubted,
    refused: refused.toSorted((a, b) => a.line - b.line),
    /** The rows with something not taken, under their header, to be put right and sent again. */
    leftOver:
      back.length === 0
        ? ""
        : [
            ...(sheet.header === null ? [] : [sheet.header]),
            ...back.map((line) => sheet.rows.get(line) ?? ""),
          ].join("\n"),
  };
};
