import { savedOnce } from "@OpenFarm/db/schema/sync";
import type { AuditEntity } from "@OpenFarm/domain";
import { z } from "zod";

import type { Tx } from "../audit";
import type { Recorder } from "../completion-store";
import { fingerprint } from "../sync-store";

/** The id a phone gives what it is sending now, which its Outbox will hold it under if no answer comes. A phone from before
 *  it gave one sends none, and is recorded as it always was. */
export const entryIdInput = z.string().trim().min(1).max(64).optional();

/**
 * Takes an Entry once, however it arrives: sent now and, its answer not waited for, sent again from the Outbox. Whichever comes
 * first writes the id and records it; the other waits on that, and is told so here. Written in the transaction that records
 * the Entry, so one refused leaves its id free.
 */
export const takenNow = async (
  tx: Tx,
  context: Pick<Recorder, "farm" | "actor">,
  entry: { id: string; entity: AuditEntity; at: Date }
): Promise<boolean> => {
  const [taken] = await tx
    .insert(savedOnce)
    .values({
      key: entry.id,
      farmId: context.farm.id,
      savedBy: context.actor.id,
      entity: entry.entity,
      recordId: entry.id,
      requestHash: fingerprint({ entry: entry.id }),
      savedAt: entry.at,
    })
    .onConflictDoNothing()
    .returning({ key: savedOnce.key });
  return taken !== undefined;
};
