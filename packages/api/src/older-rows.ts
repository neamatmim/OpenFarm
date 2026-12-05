import { z } from "zod";

// A history the farm sends a part at a time, newest first: the screen asks for the rows older than the last one it read, by
// that row's moment and id, so a row written meanwhile neither shifts the parts nor is read twice.

/** The last row read: its moment, and its id for the rows that share it. Left out, the newest part. */
export const olderThanInput = z
  .object({ at: z.coerce.date(), id: z.string().min(1).max(64) })
  .optional();

export type OlderThan = z.infer<typeof olderThanInput>;

/** What a read of a history newest first asks of its rows to send the part after the last one read: earlier than it, or
 *  at its moment with an id before its. Nothing for the first part. */
export const olderThan = <Column extends string>(
  column: Column,
  before: OlderThan
) =>
  before
    ? {
        AND: [
          {
            OR: [
              { [column]: { lt: before.at } },
              { [column]: before.at, id: { lt: before.id } },
            ],
          },
        ],
      }
    : {};
