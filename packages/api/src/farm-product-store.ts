import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import type { ProductMove } from "@OpenFarm/db/schema/store-sale";
import { farmProductMovement } from "@OpenFarm/db/schema/store-sale";
import type { StockMovement } from "@OpenFarm/domain";
import {
  farmDayOf,
  leastOnHandFrom,
  startOfFarmDay,
  stockLedger,
} from "@OpenFarm/domain";
import { cameInAt } from "@OpenFarm/domain/lots";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import { lockTheFarm } from "./farm-lock";

// Farm Products (the Owner, 2026-12-04; ADR 0043): what the farm makes and no animal eats — organic manure, worm compost. What
// is made comes in, what goes on the farm's own land and what is sold goes out, and a count says what is there.

type Db = Pick<Database, "query"> | Tx;

/** Each product's movements, as a store's are replayed: its sales among them. */
export const productMovements = async (
  db: Db,
  farmId: string,
  productId?: string
): Promise<Map<string, StockMovement[]>> => {
  // One read after another: inside a transaction there is one connection to ask on.
  const moved = await db.query.farmProductMovement.findMany({
    where: { farmId, ...(productId ? { productId } : {}) },
    columns: {
      productId: true,
      kind: true,
      quantity: true,
      movedOn: true,
      recordedAt: true,
    },
  });
  const sold = await db.query.storeSale.findMany({
    where: { farmId, productId: productId ?? { isNotNull: true } },
    columns: {
      productId: true,
      quantity: true,
      soldOn: true,
      recordedAt: true,
    },
  });
  const all = new Map<string, StockMovement[]>();
  const add = (id: string, one: StockMovement) =>
    all.set(id, [...(all.get(id) ?? []), one]);
  for (const one of moved) {
    const at = cameInAt(startOfFarmDay(one.movedOn), one.recordedAt);
    const quantity = Number(one.quantity);
    if (one.kind === "counted") {
      add(one.productId, { kind: "count", at, counted: quantity });
    } else if (one.kind === "made") {
      add(one.productId, { kind: "in", at, quantity, priceMoney: null });
    } else {
      add(one.productId, { kind: "out", at, quantity });
    }
  }
  for (const one of sold) {
    if (one.productId) {
      add(one.productId, {
        kind: "out",
        at: cameInAt(startOfFarmDay(one.soldOn), one.recordedAt),
        quantity: Number(one.quantity),
        gone: "sold",
      });
    }
  }
  return all;
};

/** How much of a product is there now. */
export const productOnHand = (movements: readonly StockMovement[]): number =>
  stockLedger(movements).onHand;

/** Refuses taking more of something out of a store than it held from that moment on: nothing written since is undone. */
export const assertInTheStore = (
  movements: readonly StockMovement[],
  quantity: number,
  at: Date
): void => {
  const most = leastOnHandFrom(movements, at);
  if (quantity > most) {
    throw new ORPCError("BAD_REQUEST", {
      message: "There is not that much of it in the store",
      data: { refusal: "not_that_much_in_the_store", most: Math.max(0, most) },
    });
  }
};

/** Refuses a day that has not come. */
export const assertHasCome = (day: string, now: Date): void => {
  if (day > farmDayOf(now)) {
    throw new ORPCError("BAD_REQUEST", {
      message: "That day has not come yet",
      data: { refusal: "moved_in_the_future" },
    });
  }
};

/** Writes a product made, put on the farm's own land, or counted. */
export const writeProductMove = async (
  tx: Tx,
  farmId: string,
  move: {
    productId: string;
    kind: ProductMove;
    quantity: number;
    movedOn: string;
    note?: string | undefined;
    by: string;
    role: typeof farmProductMovement.$inferInsert.recordedByRole;
  },
  now: Date
): Promise<string> => {
  // Behind the one lock a sale takes too, so what is there is read and then taken by one at a time.
  await lockTheFarm(tx, farmId);
  assertHasCome(move.movedOn, now);
  const product = await tx.query.farmProduct.findFirst({
    where: { id: move.productId, farmId },
    columns: { id: true, retiredAt: true },
  });
  if (!product) {
    throw new ORPCError("NOT_FOUND", { message: "No such product" });
  }
  if (product.retiredAt) {
    throw new ORPCError("BAD_REQUEST", {
      message: "That product is retired",
      data: { refusal: "farm_product_retired" },
    });
  }
  if (move.kind !== "counted" && move.quantity <= 0) {
    throw new ORPCError("BAD_REQUEST", {
      message: "Something was made or used",
      data: { refusal: "nothing_moved" },
    });
  }
  if (move.kind === "used") {
    const all = await productMovements(tx, farmId, move.productId);
    assertInTheStore(
      all.get(move.productId) ?? [],
      move.quantity,
      cameInAt(startOfFarmDay(move.movedOn), now)
    );
  }
  const id = uuidv7(now);
  await tx.insert(farmProductMovement).values({
    id,
    farmId,
    productId: move.productId,
    kind: move.kind,
    quantity: move.quantity.toFixed(1),
    movedOn: move.movedOn,
    note: move.note ?? null,
    recordedBy: move.by,
    recordedByRole: move.role,
    recordedAt: now,
  });
  return id;
};
