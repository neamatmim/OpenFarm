import { eq } from "@OpenFarm/db/operators";
import { statedReceivable } from "@OpenFarm/db/schema/money";
import { farmProductMovement, storeSale } from "@OpenFarm/db/schema/store-sale";
import { startOfFarmDay, wentShortFrom } from "@OpenFarm/domain";
import { cameInAt } from "@OpenFarm/domain/lots";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import type { Tx } from "../audit";
import { changeByOf } from "../closed-month-store";
import { productMovements } from "../farm-product-store";
import { forgetTheMoneyOf } from "../money-store";
import { answerForOwed } from "../owed-on-its-day";
import { assertNothingStandsAgainst, lockTheBuyer } from "../receivable-store";
import type { CorrectionKind } from "./correction";
import { changeOf, correctionInput } from "./correction";

// A Store Sale and a Farm Product's movement are put right by taking them back and writing them again: how much, for how
// much and what was paid are one statement, which the store, the money and the buyer's Receivable each hold a part of.

const voided = changeOf(z.literal(true), z.boolean());

const loadSale = (tx: Tx, farmId: string, id: string) =>
  tx.query.storeSale.findFirst({ where: { id, farmId } });

export const storeSaleCorrectionInput = correctionInput({ voided });

/** A Store Sale taken back: its money off the books, what was left owing gone, and what was sold in the store again. Refused
 *  once he has paid towards it or some was written off: that is put right first. */
export const storeSaleCorrection: CorrectionKind<
  NonNullable<Awaited<ReturnType<typeof loadSale>>>,
  z.infer<typeof storeSaleCorrectionInput>["changes"]
> = {
  entity: "store_sale",
  table: storeSale,
  money: true,
  roles: ["owner", "manager"],
  missing: "No such sale",
  load: loadSale,
  entry: (row) => ({ enteredAt: row.recordedAt, enteredBy: row.recordedBy }),
  shown: () => Promise.resolve({ voided: false }),
  trail: async (tx, row) => (await loadSale(tx, row.farmId, row.id)) ?? null,
  apply: async (tx, row, to, { context, now }) => {
    if (!to.voided) {
      return;
    }
    const by = changeByOf(context, now);
    const owed = row.receivableId
      ? await tx.query.statedReceivable.findFirst({
          where: { id: row.receivableId, farmId: row.farmId },
        })
      : undefined;
    if (owed) {
      await lockTheBuyer(tx, owed.counterpartyId);
      await assertNothingStandsAgainst(tx, row.farmId, owed);
    }
    await forgetTheMoneyOf(
      tx,
      by,
      row.feedItemId ? "feed_sale" : "product_sale",
      row.id
    );
    await tx.delete(storeSale).where(eq(storeSale.id, row.id));
    if (owed) {
      await answerForOwed(tx, by, "stated_receivable", owed.id, owed, null);
      await tx.delete(statedReceivable).where(eq(statedReceivable.id, owed.id));
    }
  },
};

const loadMove = (tx: Tx, farmId: string, id: string) =>
  tx.query.farmProductMovement.findFirst({ where: { id, farmId } });

export const productMoveCorrectionInput = correctionInput({ voided });

/** A Farm Product's movement taken back: refused where what was sold or used since would then never have been there. */
export const productMoveCorrection: CorrectionKind<
  NonNullable<Awaited<ReturnType<typeof loadMove>>>,
  z.infer<typeof productMoveCorrectionInput>["changes"]
> = {
  entity: "farm_product_movement",
  table: farmProductMovement,
  // It is weighed against what was sold of it, so it waits behind the Farm's one lock as a sale does.
  money: true,
  roles: ["owner", "manager"],
  missing: "No such entry",
  load: loadMove,
  entry: (row) => ({ enteredAt: row.recordedAt, enteredBy: row.recordedBy }),
  shown: () => Promise.resolve({ voided: false }),
  trail: async (tx, row) => (await loadMove(tx, row.farmId, row.id)) ?? null,
  apply: async (tx, row, to) => {
    if (!to.voided) {
      return;
    }
    const of = async () => {
      const all = await productMovements(tx, row.farmId, row.productId);
      return all.get(row.productId) ?? [];
    };
    const before = await of();
    await tx
      .delete(farmProductMovement)
      .where(eq(farmProductMovement.id, row.id));
    const after = await of();
    const from = cameInAt(startOfFarmDay(row.movedOn), row.recordedAt);
    if (wentShortFrom(before, after, from)) {
      throw new ORPCError("BAD_REQUEST", {
        message: "Some of it was sold or used since: take that back first",
        data: { refusal: "gone_since_it_was_made" },
      });
    }
  },
};
