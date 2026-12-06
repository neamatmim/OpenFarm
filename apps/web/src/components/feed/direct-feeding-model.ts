import { kgSaid } from "@/components/sign-off/write-up-late-model";

/** One of a Pen's days as the farm says it: what its Ration owed it all day, and whether it may be written. */
export interface DaySaid {
  day: string;
  held: string | null;
  beyondReach: boolean;
  onRation: boolean;
  lines: readonly { feedItemId: string; targetKg: number }[];
}

/** One day as the sheet holds it: whether it is to be written, and each Feed Item's figure as typed. */
export interface DayTyped {
  on: boolean;
  kg: Record<string, string>;
}

/** Whether a day may be written here: not written already nor open in the Playbook, within reach, and on a Ration. */
export const mayWrite = (day: DaySaid): boolean =>
  day.held === null && !day.beyondReach && day.onRation;

/** A day as the sheet starts it: on where it may be written, each Feed Item at what the Ration owed. */
export const typedAtFirst = (day: DaySaid): DayTyped => ({
  on: mayWrite(day),
  kg: Object.fromEntries(
    day.lines.map((line) => [line.feedItemId, kgSaid(line.targetKg)])
  ),
});

/** A figure a box may hold: nothing below nought, and something said. */
const isFigure = (typed: string | undefined) =>
  typed !== undefined && typed.trim() !== "" && Number(typed) >= 0;

/** Whether a day is ready to send: each of its Feed Items given a figure, or the day left out. */
export const isWhole = (day: DaySaid, typed: DayTyped): boolean =>
  !typed.on || day.lines.every((line) => isFigure(typed.kg[line.feedItemId]));

/** What a day sends: each Feed Item as given. */
export const linesOf = (day: DaySaid, typed: DayTyped) =>
  day.lines.map((line) => ({
    feedItemId: line.feedItemId,
    givenKg: Number(typed.kg[line.feedItemId]),
  }));
