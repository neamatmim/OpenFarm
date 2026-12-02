import { uuidv7 as newId } from "@OpenFarm/db/ids";
import { and, asc, eq, sql } from "@OpenFarm/db/operators";
import { counterparty } from "@OpenFarm/db/schema/fattening";
import { nameAsCompared } from "@OpenFarm/domain";

import type { Tx } from "./audit";

/** A name as the farm keeps it: one Unicode form — য় typed as one letter or as য and its nukta is the same name —
 *  trimmed. It is compared as `nameAsCompared` compares names (`knownAs`). */
const oneForm = (name: string) => name.normalize("NFC").trim();

/** The trader this farm wrote down by this name, whatever letters were capitalized, however the keyboard spelled its
 *  letters and however many spaces were typed between its words — compared as `nameAsCompared` compares names, so a
 *  screen that offers him by name offers the man the farm books to; the first where two differ only so. Asked by the
 *  sheets as a Sale finds him, so what they say of his debts is said of the man the Sale goes to. */
export const knownAs = async (
  tx: Pick<Tx, "select">,
  farmId: string,
  name: string
) => {
  const [known] = await tx
    .select({
      id: counterparty.id,
      name: counterparty.name,
      address: counterparty.address,
      phone: counterparty.phone,
    })
    .from(counterparty)
    .where(
      and(
        eq(counterparty.farmId, farmId),
        sql`lower(btrim(regexp_replace(normalize(${counterparty.name}, NFC), '[[:space:]]+', ' ', 'g'))) = ${nameAsCompared(name)}`
      )
    )
    .orderBy(asc(counterparty.createdAt), asc(counterparty.id))
    .limit(1);
  return known;
};

/**
 * Every Counterparty of the farm kept under this one's name as `nameAsCompared` compares it — himself, and any written
 * down twice before the farm compared names without their capitals — so what is asked of one man finds all his records.
 */
export const sameBuyerIds = async (
  tx: Pick<Tx, "select">,
  farmId: string,
  counterpartyId: string
): Promise<string[]> => {
  const [his] = await tx
    .select({ name: counterparty.name })
    .from(counterparty)
    .where(
      and(eq(counterparty.farmId, farmId), eq(counterparty.id, counterpartyId))
    );
  if (!his) {
    return [];
  }
  const rows = await tx
    .select({ id: counterparty.id })
    .from(counterparty)
    .where(
      and(
        eq(counterparty.farmId, farmId),
        sql`lower(btrim(regexp_replace(normalize(${counterparty.name}, NFC), '[[:space:]]+', ' ', 'g'))) = ${nameAsCompared(his.name)}`
      )
    );
  return rows.map((row) => row.id);
};

/**
 * The trader, recorded once per Farm — the same person whether the farm is buying from him or
 * selling to him, which is the whole point of one Counterparty and not a seller column here and
 * a buyer column there.
 *
 * Found by name rather than chosen from a list, because that is how the Manager knows him: a
 * farm does not carry a customer database, it carries the names of the people it deals with — and
 * found whatever letters she capitalized today, the first written down where two differ only so.
 */
export const counterpartyNamed = async (
  tx: Tx,
  farmId: string,
  said: { id?: string; name: string; address?: string; phone?: string },
  now: Date
): Promise<string> => {
  // Chosen from the farm's list (the Owner, 2026-12-02): that man and no other, whatever his name was typed as — a
  // name put right since, or two that look alike, never sends the record to somebody else. One that is not this
  // farm's falls back to the name, as a sheet with nothing chosen does.
  const chosen = said.id
    ? await tx.query.counterparty.findFirst({
        where: { id: said.id, farmId },
        columns: { id: true, name: true, address: true, phone: true },
      })
    : undefined;
  const known = chosen ?? (await knownAs(tx, farmId, said.name));
  if (known) {
    // An address or a phone the farm did not have before is worth keeping; one it already has
    // is not overwritten, because the man standing at the lorry today may not be the one who
    // gave his number last year and a merge should never lose what was already known.
    const learned = {
      ...(known.address === null && said.address
        ? { address: said.address }
        : {}),
      ...(known.phone === null && said.phone ? { phone: said.phone } : {}),
    };
    if (Object.keys(learned).length > 0) {
      await tx
        .update(counterparty)
        .set(learned)
        .where(eq(counterparty.id, known.id));
    }
    return known.id;
  }
  const id = newId(now);
  // Two phones naming the same new trader at once write him once: the second finds the first rather than failing.
  const [written] = await tx
    .insert(counterparty)
    .values({
      id,
      farmId,
      // Kept in the one form it is compared in.
      name: oneForm(said.name),
      address: said.address ?? null,
      phone: said.phone ?? null,
      createdAt: now,
    })
    .onConflictDoNothing({ target: [counterparty.farmId, counterparty.name] })
    .returning({ id: counterparty.id });
  if (written) {
    return written.id;
  }
  const already = await knownAs(tx, farmId, said.name);
  if (!already) {
    throw new Error(`Counterparty ${said.name} was neither written nor found`);
  }
  return already.id;
};
