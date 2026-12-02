import { eq } from "@OpenFarm/db/operators";
import { savedOnce } from "@OpenFarm/db/schema/sync";
import type { AuditEntity } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import type { Tx } from "./audit";
import type { Context } from "./context";
import { fingerprint } from "./sync-store";

/** The form's own key for one save. A phone from before forms had one sends none, and is saved as it always was. */
export const saveKeyInput = z.string().trim().min(1).max(64).optional();

/** Found already saved, inside the transaction that would have saved it again: it is let go, with nothing written. */
class AlreadySavedError extends Error {
  override readonly name = "AlreadySavedError";
  readonly recordId: string;

  constructor(recordId: string) {
    super("Saved already");
    this.recordId = recordId;
  }
}

type Saving = {
  farm: Pick<NonNullable<Context["farm"]>, "id">;
  actor: Pick<NonNullable<Context["actor"]>, "id">;
} & Pick<Context, "clock">;

/**
 * One save from a form, made once however often it is sent (the glossary's Idempotency Key): the record's own answer the
 * first time, and the same answer every time after, with no second record, no second money and nothing in the trail.
 *
 * `save` calls `claim` first thing in the transaction that writes the record, so the key stands or falls with it: a save
 * refused, or lost with the database, leaves its key free to be tried again, and two taps at once wait on each other.
 * The same key carrying other figures is refused in so many words — the first was saved, and whoever changed it since
 * must not be told their change was.
 */
export const saveOnce = async (
  context: Saving,
  {
    key,
    entity,
    id,
    said,
  }: {
    key: string | undefined;
    entity: AuditEntity;
    id: string;
    said: unknown;
  },
  save: (claim: (tx: Tx) => Promise<void>) => Promise<unknown>
): Promise<{ id: string }> => {
  const requestHash = fingerprint({ entity, said });
  const claim = async (tx: Tx) => {
    if (key === undefined) {
      return;
    }
    const [claimed] = await tx
      .insert(savedOnce)
      .values({
        key,
        farmId: context.farm.id,
        savedBy: context.actor.id,
        entity,
        recordId: id,
        requestHash,
        savedAt: context.clock.now(),
      })
      .onConflictDoNothing()
      .returning({ key: savedOnce.key });
    if (claimed) {
      return;
    }
    const [before] = await tx
      .select()
      .from(savedOnce)
      .where(eq(savedOnce.key, key));
    if (
      before?.farmId === context.farm.id &&
      before.savedBy === context.actor.id &&
      before.requestHash === requestHash
    ) {
      throw new AlreadySavedError(before.recordId);
    }
    throw new ORPCError("CONFLICT", {
      message: "That was saved already, with other details",
      data: { refusal: "saved_otherwise" },
    });
  };
  try {
    await save(claim);
    return { id };
  } catch (error) {
    if (error instanceof AlreadySavedError) {
      return { id: error.recordId };
    }
    throw error;
  }
};
