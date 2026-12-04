import type { Database } from "@OpenFarm/db";
import { and, eq, gte, isNull, lt, sql } from "@OpenFarm/db/operators";
import {
  counterparty,
  intake,
  internalSale,
  sale,
} from "@OpenFarm/db/schema/fattening";
import { animal } from "@OpenFarm/db/schema/herd";
import {
  MONEY_APPROVALS,
  MONEY_DIRECTIONS,
  PAYMENT_METHODS,
  moneyCategory,
  moneyEvent,
} from "@OpenFarm/db/schema/money";
import { farmDayOf, tagNumberAsWritten } from "@OpenFarm/domain";
import { currencySign, latinDigitsOf } from "@OpenFarm/i18n";
import type { SQL } from "drizzle-orm";
import { z } from "zod";

/**
 * What the money register is narrowed to, asked of the farm rather than of the rows a phone holds: a year has more entries
 * than the register is sent, and a filter over those alone missed the older ones and left the totals above it standing for
 * everything.
 */
export const registerFilterInput = {
  direction: z.enum(MONEY_DIRECTIONS).optional(),
  categoryId: z.string().optional(),
  approval: z.enum(MONEY_APPROVALS).optional(),
  /** One way of paying, whichever account. */
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  /** One Farm Account: the book read against its statement. */
  farmAccountId: z.string().optional(),
  /** Words in it: its Category, with whom, its note or reference, an animal's tag, or the sum itself. */
  search: z.string().trim().max(100).optional(),
};

const registerFilter = z.object(registerFilterInput);
export type RegisterFilter = z.infer<typeof registerFilter>;

/** Typed words as a pattern found anywhere, with nothing in them read as a wildcard. */
const anywhere = (words: string): string =>
  `%${words.replaceAll(/[\\%_]/gu, String.raw`\$&`)}%`;

/** A sum as somebody types it — ৬,০০০ or 6000 — or nothing where it is not one. */
const sumTyped = (words: string): string | null => {
  const read = latinDigitsOf(words)
    .replaceAll(currencySign(), "")
    .replaceAll(/[,\s]/gu, "");
  return /^\d{1,12}(?:\.\d{1,2})?$/u.test(read) ? read : null;
};

const saying = (table: typeof moneyEvent, words: string): SQL => {
  const said = anywhere(words);
  const tag = anywhere(tagNumberAsWritten(words));
  const sum = sumTyped(words);
  /** Her Intake, her Sale or an Internal Sale of her, which is what an entry for an animal was booked from. */
  const ofHer = (record: typeof intake | typeof sale | typeof internalSale) =>
    sql`${table.sourceId} in (select ${record.id} from ${record} inner join ${animal} on ${animal.id} = ${record.animalId} where ${animal.farmId} = ${table.farmId} and ${animal.tagNumber} ilike ${tag})`;
  return sql`(${sql.join(
    [
      sql`${table.note} ilike ${said}`,
      sql`${table.reference} ilike ${said}`,
      sql`exists (select 1 from ${moneyCategory} where ${moneyCategory.id} = ${table.categoryId} and (${moneyCategory.nameBn} ilike ${said} or ${moneyCategory.nameEn} ilike ${said}))`,
      sql`exists (select 1 from ${counterparty} where ${counterparty.id} = ${table.counterpartyId} and ${counterparty.name} ilike ${said})`,
      ofHer(intake),
      ofHer(sale),
      ofHer(internalSale),
      ...(sum === null ? [] : [sql`${table.amountMoney} = ${sum}::numeric`]),
    ],
    sql` or `
  )})`;
};

/** Whether an entry is one the register is narrowed to; every one where it is narrowed to nothing. */
export const narrowedTo =
  (filter: RegisterFilter) =>
  (table: typeof moneyEvent): SQL =>
    and(
      sql`true`,
      filter.direction ? eq(table.direction, filter.direction) : undefined,
      filter.categoryId ? eq(table.categoryId, filter.categoryId) : undefined,
      filter.approval ? eq(table.approval, filter.approval) : undefined,
      filter.paymentMethod
        ? eq(table.paymentMethod, filter.paymentMethod)
        : undefined,
      filter.farmAccountId
        ? eq(table.farmAccountId, filter.farmAccountId)
        : undefined,
      filter.search ? saying(table, filter.search) : undefined
    ) ?? sql`true`;

/** Whose money, in which period. */
interface PurseInAPeriod {
  ventureId: string | undefined;
  from: Date;
  until: Date;
}

const inThePurse = (farmId: string, ventureId?: string) =>
  and(
    eq(moneyEvent.farmId, farmId),
    ventureId === undefined
      ? isNull(moneyEvent.purseVentureId)
      : eq(moneyEvent.purseVentureId, ventureId)
  );

/** Every Category something in a period was booked under, whatever the register is narrowed to: what it can be narrowed by. */
export const categoriesIn = (
  db: Pick<Database, "selectDistinct">,
  farmId: string,
  { ventureId, from, until }: PurseInAPeriod
) =>
  db
    .selectDistinct({
      id: moneyCategory.id,
      categoryBn: moneyCategory.nameBn,
      categoryEn: moneyCategory.nameEn,
    })
    .from(moneyEvent)
    .innerJoin(moneyCategory, eq(moneyCategory.id, moneyEvent.categoryId))
    .where(
      and(
        inThePurse(farmId, ventureId),
        gte(moneyEvent.occurredAt, from),
        lt(moneyEvent.occurredAt, until)
      )
    );

/** How much money waits for the Owner, in any period, and the farm day of the oldest of it: the page opens on this month, and
 *  what has waited since the last is not out of sight in it. */
export const waitingForTheOwner = async (
  db: Pick<Database, "select">,
  farmId: string,
  ventureId: string | undefined
): Promise<{ count: number; since: string | null }> => {
  const [row] = await db
    .select({
      count: sql<number>`count(*)::int`,
      since: sql<Date | null>`min(${moneyEvent.occurredAt})`.mapWith(
        moneyEvent.occurredAt
      ),
    })
    .from(moneyEvent)
    .where(
      and(inThePurse(farmId, ventureId), eq(moneyEvent.approval, "awaiting"))
    );
  return {
    count: row?.count ?? 0,
    since: row?.since ? farmDayOf(row.since) : null,
  };
};

/** How far back what the farm enters most is read. */
const LATELY_DAYS = 183;
const DAY_MS = 86_400_000;

/** How many times money was entered by hand under each Category lately. */
export const enteredLately = async (
  db: Pick<Database, "select">,
  farmId: string,
  now: Date
): Promise<Map<string, number>> => {
  const rows = await db
    .select({
      categoryId: moneyEvent.categoryId,
      times: sql<number>`count(*)::int`,
    })
    .from(moneyEvent)
    .where(
      and(
        inThePurse(farmId),
        eq(moneyEvent.source, "by_hand"),
        gte(
          moneyEvent.occurredAt,
          new Date(now.getTime() - LATELY_DAYS * DAY_MS)
        )
      )
    )
    .groupBy(moneyEvent.categoryId);
  return new Map(rows.map((row) => [row.categoryId, row.times]));
};
