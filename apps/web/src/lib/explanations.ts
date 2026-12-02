import { useSyncExternalStore } from "react";

/**
 * Whether this phone or computer shows each section's explanation in full, or folds it behind an ⓘ (the Owner,
 * 2026-12-02): shown unless whoever uses it turned them off, as somebody who knows the farm's screens may — a new hand
 * keeps them. Kept on the device, like the look; nothing is taken out of the app either way.
 */
const KEY = "openfarm.explanations";
const CHANGED = "openfarm:explanations";

const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
};

const shownNow = (): boolean => {
  try {
    return window.localStorage.getItem(KEY) !== "hidden";
  } catch {
    return true;
  }
};

/** Whether explanations are shown here; shown while the page is drawn on the server. */
export const useExplanationsShown = (): boolean =>
  useSyncExternalStore(subscribe, shownNow, () => true);

/** Shows explanations here again, or folds them behind an ⓘ. */
export const setExplanationsShown = (shown: boolean) => {
  try {
    if (shown) {
      window.localStorage.removeItem(KEY);
    } else {
      window.localStorage.setItem(KEY, "hidden");
    }
    window.dispatchEvent(new Event(CHANGED));
  } catch {
    // Storage unavailable: explanations stay as they were.
  }
};
