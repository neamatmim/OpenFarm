import { useEffect, useState } from "react";

/** How long a search box is still for before the farm is asked: shorter than a pause between words. */
const STILL_MS = 300;

/** What somebody is typing, once they have stopped: what the farm is asked, rather than every letter on the way to it. */
export const useSettled = (typed: string): string => {
  const [settled, setSettled] = useState(typed);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(typed), STILL_MS);
    return () => window.clearTimeout(timer);
  }, [typed]);
  return settled;
};
