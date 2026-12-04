import type { AttendanceMark } from "@OpenFarm/domain";
import type { MessageKey } from "@OpenFarm/i18n";

import type { orpc } from "@/utils/orpc";

export type EarnersDay = Awaited<
  ReturnType<typeof orpc.attendance.day.call>
>[number];
export type EarnersMonth = Awaited<
  ReturnType<typeof orpc.attendance.month.call>
>[number];

/** Each mark: its word, its one letter in the month's strip, and its color there. */
export const MARKS: readonly {
  mark: AttendanceMark;
  word: MessageKey;
  letter: MessageKey;
  tone: string;
}[] = [
  {
    mark: "present",
    word: "attendance.present",
    letter: "attendance.letter.present",
    tone: "bg-success-surface text-success border-success/25",
  },
  {
    mark: "half",
    word: "attendance.half",
    letter: "attendance.letter.half",
    tone: "bg-info-surface text-info border-info/25",
  },
  {
    mark: "off",
    word: "attendance.off",
    letter: "attendance.letter.off",
    tone: "bg-warning-surface text-warning border-warning/30",
  },
  {
    mark: "absent",
    word: "attendance.absent",
    letter: "attendance.letter.absent",
    tone: "bg-danger-surface text-danger border-danger/25",
  },
];
