import { createHash, randomUUID } from "node:crypto";

// A browser somebody has signed in on before. Wrong passwords given on it are counted by themselves, so a stranger guessing
// at an account from elsewhere slows strangers and not its owner: without it five wrong passwords, sent every minute from
// anywhere, kept the Owner out of the farm's books for as long as somebody cared to send them.

/** How long a browser is known for after the last sign-in on it. */
const KNOWN_FOR_SECONDS = 180 * 24 * 60 * 60;

/** Which account a browser is known for, without saying so to whoever reads its cookies. */
const markOf = (login: string): string =>
  createHash("sha256").update(login).digest("hex").slice(0, 32);

/** One for each account signed in on it: the farm's office is one computer, and three people's. */
const cookieOf = (login: string): string =>
  `openfarm.known.${markOf(login).slice(0, 12)}`;

/** What of a request's context a known browser is read from and written to: Better Auth's own signed cookies. */
interface SignedCookies {
  getSignedCookie: (
    name: string,
    secret: string
  ) => Promise<string | null | false | undefined>;
  setSignedCookie: (
    name: string,
    value: string,
    secret: string,
    options: {
      httpOnly: boolean;
      maxAge: number;
      path: string;
      sameSite: "lax";
      secure: boolean;
    }
  ) => Promise<unknown>;
  context: { secret: string };
}

/** The browser a request comes from, where this account has been signed in to on it before; nothing otherwise, for another
 *  account's browser, and for a cookie this farm did not sign. */
export const knownBrowser = async (
  ctx: SignedCookies,
  login: string
): Promise<string | null> => {
  if (login === "") {
    return null;
  }
  const value = await ctx.getSignedCookie(cookieOf(login), ctx.context.secret);
  const [mark, browser] = value ? value.split(".") : [];
  return mark === markOf(login) && browser ? browser : null;
};

/** Knows the browser this account has just been signed in to on, from now on. */
export const knowThisBrowser = async (
  ctx: SignedCookies,
  login: string,
  secure: boolean
): Promise<void> => {
  const browser = (await knownBrowser(ctx, login)) ?? randomUUID();
  await ctx.setSignedCookie(
    cookieOf(login),
    `${markOf(login)}.${browser}`,
    ctx.context.secret,
    {
      httpOnly: true,
      maxAge: KNOWN_FOR_SECONDS,
      path: "/",
      sameSite: "lax",
      secure,
    }
  );
};
