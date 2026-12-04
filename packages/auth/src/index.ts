import { AsyncLocalStorage } from "node:async_hooks";

import type { Database } from "@OpenFarm/db";
import { sharedDatabase } from "@OpenFarm/db";
import * as schema from "@OpenFarm/db/schema/auth";
import { INVITE_LAPSE_DAYS } from "@OpenFarm/db/schema/farm";
import { env } from "@OpenFarm/env/server";
import { DEFAULT_LANGUAGE, isLanguage, translate } from "@OpenFarm/i18n";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { deleteSessionCookie } from "better-auth/cookies";
import { tanstackStartCookies } from "better-auth/tanstack-start";

import { isCommonPassword } from "./common-passwords";
import { whoMayOpenTheFarm } from "./first-account";
import { countTheGuess, loginOf, refuseWhileSlowed } from "./guesses";
import type { Host, Hosts } from "./hosts";
import { HOSTS, originOf, portalOrigin, signInPageOf } from "./hosts";
import { knowThisBrowser, knownBrowser } from "./known-browser";
import { authLogger } from "./logged";
import { PASSWORD_MIN_LENGTH, PASSWORD_TOO_COMMON } from "./password";
import { setupCodeAnswers, theSetupCodeHash } from "./setup-code";
import { SETUP_CODE_HEADER } from "./setup-code-header";
import { WRONG_ADDRESS } from "./wrong-address";

/** What the first account is refused with, by why. */
const FIRST_ACCOUNT_REFUSED = {
  not_the_owner: "auth.onlyTheOwnerFirst",
  owner_not_named: "auth.ownerNotNamed",
  setup_code_wrong: "auth.setupCodeWrong",
} as const;

/**
 * The other half of the door: an account is opened by somebody the farm is waiting for, and by nobody else.
 *
 * The farm takes other people's money. A stranger who opens an account here gets nothing — no Role, no Farm,
 * nothing to look at — but the door standing open is the thing itself, not what comes through it: a farm that
 * accepts investment and lets the public sign up is describable as a platform, and that is a question nobody
 * wants asked. So the account is made only where the farm has already said whose it will be.
 *
 * Two ways in, and no third. Before any Farm exists, the Owner opens the first account — there is nobody yet to
 * invite them, so the server names their address (OPENFARM_OWNER_EMAIL) and nobody else's opens — on a production
 * server, only with the setup code it printed in its log as it started. Afterwards, an account is opened only against an invite the Owner or a
 * Manager wrote for that address, and only while it is still open; the code they were handed separately is
 * what then takes it up, so this is a narrower door than the invite, not a way around it.
 */
const turnAwayWhoWasNotAsked = (db: Database) =>
  createAuthMiddleware(async (ctx) => {
    if (ctx.path !== "/sign-up/email") {
      return;
    }
    const email = ctx.body?.email;
    if (typeof email !== "string") {
      return;
    }
    // An Investor's portal account is opened by the farm, from their invitation, and never by signing up: the
    // address is made from their phone, so anybody who knew the number could otherwise take it first (ADR 0007).
    const anInvestors = await db.query.investorAccess.findFirst({
      where: { loginEmail: email.toLowerCase() },
      columns: { id: true },
    });
    if (anInvestors) {
      throw new APIError("FORBIDDEN", {
        message: translate(DEFAULT_LANGUAGE, "auth.notInvited"),
      });
    }
    const theFarm = await db.query.farm.findFirst({ columns: { id: true } });
    if (!theFarm) {
      // Nobody has set the farm up yet, so there is nobody who could have invited them: the server names who may.
      const first = whoMayOpenTheFarm(email, {
        ownerEmail: env.OPENFARM_OWNER_EMAIL,
        production: env.NODE_ENV === "production",
        setupCodeRight: setupCodeAnswers(
          ctx.headers?.get(SETUP_CODE_HEADER),
          await theSetupCodeHash(db)
        ),
      });
      if (first === "open") {
        return;
      }
      throw new APIError("FORBIDDEN", {
        message: translate(DEFAULT_LANGUAGE, FIRST_ACCOUNT_REFUSED[first]),
      });
    }
    // By the address alone, not by which Farm the invite is on: one database holds one farm, and the address
    // is what the invite was written against.
    // Only an invitation still standing: withdrawn, or lapsed a fortnight after its code was given, it opens nothing
    // (the Owner, 2026-10-07).
    const lapsedBefore = new Date(
      Date.now() - INVITE_LAPSE_DAYS * 24 * 60 * 60 * 1000
    );
    const asked = await db.query.invite.findFirst({
      where: {
        email: email.toLowerCase(),
        status: { in: ["pending", "approved"] },
        acceptedAt: { isNull: true },
        OR: [
          { codeIssuedAt: { gt: lapsedBefore } },
          { codeIssuedAt: { isNull: true }, createdAt: { gt: lapsedBefore } },
        ],
      },
      columns: { id: true, forUserId: true },
    });
    // An invitation written for somebody who works only on the Shed Phones is taken up when it is approved, never by
    // signing up: they have no login, and whoever signed up under its address would take their name on the records.
    if (asked && !asked.forUserId) {
      return;
    }
    // Said in Bangla because nobody here has an account to have chosen a language on.
    throw new APIError("FORBIDDEN", {
      message: translate(DEFAULT_LANGUAGE, "auth.notInvited"),
    });
  });

/** Which of the farm's addresses a sign-in answers on, and where the farm is deployed. */
interface AnsweringOn {
  host: Host;
  hosts: Hosts;
}

/** Why the door stays shut, and for somebody at the wrong address, which is theirs. */
type Shut =
  | { why: "portal.closed" | "auth.noLongerHere" }
  | { why: "auth.wrongAddress"; home: Host };

/** Why the door stays shut for this address, or nothing when it opens. */
const whyShut = async (
  db: Database,
  email: string,
  disabled: boolean,
  { host, hosts }: AnsweringOn
): Promise<Shut | null> => {
  // An Investor comes in only while the farm has its portal open and their access stands (ADR 0007).
  const access = await db.query.investorAccess.findFirst({
    where: { loginEmail: email },
    columns: { farmId: true, revokedAt: true },
  });
  if (access) {
    // Their own farm's portal, asked of that farm: whether it is open is the farm's to say.
    const theFarm = await db.query.farm.findFirst({
      where: { id: access.farmId },
      columns: { investorPortal: true },
    });
    if (!theFarm?.investorPortal || access.revokedAt || disabled) {
      return { why: "portal.closed" };
    }
    // Each address serves only its own people (ADR 0009): an Investor signs in at the portal's.
    return hosts.portal !== null && host === "farm"
      ? { why: "auth.wrongAddress", home: "portal" }
      : null;
  }
  if (disabled) {
    return { why: "auth.noLongerHere" };
  }
  return host === "portal" ? { why: "auth.wrongAddress", home: "farm" } : null;
};

/** What Better Auth answers a wrong password with. */
const WRONG_PASSWORD = 401;

/** Sign-ins one address may try in a minute. The farm's office is one address — the Owner, the Manager and the Vet
 *  behind one Wi-Fi — and each of them mistyping twice on the same morning is not a script; twenty in a minute is. */
const SIGN_INS_FROM_ONE_ADDRESS = 20;

/**
 * The door: somebody whose Membership has ended does not sign in, and nor does an Investor while the portal is shut
 * or their access is taken away (ADR 0007).
 *
 * Asked only once the password is right. Asked before, it answered a stranger who typed any password at all — "this
 * one is an Investor's", "that one used to work here" — which is the farm telling anybody with a list of phone numbers
 * who has money in its Ventures. So a wrong password gets Better Auth's own answer whichever account it names, and only
 * the person themselves is told why the door stays shut, in their own language; the sign-in Better Auth just made for
 * them is undone before they are.
 *
 * Somebody signing in at the other of the farm's two addresses is turned away the same way, and told their own, with
 * it in the answer for the page to make a link of (ADR 0009).
 */
const turnAwayWhoseDoorIsShut = (db: Database, where: AnsweringOn) =>
  createAuthMiddleware(async (ctx) => {
    if (ctx.path !== "/sign-in/email") {
      return;
    }
    const made = ctx.context.newSession;
    // Every wrong password counted against the account it names, from whatever address; the right one clears them where
    // it was typed.
    const { returned } = ctx.context;
    const wrongPassword =
      returned instanceof APIError && returned.statusCode === WRONG_PASSWORD;
    if (made || wrongPassword) {
      const login = loginOf(ctx.body);
      await countTheGuess(
        db,
        login,
        await knownBrowser(ctx, login),
        Boolean(made),
        new Date()
      );
    }
    if (!made) {
      return;
    }
    const email = made.user.email.toLowerCase();
    const person = await db.query.user.findFirst({
      where: { email },
      columns: { disabledAt: true, language: true },
    });
    const language = isLanguage(person?.language)
      ? person.language
      : DEFAULT_LANGUAGE;
    const shut = await whyShut(db, email, Boolean(person?.disabledAt), where);
    if (!shut) {
      await knowThisBrowser(
        ctx,
        loginOf(ctx.body),
        env.NODE_ENV === "production"
      );
      return;
    }
    deleteSessionCookie(ctx, true);
    await ctx.context.internalAdapter.deleteSession(made.session.token);
    ctx.context.setNewSession(null);
    if (shut.why === "auth.wrongAddress") {
      const home = signInPageOf(shut.home, where.hosts);
      throw new APIError("FORBIDDEN", {
        code: WRONG_ADDRESS,
        address: home,
        message: translate(language, shut.why, {
          address: new URL(home).host,
        }),
      });
    }
    throw new APIError("FORBIDDEN", { message: translate(language, shut.why) });
  });

/** Where Better Auth lets somebody choose a password, and which field of the request carries it. */
const CHOSEN_AT = {
  "/sign-up/email": "password",
  "/change-password": "newPassword",
  "/reset-password": "newPassword",
} as const;

/**
 * A password everybody else uses is no secret (ASVS 6.2.4): refused wherever somebody chooses one through Better Auth
 * — opening an account from an invite, changing it while signed in, or setting it with a reset — whatever path led
 * there. The farm's own procedures that
 * set a password refuse it first, in their own words; this is the door nothing gets round.
 */
const turnAwayCommonPasswords = () =>
  createAuthMiddleware((ctx) => {
    const field = CHOSEN_AT[ctx.path as keyof typeof CHOSEN_AT];
    if (!field) {
      return Promise.resolve();
    }
    const chosen = ctx.body?.[field];
    if (typeof chosen === "string" && isCommonPassword(chosen)) {
      throw new APIError("BAD_REQUEST", {
        code: PASSWORD_TOO_COMMON,
        message: translate(DEFAULT_LANGUAGE, "auth.passwordTooCommon"),
      });
    }
    return Promise.resolve();
  });

/**
 * The door's questions asked before anything is done: who may open an account, and what may be a password. Who may
 * still come in is asked after, once the password is right, by its own hook (`turnAwayWhoseDoorIsShut`).
 *
 * One function for the before hook, because Better Auth takes one there, and each question answers for its own path
 * and leaves every other request alone.
 */
const theDoor = (db: Database) => {
  const signingUp = turnAwayWhoWasNotAsked(db);
  const choosing = turnAwayCommonPasswords();
  return createAuthMiddleware(async (ctx) => {
    await signingUp(ctx);
    await choosing(ctx);
    if (ctx.path === "/sign-in/email") {
      const login = loginOf(ctx.body);
      await refuseWhileSlowed(
        db,
        login,
        await knownBrowser(ctx, login),
        ctx.headers,
        new Date()
      );
    }
  });
};

/**
 * Where a reset token is caught on its way out.
 *
 * Better Auth mints the token and hands it to whoever would send it, which for most farms is an email. This
 * one has no email it can rely on reaching a milker, so the token is caught here instead and spent in the same
 * request that asked for it — it is never written down, never sent, and never leaves the server.
 */
const catching = new AsyncLocalStorage<{ token?: string }>();

const asHttpsOrigin = (hostname: string | undefined): string | null =>
  hostname ? `https://${hostname}` : null;

const previewOrigin =
  process.env.VERCEL_ENV === "preview"
    ? asHttpsOrigin(process.env.VERCEL_URL)
    : null;

/**
 * The pages each address's sign-in answers, and the address it names itself by. Each trusts only itself (ADR 0009): a
 * portal page may never sign in at the farm's address, where the browser would send the farm's cookie with it, the two
 * being one site to it — so the farm's sign-in and the portal's are two, each with its own base URL and origins, and
 * not one answering both, which would trust every address it answered on.
 */
const originsFor = ({ host, hosts }: AnsweringOn) => {
  const portal = portalOrigin(hosts);
  if (host === "portal" && portal !== null) {
    return { baseURL: portal, trustedOrigins: [portal] };
  }
  const farm = originOf("farm", hosts);
  const trustedOrigins = [
    farm,
    previewOrigin,
    process.env.VERCEL_ENV === "preview"
      ? asHttpsOrigin(process.env.VERCEL_BRANCH_URL)
      : null,
  ].filter((origin): origin is string => origin !== null);
  return { baseURL: previewOrigin ?? farm, trustedOrigins };
};

/** The farm's own address, as this farm is deployed: where the sign-in answers unless told otherwise. */
const AT_THE_FARM: AnsweringOn = { host: "farm", hosts: HOSTS };

/**
 * The farm's own auth, answering on one of its addresses — the farm's own unless told otherwise. Given a database for a
 * test to run it against a scratch one; the farm's otherwise.
 */
export const createAuth = (
  against?: Database,
  where: AnsweringOn = AT_THE_FARM
) => {
  const db = against ?? sharedDatabase(env.DATABASE_URL);
  const { baseURL, trustedOrigins } = originsFor(where);

  return betterAuth({
    // An account's name is the farm's to write — the Owner's for staff, the Investor's record for an Investor — and the
    // trail names everybody by it. Nothing here renames itself; the farm's own API sets the language.
    // And a password is checked only where a person signs in or changes it, each under its own limit: Better Auth's
    // verify-password answered over HTTP at a hundred a minute, a way to guess the password of a phone left signed in.
    disabledPaths: ["/update-user", "/verify-password"],
    database: drizzleAdapter(db, {
      provider: "pg",

      schema,
    }),
    user: {
      additionalFields: {
        language: {
          type: ["bn", "en"],
          required: false,
          defaultValue: "bn",
          input: true,
        },
      },
    },
    trustedOrigins,
    rateLimit: {
      // One farm runs one app process. Pin the limiter on in every environment so a
      // production-mode mistake cannot silently turn brute-force protection off.
      enabled: true,
      // Vercel and multi-process Node deployments do not share memory. Keeping
      // counters in PostgreSQL makes the limit apply to the deployment, not one
      // warm process.
      storage: "database",
      window: 60,
      max: 100,
      customRules: {
        // Every screen asks whether its person is still signed in, and the phones on the farm's Wi-Fi share one
        // address: counting those questions locked the shed out on a busy morning. They guess nothing.
        "/get-session": false,
        // Wrong passwords for one account are counted against the account, from any address (`countTheGuess`), so
        // the address's own limit is for a script spraying many accounts — and the farm's office, the Owner, the
        // Manager and the Vet signing in on one Wi-Fi, must not be that script.
        "/sign-in/email": { window: 60, max: SIGN_INS_FROM_ONE_ADDRESS },
        "/sign-up/email": { window: 60, max: 3 },
        "/request-password-reset": { window: 60, max: 3 },
        "/reset-password": { window: 60, max: 3 },
        // Guessing somebody's current password from a phone they left signed in is guessing a password.
        "/change-password": { window: 60, max: 5 },
      },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 15 * 60,
      // A password set in the shed is a good moment to turn out whoever is still signed in as them.
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ token }) => {
        const caught = catching.getStore();
        if (caught) {
          caught.token = token;
        }
        // Nobody waiting for it is nobody asking: the farm does not email these, so there is nothing to send.
        return Promise.resolve();
      },
    },
    secret: env.BETTER_AUTH_SECRET,
    baseURL,
    session: {
      expiresIn: 7 * 24 * 60 * 60,
      updateAge: 24 * 60 * 60,
      freshAge: 60 * 60,
    },
    advanced: {
      // Local HTTP remains usable in development; production cookies are never sent
      // over plaintext even if a reverse proxy is misconfigured.
      useSecureCookies: env.NODE_ENV === "production",
      // Asked in tests as in production: Better Auth skips it under test by default, which would leave the one check
      // that keeps a portal page off the farm's sign-in untested.
      disableOriginCheck: false,
    },
    // Written with what failed queries were sent left out: Better Auth logs a failed insert whole, a password's hash and
    // the person's address with it, into a journal nobody wipes.
    logger: authLogger,
    hooks: {
      before: theDoor(db),
      after: turnAwayWhoseDoorIsShut(db, where),
    },
    plugins: [tanstackStartCookies()],
  });
};

export const auth = createAuth();

/** The portal's own sign-in, where it has an address of its own; the farm's where it has not. */
const portalAuth =
  HOSTS.portal === null
    ? auth
    : createAuth(undefined, { host: "portal", hosts: HOSTS });

/** The sign-in that answers the address a request was sent to. */
export const authFor = (host: Host) => (host === "portal" ? portalAuth : auth);

/**
 * Sets somebody's password when they cannot sign in to change it themselves — the farm having handed them a
 * one-time code and taken it back off them.
 *
 * Better Auth does the whole of it: minting the token, checking it, hashing the password, and turning out the
 * sessions that were signed in as them. Nothing here holds a password, and nothing here hashes one.
 */
export const setPasswordFor = async (
  which: ReturnType<typeof createAuth>,
  email: string,
  newPassword: string
): Promise<boolean> => {
  const caught: { token?: string } = {};
  await catching.run(caught, () =>
    which.api.requestPasswordReset({ body: { email } })
  );
  const { token } = caught;
  if (!token) {
    return false;
  }
  await which.api.resetPassword({ body: { token, newPassword } });
  return true;
};

/**
 * Opens an Investor's portal account, from the farm's own taking-up of their invitation (ADR 0007): the account, and
 * the password they chose for it. Not by signing up — the door refuses an Investor's address there — so nobody can
 * open it but the farm, and only once the code the Owner handed over has been checked.
 *
 * Better Auth hashes the password, as it does every other; nothing here holds one longer than the call.
 */
export const openInvestorAccount = async (
  which: ReturnType<typeof createAuth>,
  { email, name, password }: { email: string; name: string; password: string }
): Promise<string> => {
  const context = await which.$context;
  const hash = await context.password.hash(password);
  const person = await context.internalAdapter.createUser(
    { email: email.toLowerCase(), name, emailVerified: false },
    { method: "email-password" }
  );
  await context.internalAdapter.linkAccount({
    userId: person.id,
    providerId: "credential",
    accountId: person.id,
    password: hash,
  });
  return person.id;
};

/**
 * Whether a password is a signed-in person's own, for an act that asks for it again. Better Auth checks it against
 * the hash it keeps; nothing here holds the password longer than the call, and `/verify-password` stays shut.
 */
export const passwordIsTheirs = async (
  which: ReturnType<typeof createAuth>,
  userId: string,
  password: string
): Promise<boolean> => {
  const context = await which.$context;
  const accounts = await context.internalAdapter.findAccounts(userId);
  const hash = accounts.find(
    (one) => one.providerId === "credential"
  )?.password;
  return hash ? context.password.verify({ hash, password }) : false;
};
