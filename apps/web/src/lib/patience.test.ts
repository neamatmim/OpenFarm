import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  answeredOrGoOn,
  answeredWithin,
  farmAnswered,
  farmIsQuiet,
  fetchInTime,
  givenUpAfter,
  NoAnswerInTimeError,
  QUIET_FOR_MS,
} from "./patience";
import { pinAnswerOf } from "./pin-answer";

/** Asked of a phone with bars and no data: neither answered nor refused. */
const never = () =>
  // oxlint-disable-next-line promise/avoid-new -- a question nobody answers
  new Promise<string>(() => {
    // Nothing ever settles it.
  });

/** A connection that died without a word: it ends only when it is given up. */
const deadConnection = (_url: string, init: RequestInit) =>
  // oxlint-disable-next-line promise/avoid-new -- a request nobody answers
  new Promise<Response>((_resolve, reject) => {
    init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
  });

/** What became of a question, caught as it is asked so no failure goes by unseen while the clock is moved. */
const outcomeOf = async (asked: Promise<unknown>) => {
  try {
    return await asked;
  } catch (error) {
    return error;
  }
};

describe("how long a screen waits for the farm", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    farmAnswered();
  });
  afterEach(() => vi.useRealTimers());

  it("takes the farm's answer, and its refusal, as they come", async () => {
    await expect(answeredWithin(() => Promise.resolve("yes"))).resolves.toBe(
      "yes"
    );
    await expect(
      answeredWithin(() => Promise.reject(new Error("no")))
    ).rejects.toThrow("no");
    expect(farmIsQuiet()).toBe(false);
  });

  it("goes on as with no signal once the wait is over", async () => {
    const asked = outcomeOf(answeredWithin(never, 5000));
    await vi.advanceTimersByTimeAsync(5000);
    const error = await asked;
    expect(error).toBeInstanceOf(NoAnswerInTimeError);
    expect(pinAnswerOf(error)).toBe("no_signal");
  });

  it("does not make the next screen wait as well, until the farm has answered or a while has gone by", async () => {
    const asked = outcomeOf(answeredWithin(never, 5000));
    await vi.advanceTimersByTimeAsync(5000);
    await asked;
    const ask = vi.fn(() => Promise.resolve("yes"));
    await expect(answeredOrGoOn(ask)).rejects.toBeInstanceOf(
      NoAnswerInTimeError
    );
    expect(ask).not.toHaveBeenCalled();

    vi.advanceTimersByTime(QUIET_FOR_MS);
    await expect(answeredOrGoOn(ask)).resolves.toBe("yes");
  });

  it("is asked again as soon as the farm has answered anything", async () => {
    const asked = outcomeOf(answeredWithin(never, 5000));
    await vi.advanceTimersByTimeAsync(5000);
    await asked;
    farmAnswered();
    await expect(answeredOrGoOn(() => Promise.resolve("yes"))).resolves.toBe(
      "yes"
    );
  });
});

describe("a request nobody answers", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn(deadConnection));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("is given up in the end, as no signal, so it can be asked again", async () => {
    const asked = outcomeOf(fetchInTime("/api/rpc/sync/batch", {}));
    await vi.advanceTimersByTimeAsync(givenUpAfter(null));
    expect(pinAnswerOf(await asked)).toBe("no_signal");
  });

  it("is given up when it dies halfway through its answer, too", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init: RequestInit) =>
        Promise.resolve({
          status: 200,
          statusText: "OK",
          headers: new Headers(),
          arrayBuffer: () =>
            // oxlint-disable-next-line promise/avoid-new -- an answer that began and never ends
            new Promise((_resolve, reject) => {
              init.signal?.addEventListener("abort", () =>
                reject(init.signal?.reason)
              );
            }),
        })
      )
    );
    const asked = outcomeOf(fetchInTime("/api/rpc/sync/batch", {}));
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(pinAnswerOf(await asked)).toBe("no_signal");
  });

  it("gives the answer whole, as it was given", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          new Response('{"json":[1]}', {
            status: 401,
            headers: { "content-type": "application/json" },
          })
        )
      )
    );
    const answer = await fetchInTime("/api/rpc/work/today", {});
    expect(answer.status).toBe(401);
    expect(answer.headers.get("content-type")).toBe("application/json");
    expect(await answer.json()).toEqual({ json: [1] });
  });

  it("is given longer for what it carries", () => {
    expect(givenUpAfter("x".repeat(1_000_000))).toBeGreaterThan(
      givenUpAfter("x") + 60_000
    );
  });

  it("is left as soon as whoever asked leaves it", async () => {
    const left = new AbortController();
    const asked = outcomeOf(
      fetchInTime("/api/rpc/animals/list", { signal: left.signal })
    );
    left.abort(new Error("left"));
    expect(await asked).toEqual(new Error("left"));
  });
});
