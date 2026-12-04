import { createAuth } from "@OpenFarm/auth";
import { passwordGuess } from "@OpenFarm/db/schema/auth";
import { env } from "@OpenFarm/env/server";
import { scratchDb } from "@OpenFarm/test-harness";
import { describe, expect, it } from "vitest";

// Sign-in is counted per account, so a script guessing one password is slowed whatever addresses it comes from, and
// per address, so one spraying many accounts is stopped. The phones on a farm's Wi-Fi share one address, though:
// every screen they open asks whether they are still signed in — those questions are not guesses, and counting them
// locked the whole shed out on a busy morning — and the Owner, the Manager and the Vet mistyping on the same morning
// must not lock each other out either.

const auth = createAuth();
const AUTH = `${env.BETTER_AUTH_URL}/api/auth`;
const WRONG_PASSWORDS_ALLOWED = 5;
const SIGN_INS_FROM_ONE_ADDRESS = 20;
const A_BUSY_MINUTE_OF_SESSION_CHECKS = 110;

/** A fresh address per test run: the counters live in the database, which every test file shares. */
const anAddress = () =>
  `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;

/** Sent one after another. Better Auth's database counter misses requests that arrive together, so a burst would
 *  pass these tests whatever the rules said. */
const statusesOf = async (times: number, send: () => Promise<Response>) => {
  const statuses: number[] = [];
  for (let sent = 0; sent < times; sent += 1) {
    // oxlint-disable-next-line no-await-in-loop
    const response = await send();
    statuses.push(response.status);
  }
  return statuses;
};

describe("how often the farm's sign-in will answer one address", () => {
  it("does not count asking whether you are still signed in", async () => {
    const shedWifi = anAddress();
    const statuses = await statusesOf(A_BUSY_MINUTE_OF_SESSION_CHECKS, () =>
      auth.handler(
        new Request(`${AUTH}/get-session`, {
          headers: { "x-forwarded-for": shedWifi },
        })
      )
    );
    expect(statuses.filter((status) => status === 429)).toHaveLength(0);
  });

  it("takes the farm's own mistakes from one address, and still stops a script spraying accounts from it", async () => {
    const guesser = anAddress();
    // A different account each time: the same one would be slowed by its own count long before the address is.
    let tried = 0;
    const statuses = await statusesOf(SIGN_INS_FROM_ONE_ADDRESS + 1, () => {
      tried += 1;
      return auth.handler(
        new Request(`${AUTH}/sign-in/email`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: env.BETTER_AUTH_URL,
            "x-forwarded-for": guesser,
          },
          body: JSON.stringify({
            email: `nobody-${tried}@test.openfarm`,
            password: "not-the-password-at-all",
          }),
        })
      );
    });
    expect(statuses).toEqual([
      ...Array.from({ length: SIGN_INS_FROM_ONE_ADDRESS }, () => 401),
      429,
    ]);
  });
});

/** A wrong password for this login, from an address of its own each time. */
const guessFromAnywhere = (login: string) =>
  auth.handler(
    new Request(`${AUTH}/sign-in/email`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: env.BETTER_AUTH_URL,
        "x-forwarded-for": anAddress(),
      },
      body: JSON.stringify({
        email: login,
        password: "not-the-password-at-all",
      }),
    })
  );

describe("how often the farm's sign-in will answer one account", () => {
  it("slows an account guessed at from many addresses to one try a minute", async () => {
    const login = `guessed-${Date.now()}@test.openfarm`;
    const statuses = await statusesOf(WRONG_PASSWORDS_ALLOWED + 1, () =>
      guessFromAnywhere(login)
    );
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
    const slowed = await guessFromAnywhere(login);
    expect(await slowed.json()).toMatchObject({ code: "ACCOUNT_SLOWED" });
  });

  it("takes a try again once a minute has passed since the last wrong one", async () => {
    const login = `waited-${Date.now()}@test.openfarm`;
    const twoMinutesAgo = new Date(Date.now() - 2 * 60_000);
    await scratchDb()
      .insert(passwordGuess)
      .values(
        Array.from({ length: WRONG_PASSWORDS_ALLOWED }, (_, i) => ({
          id: `${login}-${i}`,
          login,
          guessedAt: twoMinutesAgo,
        }))
      );
    const statuses = await statusesOf(2, () => guessFromAnywhere(login));
    // One try, answered; and the next straight after it waits again.
    expect(statuses).toEqual([401, 429]);
  });

  it("lets somebody in on a browser they have signed in on before, while strangers guess at them", async () => {
    const login = `owner-of-it-${Date.now()}@test.openfarm`;
    const password = "a pass phrase of their own";
    const context = await auth.$context;
    const person = await context.internalAdapter.createUser(
      { email: login, name: "মালিক", emailVerified: false },
      { method: "admin" }
    );
    await context.internalAdapter.createAccount({
      userId: person.id,
      providerId: "credential",
      accountId: person.id,
      password: await context.password.hash(password),
    });
    const signIn = (said: string, cookie?: string) =>
      auth.handler(
        new Request(`${AUTH}/sign-in/email`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: env.BETTER_AUTH_URL,
            "x-forwarded-for": anAddress(),
            ...(cookie ? { cookie } : {}),
          },
          body: JSON.stringify({ email: login, password: said }),
        })
      );
    const first = await signIn(password);
    expect(first.status).toBe(200);
    const known = first.headers
      .getSetCookie()
      .map((one) => one.split(";")[0] ?? "")
      .find((one) => one.startsWith("openfarm.known."));
    expect(known).toBeDefined();

    await statusesOf(WRONG_PASSWORDS_ALLOWED, () => guessFromAnywhere(login));
    // Anywhere else the right one waits its minute too, so a guesser learns nothing.
    const elsewhere = await signIn(password);
    expect(elsewhere.status).toBe(429);
    const onTheirOwn = await signIn(password, known);
    expect(onTheirOwn.status).toBe(200);
    // And having got in does not let the guessers start again.
    const stillSlowed = await guessFromAnywhere(login);
    expect(stillSlowed.status).toBe(429);

    // Guessing on a browser it was signed in on is slowed as it is anywhere, and a cookie nobody signed is no browser.
    const there = await statusesOf(WRONG_PASSWORDS_ALLOWED + 1, () =>
      signIn("not-the-password-at-all", known)
    );
    expect(there).toEqual([401, 401, 401, 401, 401, 429]);
    const forged = known?.replace(/.{6}$/u, "AAAAAA");
    const withForged = await signIn(password, forged);
    expect(withForged.status).toBe(429);
  });

  it("does not check a password for anybody but the sign-in and its change", async () => {
    const response = await auth.handler(
      new Request(`${AUTH}/verify-password`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: env.BETTER_AUTH_URL,
          "x-forwarded-for": anAddress(),
        },
        body: JSON.stringify({ password: "anything-at-all" }),
      })
    );
    expect(response.status).toBe(404);
  });
});
