import { eq } from "@OpenFarm/db/operators";
import { strawMovement } from "@OpenFarm/db/schema/semen";
import { z } from "zod";

import type { Tx } from "../audit";
import { changeByOf } from "../closed-month-store";
import { takeOffTheBooks } from "../money-store";
import type { CorrectionKind } from "./correction";
import { changeOf, correctionInput } from "./correction";

const loadMove = (tx: Tx, farmId: string, id: string) =>
  tx.query.strawMovement.findFirst({ where: { id, farmId } });

export const strawCorrectionInput = correctionInput({
  voided: changeOf(z.literal(true), z.boolean()),
});

/** Straws bought, lost or counted, written wrong and taken back, with the money they were paid by. */
export const strawCorrection: CorrectionKind<
  NonNullable<Awaited<ReturnType<typeof loadMove>>>,
  z.infer<typeof strawCorrectionInput>["changes"]
> = {
  entity: "straw_movement",
  table: strawMovement,
  money: true,
  roles: ["owner", "manager"],
  missing: "No such entry",
  load: loadMove,
  entry: (row) => ({ enteredAt: row.recordedAt, enteredBy: row.recordedBy }),
  shown: () => Promise.resolve({ voided: false }),
  trail: async (tx, row) => (await loadMove(tx, row.farmId, row.id)) ?? null,
  apply: async (tx, row, to, { context, now }) => {
    if (!to.voided) {
      return;
    }
    await tx.delete(strawMovement).where(eq(strawMovement.id, row.id));
    if (row.moneyEventId) {
      await takeOffTheBooks(tx, changeByOf(context, now), [row.moneyEventId]);
    }
  },
};
