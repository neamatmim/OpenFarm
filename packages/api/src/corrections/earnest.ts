import { eq } from "@OpenFarm/db/operators";
import { earnestMoney } from "@OpenFarm/db/schema/reservation";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import type { Tx } from "../audit";
import { changeByOf } from "../closed-month-store";
import { heldOn } from "../earnest-store";
import { forgetTheMoneyOf } from "../money-store";
import type { CorrectionKind } from "./correction";
import { changeOf, correctionInput } from "./correction";

const loadEarnest = (tx: Tx, farmId: string, id: string) =>
  tx.query.earnestMoney.findFirst({ where: { id, farmId } });

export const earnestCorrectionInput = correctionInput({
  voided: changeOf(z.literal(true), z.boolean()),
});

/**
 * Earnest Money written wrong, taken back and written again, its money with it. What met an Animal's price is her Sale's to
 * put right, and what came may not be taken back while some of it has gone on.
 */
export const earnestCorrection: CorrectionKind<
  NonNullable<Awaited<ReturnType<typeof loadEarnest>>>,
  z.infer<typeof earnestCorrectionInput>["changes"]
> = {
  entity: "earnest_money",
  table: earnestMoney,
  money: true,
  roles: ["owner", "manager"],
  missing: "No such earnest money",
  load: loadEarnest,
  entry: (row) => ({ enteredAt: row.recordedAt, enteredBy: row.recordedBy }),
  shown: () => Promise.resolve({ voided: false }),
  trail: async (tx, row) => (await loadEarnest(tx, row.farmId, row.id)) ?? null,
  apply: async (tx, row, to, { context, now }) => {
    if (!to.voided) {
      return;
    }
    if (row.kind === "used") {
      throw new ORPCError("BAD_REQUEST", {
        message: "It met her price: put her Sale right",
        data: { refusal: "earnest_met_a_sale" },
      });
    }
    await forgetTheMoneyOf(
      tx,
      changeByOf(context, now),
      row.kind === "taken" ? "earnest_taken" : "earnest_returned",
      row.id
    );
    await tx.delete(earnestMoney).where(eq(earnestMoney.id, row.id));
    if ((await heldOn(tx, row.farmId, row.reservationId)) < 0) {
      throw new ORPCError("BAD_REQUEST", {
        message: "Some of it has gone on already",
        data: { refusal: "earnest_gone_on" },
      });
    }
  },
};
