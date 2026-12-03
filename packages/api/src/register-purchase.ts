import { uuidv7 } from "@OpenFarm/db/ids";
import { intake } from "@OpenFarm/db/schema/fattening";
import { farmDayOf, startOfFarmDay } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import { counterpartyNamed } from "./counterparty-store";
import { farmsNextEid } from "./eid-store";
import type { GainReadingFarm } from "./expected-gain-store";
import { suggestedTargetOf } from "./expected-gain-store";

// What the farm paid for a fattening animal it had before the app, as the opening register says it (the Owner,
// 2026-12-04). Kept as her Intake, so her gain, her cost and her margin are counted as any bought animal's are — and no
// money booked: the price left the farm before its books here began, and booking it now would empty a hand that paid
// nothing. One whose price belongs in these books is taken in by Intake on her real day.

/** Average days in a month: an age in months is a judgment, not a birthday. */
const DAYS_IN_A_MONTH = 30.44;
const DAY_MS = 24 * 60 * 60 * 1000;

/** A register row's own words of what she was bought for: the three together, and who sold her where it is known. */
export interface RegisterPurchase {
  boughtOn: string;
  priceMoney: number;
  weightKg: number;
  seller?: string;
}

const refuse = (message: string, refusal: string) =>
  new ORPCError("BAD_REQUEST", { message, data: { refusal } });

/** When she came: the day she was bought, never one still to come. */
export const boughtAt = (boughtOn: string, now: Date): Date => {
  if (boughtOn > farmDayOf(now)) {
    throw refuse(
      "She cannot have been bought on a day still to come",
      "arrived_in_the_future"
    );
  }
  return startOfFarmDay(boughtOn);
};

/** Writes what was paid for her before the books, as her Intake. */
export const writeRegisterPurchase = async (
  tx: Tx,
  {
    farm,
    her,
    purchase,
    recordedBy,
    now,
  }: {
    farm: GainReadingFarm & { fatteningTargetWeightKg: number };
    her: {
      id: string;
      sex: "male" | "female";
      breedId?: string;
      birthDate: Date;
    };
    purchase: RegisterPurchase;
    recordedBy: string;
    now: Date;
  }
): Promise<void> => {
  const arrivedAt = boughtAt(purchase.boughtOn, now);
  const window = await farmsNextEid(tx, farm.id, farmDayOf(now));
  if (!window) {
    throw refuse("The farm has no Eid date that far ahead", "no_eid_ahead");
  }
  const suggested = await suggestedTargetOf(tx, farm, {
    weightKg: purchase.weightKg,
    arrivedAt,
    sex: her.sex,
    breedId: her.breedId,
    windowStart: window.start,
  });
  const ageDays = (arrivedAt.getTime() - her.birthDate.getTime()) / DAY_MS;
  await tx.insert(intake).values({
    id: uuidv7(now),
    farmId: farm.id,
    animalId: her.id,
    counterpartyId: purchase.seller
      ? await counterpartyNamed(tx, farm.id, { name: purchase.seller }, now)
      : null,
    purchasePriceMoney: purchase.priceMoney,
    marketTollMoney: 0,
    paidBeforeTheBooks: true,
    weightKg: purchase.weightKg.toFixed(2),
    estimatedAgeMonths: Math.max(0, Math.round(ageDays / DAYS_IN_A_MONTH)),
    targetWindowStart: window.start,
    targetWindowEnd: window.end,
    targetWeightKg: (suggested?.lowKg ?? farm.fatteningTargetWeightKg).toFixed(
      2
    ),
    arrivedAt,
    recordedBy,
    createdAt: now,
  });
};
