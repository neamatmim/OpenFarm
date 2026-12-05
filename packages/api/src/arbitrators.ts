import type { Database } from "@OpenFarm/db";
import { nameAsCompared } from "@OpenFarm/domain";

/** How many the signing sheet offers: the few a farm's area turns to, not every name ever typed. */
const OFFERED = 12;

/**
 * The Arbitrators the farm's Agreements and offers have named before, as they were written — the most named first, then
 * the latest — so the signing sheet can offer them and a man is written the same way on every paper (the Owner,
 * 2026-12-06). Only offered, never filled in: each Agreement's two parties name theirs afresh. Two typings of one name
 * are one, written as it was written most.
 */
export const arbitratorsNamed = async (
  db: Pick<Database, "query">,
  farmId: string
): Promise<string[]> => {
  const [signed, offered] = await Promise.all([
    db.query.investmentAgreement.findMany({
      where: { farmId },
      columns: { arbitrator: true, createdAt: true },
    }),
    db.query.agreementOffer.findMany({
      where: { farmId },
      columns: { arbitrator: true, offeredAt: true },
    }),
  ]);
  const named = [
    ...signed.map((one) => ({ text: one.arbitrator, at: one.createdAt })),
    ...offered.map((one) => ({ text: one.arbitrator, at: one.offeredAt })),
  ];
  const byName = new Map<
    string,
    { many: number; last: number; writings: Map<string, number> }
  >();
  for (const { text, at } of named) {
    const written = text.trim();
    const key = nameAsCompared(written);
    if (key === "") {
      continue;
    }
    const one = byName.get(key) ?? { many: 0, last: 0, writings: new Map() };
    one.many += 1;
    one.last = Math.max(one.last, at.getTime());
    one.writings.set(written, (one.writings.get(written) ?? 0) + 1);
    byName.set(key, one);
  }
  return [...byName.values()]
    .toSorted((a, b) => b.many - a.many || b.last - a.last)
    .slice(0, OFFERED)
    .map(
      (one) => [...one.writings].toSorted((a, b) => b[1] - a[1])[0]?.[0] ?? ""
    );
};
