/**
 * The service worker exists so the app opens at all with no signal.
 *
 * It caches two things: the page shell, and every same-origin build asset the app asks for
 * as it runs. The second is the part that matters — a cached page that cannot reach its own
 * JavaScript is a blank screen, which is worse than an honest error.
 *
 * It deliberately caches no API call. Reads that matter offline are kept by the app itself,
 * and every write goes through the Outbox; a service worker quietly replaying a POST would
 * be a second write path, which ADR 0002 rules out.
 */
/** The pages the app opens on with no signal: all of one build, the one PAGES_OF names. */
const SHELL = "openfarm-shell-v12";
/** The pages of a build newer than that, waiting until everything they open with is on the phone too. */
const COMING = "openfarm-shell-coming";
const ASSETS = "openfarm-assets-v3";
/** The files kept for the build before this one: let go when the next build comes. */
const PREVIOUS = "openfarm-assets-previous";
/** Which build is where, written down as the pages below. */
const BUILDS = "openfarm-builds";
const KEEP = new Set([SHELL, COMING, ASSETS, PREVIOUS, BUILDS]);
const SHELL_PAGES = ["/", "/work"];
const SHELL_FILES = ["/manifest.webmanifest", "/icon.svg"];

/** The build SHELL's pages are of, the one ASSETS' files are of, and the one the farm last answered a page with. */
const PAGES_OF = "/__openfarm-build";
const FILES_OF = "/__openfarm-build-files";
const ANSWERED_WITH = "/__openfarm-build-answered";

const noted = async (what) => {
  const notes = await caches.open(BUILDS);
  const note = await notes.match(what);
  return note ? await note.text() : null;
};
const note = async (what, build) => {
  const notes = await caches.open(BUILDS);
  await notes.put(what, new Response(build));
};

/** Which build a page is of: the first built file it names, the same the page itself says it is (lib/keep-the-build.ts). */
const buildOfPage = async (answer) => {
  const page = await answer.clone().text();
  return /\/assets\/[^"'\s]+\.js/u.exec(page)?.[0] ?? null;
};

/**
 * Keeps the page the network gave, so the next time there is no signal the app opens on it. Only a page itself: never a
 * redirect, an error, or an answer from somewhere else.
 *
 * A page of a newer build than those kept waits beside them. Kept among them, each address opened on whatever build it was last
 * loaded with, and the old one told this worker it was the build now: its files came back, the new one's went, and the screen
 * a milking is recorded on was no longer on the phone.
 */
const keepThePage = async (request, answer) => {
  if (!(answer.ok && answer.type === "basic" && !answer.redirected)) {
    return;
  }
  const build = await buildOfPage(answer);
  const kept = await noted(PAGES_OF);
  if (build) {
    await note(ANSWERED_WITH, build);
  }
  const place = !build || !kept || build === kept ? SHELL : COMING;
  const cache = await caches.open(place);
  await cache.put(request, answer.clone());
};

/** One at a time, so one file that will not cache does not take the rest with it. */
const cacheEach = async (cache, urls) => {
  for (const url of urls) {
    try {
      // oxlint-disable-next-line no-await-in-loop -- one at a time, as said above
      await cache.add(url);
    } catch {
      // A page that redirects when signed out, say. The rest of the shell still caches, and
      // the next install tries again.
    }
  }
};

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      await cacheEach(cache, SHELL_FILES);
      for (const page of SHELL_PAGES) {
        try {
          // oxlint-disable-next-line no-await-in-loop -- one at a time, as above
          await keepThePage(page, await fetch(page));
        } catch {
          // No signal, or a page that will not be kept: the next one opened is.
        }
      }
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => !KEEP.has(name))
          .map((name) => caches.delete(name))
      );
      await self.clients.claim();
    })()
  );
});

/** Files the development server serves under names that stay the same while their contents change. Cached first,
 *  they would show yesterday's styles and scripts for ever; they are left to the network. */
const isDevelopmentFile = (url) =>
  url.pathname.startsWith("/src/") ||
  url.pathname.startsWith("/@") ||
  url.pathname.startsWith("/node_modules/");

/** The app's own built files: hashed, so what is cached under a URL never changes meaning. */
const isBuildAsset = (url) =>
  url.origin === self.location.origin &&
  !isDevelopmentFile(url) &&
  (url.pathname.startsWith("/_build/") ||
    url.pathname.startsWith("/assets/") ||
    /\.(?:js|css|woff2?|svg|png|webp)$/u.test(url.pathname));

const fromCacheFirst = async (request) => {
  const cache = await caches.open(ASSETS);
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }
  // Kept for the last build and still wanted by this one: carried forward, so the next turn-over keeps it.
  const kept = await caches.open(PREVIOUS);
  const earlier = await kept.match(request);
  if (earlier) {
    await cache.put(request, earlier.clone());
    return earlier;
  }
  const answer = await fetch(request);
  if (answer.ok) {
    await cache.put(request, answer.clone());
  }
  return answer;
};

/** How long a page waits for the network before the kept page is shown instead: a connection that is up but crawling
 *  never fails, it only keeps a person at a blank screen in the shed (docs/research/next-improvements.md §2). */
const NAVIGATION_WAIT_MS = 4000;

/** Resolves to what it is given once the wait is over: a timer has no promise of its own in a service worker. */
const after = (ms, value) =>
  // oxlint-disable-next-line promise/avoid-new -- a timer made into a promise, the one way to race one
  new Promise((resolve) => {
    setTimeout(resolve, ms, value);
  });

/**
 * A page: the network's, as long as it answers within a few seconds; the kept page if it does not, or fails. With no
 * page kept, the network is waited for however long it takes, since there is nothing else to show. (A navigation
 * cannot be sent again with a signal to stop it: fetch refuses options for one.) Whatever the network answers, in time
 * or late, is kept for next time.
 */
const shellFor = async (request, event) => {
  const network = fetch(request);
  // Copied the moment it arrives, before the browser starts reading the one it is handed.
  // oxlint-disable-next-line prefer-await-to-then -- the copy must be taken before anything else reads the answer
  const copy = network.then((answer) => answer.clone());
  const cache = await caches.open(SHELL);
  event.waitUntil(
    (async () => {
      try {
        await keepThePage(request, await copy);
      } catch {
        // No signal: the kept page stays as it was.
      }
    })()
  );
  const kept = (await cache.match(request)) ?? (await cache.match("/work"));
  if (!kept) {
    try {
      return await network;
    } catch {
      return Response.error();
    }
  }
  // A network that fails is answered by the kept page at once; one slower than the wait is not waited for, and its
  // failure later is nobody's error.
  const answered = async () => {
    try {
      return await network;
    } catch {
      return null;
    }
  };
  return (
    (await Promise.race([answered(), after(NAVIGATION_WAIT_MS, kept)])) ?? kept
  );
};

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") {
    return;
  }
  const url = new URL(request.url);
  // Never the API: what the farm says is the app's business, and what the phone has to say
  // goes through the Outbox.
  if (url.pathname.startsWith("/api/")) {
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(shellFor(request, event));
    return;
  }
  if (isBuildAsset(url)) {
    event.respondWith(fromCacheFirst(request));
  }
});

/**
 * The page's word that it is up, and which build it is. A new one turns the kept files over: those kept for the last build
 * become the previous ones, and the build before that is let go — so each deploy no longer leaves its files on a phone with
 * little room, while the screens of the last build are still there with no signal. A file still wanted is carried forward the
 * first time it is asked for (fromCacheFirst).
 *
 * Only a build the farm itself answers with. A page opened from what is kept, or left open since before the deploy, is an
 * older one, and turning back to it would let go of the newer files.
 */
const turnOver = async (build) => {
  const files = await noted(FILES_OF);
  const answeredWith = await noted(ANSWERED_WITH);
  if (files === build || (answeredWith && answeredWith !== build)) {
    return;
  }
  // Nothing kept for a build yet: what is there is this one's own first files.
  if (!files) {
    await note(FILES_OF, build);
    return;
  }
  // The pages kept are of a build before the files' own: it is the previous files they open with, and those stay.
  const pages = await noted(PAGES_OF);
  if (!pages || pages === files) {
    await caches.delete(PREVIOUS);
    const current = await caches.open(ASSETS);
    const previous = await caches.open(PREVIOUS);
    for (const request of await current.keys()) {
      // oxlint-disable-next-line no-await-in-loop -- a phone's few hundred files, one at a time
      const answer = await current.match(request);
      if (answer) {
        // oxlint-disable-next-line no-await-in-loop -- as above
        await previous.put(request, answer);
      }
    }
  }
  await caches.delete(ASSETS);
  await note(FILES_OF, build);
};

/** The pages kept of any other build let go, and those of this one put where they were. */
const takeThePlace = async (shell, build) => {
  const isOfThisBuild = async (cache, request) => {
    const page = await cache.match(request);
    return page !== undefined && (await buildOfPage(page)) === build;
  };
  for (const request of await shell.keys()) {
    const { pathname } = new URL(request.url);
    if (
      !SHELL_FILES.includes(pathname) &&
      // oxlint-disable-next-line no-await-in-loop -- a handful of pages
      !(await isOfThisBuild(shell, request))
    ) {
      // oxlint-disable-next-line no-await-in-loop -- as above
      await shell.delete(request);
    }
  }
  const coming = await caches.open(COMING);
  for (const request of await coming.keys()) {
    // oxlint-disable-next-line no-await-in-loop -- as above
    if (await isOfThisBuild(coming, request)) {
      // oxlint-disable-next-line no-await-in-loop -- as above
      await shell.put(request, await coming.match(request));
    }
  }
  await caches.delete(COMING);
};

/**
 * The page's word that the shed's screens of its build are all on the phone. Only now do the pages of that build take the
 * place of the last one's, every address at once: until then, signal lost, the app opens on the build whose files are here.
 */
const openOnThisBuild = async (build) => {
  if ((await noted(FILES_OF)) !== build) {
    return;
  }
  const shell = await caches.open(SHELL);
  if ((await noted(PAGES_OF)) !== build) {
    await takeThePlace(shell, build);
    await note(PAGES_OF, build);
  }
  // What every address not kept opens on.
  if (!(await shell.match("/work"))) {
    try {
      await keepThePage("/work", await fetch("/work"));
    } catch {
      // The signal has gone: the pages opened since the deploy are there, and this is asked again by the next one opened.
    }
  }
};

/** What a page says of its build, and what is done about it. */
const SAID = { "this-build": turnOver, "this-build-kept": openOnThisBuild };

self.addEventListener("message", (event) => {
  const said = event.data;
  const fromThisApp = !event.origin || event.origin === self.location.origin;
  const answer = Object.hasOwn(SAID, said?.kind ?? "") ? SAID[said.kind] : null;
  if (!(fromThisApp && answer && typeof said.build === "string")) {
    return;
  }
  event.waitUntil(
    (async () => {
      try {
        await answer(said.build);
      } finally {
        // The page waits for this before it loads the shed's screens, so they land among this build's files.
        event.ports[0]?.postMessage("settled");
      }
    })()
  );
});

/**
 * A notice from the farm, shown while the app is closed. The body is already written in the
 * reader's own language — the farm knows who it is speaking to, and the browser does not.
 */
self.addEventListener("push", (event) => {
  if (!event.data) {
    return;
  }
  let notice;
  try {
    notice = event.data.json();
  } catch {
    return;
  }
  event.waitUntil(
    self.registration.showNotification(notice.title ?? "OpenFarm", {
      body: notice.body ?? "",
      // One notice per thing: a phone in a pocket all morning should show what is waiting,
      // not a history of being told.
      tag: notice.tag,
      renotify: Boolean(notice.tag),
      data: { url: notice.url ?? "/work" },
      icon: "/icon.svg",
      badge: "/icon.svg",
      // The farm wrote these words and knows whose they are; the browser does not.
      lang: notice.lang ?? "bn",
    })
  );
});

/** A tap goes to the work it is about — reusing the window that is already open, because a
 *  phone with six copies of the app open is a phone nobody can work from. */
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url ?? "/work";
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      // The first window that can be focused is the one: it is focused, taken to the page, and the rest are left be.
      for (const client of open) {
        if ("focus" in client) {
          // oxlint-disable-next-line no-await-in-loop -- the loop ends here
          await client.focus();
          if ("navigate" in client) {
            // oxlint-disable-next-line no-await-in-loop -- the loop ends here
            await client.navigate(url);
          }
          return;
        }
      }
      await self.clients.openWindow(url);
    })()
  );
});
