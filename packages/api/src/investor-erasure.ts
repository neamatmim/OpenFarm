import { uuidv7 } from "@OpenFarm/db/ids";
import { and, eq, inArray, isNull, or, sql } from "@OpenFarm/db/operators";
import { alert, textMessage } from "@OpenFarm/db/schema/alert";
import {
  applicationCode,
  applicationLink,
  investorApplication,
  investorApplicationPhoto,
} from "@OpenFarm/db/schema/application";
import {
  account,
  passwordGuess,
  session,
  user,
} from "@OpenFarm/db/schema/auth";
import type { ErasureScope } from "@OpenFarm/db/schema/erasure";
import { ERASURE_ASKED_HOW, dataErasure } from "@OpenFarm/db/schema/erasure";
import { pushSubscription } from "@OpenFarm/db/schema/push";
import {
  agreementOffer,
  emailCode,
  investor,
  investorAccess,
  nomination,
  nominationOffer,
  nominationPaper,
  nominee,
  portalConsent,
  requestToJoin,
  requestToJoinChange,
  signingCode,
} from "@OpenFarm/db/schema/venture";
import type { PaperDocument } from "@OpenFarm/domain";
import {
  farmDayOf,
  investorLoginOf,
  keptUntilDay,
  startOfFarmDay,
} from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { CLEARED } from "./application-answers";
import type { Tx } from "./audit";
import { audited } from "./audit";
import { erasureAnswer } from "./erasure-answer";
import { assertRegistered, exportedPaper } from "./export-store";
import { farmDay } from "./farm-clock";
import { lockTheFarm } from "./farm-lock";
import { countedInvestors } from "./investor-store";
import { closePayInNotes } from "./pay-in-notes";
import type { Owned } from "./portal-invitable";
import { refused } from "./portal-invitable";
import { closeRequests } from "./requests-to-join";
import { seenWhenDone } from "./writes-seen";

// A **Data Erasure** (Personal Data Protection Act 2026 s.13; ADR 0050): what the farm holds on somebody erased because they
// asked in writing. What an Investor signed and the money under it is kept for twelve years, with who they are, because the
// law has the farm keep its books (s.13(3)(গ)); the rest goes. Somebody who never signed leaves nothing behind.

/** What stands where a name stood, for somebody of whom nothing is kept: the row holds together what names it. */
const NOBODY = "মুছে ফেলা";

/** The day they asked, and how: a signed letter, or a message from their own number, as the notice says. */
export const erasureAskedInput = {
  askedOn: farmDay,
  askedHow: z.enum(ERASURE_ASKED_HOW),
};

export interface ErasureAsked {
  askedOn: string;
  askedHow: (typeof ERASURE_ASKED_HOW)[number];
}

/** What erasing somebody would come to now: whether it may be done at all, how much would go, and until when the rest is
 *  kept. */
export type ErasureStanding =
  | { may: false; because: "investor_still_in" }
  | { may: true; scope: "whole"; keptUntil: null }
  | { may: true; scope: "kept_by_law"; keptUntil: string };

type Reads = Pick<Tx, "query" | "select">;

const theInvestor = async (db: Reads, farmId: string, id: string) => {
  const them = await db.query.investor.findFirst({
    // The Farm's own partner record is nobody's.
    where: { id, farmId, isFarm: false, erasedAt: { isNull: true } },
  });
  if (!them) {
    throw new ORPCError("NOT_FOUND", { message: "No such Investor" });
  }
  return them;
};

/** The last day anything happened under their Agreements: signed, rescinded, money moved, or the Venture settled. Nothing
 *  for somebody who never signed one. */
const lastDayUnderThem = async (
  db: Reads,
  farmId: string,
  investorId: string
): Promise<string | null> => {
  const agreements = await db.query.investmentAgreement.findMany({
    where: { farmId, investorId },
    columns: { id: true, ventureId: true, createdAt: true, rescindedAt: true },
  });
  if (agreements.length === 0) {
    return null;
  }
  const [settlements, movements] = await Promise.all([
    db.query.ventureSettlement.findMany({
      where: {
        farmId,
        ventureId: { in: agreements.map((one) => one.ventureId) },
      },
      columns: { approvedAt: true },
    }),
    db.query.ventureMovement.findMany({
      where: { farmId, agreementId: { in: agreements.map((one) => one.id) } },
      columns: { createdAt: true },
    }),
  ]);
  const days = [
    ...agreements.flatMap((one) => [one.createdAt, one.rescindedAt]),
    ...settlements.map((one) => one.approvedAt),
    ...movements.map((one) => one.createdAt),
  ].flatMap((at) => (at ? [farmDayOf(at)] : []));
  return days.toSorted().at(-1) ?? null;
};

const standingOf = async (
  db: Reads,
  farmId: string,
  investorId: string
): Promise<ErasureStanding> => {
  const counted = await countedInvestors(db, farmId);
  if (counted.unitsOf.has(investorId)) {
    return { may: false, because: "investor_still_in" };
  }
  const last = await lastDayUnderThem(db, farmId, investorId);
  return last === null
    ? { may: true, scope: "whole", keptUntil: null }
    : { may: true, scope: "kept_by_law", keptUntil: keptUntilDay(last) };
};

/** What erasing this Investor would come to, for the Owner to read before doing it. */
export const erasureStanding = async (
  context: Owned,
  investorId: string
): Promise<ErasureStanding> => {
  await theInvestor(context.db, context.farm.id, investorId);
  return await standingOf(context.db, context.farm.id, investorId);
};

/** The accounts they ever signed in to the portal with: today's, and one on a mobile they had before. */
const theirAccounts = async (
  tx: Tx,
  farmId: string,
  investorId: string,
  phone: string
): Promise<{ ids: string[]; logins: string[] }> => {
  const access = await tx.query.investorAccess.findFirst({
    where: { farmId, investorId },
    columns: { userId: true, loginEmail: true },
  });
  const before = await tx.query.auditEvent.findMany({
    where: { farmId, entity: "investor", entityId: investorId },
    columns: { before: true },
  });
  const phones = before.flatMap((one) => {
    const said = (one.before as { phone?: unknown } | null)?.phone;
    return typeof said === "string" ? [said] : [];
  });
  const logins = [
    ...new Set(
      [
        ...[phone, ...phones].map((one) => investorLoginOf(one)),
        access?.loginEmail ?? null,
      ].filter((one) => one !== null)
    ),
  ];
  const accounts = await tx.query.user.findMany({
    where: { email: { in: logins } },
    columns: { id: true },
  });
  // A mobile that has since become another Investor's signs in to theirs, and is let be.
  const others = await tx.query.investorAccess.findMany({
    where: {
      investorId: { ne: investorId },
      userId: { in: accounts.map((one) => one.id) },
    },
    columns: { userId: true, loginEmail: true },
  });
  const notTheirs = new Set(others.map((one) => one.userId));
  const logsIn = new Set(others.map((one) => one.loginEmail));
  return {
    ids: [
      ...new Set(
        [
          ...accounts.map((one) => one.id),
          ...(access?.userId ? [access.userId] : []),
        ].filter((one) => !notTheirs.has(one))
      ),
    ],
    logins: logins.filter((one) => !logsIn.has(one)),
  };
};

/** Their way into the portal gone: the sign-in, its password and its devices, what it was told and where. The account is left
 *  empty, since what it did is on the trail under it. */
const eraseTheirAccounts = async (
  tx: Tx,
  farmId: string,
  {
    ids,
    logins,
    name,
    now,
  }: { ids: string[]; logins: string[]; name: string; now: Date }
): Promise<void> => {
  if (logins.length > 0) {
    await tx.delete(passwordGuess).where(inArray(passwordGuess.login, logins));
  }
  for (const id of ids) {
    // oxlint-disable no-await-in-loop -- one connection inside a transaction, and one account or two
    await tx.delete(session).where(eq(session.userId, id));
    await tx.delete(account).where(eq(account.userId, id));
    await tx
      .delete(pushSubscription)
      .where(
        and(
          eq(pushSubscription.farmId, farmId),
          eq(pushSubscription.userId, id)
        )
      );
    await tx.delete(alert).where(eq(alert.userId, id));
    await tx.delete(textMessage).where(eq(textMessage.userId, id));
    await tx
      .update(user)
      .set({
        name,
        email: `erased-${id}@erased.invalid`,
        image: null,
        phone: null,
        disabledAt: now,
      })
      .where(eq(user.id, id));
    // oxlint-enable no-await-in-loop
  }
};

/** What anybody was told of them, found by what it was about — a notice carries their name with it — and of guesses at their
 *  sign-in. */
const eraseWhatWasTold = async (
  tx: Tx,
  farmId: string,
  about: readonly string[],
  logins: readonly string[]
): Promise<void> => {
  const ids = [...about];
  await tx
    .delete(alert)
    .where(
      and(
        eq(alert.farmId, farmId),
        or(
          inArray(alert.entityId, ids),
          inArray(sql`${alert.params}->>'requestId'`, ids),
          inArray(sql`${alert.params}->>'offerId'`, ids),
          inArray(sql`${alert.params}->>'applicationId'`, ids),
          logins.length > 0
            ? inArray(sql`${alert.params}->>'login'`, [...logins])
            : undefined
        )
      )
    );
};

/** What somebody sent with an Application, and the link it came by: the photographs and everything on it but when it was and
 *  what became of it — and, where nothing of them is kept, their name and mobile too. */
const eraseTheirApplications = async (
  tx: Tx,
  farmId: string,
  links: readonly string[],
  scope: ErasureScope,
  now: Date
): Promise<string[]> => {
  if (links.length === 0) {
    return [];
  }
  const applications = await tx.query.investorApplication.findMany({
    where: { farmId, linkId: { in: [...links] } },
    columns: { id: true },
  });
  const ids = applications.map((one) => one.id);
  if (ids.length > 0) {
    await tx
      .delete(investorApplicationPhoto)
      .where(inArray(investorApplicationPhoto.applicationId, ids));
    await tx
      .update(investorApplication)
      .set({
        ...CLEARED,
        answerLine: null,
        codeSentTo: "",
        clearedAt: now,
        ...(scope === "whole" ? { name: NOBODY, phone: "" } : {}),
      })
      .where(inArray(investorApplication.id, ids));
  }
  await tx
    .delete(applicationCode)
    .where(inArray(applicationCode.linkId, [...links]));
  await tx
    .update(applicationLink)
    .set({
      email: null,
      sentByEmail: null,
      sentBySms: null,
      openKeyHash: null,
      openKeyExpiresAt: null,
      openedCodeSentTo: null,
      ...(scope === "whole" ? { name: NOBODY, phone: "" } : {}),
    })
    .where(inArray(applicationLink.id, [...links]));
  return ids;
};

/** What they asked for and were offered that came to nothing: their words on a Request, and papers nobody approved. */
const eraseWhatCameToNothing = async (
  tx: Tx,
  farmId: string,
  investorId: string
): Promise<string[]> => {
  const requests = await tx.query.requestToJoin.findMany({
    where: { farmId, investorId },
    columns: { id: true },
  });
  const ids = requests.map((one) => one.id);
  if (ids.length > 0) {
    await tx
      .update(requestToJoinChange)
      .set({ note: null })
      .where(inArray(requestToJoinChange.requestId, ids));
    await tx
      .update(requestToJoin)
      .set({ note: null, answerLine: null })
      .where(inArray(requestToJoin.id, ids));
  }
  await tx.delete(signingCode).where(eq(signingCode.investorId, investorId));
  const agreements = await tx
    .delete(agreementOffer)
    .where(
      and(
        eq(agreementOffer.investorId, investorId),
        isNull(agreementOffer.agreementId)
      )
    )
    .returning({ id: agreementOffer.id });
  const nominations = await tx
    .delete(nominationOffer)
    .where(
      and(
        eq(nominationOffer.investorId, investorId),
        isNull(nominationOffer.nominationId)
      )
    )
    .returning({ id: nominationOffer.id });
  return [...ids, ...[...agreements, ...nominations].map((one) => one.id)];
};

/** Who they are, for somebody who never signed: their record emptied, and whom they named with it. */
const eraseWhoTheyAre = async (
  tx: Tx,
  them: typeof investor.$inferSelect,
  now: Date
): Promise<void> => {
  const nominations = await tx.query.nomination.findMany({
    where: { farmId: them.farmId, investorId: them.id },
    columns: { id: true },
  });
  const ids = nominations.map((one) => one.id);
  // An offer approved is the Nomination's own paper: it goes with it.
  await tx
    .delete(nominationOffer)
    .where(eq(nominationOffer.investorId, them.id));
  if (ids.length > 0) {
    await tx
      .delete(nominationPaper)
      .where(inArray(nominationPaper.nominationId, ids));
    await tx.delete(nominee).where(inArray(nominee.nominationId, ids));
    await tx.delete(nomination).where(inArray(nomination.id, ids));
  }
  const organization = them.kind === "organization";
  await tx
    .update(investor)
    .set({
      name: NOBODY,
      // Told from the next one erased by its own id, as a name and a mobile are one person.
      phone: `erased-${them.id}`,
      address: null,
      nid: null,
      bankAccount: null,
      tradeLicense: null,
      rjscNumber: null,
      tin: null,
      authority: organization ? NOBODY : null,
      authorityOn: null,
      signatoryName: organization ? NOBODY : null,
      signatoryNid: null,
      signatoryRole: null,
      erasedAt: now,
    })
    .where(eq(investor.id, them.id));
};

const assertTheyHadAsked = (asked: ErasureAsked, now: Date): void => {
  if (asked.askedOn > farmDayOf(now)) {
    throw refused(
      "They cannot have asked on a day still to come",
      "asked_in_the_future"
    );
  }
};

/** A Data Erasure as the trail records it: who, when and how they asked, and how much went — nothing of what it was. */
const readErasure = async (tx: Tx, id: string) =>
  (await tx.query.dataErasure.findFirst({
    where: { id },
    columns: { farmId: false, erasedBy: false, trailErased: false },
  })) ?? null;

/** Writes that it was asked and done, and has the database empty the trail of them: first, while what is theirs can still be
 *  found. */
const writeErasure = async (
  tx: Tx,
  row: typeof dataErasure.$inferInsert
): Promise<void> => {
  await tx.insert(dataErasure).values(row);
  await tx.execute(sql`select erase_from_the_trail(${row.id})`);
};

/** Erases what the farm held on an Investor, and answers them on paper: what went, what is kept, why and until when. */
export const eraseInvestor = async (
  context: Owned,
  investorId: string,
  asked: ErasureAsked
): Promise<{ document: PaperDocument; scope: ErasureScope }> => {
  const now = context.clock.now();
  const farmId = context.farm.id;
  assertTheyHadAsked(asked, now);
  assertRegistered(context.farm, "erasure_answer");
  const id = uuidv7(now);
  return await seenWhenDone(
    context.db.transaction(async (tx) => {
      // Behind the lock a signature takes, so nobody signs between the reading and the erasing.
      await lockTheFarm(tx, farmId);
      const them = await theInvestor(tx, farmId, investorId);
      const standing = await standingOf(tx, farmId, investorId);
      if (!standing.may) {
        throw refused(
          "Their money is in a Venture still running: what the farm holds on them is what it is run by",
          standing.because
        );
      }
      const { scope, keptUntil } = standing;
      const trail = audited(context).recordEvent;
      await closeRequests(
        tx,
        trail,
        farmId,
        { investorId },
        "investor_retired",
        now
      );
      await closePayInNotes(
        tx,
        trail,
        farmId,
        { investorId },
        "investor_retired",
        now
      );
      const accounts = await theirAccounts(tx, farmId, investorId, them.phone);
      const applications = await tx.query.investorApplication.findMany({
        where: { farmId, investorId },
        columns: { linkId: true },
      });

      await writeErasure(tx, {
        id,
        farmId,
        investorId,
        ...asked,
        scope,
        keptUntil,
        erasedBy: context.actor.id,
        erasedAt: now,
      });

      await tx.delete(emailCode).where(eq(emailCode.investorId, investorId));
      await tx
        .update(portalConsent)
        .set({
          withdrawnOn: startOfFarmDay(farmDayOf(now)),
          withdrawnHow: asked.askedHow,
        })
        .where(
          and(
            eq(portalConsent.investorId, investorId),
            isNull(portalConsent.withdrawnOn)
          )
        );
      await tx
        .delete(investorAccess)
        .where(eq(investorAccess.investorId, investorId));
      await eraseTheirAccounts(tx, farmId, {
        ...accounts,
        // Their name stands by what they agreed to in the portal, where that is kept.
        name: scope === "whole" ? NOBODY : them.name,
        now,
      });
      const about = [
        investorId,
        ...(await eraseTheirApplications(
          tx,
          farmId,
          applications.map((one) => one.linkId),
          scope,
          now
        )),
        ...(await eraseWhatCameToNothing(tx, farmId, investorId)),
      ];
      await eraseWhatWasTold(tx, farmId, about, accounts.logins);
      await tx
        .update(investor)
        .set({
          email: null,
          emailConfirmedAt: null,
          retiredAt: them.retiredAt ?? now,
        })
        .where(eq(investor.id, investorId));
      if (scope === "whole") {
        await eraseWhoTheyAre(tx, them, now);
      }

      await trail(tx, {
        entity: "data_erasure",
        entityId: id,
        action: "create",
        after: await readErasure(tx, id),
      });
      await trail(tx, {
        entity: "data_erasure",
        entityId: id,
        action: "export",
        after: exportedPaper(context.farm, "erasure_answer"),
      });
      return {
        scope,
        document: erasureAnswer(context.farm, {
          name: them.name,
          ...asked,
          scope,
          keptUntil,
          erasureId: id,
          by: context.actor.name,
          now,
        }),
      };
    })
  );
};

/** Erases somebody the farm asked to apply who never became an Investor: the link made for them, and what they sent by it. */
export const eraseApplicant = async (
  context: Owned,
  linkId: string,
  asked: ErasureAsked
): Promise<{ document: PaperDocument }> => {
  const now = context.clock.now();
  const farmId = context.farm.id;
  assertTheyHadAsked(asked, now);
  assertRegistered(context.farm, "erasure_answer");
  const id = uuidv7(now);
  return await seenWhenDone(
    context.db.transaction(async (tx) => {
      await lockTheFarm(tx, farmId);
      const link = await tx.query.applicationLink.findFirst({
        where: { id: linkId, farmId },
        columns: { id: true, name: true, withdrawnAt: true, usedAt: true },
      });
      const before = await tx.query.dataErasure.findFirst({
        where: { farmId, linkId },
        columns: { id: true },
      });
      if (!link || before) {
        throw new ORPCError("NOT_FOUND", { message: "No such link" });
      }
      const application = await tx.query.investorApplication.findFirst({
        where: { farmId, linkId },
        columns: { state: true },
      });
      if (application?.state === "approved") {
        throw refused(
          "They became an Investor: they are erased from their own page",
          "erased_as_an_investor"
        );
      }
      if (application?.state === "waiting") {
        throw refused(
          "Their Application is waiting for your answer: decline it first",
          "application_still_waiting"
        );
      }
      await writeErasure(tx, {
        id,
        farmId,
        linkId,
        ...asked,
        scope: "whole",
        erasedBy: context.actor.id,
        erasedAt: now,
      });
      const ids = await eraseTheirApplications(
        tx,
        farmId,
        [linkId],
        "whole",
        now
      );
      await eraseWhatWasTold(tx, farmId, [linkId, ...ids], []);
      if (!(link.withdrawnAt || link.usedAt)) {
        // A link nobody opened opens nothing now.
        await tx
          .update(applicationLink)
          .set({ withdrawnAt: now, withdrawnBy: context.actor.id })
          .where(eq(applicationLink.id, linkId));
      }
      await audited(context).recordEvent(tx, {
        entity: "data_erasure",
        entityId: id,
        action: "create",
        after: await readErasure(tx, id),
      });
      await audited(context).recordEvent(tx, {
        entity: "data_erasure",
        entityId: id,
        action: "export",
        after: exportedPaper(context.farm, "erasure_answer"),
      });
      return {
        document: erasureAnswer(context.farm, {
          name: link.name,
          ...asked,
          scope: "whole",
          keptUntil: null,
          erasureId: id,
          by: context.actor.name,
          now,
        }),
      };
    })
  );
};

/** Every Data Erasure the farm has made, the latest first: what s.19 has it able to show. */
export const erasuresMade = async (context: Owned) => {
  const rows = await context.db.query.dataErasure.findMany({
    where: { farmId: context.farm.id },
    orderBy: { erasedAt: "desc", id: "desc" },
    with: { investor: { columns: { name: true } } },
  });
  return rows.map((one) => ({
    id: one.id,
    askedOn: one.askedOn,
    askedHow: one.askedHow,
    scope: one.scope,
    keptUntil: one.keptUntil,
    erasedAt: one.erasedAt,
    /** Whose, where their name is kept with what they signed. */
    name: one.scope === "kept_by_law" ? (one.investor?.name ?? null) : null,
    investorId: one.scope === "kept_by_law" ? one.investorId : null,
  }));
};
