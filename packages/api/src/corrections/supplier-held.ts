import { eq } from "@OpenFarm/db/operators";
import {
  supplierHeld,
  supplierHeldUse,
} from "@OpenFarm/db/schema/supplier-held";
import { z } from "zod";

import type { Tx } from "../audit";
import { changeByOf } from "../closed-month-store";
import { forgetTheMoneyOf } from "../money-store";
import { answerForHeld, assertHeldFits } from "../supplier-held-store";
import type { CorrectionKind } from "./correction";
import { changeOf, correctionInput } from "./correction";

// What a supplier holds is put right by taking the line back and writing it again: its sum, its day and its goods are one
// statement, and half of it changed would leave the store, his bills and the farm's money each saying another thing.

const voided = changeOf(z.literal(true), z.boolean());

const loadHeld = (tx: Tx, farmId: string, id: string) =>
  tx.query.supplierHeld.findFirst({ where: { id, farmId } });

export const supplierHeldCorrectionInput = correctionInput({ voided });

/** A sum he came to hold taken back, with the money of an advance and the goods of a return: refused where what has gone
 *  of it since would then be more than he held. */
export const supplierHeldCorrection: CorrectionKind<
  NonNullable<Awaited<ReturnType<typeof loadHeld>>>,
  z.infer<typeof supplierHeldCorrectionInput>["changes"]
> = {
  entity: "supplier_held",
  table: supplierHeld,
  money: true,
  roles: ["owner"],
  missing: "No such entry",
  load: loadHeld,
  entry: (row) => ({ enteredAt: row.recordedAt, enteredBy: row.recordedBy }),
  shown: () => Promise.resolve({ voided: false }),
  trail: async (tx, row) => (await loadHeld(tx, row.farmId, row.id)) ?? null,
  apply: async (tx, row, to, { context, now }) => {
    if (!to.voided) {
      return;
    }
    const by = changeByOf(context, now);
    await (row.kind === "advance"
      ? forgetTheMoneyOf(tx, by, "supplier_advance", row.id)
      : answerForHeld(tx, by, { ...row, on: row.heldOn }, "voided"));
    await tx.delete(supplierHeld).where(eq(supplierHeld.id, row.id));
    await assertHeldFits(tx, row.farmId, row);
  },
};

const loadUse = (tx: Tx, farmId: string, id: string) =>
  tx.query.supplierHeldUse.findFirst({ where: { id, farmId } });

export const supplierHeldUseCorrectionInput = correctionInput({ voided });

/** What was taken off a bill, or paid back, taken back: his to hold again, and the bill owed again. */
export const supplierHeldUseCorrection: CorrectionKind<
  NonNullable<Awaited<ReturnType<typeof loadUse>>>,
  z.infer<typeof supplierHeldUseCorrectionInput>["changes"]
> = {
  entity: "supplier_held_use",
  table: supplierHeldUse,
  money: true,
  roles: ["owner"],
  missing: "No such entry",
  load: loadUse,
  entry: (row) => ({ enteredAt: row.recordedAt, enteredBy: row.recordedBy }),
  shown: () => Promise.resolve({ voided: false }),
  trail: async (tx, row) => (await loadUse(tx, row.farmId, row.id)) ?? null,
  apply: async (tx, row, to, { context, now }) => {
    if (!to.voided) {
      return;
    }
    const by = changeByOf(context, now);
    await (row.invoiceId === null
      ? forgetTheMoneyOf(tx, by, "supplier_refund", row.id)
      : answerForHeld(tx, by, { ...row, on: row.usedOn }, "voided"));
    await tx.delete(supplierHeldUse).where(eq(supplierHeldUse.id, row.id));
  },
};
