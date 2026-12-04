import { useSyncExternalStore } from "react";

/**
 * Which parts of the menu this phone or computer has folded (the Owner, 2026-12-04), kept on the device. Until somebody says,
 * the parts opened least are: what an inspector asks for, and running the farm's own system.
 */
const KEY = "openfarm.menu-folded";
const CHANGED = "openfarm:menu-folded";

const FOLDED_AT_FIRST: readonly string[] = [
  "nav.group.compliance",
  "nav.group.admin",
];

const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
};

const AT_FIRST = FOLDED_AT_FIRST.join(" ");

const keptNow = (): string => {
  try {
    return window.localStorage.getItem(KEY) ?? AT_FIRST;
  } catch {
    return AT_FIRST;
  }
};

/** The parts of the menu folded here, by their name. */
export const useMenuFolds = (): ReadonlySet<string> =>
  new Set(
    useSyncExternalStore(subscribe, keptNow, () => AT_FIRST)
      .split(" ")
      .filter(Boolean)
  );

/** Folds one part of the menu here, or opens it again. */
export const setMenuFold = (part: string, folded: boolean) => {
  try {
    const now = new Set(keptNow().split(" ").filter(Boolean));
    if (folded) {
      now.add(part);
    } else {
      now.delete(part);
    }
    window.localStorage.setItem(KEY, [...now].join(" "));
    window.dispatchEvent(new Event(CHANGED));
  } catch {
    // Storage unavailable: the menu stays as it was.
  }
};
