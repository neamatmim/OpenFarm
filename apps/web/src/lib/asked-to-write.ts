import { useEffect, useEffectEvent, useState } from "react";

/** Whether an address asks for its page's own form to be open: what the Write menu sends somebody with. */
export interface WriteSearch {
  write?: true;
}

export const writeSearchOf = (search: Record<string, unknown>): WriteSearch =>
  search.write === true ? { write: true } : {};

/**
 * A page's form, opened by its own button or by the address that brought somebody to write. The address has been answered as
 * soon as the form opens, so `onAnswered` takes it out then: Back and a reload do not open the form again, and nothing is
 * left to change in the address as it closes, when what was typed still holds the reader on the page.
 */
export const useWriting = (
  asked: boolean | undefined,
  onAnswered: () => void
): { open: boolean; handleOpen: (open: boolean) => void } => {
  const [open, setOpen] = useState(asked === true);
  // Asked again from the same page — the Write menu pressed on the page it leads to — opens it as it did the first time.
  const [lastAsked, setLastAsked] = useState(asked);
  if (asked !== lastAsked) {
    setLastAsked(asked);
    if (asked) {
      setOpen(true);
    }
  }
  const answered = useEffectEvent(onAnswered);
  useEffect(() => {
    if (asked) {
      answered();
    }
  }, [asked]);
  return { open, handleOpen: setOpen };
};
