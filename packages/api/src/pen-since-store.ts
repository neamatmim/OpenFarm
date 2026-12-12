import type { Database } from "@OpenFarm/db";
import { and, eq, inArray, sql } from "@OpenFarm/db/operators";
import { animalMove } from "@OpenFarm/db/schema/herd";

/**
 * When each Animal came into the Pen she stands in now: her latest Move — the one that put her on the farm, where she
 * has never been moved since (the Owner, 2026-12-13). Read where she is about to be moved, so a bull moved again before
 * he has settled is seen to be. All the farm's, or only the Animals named.
 */
export const inPenSinceOf = async (
  db: Pick<Database, "select">,
  farmId: string,
  animalIds?: readonly string[]
): Promise<Map<string, Date>> => {
  if (animalIds?.length === 0) {
    return new Map();
  }
  const rows = await db
    .select({
      animalId: animalMove.animalId,
      since: sql<Date>`max(${animalMove.movedAt})`.mapWith(animalMove.movedAt),
    })
    .from(animalMove)
    .where(
      and(
        eq(animalMove.farmId, farmId),
        animalIds ? inArray(animalMove.animalId, [...animalIds]) : undefined
      )
    )
    .groupBy(animalMove.animalId);
  return new Map(rows.map((row) => [row.animalId, row.since]));
};
