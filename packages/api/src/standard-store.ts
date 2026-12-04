/* oxlint-disable no-await-in-loop */
import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import type { RoleName } from "@OpenFarm/db/schema/farm";
import { feedItem, ration } from "@OpenFarm/db/schema/feed";
import { drugProduct, notifiableDisease } from "@OpenFarm/db/schema/health";
import { farmProduct } from "@OpenFarm/db/schema/store-sale";
import type {
  StandardFeedKey,
  StandardKind,
  StandardMoreFeedKey,
  StandardProductKey,
} from "@OpenFarm/domain";
import {
  STANDARD_DRUGS,
  STANDARD_FARM_PRODUCTS,
  STANDARD_FEED_ITEMS,
  STANDARD_MORE_FEED_KEYS,
  STANDARD_MORE_FEEDS,
  STANDARD_NOTIFIABLE_DISEASES,
  STANDARD_PRODUCT_KEYS,
  STANDARD_RATIONS,
  namesTheDisease,
  rationLineOf,
} from "@OpenFarm/domain";

import type { Trail, Tx } from "./audit";
import {
  bandColumns,
  expectedGainColumns,
  publishRationVersion,
  refuseFeedsNotFed,
} from "./feed-store";
import { nameTaken } from "./names";
import { seenWhenDone } from "./writes-seen";

/** Who is starting the farm with the standard lists, and when. */
interface Starter {
  farmId: string;
  actorId: string;
  roleUsed: RoleName;
  now: Date;
}

/** What the farm was given, by the Bangla names it now has. Empty where it already had them all. */
export interface StandardAdded {
  feedItems: string[];
  rations: string[];
  drugs: string[];
  diseases: string[];
  products: string[];
}

/** Every feed the standard lists name: those that come together, and those chosen one by one. */
const ANY_STANDARD_FEED = { ...STANDARD_FEED_ITEMS, ...STANDARD_MORE_FEEDS };
export type AnyStandardFeedKey = StandardFeedKey | StandardMoreFeedKey;

/** The Feed Items the Rations name, as well as every one when the Owner asked for the feed store. */
const feedKeysOf = (kinds: readonly StandardKind[]): StandardFeedKey[] => {
  if (kinds.includes("feed")) {
    return Object.keys(STANDARD_FEED_ITEMS) as StandardFeedKey[];
  }
  if (!kinds.includes("rations")) {
    return [];
  }
  const named = new Set<StandardFeedKey>();
  for (const one of Object.values(STANDARD_RATIONS)) {
    for (const [key] of one.items) {
      named.add(key);
    }
  }
  return [...named];
};

/** A list's rows as they are named, to be held against the standard's names. */
type Named = readonly { id: string; nameBn: string; nameEn: string | null }[];

/** The standard feeds of `keys` the farm does not call by either of their names already. */
const feedsNotHad = (
  have: Named,
  keys: readonly AnyStandardFeedKey[]
): AnyStandardFeedKey[] =>
  keys.filter((key) => !nameTaken(have, ANY_STANDARD_FEED[key]));

/** Every standard feed the farm does not have, by its names, and whether it is one to be chosen on its own. */
export const feedsToOffer = (have: Named) => {
  const more: readonly string[] = STANDARD_MORE_FEED_KEYS;
  return feedsNotHad(
    have,
    Object.keys(ANY_STANDARD_FEED) as AnyStandardFeedKey[]
  ).map((key) => ({
    key,
    ...ANY_STANDARD_FEED[key],
    more: more.includes(key),
  }));
};

/** The standard Farm Products the farm does not have, by their names and what each is sold by. */
export const productsToOffer = (have: Named) =>
  STANDARD_PRODUCT_KEYS.filter(
    (key) => !nameTaken(have, STANDARD_FARM_PRODUCTS[key])
  ).map((key) => ({ key, ...STANDARD_FARM_PRODUCTS[key] }));

const addFeedItems = async (
  tx: Tx,
  trail: Trail,
  starter: Starter,
  keys: readonly AnyStandardFeedKey[]
): Promise<string[]> => {
  // A name the farm already has, in either language — its own, or one it retired — is left as the farm's.
  const have = await tx.query.feedItem.findMany({
    where: { farmId: starter.farmId },
    columns: { id: true, nameBn: true, nameEn: true },
  });
  const wanted = feedsNotHad(have, keys);
  if (wanted.length === 0) {
    return [];
  }
  const added = await tx
    .insert(feedItem)
    .values(
      wanted.map((key) => ({
        id: uuidv7(starter.now),
        farmId: starter.farmId,
        nameBn: ANY_STANDARD_FEED[key].bn,
        nameEn: ANY_STANDARD_FEED[key].en,
        unit: "kg" as const,
        createdBy: starter.actorId,
        createdAt: starter.now,
      }))
    )
    .onConflictDoNothing()
    .returning();
  for (const row of added) {
    await trail(tx, {
      entity: "feed_item",
      entityId: row.id,
      action: "create",
      after: { nameBn: row.nameBn, nameEn: row.nameEn, unit: row.unit },
    });
  }
  return added.map((row) => row.nameBn);
};

/** On the farm's list of what it makes: none of it made yet, and no price. */
const addProducts = async (
  tx: Tx,
  trail: Trail,
  starter: Starter,
  keys: readonly StandardProductKey[]
): Promise<string[]> => {
  const have = await tx.query.farmProduct.findMany({
    where: { farmId: starter.farmId },
    columns: { id: true, nameBn: true, nameEn: true },
  });
  const wanted = productsToOffer(have).filter((one) => keys.includes(one.key));
  if (wanted.length === 0) {
    return [];
  }
  const added = await tx
    .insert(farmProduct)
    .values(
      wanted.map((one) => ({
        id: uuidv7(starter.now),
        farmId: starter.farmId,
        nameBn: one.bn,
        nameEn: one.en,
        unit: one.unit,
        createdBy: starter.actorId,
        createdAt: starter.now,
      }))
    )
    .onConflictDoNothing()
    .returning();
  for (const row of added) {
    await trail(tx, {
      entity: "farm_product",
      entityId: row.id,
      action: "create",
      after: row,
    });
  }
  return added.map((row) => row.nameBn);
};

const addRations = async (
  tx: Tx,
  trail: Trail,
  starter: Starter
): Promise<string[]> => {
  const items = await tx.query.feedItem.findMany({
    where: { farmId: starter.farmId },
    columns: {
      id: true,
      nameBn: true,
      nameEn: true,
      unit: true,
      retiredAt: true,
    },
  });
  const idOf = (key: StandardFeedKey): string => {
    const names = STANDARD_FEED_ITEMS[key];
    // The feed as the farm has it: under the standard's Bangla, or — given a Bangla of the farm's own — by either
    // name, as `feedsNotHad` found the farm already had it and added none.
    const found =
      items.find((item) => item.nameBn === names.bn) ??
      items.find((item) => nameTaken([item], names));
    if (!found) {
      throw new Error(
        `The standard feed ${key} was not added before its Ration`
      );
    }
    return found.id;
  };
  const added: string[] = [];
  for (const one of Object.values(STANDARD_RATIONS)) {
    // Written for any weight, unless the standard says which.
    const band = "band" in one ? one.band : { fromKg: null, toKg: null };
    // What the published trials say it should put on the animals that eat it, where the standard gives a figure.
    const expectedGain = "gain" in one ? one.gain : null;
    const [made] = await tx
      .insert(ration)
      .values({
        id: uuidv7(starter.now),
        farmId: starter.farmId,
        nameBn: one.name.bn,
        nameEn: one.name.en,
        ...bandColumns(band),
        ...expectedGainColumns(expectedGain),
        createdAt: starter.now,
      })
      .onConflictDoNothing()
      .returning({ id: ration.id });
    if (!made) {
      continue;
    }
    const lines = one.items.map((line) => rationLineOf(line, idOf));
    // Held as a Ration saved by hand is: the farm's own feed may be one it has retired, or one it counts in bundles.
    refuseFeedsNotFed(items, lines);
    const number = await publishRationVersion(tx, {
      farmId: starter.farmId,
      rationId: made.id,
      items: lines,
      note: "note" in one ? one.note : null,
      actorId: starter.actorId,
      roleUsed: starter.roleUsed,
      now: starter.now,
    });
    // The same after as a Ration saved by hand, so its history reads the same.
    await trail(tx, {
      entity: "ration",
      entityId: made.id,
      action: "create",
      after: { name: one.name.bn, number, items: lines, band, expectedGain },
    });
    added.push(one.name.bn);
  }
  return added;
};

/** The standard medicines the farm does not call by either of their names already. */
export const drugsNotHad = (
  have: readonly { id: string; nameBn: string; nameEn: string | null }[]
) => Object.values(STANDARD_DRUGS).filter((name) => !nameTaken(have, name));

/** On the Drug List without withdrawal days: nothing may prescribe them until the Vet has written the label's. */
const addDrugs = async (
  tx: Tx,
  trail: Trail,
  starter: Starter
): Promise<string[]> => {
  // A name the farm already has, in either language — its own, or one the Vet retired — is left as the farm's.
  const have = await tx.query.drugProduct.findMany({
    where: { farmId: starter.farmId },
    columns: { id: true, nameBn: true, nameEn: true },
  });
  const wanted = drugsNotHad(have);
  if (wanted.length === 0) {
    return [];
  }
  const added = await tx
    .insert(drugProduct)
    .values(
      wanted.map((name) => ({
        id: uuidv7(starter.now),
        farmId: starter.farmId,
        nameBn: name.bn,
        nameEn: name.en,
        addedBy: starter.actorId,
        addedByRole: starter.roleUsed,
        createdAt: starter.now,
      }))
    )
    .onConflictDoNothing()
    .returning();
  for (const row of added) {
    await trail(tx, {
      entity: "drug_product",
      entityId: row.id,
      action: "create",
      after: {
        nameBn: row.nameBn,
        milkWithdrawalDays: null,
        meatWithdrawalDays: null,
      },
    });
  }
  return added.map((row) => row.nameBn);
};

const addDiseases = async (
  tx: Tx,
  trail: Trail,
  starter: Starter
): Promise<string[]> => {
  // A standard disease the farm already lists under any of its names is not added again: "ক্ষুরা রোগ" beside the farm's
  // "খুরা রোগ" was one disease twice on the Vet's list. Either way round — the farm's name may be one of the standard's
  // other names, or the standard's one of the farm's.
  const listed = await tx.query.notifiableDisease.findMany({
    where: { farmId: starter.farmId },
    columns: { nameBn: true, nameEn: true, otherNames: true },
  });
  const missing = STANDARD_NOTIFIABLE_DISEASES.filter((standard) => {
    const asListed = {
      nameBn: standard.bn,
      nameEn: standard.en,
      otherNames: standard.otherNames,
    };
    return !listed.some(
      (one) =>
        namesTheDisease(one, { bn: standard.bn, en: standard.en }) ||
        namesTheDisease(asListed, { bn: one.nameBn, en: one.nameEn })
    );
  });
  if (missing.length === 0) {
    return [];
  }
  const added = await tx
    .insert(notifiableDisease)
    .values(
      missing.map((name) => ({
        id: uuidv7(starter.now),
        farmId: starter.farmId,
        nameBn: name.bn,
        nameEn: name.en,
        otherNames: [...name.otherNames],
        addedBy: starter.actorId,
        addedByRole: starter.roleUsed,
        createdAt: starter.now,
      }))
    )
    .onConflictDoNothing()
    .returning();
  for (const row of added) {
    await trail(tx, {
      entity: "notifiable_disease",
      entityId: row.id,
      action: "create",
      after: { nameBn: row.nameBn, note: null },
    });
  }
  return added.map((row) => row.nameBn);
};

const addStandard = async (
  tx: Tx,
  trail: Trail,
  starter: Starter,
  kinds: readonly StandardKind[],
  moreFeeds: readonly StandardMoreFeedKey[]
): Promise<StandardAdded> => {
  const feedItems = await addFeedItems(tx, trail, starter, [
    ...feedKeysOf(kinds),
    ...moreFeeds,
  ]);
  const rations = kinds.includes("rations")
    ? await addRations(tx, trail, starter)
    : [];
  const health = kinds.includes("health");
  return {
    feedItems,
    rations,
    drugs: health ? await addDrugs(tx, trail, starter) : [],
    diseases: health ? await addDiseases(tx, trail, starter) : [],
    products: kinds.includes("products")
      ? await addProducts(tx, trail, starter, STANDARD_PRODUCT_KEYS)
      : [],
  };
};

/**
 * Gives the farm the standard lists it asked for and does not have yet, in one transaction, each row with its own
 * Audit Event, as if the Owner had added it by hand. A name the farm already uses is left as the farm's, so starting
 * twice adds nothing — and two starts at once meet on the names' unique indexes rather than making two of anything.
 */
export const startWithStandard = (
  db: Database,
  trail: Trail,
  starter: Starter,
  kinds: readonly StandardKind[],
  /** Those of the feeds chosen one by one that the Owner ticked. */
  moreFeeds: readonly StandardMoreFeedKey[] = []
): Promise<StandardAdded> =>
  seenWhenDone(
    db.transaction((tx) => addStandard(tx, trail, starter, kinds, moreFeeds))
  );

/** Gives the farm the standard feeds ticked that it does not have yet. */
export const addStandardFeeds = (
  db: Database,
  trail: Trail,
  starter: Starter,
  keys: readonly AnyStandardFeedKey[]
): Promise<string[]> =>
  seenWhenDone(db.transaction((tx) => addFeedItems(tx, trail, starter, keys)));

/** Gives the farm the standard Farm Products ticked that it does not have yet. */
export const addStandardProducts = (
  db: Database,
  trail: Trail,
  starter: Starter,
  keys: readonly StandardProductKey[]
): Promise<string[]> =>
  seenWhenDone(db.transaction((tx) => addProducts(tx, trail, starter, keys)));

/**
 * Gives the farm the standard medicines it does not have yet — names only, as if added by hand the day they were
 * bought: the withdrawal days are the Vet's to write, and until then none of them may be prescribed.
 */
export const addStandardDrugs = (
  db: Database,
  trail: Trail,
  starter: Starter
): Promise<string[]> =>
  seenWhenDone(db.transaction((tx) => addDrugs(tx, trail, starter)));
