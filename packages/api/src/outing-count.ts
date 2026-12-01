import { uuidv7 } from "@OpenFarm/db/ids";
import type { RoleName } from "@OpenFarm/db/schema/farm";
import { ventureMovement } from "@OpenFarm/db/schema/venture-account";
import type { FloatToCount } from "@OpenFarm/domain";
import {
  THE_FARMS_PURSE_KEY,
  outingCountOf,
  roundMoney,
} from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import { farmTripFloat, reconcileFarmFloat } from "./cash-store";
import type { ChangeBy } from "./closed-month-store";
import { lockTheFarm } from "./farm-lock";
import { assertNotSettledUp } from "./venture-act";
import {
  assertTripIsOpen,
  closeTheFloat,
  floatGivenMoney,
  whatTheFloatBought,
} from "./venture-store";

/** One purse's Float on an outing, as the Owner counts the outing home. */
export interface OutingFloat {
  /** The Venture's, or null for the Farm's own. */
  ventureId: string | null;
  ventureName: string | null;
  handedMoney: number;
  /** Its animals, their Market Toll and its share of what the outing cost. */
  boughtMoney: number;
  animals: number;
  /** What came back of it already: the Farm's Float may have brought some home before it was counted. */
  backMoney: number;
  /** What it should bring back: what went, less what it bought and anything already back. */
  dueMoney: number;
}

/**
 * Every Float on an outing still to be counted home — the Farm's, where the Owner handed one, and each Venture's — with
 * what each bought there and so should bring back (ADR 0038). Read by the one function that also refuses a count that
 * does not balance, so the sheet and the refusal can never disagree.
 */
export const floatsOnTheOuting = async (
  tx: Pick<Tx, "query">,
  farmId: string,
  tripId: string
): Promise<OutingFloat[]> => {
  const [ventures, farms] = await Promise.all([
    tx.query.ventureMovement.findMany({
      where: {
        farmId,
        buyingTripId: tripId,
        kind: "float_out",
        reconciledAt: { isNull: true },
      },
      with: { venture: { columns: { name: true } } },
      orderBy: { ventureId: "asc" },
    }),
    farmTripFloat(tx, farmId, tripId),
  ]);
  const theirs = await Promise.all(
    ventures.map(async (one) => {
      const bought = await whatTheFloatBought(tx, farmId, {
        buyingTripId: tripId,
        ventureId: one.ventureId,
      });
      const boughtMoney = roundMoney(bought.animalsMoney + bought.tripMoney);
      // The Float and every sum sent after it on this outing (ADR 0039).
      const handedMoney = await floatGivenMoney(tx, farmId, {
        buyingTripId: tripId,
        ventureId: one.ventureId,
      });
      return {
        ventureId: one.ventureId,
        ventureName: one.venture?.name ?? null,
        handedMoney,
        boughtMoney,
        animals: bought.animals,
        backMoney: 0,
        dueMoney: roundMoney(handedMoney - boughtMoney),
      };
    })
  );
  const farmsOwn =
    farms && farms.reconciledAt === null
      ? [
          {
            ventureId: null,
            ventureName: null,
            handedMoney: farms.handedMoney,
            boughtMoney: farms.boughtMoney,
            animals: farms.animals,
            backMoney: farms.backMoney,
            dueMoney: roundMoney(
              farms.handedMoney - farms.boughtMoney - farms.backMoney
            ),
          },
        ]
      : [];
  return [...farmsOwn, ...theirs];
};

/** One Venture's part of an outing counted home: the cash it brings back into its account, and its Float closed. */
const homeToTheVenture = async (
  tx: Tx,
  input: { farmId: string; tripId: string; ownerId: string; now: Date },
  ventureId: string,
  {
    backMoney,
    slip,
  }: { backMoney: number; slip?: { movedOn: string; reference: string } }
): Promise<string> => {
  const float = await tx.query.ventureMovement.findFirst({
    where: {
      farmId: input.farmId,
      buyingTripId: input.tripId,
      ventureId,
      kind: "float_out",
    },
  });
  if (!float) {
    throw new ORPCError("NOT_FOUND", { message: "No such Float" });
  }
  const id = uuidv7(input.now);
  // The homecoming is its own movement even when nothing came back, because the record that the Float was counted is
  // the point of counting it.
  await tx.insert(ventureMovement).values({
    id,
    farmId: input.farmId,
    ventureId,
    kind: "float_back",
    buyingTripId: input.tripId,
    amountMoney: backMoney,
    movedOn: slip?.movedOn ?? float.movedOn,
    reference: slip?.reference ?? "",
    refundsId: float.id,
    recordedBy: input.ownerId,
    createdAt: input.now,
  });
  await closeTheFloat(tx, {
    farmId: input.farmId,
    buyingTripId: input.tripId,
    ventureId,
    at: input.now,
    by: input.ownerId,
  });
  return id;
};

const refused = (refusal: string, message: string, data = {}) =>
  new ORPCError("BAD_REQUEST", { message, data: { refusal, ...data } });

/**
 * Counts an outing home once, for every purse whose Float went on it (ADR 0038). The cash counted must be every
 * Float's part added up, to the paisa — refused short or over with the gap — and no Float may have bought more than
 * it was given, for the rest would have been another purse's notes in the same pocket. Then each Venture's part goes
 * into its account by the deposit slip the Owner names, and the Farm's to the Owner's hand, and every Float on it is
 * closed together. Nothing is written unless all of it is.
 */
export const countOutingHome = async (
  tx: Tx,
  input: {
    farmId: string;
    tripId: string;
    cashBackMoney: number;
    /** The day and deposit slip each Venture's part went into its account by, where it has one. */
    slips: readonly { ventureId: string; movedOn: string; reference: string }[];
    ownerId: string;
    role: RoleName;
    now: Date;
    by: ChangeBy;
  }
): Promise<{
  parts: { ventureId: string | null; backMoney: number }[];
  venturesBack: string[];
}> => {
  await lockTheFarm(tx, input.farmId);
  const trip = await tx.query.buyingTrip.findFirst({
    where: { id: input.tripId, farmId: input.farmId },
    columns: { id: true },
  });
  if (!trip) {
    throw new ORPCError("NOT_FOUND", { message: "No such outing" });
  }
  // Counted once, whole: an outing one of whose Floats was counted on its own is counted the rest of the way purse by
  // purse.
  await assertTripIsOpen(tx, input.farmId, input.tripId);
  const floats = await floatsOnTheOuting(tx, input.farmId, input.tripId);
  if (floats.length === 0) {
    throw refused(
      "no_float_on_the_trip",
      "No Float was handed out for this outing"
    );
  }
  for (const one of floats) {
    if (one.ventureId) {
      // oxlint-disable-next-line no-await-in-loop -- a handful of Ventures on one lorry
      await assertNotSettledUp(tx, input.farmId, one.ventureId);
    }
  }
  const counted = outingCountOf(
    floats.map((one): FloatToCount => ({
      purse: one.ventureId ?? THE_FARMS_PURSE_KEY,
      handedMoney: one.handedMoney,
      boughtMoney: one.boughtMoney,
      backMoney: one.backMoney,
    })),
    input.cashBackMoney
  );
  const [over] = counted.overspent;
  if (over) {
    throw refused(
      "float_overspent",
      `One Float bought ${over.overMoney} more than it was given`,
      {
        ventureId: over.purse === THE_FARMS_PURSE_KEY ? null : over.purse,
        overMoney: over.overMoney,
      }
    );
  }
  if (counted.gapMoney !== 0) {
    const gapMoney = Math.abs(counted.gapMoney);
    throw refused(
      counted.gapMoney > 0 ? "float_short" : "float_over",
      `That is ${gapMoney} ${counted.gapMoney > 0 ? "short of" : "more than"} the outing's Floats`,
      { gapMoney }
    );
  }
  const slips = new Map(input.slips.map((one) => [one.ventureId, one]));
  const parts = counted.parts.map((one) => ({
    ventureId: one.purse === THE_FARMS_PURSE_KEY ? null : one.purse,
    backMoney: one.backMoney,
  }));
  const unslipped = parts.find(
    (one) => one.ventureId && one.backMoney > 0 && !slips.has(one.ventureId)
  );
  if (unslipped) {
    throw refused(
      "cash_back_needs_a_slip",
      "Cash going back into a Venture's account needs the day and the deposit slip",
      { ventureId: unslipped.ventureId }
    );
  }
  const venturesBack: string[] = [];
  for (const part of parts) {
    if (part.ventureId === null) {
      // oxlint-disable-next-line no-await-in-loop -- the Farm's Float, once
      await reconcileFarmFloat(tx, {
        farmId: input.farmId,
        tripId: input.tripId,
        cashBackMoney: part.backMoney,
        ownerId: input.ownerId,
        role: input.role,
        now: input.now,
        by: input.by,
      });
      continue;
    }
    // oxlint-disable-next-line no-await-in-loop -- one Venture's Float at a time
    const id = await homeToTheVenture(tx, input, part.ventureId, {
      backMoney: part.backMoney,
      slip: slips.get(part.ventureId),
    });
    venturesBack.push(id);
  }
  return { parts, venturesBack };
};
