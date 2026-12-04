import type { QueryClient } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useSyncExternalStore } from "react";

import { client } from "@/utils/orpc";

import {
  getActiveUser,
  getAutoLockMinutes,
  getDeviceToken,
  getSwitchToken,
  isStintEnded,
  clearHeldStint,
  heldSwitches,
  isHeldStint,
  isLocked,
  lockThisPhone,
  setSwitchToken,
  subscribeDevice,
  markProved,
  touchHeldSwitches,
  touchActiveUser,
} from "./device";
import { currentListener } from "./push";
import { putAwayFor } from "./query-cache";

const LOCK_CHECK_MS = 15_000;
/** Well inside the farm's shortest lock window, so the farm's side of the switch never runs out under someone. */
const KEEP_AWAKE_MS = 2 * 60_000;

/** Tells the farm this phone is locked, when there is signal to tell it; the phone is locked either way. Sent with the
 *  switch token of whoever was on it, which the phone itself has let go of by then: without it the farm ended nothing. */
const lockOnTheFarm = async (switchToken: string) => {
  try {
    await client.devices.lock(undefined, { context: { switchToken } });
  } catch {
    // No signal: the farm's side of the switch runs out on its own.
  }
};

/** Locks the phone at once, tells the farm so, then puts away what was on its screen under the person who was working, so the next
 *  person sees none of it and the same person finds it again. */
export const lockAndPutAway = async (queryClient: QueryClient) => {
  const leaving = getActiveUser()?.userId;
  const switchToken = getSwitchToken();
  lockThisPhone();
  if (switchToken) {
    void lockOnTheFarm(switchToken);
  }
  await putAwayFor(queryClient, leaving);
};

/**
 * The handset speaks for whoever is on it now: leaving its subscription under whoever last held it would send one milker's work
 * to the next one's pocket (ADR 0003). Never waited for: it needs a worker a phone just set up has not got yet, and a farm that
 * answers, and the person's work needs neither.
 */
export const speakForThem = async (): Promise<void> => {
  try {
    const browser = await currentListener();
    if (browser) {
      await client.push.subscribe(browser);
    }
  } catch {
    // No signal, or this browser is not listening. Either way the Alert is still in the app, and nobody needs telling
    // about it.
  }
};

const proveAll = async () => {
  // One PIN asked of the farm once, however many stints it stands for.
  const asked = new Map<string, ReturnType<typeof client.devices.switchUser>>();
  for (const [ref, proof] of heldSwitches()) {
    try {
      const key = `${proof.userId}:${proof.pin}`;
      const answer = asked.get(key) ?? client.devices.switchUser(proof);
      asked.set(key, answer);
      // oxlint-disable-next-line no-await-in-loop
      const proved = await answer;
      // oxlint-disable-next-line no-await-in-loop
      await markProved(ref, proved.token);
      if (isHeldStint(ref) && getActiveUser()?.userId === proof.userId) {
        setSwitchToken(proved.token);
        clearHeldStint();
        // Their PIN went in with no signal, and so did the taking on of their notices.
        void speakForThem();
      }
    } catch (error) {
      const refused = (error as { code?: unknown }).code;
      if (refused === "UNAUTHORIZED" || refused === "FORBIDDEN") {
        // oxlint-disable-next-line no-await-in-loop
        await markProved(ref, null);
      }
      // Anything else — no signal, a server that did not answer — keeps it held for the next try.
    }
  }
};

let proving: Promise<void> | null = null;

/**
 * Proves to the farm every PIN entered on this phone with no signal — the person working now, and anyone who worked
 * before them — so the work each of them recorded can go under their name. Called when signal returns and before the
 * Outbox sends; the two share one attempt rather than racing each other.
 */
export const proveHeldSwitches = async (): Promise<void> => {
  if (heldSwitches().length === 0) {
    return;
  }
  touchHeldSwitches();
  proving ??= proveAll();
  try {
    await proving;
  } finally {
    proving = null;
  }
};

/** Whether this browser is a Shed Phone. */
export const useIsShedPhone = (): boolean =>
  useSyncExternalStore(
    subscribeDevice,
    () => Boolean(getDeviceToken()),
    () => false
  );

/** Whether the farm wants the PIN again from the person this Shed Phone shows. */
export const usePinWanted = (): boolean =>
  useSyncExternalStore(subscribeDevice, isStintEnded, () => false);

/** Locks this Shed Phone and goes to its PIN screen, which brings the same person back to where they were. */
export const useLockHere = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useCallback(async () => {
    const active = getActiveUser();
    const back = `${window.location.pathname}${window.location.search}`;
    void lockAndPutAway(queryClient);
    await navigate({
      to: "/shed-phone",
      search: { back, for: active?.userId },
    });
  }, [navigate, queryClient]);
};

/** Who is switched in on this Shed Phone, if anyone. */
export const useActiveWorker = () =>
  useSyncExternalStore(subscribeDevice, getActiveUser, () => null);

/**
 * What a Shed Phone does around every screen: counts a tap as activity, locks itself when nobody has touched it for
 * the farm's window and goes back to the PIN screen, keeps the farm's side of the switch alive while someone works,
 * and proves a PIN entered with no signal once signal comes back.
 */
export const useShedPhoneKeeper = () => {
  const isShedPhone = useIsShedPhone();
  const lockHere = useLockHere();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isShedPhone) {
      return;
    }
    const onActivity = () => touchActiveUser();
    const lockIfIdle = () => {
      // Tells any other tab sending this phone's Outbox that the PINs held here are still on their way.
      touchHeldSwitches();
      if (isLocked(getActiveUser(), getAutoLockMinutes())) {
        void lockHere();
      }
    };
    const keepAwake = async () => {
      if (!getSwitchToken()) {
        return;
      }
      try {
        await client.devices.keepAwake();
      } catch {
        // No signal: the phone keeps its own lock, and tries again next time.
      }
    };
    const proveOnceOnline = async () => {
      await proveHeldSwitches();
      await queryClient.invalidateQueries();
    };
    window.addEventListener("pointerdown", onActivity);
    window.addEventListener("keydown", onActivity);
    window.addEventListener("online", proveOnceOnline);
    const locking = window.setInterval(lockIfIdle, LOCK_CHECK_MS);
    const awake = window.setInterval(keepAwake, KEEP_AWAKE_MS);
    lockIfIdle();
    void proveOnceOnline();
    return () => {
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("keydown", onActivity);
      window.removeEventListener("online", proveOnceOnline);
      window.clearInterval(locking);
      window.clearInterval(awake);
    };
  }, [isShedPhone, lockHere, queryClient]);
};
