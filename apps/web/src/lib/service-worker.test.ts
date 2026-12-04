import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";

import { beforeEach, describe, expect, it } from "vitest";

// The worker itself, run against a phone and a farm made of maps: what it keeps of each build through deploys, and what the
// app opens on when the signal goes.

const ORIGIN = "https://farm.test";
const WORKER = readFileSync(
  new URL("../../public/sw.js", import.meta.url),
  "utf-8"
);

type Url = string | { url: string };
const at = (asked: Url) =>
  new URL(typeof asked === "string" ? asked : asked.url, ORIGIN).href;

class FakeCache {
  kept = new Map<string, Response>();
  match(asked: Url) {
    return Promise.resolve(this.kept.get(at(asked))?.clone());
  }
  put(asked: Url, answer: Response) {
    this.kept.set(at(asked), answer);
    return Promise.resolve();
  }
  delete(asked: Url) {
    return Promise.resolve(this.kept.delete(at(asked)));
  }
  keys() {
    return Promise.resolve([...this.kept.keys()].map((url) => ({ url })));
  }
  async add(asked: Url, fetched: Response) {
    await this.put(asked, fetched);
  }
}

/** What one build ships: the app, and the screen a milking is recorded on. */
const files = (build: string) => [
  `/assets/index-${build}.js`,
  `/assets/work-${build}.js`,
];

/** A phone with the worker on it, and the farm it reaches while there is signal. */
const aPhone = () => {
  const stores = new Map<string, FakeCache>();
  const farm = { build: "one", signal: true };
  const listening = new Map<string, (event: object) => void>();
  const answerOf = (asked: Url): Response => {
    const { pathname } = new URL(at(asked));
    const html = `<link rel="modulepreload" href="/assets/index-${farm.build}.js">`;
    let answer = new Response(html);
    if (pathname.startsWith("/assets/")) {
      // A release ships only its own files.
      answer = files(farm.build).includes(pathname)
        ? new Response(pathname)
        : new Response("gone", { status: 404 });
    }
    Object.defineProperty(answer, "type", { value: "basic" });
    const clone = answer.clone.bind(answer);
    answer.clone = () => {
      const copy = clone();
      Object.defineProperty(copy, "type", { value: "basic" });
      return copy;
    };
    return answer;
  };
  const fetched = (asked: Url) =>
    farm.signal
      ? Promise.resolve(answerOf(asked))
      : Promise.reject(new TypeError("Failed to fetch"));
  const caches = {
    open: (name: string) => {
      const cache = stores.get(name) ?? new FakeCache();
      cache.add = async (asked: Url) => {
        await cache.put(asked, await fetched(asked));
      };
      stores.set(name, cache);
      return Promise.resolve(cache);
    },
    keys: () => Promise.resolve([...stores.keys()]),
    delete: (name: string) => Promise.resolve(stores.delete(name)),
  };
  const self = {
    addEventListener: (kind: string, heard: (event: object) => void) =>
      listening.set(kind, heard),
    skipWaiting: () => Promise.resolve(),
    clients: { claim: () => Promise.resolve() },
    location: { origin: ORIGIN },
  };
  runInContext(
    WORKER,
    createContext({
      self,
      caches,
      fetch: fetched,
      Response,
      URL,
      Set,
      Promise,
      Object,
      setTimeout,
    })
  );
  const happens = async (kind: string, event: object = {}) => {
    const until: Promise<unknown>[] = [];
    let answer: Promise<Response> | undefined;
    listening.get(kind)?.({
      ...event,
      waitUntil: (one: Promise<unknown>) => until.push(one),
      respondWith: (one: Promise<Response>) => {
        answer = one;
      },
    });
    const given = await answer;
    await Promise.all(until);
    return given;
  };
  const file = async (path: string) => {
    const given = await happens("fetch", {
      request: { url: ORIGIN + path, method: "GET", mode: "no-cors" },
    }).catch(() => null);
    return given?.ok === true;
  };
  /** The app opened at an address: which build's page came, whether its own files did, and what it told the worker. */
  const opens = async (path: string, { staysUp = true } = {}) => {
    const page = await happens("fetch", {
      request: { url: ORIGIN + path, method: "GET", mode: "navigate" },
    });
    const build = /index-(?<build>\w+)\.js/u.exec((await page?.text()) ?? "")
      ?.groups?.build;
    if (!build) {
      return { build: null, starts: false, records: false };
    }
    const [main = "", work = ""] = files(build);
    const starts = await file(main);
    const tell = (kind: string) =>
      happens("message", {
        data: { kind, build: main },
        origin: ORIGIN,
        ports: [{ postMessage: () => null }],
      });
    let records = false;
    if (starts) {
      await tell("this-build");
      if (staysUp) {
        records = await file(work);
        if (records) {
          await tell("this-build-kept");
        }
      }
    }
    return { build, starts, records };
  };
  return {
    farm,
    install: () => happens("install"),
    opens,
  };
};

describe("what a phone opens on with no signal", () => {
  let phone: ReturnType<typeof aPhone>;
  beforeEach(async () => {
    phone = aPhone();
    await phone.install();
    await phone.opens("/work");
    await phone.opens("/home");
  });

  it("is the build it last ran, every screen of it", async () => {
    phone.farm.signal = false;
    expect(await phone.opens("/home")).toEqual({
      build: "one",
      starts: true,
      records: true,
    });
  });

  it("is the new build at every address once a deploy has been opened at one of them", async () => {
    phone.farm.build = "two";
    await phone.opens("/work");
    phone.farm.signal = false;
    for (const path of ["/home", "/work", "/home", "/animals"]) {
      // oxlint-disable-next-line no-await-in-loop -- opened one after another, as a person does
      expect([path, await phone.opens(path)]).toEqual([
        path,
        { build: "two", starts: true, records: true },
      ]);
    }
  });

  it("is never a build the phone no longer has the files of, however many deploys went by", async () => {
    for (const build of ["two", "three", "four"]) {
      phone.farm.build = build;
      // oxlint-disable-next-line no-await-in-loop -- as above
      await phone.opens("/work");
    }
    phone.farm.signal = false;
    expect(await phone.opens("/home")).toEqual({
      build: "four",
      starts: true,
      records: true,
    });
  });

  it("is still the last build when the signal went before the new one was all on the phone", async () => {
    phone.farm.build = "two";
    await phone.opens("/work", { staysUp: false });
    phone.farm.signal = false;
    expect(await phone.opens("/work")).toEqual({
      build: "one",
      starts: true,
      records: true,
    });
    // And a third deploy opened as briefly leaves it so.
    phone.farm.signal = true;
    phone.farm.build = "three";
    await phone.opens("/work", { staysUp: false });
    phone.farm.signal = false;
    expect(await phone.opens("/home")).toMatchObject({
      build: "one",
      starts: true,
      records: true,
    });
  });

  it("follows the farm back to the build before, when a deploy is taken back", async () => {
    phone.farm.build = "two";
    await phone.opens("/work");
    phone.farm.build = "one";
    await phone.opens("/work");
    phone.farm.signal = false;
    expect(await phone.opens("/home")).toEqual({
      build: "one",
      starts: true,
      records: true,
    });
  });
});
