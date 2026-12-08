import type { DirectMilking } from "@OpenFarm/domain";
import { addDays, farmDayOf } from "@OpenFarm/domain";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { pensOf } from "@/components/animal/animal-types";
import { useOnline } from "@/lib/online";
import { orpc } from "@/utils/orpc";

/** Read again within the hour at most: what a Pen's Ration owes and which cows stand in milk move by the day. */
const KEPT_FOR_MS = 60 * 60_000;

/** Read in the background: no word when it fails, and not again within the hour. */
const QUIETLY = {
  meta: { quiet: true },
  retry: false,
  staleTime: KEPT_FOR_MS,
} as const;

const SESSIONS: readonly DirectMilking[] = ["morning", "evening"];

/** Which of a Pen's routine the farm writes directly, as the screens offer it: neither until the farm has said. */
export const useWritesDirectly = (enabled = true) => {
  const asked = useQuery({
    ...orpc.directEntry.writesDirectly.queryOptions(),
    enabled,
  });
  return asked.data ?? { feeding: false, milking: false };
};

/**
 * What Barn Staff's direct feeding and milking open on, for each of their own Pens, today and yesterday — the days they
 * may write — as the two forms ask it. The days a feeding form shows and the cows a milking form lists come from the
 * farm, and one first opened in a shed with no signal had nothing to show (the survey of 2026-12-08).
 */
export const directFormsToKeep = (
  penIds: readonly string[],
  writes: { feeding: boolean; milking: boolean },
  today: string
) => {
  const yesterday = addDays(today, -1);
  return penIds.flatMap((penId) => [
    ...(writes.feeding
      ? [
          { penId, from: today, to: today },
          { penId, from: yesterday, to: yesterday },
          { penId, from: yesterday, to: today },
        ].map((input) => ({ kind: "feeding" as const, input }))
      : []),
    ...(writes.milking
      ? [today, yesterday].flatMap((day) =>
          SESSIONS.map((session) => ({
            kind: "milking" as const,
            input: { penId, day, session },
          }))
        )
      : []),
  ]);
};

/**
 * Barn Staff's direct feeding and milking read onto the phone while there is signal, so either form opens in a shed with
 * none: one after another, behind whatever the person is looking at, and quietly.
 */
export const useKeepTheDirectForms = (enabled: boolean) => {
  const queryClient = useQueryClient();
  const online = useOnline();
  const me = useQuery({ ...orpc.people.me.queryOptions(), enabled });
  const writes = useWritesDirectly(enabled);
  const penIds = pensOf(me.data?.scopes.staff);
  const pensKey = penIds.join(",");
  useEffect(() => {
    if (!(enabled && online && (writes.feeding || writes.milking))) {
      return;
    }
    let stopped = false;
    const wanted = directFormsToKeep(
      pensKey === "" ? [] : pensKey.split(","),
      { feeding: writes.feeding, milking: writes.milking },
      farmDayOf(new Date())
    );
    const read = async () => {
      for (const one of wanted) {
        if (stopped) {
          return;
        }
        try {
          // oxlint-disable-next-line no-await-in-loop -- one at a time, on a phone's one connection
          await (one.kind === "feeding"
            ? queryClient.fetchQuery({
                ...orpc.directEntry.feedingDays.queryOptions({
                  input: one.input,
                }),
                ...QUIETLY,
              })
            : queryClient.fetchQuery({
                ...orpc.directEntry.milkingSession.queryOptions({
                  input: one.input,
                }),
                ...QUIETLY,
              }));
        } catch {
          // The signal dropped: the next time there is some, it is asked again.
        }
      }
    };
    void read();
    return () => {
      stopped = true;
    };
  }, [enabled, online, writes.feeding, writes.milking, pensKey, queryClient]);
};
