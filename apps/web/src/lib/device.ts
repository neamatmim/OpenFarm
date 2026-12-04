import { DEFAULT_AUTO_LOCK_MINUTES } from "@OpenFarm/domain";
/**
 * What a Shed Phone remembers: its device token, the roster it checks PINs against, and who
 * is currently PIN-switched in (ADR 0003). All of it lives on the phone so PIN Switch works
 * with no signal; the PIN itself is never stored.
 */
const TOKEN_KEY = "openfarm.device.token";
const ROSTER_KEY = "openfarm.device.roster";
const ACTIVE_KEY = "openfarm.device.active";
const SWITCH_KEY = "openfarm.device.switch";
const PERSON_KEY = "openfarm.person";
const LOCK_KEY = "openfarm.device.lockMinutes";
const ENDED_KEY = "openfarm.device.ended";
const CHANGED = "openfarm:device";

export interface RosterEntry {
  userId: string;
  name: string;
  salt: string;
  hash: string;
}

export interface ActiveUser {
  userId: string;
  name: string;
  /** When the phone last saw a tap; it locks once this is older than the farm's window. */
  lastSeenAt: number;
}

const read = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key: string, value: string | null) => {
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
    window.dispatchEvent(new Event(CHANGED));
  } catch {
    // storage unavailable; the phone will ask again
  }
};

export const subscribeDevice = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
};

export const getDeviceToken = (): string | null => read(TOKEN_KEY);
export const setDeviceToken = (token: string | null) => write(TOKEN_KEY, token);

export const getRoster = (): RosterEntry[] => {
  const raw = read(ROSTER_KEY);
  if (!raw) {
    return [];
  }
  try {
    return JSON.parse(raw) as RosterEntry[];
  } catch {
    return [];
  }
};
export const setRoster = (roster: RosterEntry[]) =>
  write(ROSTER_KEY, JSON.stringify(roster));

/** The last value read, kept while what is stored has not changed: a screen subscribed to the phone's state must be
 *  handed the same object until it really changes, or it re-renders for ever. */
let activeRead: { raw: string | null; value: ActiveUser | null } = {
  raw: null,
  value: null,
};

export const getActiveUser = (): ActiveUser | null => {
  const raw = read(ACTIVE_KEY);
  if (raw === activeRead.raw) {
    return activeRead.value;
  }
  let value: ActiveUser | null = null;
  try {
    value = raw ? (JSON.parse(raw) as ActiveUser) : null;
  } catch {
    value = null;
  }
  activeRead = { raw, value };
  return value;
};
export const setActiveUser = (active: ActiveUser | null) =>
  write(ACTIVE_KEY, active === null ? null : JSON.stringify(active));

/** Records a tap so the phone does not lock under someone's hands. */
export const touchActiveUser = () => {
  const active = getActiveUser();
  if (active) {
    setActiveUser({ ...active, lastSeenAt: Date.now() });
  }
};

export const isLocked = (
  active: ActiveUser | null,
  autoLockMinutes: number
): boolean =>
  active === null || Date.now() - active.lastSeenAt > autoLockMinutes * 60_000;

/** Proof that someone entered their PIN, issued by the server. The phone sends this rather
 *  than naming a person, so whoever holds a device token cannot act as anyone they like. */
export const getSwitchToken = (): string | null => read(SWITCH_KEY);
export const setSwitchToken = (token: string | null) =>
  write(SWITCH_KEY, token);

/** Who is signed in on a person's own phone, remembered so work recorded offline still carries their name. */
export const getSignedInPerson = (): string | null => read(PERSON_KEY);
export const setSignedInPerson = (userId: string | null) =>
  write(PERSON_KEY, userId);

/** How long this farm lets a Shed Phone sit untouched before it locks, as the farm last said. */
export const getAutoLockMinutes = (): number => {
  const saved = Number(read(LOCK_KEY));
  return Number.isFinite(saved) && saved > 0
    ? saved
    : DEFAULT_AUTO_LOCK_MINUTES;
};
export const setAutoLockMinutes = (minutes: number) =>
  write(LOCK_KEY, String(minutes));

/**
 * A PIN proved on the phone while it had no signal, held in memory only — never stored — so the switch can be
 * proved to the farm the moment signal comes back, without asking the person again mid-task.
 *
 * What is stored is only what the entries need to be sent the same way every time, from any tab and after a reload:
 * that a stint's PIN is held (and when a tab holding it last said so), the token the farm gave for it, or that it
 * could not be proved.
 */
const HELD = "held:";
const PROOF_KEY = "openfarm.device.proof:";
const HELD_STINT_KEY = "openfarm.device.heldStint";
/** Where Web Locks are missing, how long a held PIN counts as still held by some tab without that tab saying so again.
 *  After that its work is sent and, if it names somebody the farm cannot prove, comes back to the phone with its data
 *  rather than going under anybody's name. */
const HELD_FRESH_MS = 2 * 60_000;
const PIN_LOCK = "openfarm-pin:";
/** Lets go of the lock that says this tab holds a stint's PIN. */
const letGo = new Map<string, () => void>();
/** How long what was said about a stint is kept: as long as the phone keeps work at all. */
const PROOF_KEPT_MS = 14 * 24 * 60 * 60_000;

type ProofRecord =
  // Whose PIN it was, so the same person entering it again can stand for work a restart left with nothing to prove it.
  | { state: "held"; seenAt: number; at: number; userId?: string }
  | { state: "proved"; token: string; at: number }
  | { state: "unproved"; at: number };

/** Each stint worked on a PIN the farm has not yet seen, by the reference its entries carry — this tab's alone. */
const unproved = new Map<string, { userId: string; pin: string }>();

const readProof = (ref: string): ProofRecord | null => {
  try {
    const raw = read(`${PROOF_KEY}${ref}`);
    return raw ? (JSON.parse(raw) as ProofRecord) : null;
  } catch {
    return null;
  }
};
const writeProof = (ref: string, record: ProofRecord) =>
  write(`${PROOF_KEY}${ref}`, JSON.stringify(record));

const forgetOldProofs = () => {
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith(PROOF_KEY)) {
        const record = readProof(key.slice(PROOF_KEY.length));
        if (!record || Date.now() - record.at > PROOF_KEPT_MS) {
          window.localStorage.removeItem(key);
        }
      }
    }
  } catch {
    // storage unavailable; nothing to tidy
  }
};

/** Holds one stint's PIN in this tab, and the lock that says so. */
const holdInThisTab = (ref: string, proof: { userId: string; pin: string }) => {
  unproved.set(ref, proof);
  // A lock held for as long as this tab holds the PIN: the browser lets go of it when the tab is closed or reloaded,
  // and not while the phone merely sleeps — which is exactly the question another tab needs answered.
  // A promise nothing else produces: it settles only when this tab lets go of the PIN.
  // oxlint-disable-next-line promise/avoid-new
  const released = new Promise<boolean>((resolve) => {
    letGo.set(ref, () => resolve(true));
  });
  void globalThis.navigator?.locks?.request(
    `${PIN_LOCK}${ref}`,
    () => released
  );
};

/** The stints this person worked whose PIN this tab does not hold, and nobody has settled: the phone was restarted, or the
 *  app put away by it, before the farm had seen the PIN. */
const leftUnproved = (userId: string): string[] => {
  try {
    return Object.keys(window.localStorage)
      .filter((key) => key.startsWith(PROOF_KEY))
      .map((key) => key.slice(PROOF_KEY.length))
      .filter((ref) => {
        const record = readProof(ref);
        return (
          record?.state === "held" &&
          record.userId === userId &&
          !unproved.has(ref)
        );
      });
  } catch {
    return [];
  }
};

/** Holds a PIN entered with no signal, and starts the stint its work is recorded under. Every stint is its own: a
 *  second person switching in after the first does not lose the first person's proof — their work still needs it. What
 *  the same person did before the phone was restarted is proved by this PIN too. */
export const holdUnprovedSwitch = (proof: { userId: string; pin: string }) => {
  forgetOldProofs();
  for (const ref of leftUnproved(proof.userId)) {
    holdInThisTab(ref, proof);
  }
  const ref = `${HELD}${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`}`;
  holdInThisTab(ref, proof);
  const now = Date.now();
  writeProof(ref, {
    state: "held",
    seenAt: now,
    at: now,
    userId: proof.userId,
  });
  write(HELD_STINT_KEY, ref);
  return ref;
};
/** The person switched in has been proved straight away: no stint is held for them. */
export const clearHeldStint = () => write(HELD_STINT_KEY, null);
export const heldSwitches = (): [string, { userId: string; pin: string }][] => [
  ...unproved,
];
/** This tab still holds these PINs: says so, so another tab sending the Outbox waits for them. */
export const touchHeldSwitches = () => {
  for (const ref of unproved.keys()) {
    const record = readProof(ref);
    // Settled already — by this tab or another — and settled for good: saying it is held again would change what a
    // batch already sent carries when it is sent again.
    if (record && record.state !== "held") {
      continue;
    }
    writeProof(ref, {
      state: "held",
      seenAt: Date.now(),
      at: record?.at ?? Date.now(),
      userId: unproved.get(ref)?.userId,
    });
  }
};
const SETTLE_LOCK = "openfarm-proof-settle";

/** Reads and settles a stint's proof as one step across every tab on the phone, so no tab decides on what it read
 *  a moment before another tab changed it. */
const settling = async <T>(work: () => T | Promise<T>): Promise<T> => {
  const locks = globalThis.navigator?.locks;
  if (locks) {
    return await locks.request(SETTLE_LOCK, work);
  }
  return await work();
};

/** What the farm said about a held PIN: the token it gave, or null for a PIN it refused. The first answer stands — a
 *  PIN proved after its work was already sent without it proves the person for what they do next, not for what has
 *  gone — and the PIN's lock is let go only once the answer is written, so no tab takes the gap for a lost PIN. */
export const markProved = async (ref: string, token: string | null) => {
  unproved.delete(ref);
  await settling(() => {
    const record = readProof(ref);
    if (!record || record.state === "held") {
      writeProof(
        ref,
        token
          ? { state: "proved", token, at: Date.now() }
          : { state: "unproved", at: Date.now() }
      );
    }
  });
  letGo.get(ref)?.();
  letGo.delete(ref);
};
/** The farm has just taken this person's PIN: what they did on this phone before it was restarted is proved by it. */
export const proveWhatWasLeft = async (
  userId: string,
  token: string
): Promise<void> => {
  for (const ref of leftUnproved(userId)) {
    // Sequential: a handful at most, each settled for the whole phone before the next.
    // oxlint-disable-next-line no-await-in-loop
    await markProved(ref, token);
  }
};
export const isHeldStint = (ref: string) => read(HELD_STINT_KEY) === ref;

/** What an entry recorded now carries as proof of who recorded it: the switch token, or the held stint's reference. */
export const currentProof = (): string | null =>
  getSwitchToken() ?? read(HELD_STINT_KEY);

/** Whether some tab on this phone still holds a stint's PIN. */
const heldByATab = async (
  ref: string,
  record: ProofRecord | null
): Promise<boolean> => {
  if (unproved.has(ref)) {
    return true;
  }
  const locks = globalThis.navigator?.locks;
  if (locks) {
    const { held = [] } = await locks.query();
    return held.some((lock) => lock.name === `${PIN_LOCK}${ref}`);
  }
  return record?.state === "held" && Date.now() - record.seenAt < HELD_FRESH_MS;
};

/**
 * The switch token an entry's proof stands for, when it is sent. Waiting while its PIN is still to be proved by a tab
 * on this phone; nothing when the farm refused the PIN, or when no tab holds it any more — the phone was restarted
 * before it was proved. Once settled the answer is written down and never changes, so a batch sent again after a
 * lost reply is the same batch the farm already has.
 */
export const tokenForProof = (
  proof: string
): Promise<{ token?: string; waiting: boolean }> => {
  if (!proof.startsWith(HELD)) {
    return Promise.resolve({ token: proof, waiting: false });
  }
  return settling(async () => {
    const record = readProof(proof);
    if (record?.state === "proved") {
      return { token: record.token, waiting: false };
    }
    if (record?.state === "unproved") {
      return { waiting: false };
    }
    if (await heldByATab(proof, record)) {
      return { waiting: true };
    }
    writeProof(proof, { state: "unproved", at: Date.now() });
    return { waiting: false };
  });
};

/** The stint the farm said is over, though the phone still shows its person: named by its token, so the next PIN starts
 *  afresh without anybody clearing it. */
export const farmEndedStint = (token: string) => write(ENDED_KEY, token);

/** Whether the farm no longer takes what the person switched in does: out of signal longer than it keeps a phone unlocked,
 *  or locked from somewhere else. */
export const isStintEnded = (): boolean => {
  const token = getSwitchToken();
  return token !== null && read(ENDED_KEY) === token;
};

/** How long the page before this one may take to let go of the PIN it held. */
const LETTING_GO_MS = 700;
/** The stint another tab was found to hold, once it had been given time to be a page that was only just left. */
let heldElsewhere: string | null = null;

/** Whether a tab holds this stint's PIN, and not merely the page this one has just taken the place of: reloaded, a page is
 *  asked so early that the one before it still has its lock. */
const heldForSure = async (
  ref: string,
  record: ProofRecord | null
): Promise<boolean> => {
  if (unproved.has(ref) || !(await heldByATab(ref, record))) {
    return unproved.has(ref);
  }
  if (heldElsewhere !== ref) {
    // oxlint-disable-next-line promise/avoid-new -- a timer made into a promise
    await new Promise((resolve) => {
      setTimeout(resolve, LETTING_GO_MS);
    });
    if (!(await heldByATab(ref, record))) {
      return false;
    }
    heldElsewhere = ref;
  }
  return true;
};

/**
 * Whether anything proves the person this phone shows: a switch token the farm still takes, or a PIN a tab on it holds.
 * Restarted with no signal, the phone still had their name on it and nothing behind it — what they went on recording could
 * never be shown to be theirs, and with the signal back every screen was refused.
 */
export const isPinBehindThem = async (): Promise<boolean> => {
  if (getSwitchToken()) {
    return !isStintEnded();
  }
  const ref = read(HELD_STINT_KEY);
  if (!ref) {
    return false;
  }
  const record = readProof(ref);
  if (record?.state === "unproved") {
    return false;
  }
  // Proved a moment ago, its token about to be written: the farm has taken it.
  return record?.state === "proved" || (await heldForSure(ref, record));
};

/** Locks the phone on the phone: nobody is switched in, and no token names anyone. */
export const lockThisPhone = () => {
  clearHeldStint();
  setActiveUser(null);
  setSwitchToken(null);
};
