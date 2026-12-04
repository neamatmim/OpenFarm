import { createContext } from "@OpenFarm/api/context";
import {
  DEVICE_TOKEN_HEADER,
  SWITCH_TOKEN_HEADER,
} from "@OpenFarm/api/device-headers";
import { appRouter } from "@OpenFarm/api/routers/index";
import type { MessageKey } from "@OpenFarm/i18n";
import { DEFAULT_LANGUAGE, isLanguage, translate } from "@OpenFarm/i18n";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { createRouterClient } from "@orpc/server";
import type { RouterClient } from "@orpc/server";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

import {
  farmEndedStint,
  getDeviceToken,
  getSwitchToken,
  setDeviceToken,
} from "@/lib/device";
import { askForPassword } from "@/lib/password-again";
import { farmAnswered, fetchInTime } from "@/lib/patience";
import { pinAnswerOf } from "@/lib/pin-answer";
import { refreshAfterASave } from "@/lib/refresh";
import { wordOf } from "@/lib/saying";
import { toast } from "@/lib/toast";

/** What a failed read says, in the language the page is showing: a code the person can act on, never the server's
 *  English. A read their Role may not make is not worth retrying. */
const sayFailure = (
  error: Error
): { key: MessageKey; retry: boolean } | null => {
  const { code } = error as { code?: unknown };
  // Nothing there is the page's to say — "no such animal" in its own words — not a failed connection.
  if (code === "NOT_FOUND") {
    return null;
  }
  if (code === "FORBIDDEN") {
    return { key: "common.forbidden", retry: false };
  }
  if (code === "UNAUTHORIZED") {
    // A Shed Phone's person never signs in: the farm wants their PIN again, and the bar says so beside the way to it.
    if (getDeviceToken()) {
      return null;
    }
    return { key: "common.signedOut", retry: false };
  }
  return { key: "common.loadFailed", retry: true };
};

const pageLanguage = () => {
  const lang =
    typeof document === "undefined" ? null : document.documentElement.lang;
  return isLanguage(lang) ? lang : DEFAULT_LANGUAGE;
};

export const createQueryClient = () =>
  new QueryClient({
    // Whatever the farm takes, the screen is read again: which reads a save moves is the server's business.
    mutationCache: new MutationCache({ onSuccess: refreshAfterASave }),
    queryCache: new QueryCache({
      onError: (error, query) => {
        // No signal is how a shed is, not something gone wrong: the bar says there is none, and what was read before is
        // still on the screen. Said in red at every read, it covered the page the work was on.
        const unreachable =
          typeof (error as { code?: unknown }).code !== "string";
        if (
          query.meta?.quiet === true ||
          (unreachable && (query.state.data !== undefined || !navigator.onLine))
        ) {
          return;
        }
        const language = pageLanguage();
        const failure = sayFailure(error);
        if (!failure) {
          return;
        }
        const { key, retry } = failure;
        toast.error(translate(language, key), {
          // One toast per kind of failure, not one per query that met it.
          id: key,
          action: retry
            ? {
                label: translate(language, "common.retry"),
                onClick: () => {
                  query.invalidate();
                },
              }
            : undefined,
        });
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        // Kept long enough to be worth restoring from the device after a day in the shed.
        gcTime: 14 * 24 * 60 * 60 * 1000,
        // A phone with no signal is not a phone with an error: it shows what it last knew,
        // and tries again when the network comes back.
        networkMode: "offlineFirst",
        retry: 1,
      },
      // A save is never parked to go later, unseen: one that writes only to the phone runs (lib/record-offline); one
      // that needs the farm fails at once with no signal, says so, and the form stays open with what was typed.
      mutations: { networkMode: "always" },
    },
  });

/** What one call may say of itself: the switch token it goes under, where that is not whoever is on the phone now. */
interface CallContext {
  switchToken?: string;
}

const getORPCClient = createIsomorphicFn()
  .server(() =>
    createRouterClient(appRouter, {
      context: () => createContext({ req: getRequest() }),
    })
  )
  .client((): RouterClient<typeof appRouter, CallContext> => {
    const link = new RPCLink<CallContext>({
      url: "/api/rpc",
      origin: window.location.origin,
      async fetch(url, options, { context }, path) {
        // A Shed Phone identifies itself by its device token and the switch token it got
        // by proving a PIN; a personal session sends neither and uses its cookie.
        const token = getDeviceToken();
        const switchToken = context.switchToken ?? getSwitchToken();
        const headers = new Headers(options?.headers);
        if (token) {
          headers.set(DEVICE_TOKEN_HEADER, token);
          if (switchToken) {
            headers.set(SWITCH_TOKEN_HEADER, switchToken);
          }
        }
        const answer = await fetchInTime(url, {
          ...options,
          headers,
          credentials: "include",
        });
        farmAnswered();
        // Refused with the switch token of whoever is on the phone: their stint is over on the farm's side. A PIN being
        // proved is somebody's own question, and its refusal says nothing of who is switched in.
        if (
          answer.status === 401 &&
          switchToken &&
          path.join(".") !== "devices.switchUser"
        ) {
          farmEndedStint(switchToken);
        }
        return answer;
      },
      interceptors: [
        // A Shed Phone the Manager took off the farm's list is told so on whatever it asks: it forgets its token there
        // and then, and the next screen asks for the Manager's code — not a pause as if somebody had signed out.
        async ({ next }) => {
          try {
            return await next();
          } catch (error) {
            if (getDeviceToken() && pinAnswerOf(error) === "revoked") {
              setDeviceToken(null);
            }
            throw error;
          }
        },
        // An act that asks for the password again (money out, the portal opened, an Investor's data copied) waits
        // while the shell asks for it, and is sent again once it is given; not given, it is left refused.
        async ({ next }) => {
          try {
            return await next();
          } catch (error) {
            if (
              wordOf(error) === "password_needed" &&
              (await askForPassword())
            ) {
              return await next();
            }
            throw error;
          }
        },
      ],
    });

    return createORPCClient(link);
  });

export const client: RouterClient<typeof appRouter, CallContext> =
  getORPCClient();

export const orpc = createTanstackQueryUtils(client);
