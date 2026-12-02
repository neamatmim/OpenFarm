import type { MessageKey, MessageParams } from "@OpenFarm/i18n";

import {
  correctionRefusalMessage,
  entryRefusalMessage,
  figuresOf,
} from "./correction-refusal";

// Why the farm would not take something, in the reader's own language. The person reading it is standing at an animal
// with a phone in one hand, and the server's English is not for them — so every refusal the farm gives the facts to
// say is said here, and the server's own words are the last resort rather than the first.

/** What the farm said it refused this for, whatever shape it said it in. */
const refusalIn = (error: unknown): unknown =>
  (error as { data?: { refusal?: unknown } } | null)?.data?.refusal;

/** What a browser's fetch says when it never reached the farm: Chrome, Firefox and Safari each in their own words. */
const NO_CONNECTION =
  /failed to fetch|networkerror|load failed|network request failed/iu;

/** Whether a save failed for want of a connection rather than being refused: no answer came back from the farm. */
export const neverReachedTheFarm = (error: unknown): boolean =>
  (error instanceof TypeError && NO_CONNECTION.test(error.message)) ||
  (error as { name?: unknown } | null)?.name === "AbortError";

/** Whether the phone knows it has no network: what it was asked to send never left it. */
const hasNoNetwork = (): boolean =>
  typeof navigator !== "undefined" && navigator.onLine === false;

/** Everything the farm said beside its refusal — the word, and whatever the refusal names. */
const dataOf = (error: unknown): Record<string, unknown> =>
  (error as { data?: Record<string, unknown> } | null)?.data ?? {};

/** What the refusal was, by its own word, when the farm gave one. */
export const wordOf = (error: unknown): string | null => {
  const refusal = refusalIn(error);
  return typeof refusal === "string" ? refusal : null;
};

/** A refusal an Entry a phone was holding came back with: a kind of refusal, and its own word where it had one. */
const heldEntryRefusal = (
  error: unknown
): { category: "late" | "wrong" | "not_yours"; word?: string } | undefined => {
  const refusal = refusalIn(error);
  return refusal !== null &&
    typeof refusal === "object" &&
    "category" in refusal
    ? (refusal as { category: "late" | "wrong" | "not_yours"; word?: string })
    : undefined;
};

/**
 * The refusals a screen's own procedure gives, which the farm's shared list does not know: a Playbook with no
 * treatment procedure to prescribe against, a PIN that is not this person's to set. Given by the screen that can
 * meet them, and filled with whatever the refusal names — the feed a standard Ration could not be given.
 */
export type OwnWords = Readonly<Record<string, MessageKey>>;

/** Refusals any screen may meet, by their word: an act the password was asked for, and not given. */
const FARM_WORDS: OwnWords = {
  password_needed: "passwordAgain.notGiven",
  cannot_keep_work: "common.cannotKeepWork",
};

/** The oRPC code a refusal came back with: what is left to go on when the farm gave it no word. */
const codeOf = (error: unknown): unknown =>
  (error as { code?: unknown } | null)?.code;

/**
 * The farm's last word for a refusal it gave no word of its own: a figure the screen allowed and the farm's checks did
 * not, something not open to this Role, or — never the server's English — that something went wrong.
 */
const lastWord = (error: unknown): MessageKey => {
  const data = dataOf(error);
  if (codeOf(error) === "BAD_REQUEST" && Array.isArray(data.issues)) {
    return "common.figureRefused";
  }
  return codeOf(error) === "FORBIDDEN" ? "common.forbidden" : "common.error";
};

/**
 * Says why the farm refused: the screen's own words for it, then the farm's — a Correction Window, an Entry the world
 * moved past, a refusal with a word of its own — and last the farm's plainest words, never the server's English.
 */
export const sayWhy = (
  error: unknown,
  t: (key: MessageKey, params?: MessageParams) => string,
  ownWords: OwnWords = {}
): string => {
  const own = ownWords[wordOf(error) ?? ""] ?? FARM_WORDS[wordOf(error) ?? ""];
  if (own) {
    return t(own, figuresOf(dataOf(error)));
  }
  if (neverReachedTheFarm(error)) {
    // With no network it was not saved. With one, the save may have gone in and only its answer been lost: told it was
    // not saved, somebody saved it twice.
    return t(hasNoNetwork() ? "common.noSignalNotSaved" : "common.noAnswer");
  }
  return (
    correctionRefusalMessage(error, t) ??
    // Only when it is one: a refusal that is a bare word is the farm's, not a phone's, and asking the Outbox to word
    // it would be asking it about a shape it has never seen.
    entryRefusalMessage(heldEntryRefusal(error), t) ??
    t(lastWord(error))
  );
};
