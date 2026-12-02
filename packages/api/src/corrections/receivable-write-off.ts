import { and, eq } from "@OpenFarm/db/operators";
import { receivableWriteOff } from "@OpenFarm/db/schema/money";
import { z } from "zod";

import type { Tx } from "../audit";
import type { ChangeBy } from "../closed-month-store";
import { changeByOf } from "../closed-month-store";
import { noteInput } from "../money-inputs";
import {
  answerForWriteOff,
  answerForWriteOffMoved,
  assertWrittenOffNoMoreThanOwed,
  lockTheBuyer,
  owingOnItem,
  readWriteOff,
} from "../receivable-store";
import type { CorrectionKind } from "./correction";
import { changeOf, correctionInput, somethingChanged } from "./correction";

const loadWriteOff = (tx: Tx, farmId: string, id: string) =>
  tx.query.receivableWriteOff.findFirst({ where: { id, farmId } });

/** What putting a Write-off right may change: how much — nothing takes it back whole — and why. */
export const writeOffCorrectionInput = correctionInput({
  amountMoney: changeOf(z.number().min(0).max(100_000_000), z.number()),
  why: changeOf(noteInput, z.string()),
});

/** A Write-off put right. The Owner's alone, as writing it off is. */
export const writeOffCorrection: CorrectionKind<
  NonNullable<Awaited<ReturnType<typeof loadWriteOff>>>,
  z.infer<typeof writeOffCorrectionInput>["changes"]
> = {
  entity: "receivable_write_off",
  table: receivableWriteOff,
  money: true,
  roles: ["owner"],
  missing: "No such write-off",
  load: loadWriteOff,
  entry: (row) => ({ enteredAt: row.recordedAt, enteredBy: row.recordedBy }),
  shown: (_tx, row) =>
    Promise.resolve({ amountMoney: row.amountMoney, why: row.reason }),
  trail: (tx, row) => readWriteOff(tx, row.id),
  apply: async (tx, row, to, { context, now }) => {
    if (to.amountMoney !== undefined && to.amountMoney > row.amountMoney) {
      // Under his lock, as a write-off is written: a payment at the same moment is counted before this one grows.
      await lockTheBuyer(tx, row.counterpartyId);
      // What is owing now already has this write-off taken off it; only what it grows by is asked about.
      const standing = await owingOnItem(
        tx,
        row.farmId,
        row.source,
        row.sourceId
      );
      assertWrittenOffNoMoreThanOwed(
        to.amountMoney - row.amountMoney,
        standing?.owingMoney ?? 0
      );
    }
    const putRight = {
      ...(to.amountMoney === undefined ? {} : { amountMoney: to.amountMoney }),
      ...(to.why === undefined ? {} : { reason: to.why }),
    };
    if (somethingChanged(putRight)) {
      await answerForWriteOff(
        tx,
        changeByOf(context, now),
        { ...row, amountMoney: to.amountMoney ?? row.amountMoney },
        row.amountMoney
      );
      await tx

        .update(receivableWriteOff)
        .set(putRight)
        .where(eq(receivableWriteOff.id, row.id));
    }
  },
};

/**
 * Every write-off of one Counterparty's moved to another, when two records of one man are made one: each asked of its
 * Closed Month first (`answerForWriteOffMoved`). Written here, beside the write-off's own Correction, so a write-off
 * is changed in the two places that answer for it and no other.
 */
export const moveWriteOffs = async (
  tx: Tx,
  by: ChangeBy,
  { fromId, intoId }: { fromId: string; intoId: string }
): Promise<number> => {
  const rows = await tx.query.receivableWriteOff.findMany({
    where: { farmId: by.farmId, counterpartyId: fromId },
  });
  for (const row of rows) {
    // oxlint-disable-next-line no-await-in-loop -- one write-off's month at a time
    await answerForWriteOffMoved(tx, by, row, intoId);
  }
  if (rows.length > 0) {
    await tx
      .update(receivableWriteOff)
      .set({ counterpartyId: intoId })
      .where(
        and(
          eq(receivableWriteOff.farmId, by.farmId),
          eq(receivableWriteOff.counterpartyId, fromId)
        )
      );
  }
  return rows.length;
};
