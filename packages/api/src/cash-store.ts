import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import { eq } from "@OpenFarm/db/operators";
import { cashCount } from "@OpenFarm/db/schema/cash";
import type { RoleName } from "@OpenFarm/db/schema/farm";
import { handover } from "@OpenFarm/db/schema/money";
import { buyingTrip } from "@OpenFarm/db/schema/trip";
import { ventureMovement } from "@OpenFarm/db/schema/venture-account";
import { farmDayOf, roundMoney } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import { clearNoticesAbout, holdersOf } from "./alerts-store";
import type { Tx } from "./audit";
import type { About, ChangeBy, Weighed } from "./closed-month-store";
import { answerToClosedMonths } from "./closed-month-store";
import { lockTheFarm } from "./farm-lock";
import { lateEntry } from "./late";
import { THE_FARMS_PURSE } from "./money-store";
import { tell } from "./notice";
import { assertTripIsOpen, whatTheFloatBought } from "./venture-store";

// Who holds the farm's cash: each person's **Cash in Hand** — the cash Money Events that named their hand, in less out,
// and the Handovers that moved it on to another hand or to the bank.

type Db = Pick<Database, "query"> | Tx;

/** The Roles whose hands the farm's cash passes through. */
export const CASH_HOLDING_ROLES: readonly RoleName[] = ["owner", "manager"];

/** A Venture's animal sold for cash, its price still in the hand that took it: the Venture's money until deposited. */
export interface HeldSale {
  saleId: string;
  heldBy: string;
  ventureId: string;
  ventureName: string;
  tagNumber: string;
  amount: number;
}

/**
 * Every Venture's sale cash still in a hand: a cash Sale of a Venture's animal whose price no deposit has carried into
 * its Venture Account yet — no `sale_in` movement. A Sale written before this was kept, its movement already there, is
 * not held: there is no start day to go back to.
 */
export const heldSalesOf = async (
  db: Db,
  farmId: string,
  { ventureId }: { ventureId?: string } = {}
): Promise<HeldSale[]> => {
  const events = await db.query.moneyEvent.findMany({
    where: {
      farmId,
      source: "sale",
      paymentMethod: "cash",
      heldBy: { isNotNull: true },
      purseVentureId: ventureId ?? { isNotNull: true },
    },
    columns: {
      sourceId: true,
      heldBy: true,
      purseVentureId: true,
      amountMoney: true,
    },
  });
  if (events.length === 0) {
    return [];
  }
  const saleIds = events.map((one) => one.sourceId);
  const [moved, sales, ventures] = await Promise.all([
    db.query.ventureMovement.findMany({
      where: { farmId, kind: "sale_in", saleId: { in: saleIds } },
      columns: { saleId: true },
    }),
    db.query.sale.findMany({
      where: { farmId, id: { in: saleIds } },
      columns: { id: true },
      with: { animal: { columns: { tagNumber: true } } },
    }),
    db.query.venture.findMany({
      where: {
        farmId,
        id: {
          in: [...new Set(events.flatMap((one) => one.purseVentureId ?? []))],
        },
      },
      columns: { id: true, name: true },
    }),
  ]);
  const deposited = new Set(moved.map((one) => one.saleId));
  const tagOf = new Map(sales.map((one) => [one.id, one.animal.tagNumber]));
  const nameOf = new Map(ventures.map((one) => [one.id, one.name]));
  return events.flatMap((one) =>
    one.heldBy && one.purseVentureId && !deposited.has(one.sourceId)
      ? [
          {
            saleId: one.sourceId,
            heldBy: one.heldBy,
            ventureId: one.purseVentureId,
            ventureName: nameOf.get(one.purseVentureId) ?? "",
            tagNumber: tagOf.get(one.sourceId) ?? "",
            amount: one.amountMoney,
          },
        ]
      : []
  );
};

/**
 * Whose hand a cash record names, where the writer names one: the Owner may name any Owner or Manager — writing up the
 * Manager's livestock market sale that evening — and a Manager only their own; and only a hand that holds the farm's cash. Left
 * out, the writer's, as it has always been.
 */
export const assertTheHand = async (
  db: Db,
  farmId: string,
  writer: { id: string; roles: readonly string[] },
  heldBy: string | undefined
): Promise<string | undefined> => {
  if (heldBy === undefined) {
    return undefined;
  }
  if (heldBy !== writer.id && !writer.roles.includes("owner")) {
    throw new ORPCError("FORBIDDEN", {
      message: "Another person's cash in hand is the Owner's to name",
      data: { refusal: "owner_only" },
    });
  }
  const holders = await holdersOf(db as Tx, farmId, CASH_HOLDING_ROLES);
  if (!holders.includes(heldBy)) {
    throw new ORPCError("BAD_REQUEST", {
      message: "Only the Owner or a Manager holds the farm's cash",
      data: { refusal: "holds_no_cash" },
    });
  }
  return heldBy;
};

/** Whose hand a record's cash is in now, as its Money Event names it: nothing for mobile money or the bank, or none named. */
export const handOfTheRecord = async (
  db: Db,
  farmId: string,
  source: "sale" | "receivable_payment",
  sourceId: string
): Promise<string | null> => {
  const money = await db.query.moneyEvent.findFirst({
    where: { farmId, source, sourceId },
    columns: { heldBy: true },
  });
  return money?.heldBy ?? null;
};

/** One person's Cash in Hand, and the last time it was counted. */
export interface HandHolds {
  userId: string;
  name: string;
  /** Every note in the hand, the Farm's and any Venture's sale cash together: what a Cash Count finds. */
  amount: number;
  /** Of which, a Venture's sale cash not yet deposited, Sale by Sale. */
  ventures: HeldSale[];
  /** The last Cash Count of this hand: when, what was found, and what the farm said it held; nothing if never. */
  lastCount: { at: Date; counted: number; expected: number } | null;
}

/** One movement of cash into or out of one hand, when it moved, and whose money it was: the Farm's, or a Venture's. */
interface HandMovement {
  userId: string;
  at: Date;
  amount: number;
  ventureId: string | null;
}

/**
 * A Venture's Buying Float in the hand that carries it (the Owner, 2026-10-07): its notes in from when it was drawn,
 * out again as the outing spends them in cash — its bulls and its lorry — and what was left out when it is counted
 * home: what was banked again, and any short. A Float that went over came home having spent the hand's own notes,
 * which stay spent. One drawn before carriers were named was in nobody's hand.
 */
const floatMovementsOf = async (
  db: Db,
  farmId: string
): Promise<HandMovement[]> => {
  const floats = await db.query.ventureMovement.findMany({
    where: { farmId, kind: "float_out", heldBy: { isNotNull: true } },
    columns: {
      id: true,
      ventureId: true,
      buyingTripId: true,
      amountMoney: true,
      heldBy: true,
      createdAt: true,
      reconciledAt: true,
    },
  });
  if (floats.length === 0) {
    return [];
  }
  const tripIds = floats.flatMap((one) =>
    one.buyingTripId ? [one.buyingTripId] : []
  );
  const [brought, homecomings, sentAfter] = await Promise.all([
    db.query.intake.findMany({
      where: { farmId, buyingTripId: { in: tripIds } },
      columns: { id: true, buyingTripId: true },
    }),
    db.query.ventureMovement.findMany({
      where: {
        farmId,
        kind: "float_back",
        refundsId: { in: floats.map((one) => one.id) },
      },
      columns: { refundsId: true, amountMoney: true, differenceMoney: true },
    }),
    // More sent on an outing whose Float ran short: into the hand it was sent to, as the Float was (ADR 0039).
    db.query.ventureMovement.findMany({
      where: { farmId, kind: "float_more", buyingTripId: { in: tripIds } },
      columns: {
        ventureId: true,
        buyingTripId: true,
        amountMoney: true,
        heldBy: true,
        createdAt: true,
      },
    }),
  ]);
  const tripOfIntake = new Map(
    brought.map((one) => [one.id, one.buyingTripId])
  );
  const spent = await db.query.moneyEvent.findMany({
    where: {
      farmId,
      paymentMethod: "cash",
      purseVentureId: { isNotNull: true },
      OR: [
        { source: "intake", sourceId: { in: [...tripOfIntake.keys()] } },
        { source: "buying_trip", sourceId: { in: tripIds } },
      ],
    },
    columns: {
      source: true,
      sourceId: true,
      purseVentureId: true,
      amountMoney: true,
      occurredAt: true,
    },
  });
  const moved: HandMovement[] = [];
  for (const float of floats) {
    if (!(float.heldBy && float.buyingTripId)) {
      continue;
    }
    const userId = float.heldBy;
    const { ventureId } = float;
    moved.push({
      userId,
      at: float.createdAt,
      amount: float.amountMoney,
      ventureId,
    });
    for (const more of sentAfter) {
      if (
        more.buyingTripId === float.buyingTripId &&
        more.ventureId === ventureId
      ) {
        moved.push({
          userId: more.heldBy ?? userId,
          at: more.createdAt,
          amount: more.amountMoney,
          ventureId,
        });
      }
    }
    for (const one of spent) {
      const onThisOuting =
        one.source === "intake"
          ? tripOfIntake.get(one.sourceId) === float.buyingTripId
          : one.sourceId === float.buyingTripId;
      if (onThisOuting && one.purseVentureId === float.ventureId) {
        moved.push({
          userId,
          at: one.occurredAt,
          amount: -one.amountMoney,
          ventureId,
        });
      }
    }
    const home = homecomings.find((one) => one.refundsId === float.id);
    if (float.reconciledAt && home) {
      const short = Math.max(home.differenceMoney ?? 0, 0);
      moved.push({
        userId,
        at: float.reconciledAt,
        amount: -(home.amountMoney + short),
        ventureId,
      });
    }
  }
  return moved;
};

/**
 * Every movement of cash through the farm's hands, dated by when the notes moved — not by when anybody wrote it up:
 * the Farm's cash Money Events that named a hand, in less out; the Handovers to and from a hand; a Venture's sale
 * cash, in the hand from its Sale until the deposit that banked it; and a Venture's Buying Float, in its carrier's. A Sale written before sale cash was kept in hands,
 * its movement already there with no deposit behind it, never was in one.
 */
const handMovementsOf = async (
  db: Db,
  farmId: string
): Promise<HandMovement[]> => {
  const [events, handed, ventureSales] = await Promise.all([
    db.query.moneyEvent.findMany({
      where: {
        farmId,
        paymentMethod: "cash",
        heldBy: { isNotNull: true },
        purseVentureId: THE_FARMS_PURSE,
      },
      columns: {
        heldBy: true,
        direction: true,
        amountMoney: true,
        occurredAt: true,
      },
    }),
    // A deposit of a Venture's sale cash is read from the Sales it carried, below.
    db.query.handover.findMany({
      where: { farmId, ventureId: { isNull: true } },
      columns: {
        fromUserId: true,
        toUserId: true,
        amountMoney: true,
        handedAt: true,
      },
    }),
    db.query.moneyEvent.findMany({
      where: {
        farmId,
        source: "sale",
        paymentMethod: "cash",
        heldBy: { isNotNull: true },
        purseVentureId: { isNotNull: true },
      },
      columns: {
        sourceId: true,
        heldBy: true,
        purseVentureId: true,
        amountMoney: true,
        occurredAt: true,
      },
    }),
  ]);
  const banked =
    ventureSales.length === 0
      ? []
      : await db.query.ventureMovement.findMany({
          where: {
            farmId,
            kind: "sale_in",
            saleId: { in: ventureSales.map((one) => one.sourceId) },
          },
          columns: { saleId: true, handoverId: true },
        });
  const deposits =
    banked.length === 0
      ? []
      : await db.query.handover.findMany({
          where: {
            farmId,
            id: {
              in: banked.flatMap((one) =>
                one.handoverId ? [one.handoverId] : []
              ),
            },
          },
          columns: { id: true, handedAt: true },
        });
  const bankedBy = new Map(banked.map((one) => [one.saleId, one.handoverId]));
  const depositedAt = new Map(deposits.map((one) => [one.id, one.handedAt]));
  const moved: HandMovement[] = [];
  for (const one of events) {
    if (one.heldBy) {
      moved.push({
        userId: one.heldBy,
        at: one.occurredAt,
        amount: one.direction === "in" ? one.amountMoney : -one.amountMoney,
        ventureId: null,
      });
    }
  }
  for (const one of handed) {
    if (one.fromUserId) {
      moved.push({
        userId: one.fromUserId,
        at: one.handedAt,
        amount: -one.amountMoney,
        ventureId: null,
      });
    }
    if (one.toUserId) {
      moved.push({
        userId: one.toUserId,
        at: one.handedAt,
        amount: one.amountMoney,
        ventureId: null,
      });
    }
  }
  for (const one of ventureSales) {
    const handoverId = bankedBy.get(one.sourceId);
    const bankedThen = handoverId ? depositedAt.get(handoverId) : undefined;
    // Banked with no deposit behind it: written before sale cash was kept in hands, so never in one.
    if (!one.heldBy || (bankedBy.has(one.sourceId) && !bankedThen)) {
      continue;
    }
    moved.push({
      userId: one.heldBy,
      at: one.occurredAt,
      amount: one.amountMoney,
      ventureId: one.purseVentureId,
    });
    if (bankedThen) {
      moved.push({
        userId: one.heldBy,
        at: bankedThen,
        amount: -one.amountMoney,
        ventureId: one.purseVentureId,
      });
    }
  }
  moved.push(...(await floatMovementsOf(db, farmId)));
  return moved;
};

/** Every Cash Count the farm has made, oldest first. */
const countsOf = (db: Db, farmId: string) =>
  db.query.cashCount.findMany({
    where: { farmId },
    columns: {
      id: true,
      userId: true,
      completionId: true,
      counted: true,
      countedAt: true,
    },
    orderBy: { countedAt: "asc", id: "asc" },
  });

/** What each hand holds, from its latest count by then and every movement after it (`handsOf`). */
const holdsOf = (
  moved: readonly HandMovement[],
  counts: Awaited<ReturnType<typeof countsOf>>,
  { excludingCount, asOf }: { excludingCount?: string; asOf?: Date }
): Map<string, number> => {
  const until = asOf ?? null;
  // Each hand's latest count by then: what it found, and from when everything else is added on.
  const lastCount = new Map<string, { counted: number; at: Date }>();
  for (const one of counts) {
    if (
      one.completionId !== excludingCount &&
      (until === null || one.countedAt <= until)
    ) {
      lastCount.set(one.userId, { counted: one.counted, at: one.countedAt });
    }
  }
  const holds = new Map<string, number>();
  for (const [userId, count] of lastCount) {
    holds.set(userId, count.counted);
  }
  for (const one of moved) {
    const since = lastCount.get(one.userId)?.at;
    const afterTheCount = since === undefined || one.at > since;
    const byThen = until === null || one.at <= until;
    if (afterTheCount && byThen) {
      holds.set(one.userId, (holds.get(one.userId) ?? 0) + one.amount);
    }
  }
  return holds;
};

/**
 * What every hand holds of the Farm's cash — and a Venture's sale cash not yet banked — at a moment, now unless said:
 * what its latest Cash Count found, and every movement since. The count wins, as the store's does: cash written up
 * after it but spent before it was already gone when the notes were counted, and is not taken off again. A count being
 * recorded again is left out of what it is compared against, and so is everything that moved after it.
 */
const handsOf = async (
  db: Db,
  farmId: string,
  asked: { excludingCount?: string; asOf?: Date } = {}
): Promise<Map<string, number>> => {
  const [moved, counts] = await Promise.all([
    handMovementsOf(db, farmId),
    countsOf(db, farmId),
  ]);
  return holdsOf(moved, counts, asked);
};

/**
 * What the hands held at a moment, all together, and of it the Ventures' — their sale cash not yet deposited and their
 * Buying Floats still out — which is never the Farm's to spend (CONTEXT.md: **Cash Position**; ADR 0023). The Ventures'
 * part is theirs whole, whatever a count found: a hand short is short of the Farm's own.
 */
export const handsHeldAt = async (
  db: Db,
  farmId: string,
  at: Date
): Promise<{ allMoney: number; venturesMoney: number }> => {
  const [moved, counts] = await Promise.all([
    handMovementsOf(db, farmId),
    countsOf(db, farmId),
  ]);
  const holds = holdsOf(moved, counts, { asOf: at });
  return {
    allMoney: roundMoney(
      [...holds.values()].reduce((sum, one) => sum + one, 0)
    ),
    venturesMoney: roundMoney(
      moved
        .filter((one) => one.ventureId !== null && one.at <= at)
        .reduce((sum, one) => sum + one.amount, 0)
    ),
  };
};

/**
 * Every hand that holds the farm's cash, and what is in it: each Owner and Manager, and anybody else a Money Event or
 * a Handover still names. The Farm's own purse, and a Venture's sale cash held in a hand until it is deposited — named
 * as that Venture's — since a Cash Count finds every note.
 */
export const cashInHand = async (
  db: Db,
  farmId: string
): Promise<HandHolds[]> => {
  const [holds, held] = await Promise.all([
    handsOf(db, farmId),
    heldSalesOf(db, farmId),
  ]);
  for (const userId of await holdersOf(db as Tx, farmId, CASH_HOLDING_ROLES)) {
    holds.set(userId, holds.get(userId) ?? 0);
  }
  const people = await db.query.user.findMany({
    where: { id: { in: [...holds.keys()] } },
    columns: { id: true, name: true },
  });
  const lastCounts = await db.query.cashCount.findMany({
    where: { farmId, userId: { in: [...holds.keys()] } },
    columns: { userId: true, countedAt: true, counted: true, expected: true },
    orderBy: { countedAt: "desc", id: "desc" },
  });
  const lastOf = new Map<string, HandHolds["lastCount"]>();
  for (const one of lastCounts) {
    if (!lastOf.has(one.userId)) {
      lastOf.set(one.userId, {
        at: one.countedAt,
        counted: one.counted,
        expected: one.expected,
      });
    }
  }
  const nameOf = new Map(people.map((one) => [one.id, one.name]));
  return [...holds]
    .map(([userId, amount]) => ({
      userId,
      name: nameOf.get(userId) ?? "",
      amount: roundMoney(amount),
      ventures: held.filter((one) => one.heldBy === userId),
      lastCount: lastOf.get(userId) ?? null,
    }))
    .toSorted((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
};

/** A Cash Count as a **Closed Month** weighs it: what was counted, when, and whose hand — the count sets what it holds. */
const countWeighed = (counted: number, at: Date, userId: string): Weighed => ({
  at,
  amountMoney: counted,
  purseVentureId: null,
  rest: userId,
});

/**
 * One hand's Cash Count: the notes the person found in their own hand, beside what the farm said they held — this
 * count left out, so a recount compares afresh — and, short by more than the Owner's line, the Owner told once in the
 * evening's post. The count wins: the hand holds what was counted from here on.
 */
export const recordCashCount = async (
  tx: Tx,
  input: {
    farm: { id: string; cashShortTellMoney: number };
    userId: string;
    completionId: string;
    counted: number;
    note: string | null;
    countedAt: Date;
    now: Date;
    by: ChangeBy;
  }
): Promise<{ differs: boolean }> => {
  // Counted into a month the Owner has closed, it is hers alone: anybody else's count — a phone that held it past the
  // month's end — is kept for a person to see to, never lost (ADR 0002, 0028).
  const already = await tx.query.cashCount.findFirst({
    where: { completionId: input.completionId },
    columns: { id: true, counted: true, countedAt: true, userId: true },
  });
  const countId = already?.id ?? uuidv7(input.now);
  await answerToClosedMonths(
    tx,
    input.by,
    [
      {
        recordId: countId,
        source: "cash_count",
        before: already
          ? countWeighed(already.counted, already.countedAt, already.userId)
          : undefined,
        after: countWeighed(input.counted, input.countedAt, input.userId),

        about: async (reading) => {
          const counter = await reading.query.user.findFirst({
            where: { id: input.userId },
            columns: { name: true },
          });
          return { about: counter?.name ?? null, tagNumber: null };
        },
      },
    ],
    (month) =>
      lateEntry("That month is closed: ask the owner", {
        refusal: "month_closed",
        month,
      })
  );
  // The hand as it stood when the notes were counted: nothing that moved since is what they were counted against.
  const holds = await handsOf(tx, input.farm.id, {
    excludingCount: input.completionId,
    asOf: input.countedAt,
  });
  const expected = roundMoney(holds.get(input.userId) ?? 0);
  const row = {
    userId: input.userId,
    counted: input.counted,
    expected,
    note: input.note,
    countedAt: input.countedAt,
    recordedAt: input.now,
  };
  await tx
    .insert(cashCount)
    .values({
      id: countId,
      farmId: input.farm.id,
      completionId: input.completionId,
      ...row,
    })
    .onConflictDoUpdate({ target: cashCount.completionId, set: row });
  const shortMoney = roundMoney(expected - input.counted);
  if (shortMoney <= input.farm.cashShortTellMoney) {
    // Put right to no shortfall: the notice of one goes.
    await clearNoticesAbout(
      tx,
      input.farm.id,
      [input.completionId],
      input.now,
      ["cash_short"]
    );
  }
  if (shortMoney > input.farm.cashShortTellMoney) {
    const counter = await tx.query.user.findFirst({
      where: { id: input.userId },
      columns: { name: true },
    });
    await tell(
      tx,
      input.farm.id,
      {
        kind: "cash_short",
        about: { id: input.completionId },
        facts: {
          name: counter?.name ?? "",
          shortMoney,
          countedOn: farmDayOf(input.countedAt),
        },
      },
      input.now
    );
  }
  return { differs: input.counted !== expected };
};

/** One way cash came into a hand or left it, as that hand's own list shows it. */
export interface CashMovement {
  id: string;
  at: Date;
  /** Into the hand, above nothing; out of it, below. */
  amount: number;
  kind: "money" | "handover";
  /** The Money Event's Category, in both languages; nothing for a Handover. */
  categoryBn: string | null;
  categoryEn: string | null;
  /** The other end of a Handover: a person's name, or nothing for the bank. */
  otherName: string | null;
  bank: boolean;
  note: string | null;
}

/** How far back a hand's own list reads. */
const MOVEMENTS_SHOWN = 100;

/** Everything that moved cash into or out of one hand, newest first. */
export const cashMovementsOf = async (
  db: Db,
  farmId: string,
  userId: string
): Promise<CashMovement[]> => {
  const events = await db.query.moneyEvent.findMany({
    where: {
      farmId,
      paymentMethod: "cash",
      heldBy: userId,
      purseVentureId: THE_FARMS_PURSE,
    },
    columns: {
      id: true,
      occurredAt: true,
      direction: true,
      amountMoney: true,
      note: true,
    },
    with: { category: { columns: { nameBn: true, nameEn: true } } },
    orderBy: { occurredAt: "desc", id: "desc" },
    limit: MOVEMENTS_SHOWN,
  });
  const handed = await db.query.handover.findMany({
    where: { farmId, OR: [{ fromUserId: userId }, { toUserId: userId }] },
    columns: {
      id: true,
      handedAt: true,
      fromUserId: true,
      toUserId: true,
      amountMoney: true,
      note: true,
    },
    with: {
      giver: { columns: { name: true } },
      taker: { columns: { name: true } },
    },
    orderBy: { handedAt: "desc", id: "desc" },
    limit: MOVEMENTS_SHOWN,
  });
  const moved: CashMovement[] = [
    ...events.map((one) => ({
      id: one.id,
      at: one.occurredAt,
      amount: one.direction === "in" ? one.amountMoney : -one.amountMoney,
      kind: "money" as const,
      categoryBn: one.category.nameBn,
      categoryEn: one.category.nameEn,
      otherName: null,
      bank: false,
      note: one.note,
    })),
    ...handed.map((one) => {
      const outOfThisHand = one.fromUserId === userId;
      const other = outOfThisHand ? one.taker : one.giver;
      return {
        id: one.id,
        at: one.handedAt,
        amount: outOfThisHand ? -one.amountMoney : one.amountMoney,
        kind: "handover" as const,
        categoryBn: null,
        categoryEn: null,
        otherName: other?.name ?? null,
        bank: other === null,
        note: one.note,
      };
    }),
  ];
  return moved
    .toSorted(
      (a, b) => b.at.getTime() - a.at.getTime() || b.id.localeCompare(a.id)
    )
    .slice(0, MOVEMENTS_SHOWN);
};

/** A Buying Float the Farm handed out for one of its own outings, as it stands. */
export interface FarmTripFloat {
  tripId: string;
  wentTo: string;
  wentOn: Date;
  /** Who carried it: whose hand the float went into. */
  carrierId: string | null;
  carrierName: string | null;
  handedMoney: number;
  /** What the outing bought of the Farm's own: the animals and their Market toll, and the Farm's share of the
   *  outing's costs. */
  boughtMoney: number;
  /** How many of the Farm's own animals it paid for in cash. */
  animals: number;
  /** How many Ventures' Floats went on the same outing, still out: then it is counted home once, for every purse
   *  (ADR 0038). */
  venturesFloats: number;
  /** What was brought back, where it was counted home. */
  backMoney: number;
  reconciledAt: Date | null;
}

/** What some Handovers came to, to the paisa. */
const sumOf = (rows: readonly { amountMoney: number }[]): number => {
  let total = 0;
  for (const one of rows) {
    total += one.amountMoney;
  }
  return roundMoney(total);
};

/** One outing's Farm float, or nothing where no Farm float went on it. */
export const farmTripFloat = async (
  db: Db,
  farmId: string,
  tripId: string
): Promise<FarmTripFloat | null> => {
  const trip = await db.query.buyingTrip.findFirst({
    where: { id: tripId, farmId },
    columns: { id: true, wentTo: true, wentOn: true, floatReconciledAt: true },
  });
  const handed = await db.query.handover.findMany({
    where: { farmId, buyingTripId: tripId },
    columns: { float: true, amountMoney: true, toUserId: true },
    with: { taker: { columns: { name: true } } },
    orderBy: { handedAt: "asc", id: "asc" },
  });
  const outs = handed.filter((one) => one.float === "out");
  if (!(trip && outs.length > 0)) {
    return null;
  }
  const [bought, ventures] = await Promise.all([
    whatTheFloatBought(db, farmId, {
      buyingTripId: tripId,
      ventureId: null,
    }),
    db.query.ventureMovement.findMany({
      where: {
        farmId,
        buyingTripId: tripId,
        kind: "float_out",
        reconciledAt: { isNull: true },
      },
      columns: { id: true },
    }),
  ]);
  const [first] = outs;
  return {
    tripId,
    wentTo: trip.wentTo,
    wentOn: trip.wentOn,
    carrierId: first?.toUserId ?? null,
    carrierName: first?.taker?.name ?? null,
    handedMoney: sumOf(outs),
    boughtMoney: roundMoney(bought.animalsMoney + bought.tripMoney),
    animals: bought.animals,
    venturesFloats: ventures.length,
    backMoney: sumOf(handed.filter((one) => one.float === "back")),
    reconciledAt: trip.floatReconciledAt,
  };
};

/** Every Farm float still out, the oldest outing first. */
export const openFarmFloats = async (
  db: Db,
  farmId: string
): Promise<FarmTripFloat[]> => {
  const tagged = await db.query.handover.findMany({
    where: { farmId, float: "out" },
    columns: { buyingTripId: true },
  });
  const tripIds = [
    ...new Set(
      tagged.flatMap((one) => (one.buyingTripId ? [one.buyingTripId] : []))
    ),
  ];
  const floats: FarmTripFloat[] = [];
  for (const tripId of tripIds) {
    // One outing at a time: a handful are ever out.
    // oxlint-disable-next-line no-await-in-loop
    const float = await farmTripFloat(db, farmId, tripId);
    if (float && !float.reconciledAt) {
      floats.push(float);
    }
  }
  return floats.toSorted((a, b) => a.wentOn.getTime() - b.wentOn.getTime());
};

/**
 * The outing a Farm float is handed for, still open: none of its Floats counted home yet. The Farm's Float may go on
 * an outing a Venture's Float went on too — the lorry goes once for every purse that buys on it (ADR 0038).
 */
export const requireOpenFarmTrip = async (
  tx: Tx,
  farmId: string,
  tripId: string
): Promise<void> => {
  const trip = await tx.query.buyingTrip.findFirst({
    where: { id: tripId, farmId },
    columns: { id: true },
  });
  if (!trip) {
    throw new ORPCError("NOT_FOUND", { message: "No such outing" });
  }
  await assertTripIsOpen(tx, farmId, tripId);
};

/** A Handover as a **Closed Month** weighs it: when the notes moved, how much, and from and to whom. */
const handoverWeighed = (one: typeof handover.$inferInsert): Weighed => ({
  at: one.handedAt,
  amountMoney: one.amountMoney,
  purseVentureId: null,
  rest: [
    one.fromUserId ?? "",
    one.toUserId ?? "",
    one.fromAccountId ?? "",
    one.toAccountId ?? "",
  ].join("|"),
});

/** Whom a Handover was with, as a change to it is listed: the hand it went into, or the hand it left for the bank. */
const aboutHandover =
  (one: typeof handover.$inferInsert) =>
  async (tx: Tx): Promise<About> => {
    const userId = one.toUserId ?? one.fromUserId;
    const person = userId
      ? await tx.query.user.findFirst({
          where: { id: userId },
          columns: { name: true },
        })
      : undefined;
    return { about: person?.name ?? null, tagNumber: null };
  };

/**
 * Writes a Handover — the one way one is written — once a **Closed Month** has had its say: a Handover dated into a
 * month the Owner has closed is hers alone, and hers is kept for the next paper (ADR 0028).
 */
const writeHandover = async (
  tx: Tx,
  by: ChangeBy,
  row: typeof handover.$inferInsert
): Promise<void> => {
  await answerToClosedMonths(tx, by, [
    {
      recordId: row.id,
      source: "handover",
      before: undefined,
      after: handoverWeighed(row),
      about: aboutHandover(row),
    },
  ]);
  await tx.insert(handover).values(row);
};

/** Takes a Handover away — the one way one is — once a **Closed Month** has had its say, as `writeHandover` does. */
export const takeHandoverAway = async (
  tx: Tx,
  by: ChangeBy,
  row: typeof handover.$inferSelect
): Promise<void> => {
  await answerToClosedMonths(tx, by, [
    {
      recordId: row.id,
      source: "handover",
      before: handoverWeighed(row),
      after: undefined,
      about: aboutHandover(row),
    },
  ]);
  await tx.delete(handover).where(eq(handover.id, row.id));
};

/**
 * Counts a Farm float home: the cash handed out must be what the outing bought of the Farm's own — its animals, their
 * Market toll and its costs — and the cash brought back, to the taka, as a Venture's is; refused over or short with the gap.
 * What was brought back goes from the hand that carried it to the Owner's, and the outing's float is closed.
 */
export const reconcileFarmFloat = async (
  tx: Tx,
  input: {
    farmId: string;
    tripId: string;
    cashBackMoney: number;
    ownerId: string;
    role: RoleName;
    now: Date;
    by: ChangeBy;
  }
): Promise<void> => {
  // Behind the Farm lock, as every money path is: two counts sent at once would both find the float open and both
  // book what came back.
  await lockTheFarm(tx, input.farmId);
  // Only the Farm's own count closes the Farm's Float: a Venture's Float on the same outing may have been counted home
  // already (ADR 0038).
  const trip = await tx.query.buyingTrip.findFirst({
    where: { id: input.tripId, farmId: input.farmId },
    columns: { floatReconciledAt: true },
  });
  if (!trip) {
    throw new ORPCError("NOT_FOUND", { message: "No such outing" });
  }
  if (trip.floatReconciledAt) {
    throw new ORPCError("BAD_REQUEST", {
      message: "This outing's float was already counted home",
      data: { refusal: "float_already_reconciled" },
    });
  }
  const float = await farmTripFloat(tx, input.farmId, input.tripId);
  if (!float) {
    throw new ORPCError("BAD_REQUEST", {
      message: "No float was handed out for this outing",
      data: { refusal: "no_float_on_the_trip" },
    });
  }
  const gapMoney = roundMoney(
    float.handedMoney -
      float.boughtMoney -
      float.backMoney -
      input.cashBackMoney
  );
  if (gapMoney !== 0) {
    throw new ORPCError("BAD_REQUEST", {
      message:
        gapMoney > 0
          ? "More went out than the outing bought and brought back"
          : "The outing bought and brought back more than went out",
      data: {
        refusal: gapMoney > 0 ? "float_short" : "float_over",
        gapMoney: Math.abs(gapMoney),
      },
    });
  }
  if (input.cashBackMoney > 0 && float.carrierId !== input.ownerId) {
    await writeHandover(tx, input.by, {
      id: uuidv7(input.now),
      farmId: input.farmId,
      fromUserId: float.carrierId,
      toUserId: input.ownerId,
      amountMoney: input.cashBackMoney,
      handedAt: input.now,
      reference: null,
      note: null,
      buyingTripId: input.tripId,
      float: "back",
      recordedBy: input.ownerId,
      recordedByRole: input.role,
      recordedAt: input.now,
    });
  }
  await tx
    .update(buyingTrip)
    .set({ floatReconciledAt: input.now, floatReconciledBy: input.ownerId })
    .where(eq(buyingTrip.id, input.tripId));
};

/**
 * A Farm Float's count taken back — the cash back typed wrong, or counted too soon: the cash it handed back to the Owner
 * goes, and the outing is open again to take its costs and be counted afresh. Refused once a count of either hand since
 * stands on that cash.
 */
export const uncountFarmFloat = async (
  tx: Tx,
  input: { farmId: string; tripId: string; by: ChangeBy }
): Promise<void> => {
  await lockTheFarm(tx, input.farmId);
  const trip = await tx.query.buyingTrip.findFirst({
    where: { id: input.tripId, farmId: input.farmId },
    columns: { floatReconciledAt: true },
  });
  if (!trip?.floatReconciledAt) {
    throw new ORPCError("BAD_REQUEST", {
      message: "That float has not been counted home",
      data: { refusal: "float_not_counted" },
    });
  }
  const back = await tx.query.handover.findFirst({
    where: { farmId: input.farmId, buyingTripId: input.tripId, float: "back" },
  });
  if (back) {
    const hands = [back.fromUserId, back.toUserId].filter(
      (one): one is string => one !== null
    );
    const since = await tx.query.cashCount.findFirst({
      where: {
        farmId: input.farmId,
        userId: { in: hands },
        countedAt: { gte: back.handedAt },
      },
      columns: { id: true },
    });
    if (since) {
      throw new ORPCError("BAD_REQUEST", {
        message: "A cash count since stands on the cash it brought back",
        data: { refusal: "counted_since" },
      });
    }
    await takeHandoverAway(tx, input.by, back);
  }
  await tx
    .update(buyingTrip)
    .set({ floatReconciledAt: null, floatReconciledBy: null })
    .where(eq(buyingTrip.id, input.tripId));
};

/** One end of a Handover: a person's hand, or the bank. */
export type HandEnd =
  | { userId: string }
  | { bank: true }
  /** One of the Farm's own mobile money numbers or bank accounts, named. */
  | { farmAccountId: string };

/** A deposit of a Venture's sale cash into its Venture Account, naming the Sales whose notes it carries. */
export interface IntoAVenture {
  ventureId: string;
  saleIds: readonly string[];
}

const userOf = (end: HandEnd): string | null =>
  "userId" in end ? end.userId : null;

const accountOf = (end: HandEnd): string | null =>
  "farmAccountId" in end ? end.farmAccountId : null;

/**
 * Whether a Handover goes nowhere: a hand to itself, the bank to the bank unnamed, or one Farm Account to itself. Mobile money
 * to the bank — two named accounts — is a Handover with no hand at either end.
 */
const goesNowhere = (from: HandEnd, to: HandEnd): boolean => {
  const fromUserId = userOf(from);
  const fromAccountId = accountOf(from);
  const toAccountId = accountOf(to);
  const sameHand = fromUserId !== null && fromUserId === userOf(to);
  const noHandNoAccounts =
    fromUserId === null &&
    userOf(to) === null &&
    (fromAccountId === null || toAccountId === null);
  const sameAccount = fromAccountId !== null && fromAccountId === toAccountId;
  return sameHand || noHandNoAccounts || sameAccount;
};

/** That a Handover's named account is one of this farm's and not retired. */
const assertAnOpenAccount = async (
  tx: Tx,
  farmId: string,
  farmAccountId: string | null
) => {
  if (!farmAccountId) {
    return;
  }
  const account = await tx.query.farmAccount.findFirst({
    where: { id: farmAccountId, farmId },
    columns: { retiredAt: true },
  });
  if (!account) {
    throw new ORPCError("BAD_REQUEST", {
      message: "No such Farm Account",
      data: { refusal: "names_no_farm_account" },
    });
  }
  if (account.retiredAt) {
    throw new ORPCError("BAD_REQUEST", {
      message: "That Farm Account has been retired",
      data: { refusal: "farm_account_retired" },
    });
  }
};

/**
 * That each named account end is open, and that the bank is left unnamed only while the farm has no bank account open
 * to name: once it has, a deposit says which.
 */
const assertTheAccountEnds = async (
  tx: Tx,
  farmId: string,
  from: HandEnd,
  to: HandEnd
) => {
  await assertAnOpenAccount(tx, farmId, accountOf(from));
  await assertAnOpenAccount(tx, farmId, accountOf(to));
  if (!("bank" in from || "bank" in to)) {
    return;
  }
  const open = await tx.query.farmAccount.findFirst({
    where: { farmId, kind: "bank", retiredAt: { isNull: true } },
    columns: { id: true },
  });
  if (open) {
    throw new ORPCError("BAD_REQUEST", {
      message:
        "Say which of the Farm's bank accounts it went into or came out of",
      data: { refusal: "names_no_farm_account" },
    });
  }
};

/**
 * A Venture's sale cash banked: from the hand that took it at the livestock market into its Venture Account, with the slip. Each Sale
 * must be that Venture's, held in that hand and not deposited before; the amount is theirs to the taka. Their `sale_in`
 * movements are written now, dated the day it went in and carrying the slip — the account holds what the bank holds.
 */
const depositSaleCash = async (
  tx: Tx,
  input: {
    farmId: string;
    fromUserId: string | null;
    into: IntoAVenture;
    amountMoney: number;
    handedAt: Date;
    reference: string | null;
    note: string | null;
    recordedBy: string;
    recordedByRole: RoleName;
    now: Date;
    by: ChangeBy;
  }
): Promise<{ id: string }> => {
  if (!input.fromUserId) {
    throw new ORPCError("BAD_REQUEST", {
      message: "A Venture's sale cash is deposited from the hand that took it",
      data: { refusal: "handover_goes_nowhere" },
    });
  }
  if (!input.reference) {
    throw new ORPCError("BAD_REQUEST", {
      message: "The bank's end of a Handover needs its slip or check",
      data: { refusal: "bank_needs_a_slip" },
    });
  }
  // Behind the lock every count of a Venture's money takes: a Sale is deposited once.
  await lockTheFarm(tx, input.farmId);
  const deposited = await tx.query.ventureMovement.findMany({
    where: {
      farmId: input.farmId,
      kind: "sale_in",
      saleId: { in: [...input.into.saleIds] },
    },
    columns: { saleId: true },
  });
  if (deposited.length > 0) {
    throw new ORPCError("BAD_REQUEST", {
      message: "That Sale's money has been deposited already",
      data: { refusal: "already_deposited" },
    });
  }
  const held = await heldSalesOf(tx, input.farmId, {
    ventureId: input.into.ventureId,
  });
  const carried = input.into.saleIds.map((saleId) =>
    held.find((one) => one.saleId === saleId && one.heldBy === input.fromUserId)
  );
  if (carried.some((one) => one === undefined)) {
    throw new ORPCError("BAD_REQUEST", {
      message: "That Sale's cash is not held in this hand for this Venture",
      data: { refusal: "not_held_here" },
    });
  }
  const sales = carried.filter((one) => one !== undefined);
  const totalMoney = roundMoney(
    sales.reduce((sum, one) => sum + one.amount, 0)
  );
  if (roundMoney(input.amountMoney) !== totalMoney) {
    throw new ORPCError("BAD_REQUEST", {
      message: `Those Sales come to ${totalMoney}`,
      data: { refusal: "amount_changed", totalMoney },
    });
  }
  const id = uuidv7(input.now);
  await writeHandover(tx, input.by, {
    id,
    farmId: input.farmId,
    fromUserId: input.fromUserId,
    toUserId: null,
    ventureId: input.into.ventureId,
    amountMoney: totalMoney,
    handedAt: input.handedAt,
    reference: input.reference,
    note: input.note,
    recordedBy: input.recordedBy,
    recordedByRole: input.recordedByRole,
    recordedAt: input.now,
  });
  for (const one of sales) {
    // oxlint-disable-next-line no-await-in-loop -- one movement per Sale, as the account reads them
    await tx.insert(ventureMovement).values({
      id: uuidv7(input.now),
      farmId: input.farmId,
      ventureId: one.ventureId,
      kind: "sale_in",
      saleId: one.saleId,
      handoverId: id,
      amountMoney: one.amount,
      movedOn: farmDayOf(input.handedAt),
      reference: input.reference,
      recordedBy: input.recordedBy,
      createdAt: input.now,
    });
  }
  return { id };
};

/**
 * Cash passed from one hand to another, or to the bank or out of it. Refused from the bank to the bank, from a hand to
 * itself, to a person who holds no cash on this farm, and — the bank being one end — without its slip. From a hand the
 * farm's books name, whether or not its person still holds a Role: a Manager who has left still has the notes until
 * they are handed over.
 */
export const recordHandover = async (
  tx: Tx,
  input: {
    farmId: string;
    from: HandEnd;
    to: HandEnd | IntoAVenture;
    amountMoney: number;
    handedAt: Date;
    reference: string | null;
    note: string | null;
    /** The Farm's own outing this cash is the Buying Float for, where it is one. */
    buyingTripId?: string;
    recordedBy: string;
    recordedByRole: RoleName;
    now: Date;
    by: ChangeBy;
  }
): Promise<{ id: string }> => {
  if ("ventureId" in input.to) {
    return await depositSaleCash(tx, {
      ...input,
      fromUserId: userOf(input.from),
      into: input.to,
    });
  }
  if (input.buyingTripId) {
    // Behind the Farm lock, as counting the float home is: a float given while it is counted home would land on an
    // outing already closed.
    await lockTheFarm(tx, input.farmId);
    await requireOpenFarmTrip(tx, input.farmId, input.buyingTripId);
  }
  const fromUserId = userOf(input.from);
  const toUserId = userOf(input.to);
  const fromAccountId = accountOf(input.from);
  const toAccountId = accountOf(input.to);
  if (goesNowhere(input.from, input.to)) {
    throw new ORPCError("BAD_REQUEST", {
      message:
        "Cash is handed from one hand to another, or to or from the bank",
      data: { refusal: "handover_goes_nowhere" },
    });
  }
  const bankIsAnEnd = fromUserId === null || toUserId === null;
  if (bankIsAnEnd && !input.reference) {
    throw new ORPCError("BAD_REQUEST", {
      message: "The bank's end of a Handover needs its slip or check",
      data: { refusal: "bank_needs_a_slip" },
    });
  }
  await assertTheAccountEnds(tx, input.farmId, input.from, input.to);
  const holders = await holdersOf(tx, input.farmId, CASH_HOLDING_ROLES);
  const handsNamed =
    fromUserId && !holders.includes(fromUserId)
      ? await handsOf(tx, input.farmId)
      : null;
  const mayGive =
    fromUserId === null ||
    holders.includes(fromUserId) ||
    (handsNamed?.has(fromUserId) ?? false);
  const mayTake = toUserId === null || holders.includes(toUserId);
  if (!(mayGive && mayTake)) {
    throw new ORPCError("BAD_REQUEST", {
      message: "Only the Owner or a Manager holds the farm's cash",
      data: { refusal: "holds_no_cash" },
    });
  }
  const id = uuidv7(input.now);
  await writeHandover(tx, input.by, {
    id,
    farmId: input.farmId,
    fromUserId,
    toUserId,
    fromAccountId,
    toAccountId,
    amountMoney: input.amountMoney,
    handedAt: input.handedAt,
    reference: input.reference,
    note: input.note,
    buyingTripId: input.buyingTripId ?? null,
    float: input.buyingTripId ? "out" : null,
    recordedBy: input.recordedBy,
    recordedByRole: input.recordedByRole,
    recordedAt: input.now,
  });
  return { id };
};

/** A Handover as the trail records it. */
export const readHandover = async (tx: Tx, id: string) =>
  (await tx.query.handover.findFirst({ where: { id } })) ?? null;
