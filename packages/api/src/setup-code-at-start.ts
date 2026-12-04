import { setUpCodeIfNoFarm } from "@OpenFarm/auth/setup-code";

import { whyTheDatabaseWillNotDo } from "./readiness";

/**
 * The setup code a server starting up is to print, or nothing. Only a server that is going to start makes one: the code is
 * kept as its hash alone and printed once, so one made by a server already stopping over its login or its migrations — the
 * commonest first start there is — was never seen by anybody, and no start after it printed another. The Owner then could
 * not open the farm's first account.
 */
export const setupCodeToPrint = async (
  db: Parameters<typeof setUpCodeIfNoFarm>[0],
  url: string,
  now: Date,
  /** As `whyTheDatabaseWillNotDo` takes it: whether the app must be its own login. */
  inProduction?: boolean
): Promise<string | null> =>
  (await whyTheDatabaseWillNotDo(url, undefined, inProduction))
    ? null
    : await setUpCodeIfNoFarm(db, now);
