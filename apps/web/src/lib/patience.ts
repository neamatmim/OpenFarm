/**
 * How long a screen waits for the farm. A phone with bars and no data is told nothing: what it asks is neither answered nor
 * refused, for minutes. Wherever the phone holds something to go on with, it goes on once the farm has had its chance.
 */

/** For whom this is and whether a PIN is right, with the person standing there waiting. */
export const PATIENCE_MS = 5000;
/** For a save, which takes longer to send than a question, and which the phone keeps when it is not answered. */
export const SAVING_PATIENCE_MS = 10_000;
/** Once the farm has let a question go by, how long the next one is not waited for at all: every screen opened asks, and
 *  one after another they would each have cost the whole wait. */
export const QUIET_FOR_MS = 30_000;

/** The farm did not answer in time: no answer at all, and never the farm's no — it carries none of the farm's codes. */
export class NoAnswerInTimeError extends Error {
  constructor() {
    super("The farm did not answer in time");
    this.name = "NoAnswerInTimeError";
  }
}

let quietUntil = 0;

/** Whether the farm let a question go by a moment ago. */
export const farmIsQuiet = (now: number = Date.now()): boolean =>
  now < quietUntil;

/** The farm answered something, whatever it said: the next question is worth its wait again. */
export const farmAnswered = (): void => {
  quietUntil = 0;
};

/** What the farm answers, given this long to: after that it is as if there were no signal. What was asked is left to come
 *  in late, and nobody is told if it fails. */
export const answeredWithin = async <T>(
  ask: () => Promise<T>,
  ms: number = PATIENCE_MS
): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  // oxlint-disable-next-line promise/avoid-new -- a timer made into a promise, the one way to race one
  const tooLong = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      quietUntil = Date.now() + QUIET_FOR_MS;
      reject(new NoAnswerInTimeError());
    }, ms);
  });
  try {
    return await Promise.race([ask(), tooLong]);
  } finally {
    clearTimeout(timer);
  }
};

/** The same, for a screen with something to go on with already: not waited for at all while the farm is quiet. */
export const answeredOrGoOn = <T>(
  ask: () => Promise<T>,
  ms: number = PATIENCE_MS
): Promise<T> =>
  farmIsQuiet()
    ? Promise.reject(new NoAnswerInTimeError())
    : answeredWithin(ask, ms);

/** How long any one request stands with no answer before it is given up and may be asked again. */
const GIVEN_UP_AFTER_MS = 45_000;
/** And for what it carries, on the slowest signal worth sending over: a photo is not a dead connection. */
const SLOWEST_BYTES_PER_MS = 5;
/** For a body whose size the phone cannot tell. */
const UNWEIGHED_BYTES = 1_000_000;

/** How long the rest of an answer may take once it has begun. */
const READ_WITHIN_MS = 120_000;
/** The answers that carry nothing, and may be given nothing. */
const NO_BODY = new Set([204, 205, 304]);

/** How much a request sends. */
const weightOf = (body: BodyInit | null | undefined): number => {
  if (!body) {
    return 0;
  }
  if (typeof body === "string") {
    return body.length;
  }
  return body instanceof Blob ? body.size : UNWEIGHED_BYTES;
};

/** How long a request sending this may go with no answer. */
export const givenUpAfter = (body: BodyInit | null | undefined): number =>
  GIVEN_UP_AFTER_MS + weightOf(body) / SLOWEST_BYTES_PER_MS;

/**
 * A request, given up once it has gone too long with no answer. A connection that died without a word never ends by itself:
 * with the signal back, the Outbox was still waiting on the send it had made while there was none, and sent nothing.
 */
export const fetchInTime = async (
  url: string,
  init: RequestInit
): Promise<Response> => {
  const giveUp = new AbortController();
  const leave = () => giveUp.abort(init.signal?.reason);
  if (init.signal?.aborted) {
    leave();
  }
  init.signal?.addEventListener("abort", leave, { once: true });
  const giveUpAfter = (ms: number) =>
    setTimeout(() => giveUp.abort(new NoAnswerInTimeError()), ms);
  let timer = giveUpAfter(givenUpAfter(init.body));
  try {
    const answer = await fetch(url, { ...init, signal: giveUp.signal });
    clearTimeout(timer);
    // Begun, and as able to die without a word before it ends: the Outbox waited for the rest of one for ever. Given what the
    // longest answer takes to come down on a poor signal.
    timer = giveUpAfter(READ_WITHIN_MS);
    const body = await answer.arrayBuffer();
    return new Response(NO_BODY.has(answer.status) ? null : body, {
      headers: answer.headers,
      status: answer.status,
      statusText: answer.statusText,
    });
  } finally {
    clearTimeout(timer);
  }
};
