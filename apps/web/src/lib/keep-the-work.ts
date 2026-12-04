import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { useOnline } from "@/lib/online";
import { orpc } from "@/utils/orpc";

import { workAsItStands } from "./work-as-it-stands";
import { freeFor } from "./work-groups";

/** How long a piece of work kept on the phone is left before it is read again: what is in a Pen moves by the day, and the
 *  farm checks the Pen again whatever the phone thought. */
const KEPT_FOR_MS = 60 * 60_000;

/** The most kept at once: a day's work for one person, and not the whole farm's. */
const MOST_KEPT = 60;

/** Read in the background: no word when it fails, and not again within the hour. */
const QUIETLY = {
  meta: { quiet: true },
  retry: false,
  staleTime: KEPT_FOR_MS,
} as const;

interface DaysWork {
  id: string;
  assignedTo: string | null;
  claimedBy: string | null;
}

/** Which of the day's work is to be read onto the phone now: what this person may do, in the order it is wanted, that the
 *  phone has not got or has had too long. */
export const workToKeep = (
  work: readonly DaysWork[],
  {
    me,
    keptAt,
    now,
  }: {
    me: string | undefined;
    /** When the phone last read a piece of work; nothing for one it has not. */
    keptAt: (id: string) => number | undefined;
    now: number;
  }
): string[] =>
  work
    .filter((one) => freeFor(one, me))
    .slice(0, MOST_KEPT)
    .filter((one) => now - (keptAt(one.id) ?? 0) > KEPT_FOR_MS)
    .map((one) => one.id);

/**
 * The day's work read onto the phone while there is signal, so each piece opens in a shed with none. The day's list says only
 * what there is to do; the Steps and the animals of each come when it is opened, and one first opened in the shed had
 * nothing to show. One after another, behind whatever the person is looking at, and quietly: one that fails is read the next
 * time the list is.
 */
export const useKeepTheWork = ({
  me,
  enabled,
}: {
  me: string | undefined;
  enabled: boolean;
}) => {
  const queryClient = useQueryClient();
  const online = useOnline();
  const today = useQuery({
    ...orpc.work.today.queryOptions({ input: {} }),
    enabled,
  });
  const work = today.data;
  useEffect(() => {
    if (!(enabled && online && work && me)) {
      return;
    }
    let stopped = false;
    const keyOf = (id: string) => orpc.work.get.queryKey({ input: { id } });
    const read = async () => {
      const wanted = workToKeep(work, {
        me,
        keptAt: (id) => queryClient.getQueryState(keyOf(id))?.dataUpdatedAt,
        now: Date.now(),
      });
      // The Pens and the animals by name first, which every one of them and a sighting is written by.
      await Promise.allSettled([
        queryClient.fetchQuery({
          ...orpc.animals.list.queryOptions({
            input: { includeExited: false },
          }),
          ...QUIETLY,
        }),
        queryClient.fetchQuery({
          ...orpc.sheds.list.queryOptions(),
          ...QUIETLY,
        }),
        queryClient.fetchQuery({
          ...orpc.semen.toGive.queryOptions(),
          ...QUIETLY,
        }),
      ]);
      for (const id of wanted) {
        if (stopped) {
          return;
        }
        try {
          // oxlint-disable-next-line no-await-in-loop -- one at a time, on a phone's one connection
          await queryClient.fetchQuery({
            ...workAsItStands(id),
            ...QUIETLY,
          });
        } catch {
          // Gone since, or the signal dropped: the next reading of the list asks again.
        }
      }
    };
    void read();
    return () => {
      stopped = true;
    };
  }, [enabled, online, work, me, queryClient]);
};
