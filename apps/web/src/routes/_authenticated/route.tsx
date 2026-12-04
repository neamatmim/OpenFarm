import {
  Outlet,
  createFileRoute,
  redirect,
  useLocation,
} from "@tanstack/react-router";

import { PasswordAgainDialog } from "@/components/password-again-dialog";
import { AppShell } from "@/components/shell/app-shell";
import { getUser } from "@/functions/get-user";
import {
  getActiveUser,
  getAutoLockMinutes,
  getDeviceToken,
  isLocked,
  isPinBehindThem,
  setSignedInPerson,
} from "@/lib/device";
import { phoneOutbox } from "@/lib/outbox-client";
import { answeredOrGoOn, answeredWithin } from "@/lib/patience";
import { pinAnswerOf } from "@/lib/pin-answer";
import { usePrepareThisPhone } from "@/lib/prepare-this-phone";
import { forgetWhatThisPhoneRead } from "@/lib/query-cache";
import { lockAndPutAway } from "@/lib/shed-phone";
import { whoTheyAre } from "@/lib/who-they-are";
import type { RouterAppContext } from "@/routes/__root";

/** How long the farm's answer about who somebody is stands before it is asked again. Long enough that moving
 *  between screens does not ask on every one; short enough that access taken away stops letting them in. */
const WHO_THEY_ARE_FRESH_MS = 60_000;

/**
 * A Shed Phone has no personal sign-in: it works as whoever is PIN-switched in, and a locked phone goes back to its PIN screen
 * rather than to a login it has no account for (ADR 0003).
 */
const whoIsOnTheShedPhone = async (
  { orpc, queryClient }: Pick<RouterAppContext, "orpc" | "queryClient">,
  location: { href: string }
) => {
  const active = getActiveUser();
  // Where they were, and who they were, so the same person's PIN takes them back there.
  const thePinScreen = () =>
    redirect({
      to: "/shed-phone",
      search: { back: location.href, for: active?.userId },
    });
  if (isLocked(active, getAutoLockMinutes())) {
    throw thePinScreen();
  }
  // Their name is on the phone and nothing is behind it: restarted with no signal, which loses a PIN the farm has not
  // seen, or out of signal so long that the farm has ended their stint. Asked for now, between two screens, rather than
  // under somebody writing.
  if (!(await isPinBehindThem())) {
    await lockAndPutAway(queryClient);
    throw thePinScreen();
  }
  const known = queryClient.getQueryData(orpc.people.me.queryKey());
  if (known && known.id === active?.userId) {
    return known;
  }
  try {
    return await answeredWithin(() =>
      queryClient.fetchQuery({
        ...orpc.people.me.queryOptions(),
        staleTime: 0,
      })
    );
  } catch (error) {
    if (pinAnswerOf(error) !== "no_signal") {
      await lockAndPutAway(queryClient);
      throw thePinScreen();
    }
    // No signal and nothing read for this person yet: the phone still holds their work, but it has no screen to show
    // until the farm has said who they are. The PIN screen says so.
    throw redirect({ to: "/shed-phone", search: { nothingKept: true } });
  }
};

/**
 * Every screen behind a sign-in sits in the app shell: the farm's menu, and — in its top bar — what this phone is
 * still holding and how long the farm has been without it. The question in the barn is always that one, so it is
 * never more than a glance away.
 */
const AuthLayout = () => {
  // Asked once the person is signed in, which is when a barn phone starts holding work that only exists here.
  usePrepareThisPhone(true);

  // Somebody with an invite still to take up, or a farm still to set up, has nothing on the farm's menus yet: those two
  // pages are doors of their own, drawn as the sign-in is.
  const { pathname } = useLocation();
  if (pathname === "/join" || pathname === "/setup") {
    return <Outlet />;
  }
  return (
    <AppShell>
      <Outlet />
      <PasswordAgainDialog />
    </AppShell>
  );
};

export const Route = createFileRoute("/_authenticated")({
  component: AuthLayout,
  // Drawn in the browser alone. Everything behind sign-in works from what this phone has kept (the query cache on
  // the device), which the server has never seen: a page it rendered never matches the one the browser draws, so
  // React throws it away and cancels the requests it had begun. The public pages are still rendered on the server.
  ssr: false,
  beforeLoad: async ({ context, location }) => {
    // Opened cold with no signal, what the phone last read is the only answer to who this is: it is waited for.
    await context.restored;
    const known = context.queryClient.getQueryData(
      context.orpc.people.me.queryKey()
    );
    if (getDeviceToken()) {
      return {
        session: null,
        me: await whoIsOnTheShedPhone(context, location),
      };
    }
    let session: Awaited<ReturnType<typeof getUser>> = null;
    try {
      // With something to go on with, the farm is given a few seconds and no more: bars and no data answer nothing, and
      // the app stood at its spinner for as long as the person would look at it.
      session = known ? await answeredOrGoOn(getUser) : await getUser();
    } catch {
      // No signal. A phone that cannot ask who is signed in is not a phone that has been
      // signed out — and sending a milker to the login screen mid-shift, with a morning's
      // work in the Outbox, would be the worst answer available.
      if (known) {
        return { session: null, me: known };
      }
      throw redirect({ to: "/sign-in" });
    }
    if (!session) {
      throw redirect({ to: "/sign-in" });
    }
    // Somebody else's sign-in ended by itself on this phone or computer, and this person signed in after them: what was read
    // is the other's, their name on it among the rest, and a farm slow to answer must not be answered for from it.
    const readByThem =
      known && known.id === session.user.id ? known : undefined;
    if (known && !readByThem) {
      await forgetWhatThisPhoneRead(context.queryClient);
    }
    // The farm is asked who this is, and its answer wins: Roles taken away, or a farm that is not there any more,
    // would otherwise go on letting them onto screens where every request is refused. A remembered answer stands
    // only when the farm cannot be reached — a dropped signal is not a change of who somebody is — and one asked
    // for within the last minute is not asked for again, so moving between screens does not ask on every one.
    const me = await whoTheyAre({
      known: readByThem,
      ask: () => {
        const ask = () =>
          context.queryClient.fetchQuery({
            ...context.orpc.people.me.queryOptions(),
            staleTime: WHO_THEY_ARE_FRESH_MS,
          });
        return readByThem ? answeredOrGoOn(ask) : ask();
      },
    });
    if (!me) {
      throw redirect({ to: "/sign-in" });
    }
    if (!me.farm && location.pathname !== "/setup") {
      throw redirect({ to: "/setup" });
    }
    // An Investor's account holds no Role and never will: its place is the portal (ADR 0007).
    if (me.investor) {
      throw redirect({ to: "/portal" });
    }
    // On a farm that exists, a person holding no Role has an invite to take up with its code — or none, and nothing
    // here to do until somebody gives them one.
    if (me.farm && me.roles.length === 0 && location.pathname !== "/join") {
      throw redirect({ to: "/join" });
    }
    setSignedInPerson(me.id);
    // Signed in again: whatever the Outbox stopped holding back for want of a session can go, without the person having
    // to find the pill's small retry. A Shed Phone resumes on its PIN instead.
    if (!getDeviceToken()) {
      await phoneOutbox()?.resume();
    }
    return { session, me };
  },
});
