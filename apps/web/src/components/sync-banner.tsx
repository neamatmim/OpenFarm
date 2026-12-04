import { farmDayOf } from "@OpenFarm/domain";
import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@OpenFarm/ui/components/dialog";
import { cn } from "@OpenFarm/ui/lib/utils";
import {
  partialMatchKey,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  CloudCheck,
  CloudOff,
  CloudUpload,
  Eye,
  Info,
  RefreshCw,
} from "lucide-react";
import { useEffect } from "react";

import { useLanguage } from "@/i18n/language-provider";
import { getDeviceToken, getSwitchToken } from "@/lib/device";
import {
  cachedHerd,
  herdCacheQuery,
  herdLastTried,
  rememberHerd,
  rememberHerdTried,
} from "@/lib/herd-cache";
import { herdReadIsDue } from "@/lib/herd-refresh";
import { useOnline } from "@/lib/online";
import type { OutboxState } from "@/lib/outbox";
import { phoneOutbox } from "@/lib/outbox-client";
import { useIsShedPhone, useLockHere, usePinWanted } from "@/lib/shed-phone";
import { client, orpc } from "@/utils/orpc";

/** How often the phone tries what it is holding. Sending is cheap when there is nothing to
 *  send: the Outbox reads its own queue and stops. */
const FLUSH_EVERY_MS = 15_000;

/** Waiting longer than this, the pill says since when. */
const LONG_WAIT_MS = 30 * 60_000;

/** A time this phone kept, as a date — or nothing, for one it cannot read. The pill is a line in the top bar; a stored
 *  time gone wrong says "not yet" rather than taking every page down with it. */
const readableDate = (kept: unknown): Date | null => {
  if (typeof kept !== "string") {
    return null;
  }
  const date = new Date(kept);
  return Number.isNaN(date.getTime()) ? null : date;
};

const SyncIcon = ({
  held,
  online,
  waiting,
}: {
  held: OutboxState;
  online: boolean;
  waiting: boolean;
}) => {
  const className = "size-4 shrink-0";
  if (waiting || !online) {
    return <CloudOff aria-hidden className={className} />;
  }
  if (held.pending > 0 || held.rejected > 0) {
    return <CloudUpload aria-hidden className={className} />;
  }
  return held.reviewed > 0 ? (
    <Eye aria-hidden className={className} />
  ) : (
    <CloudCheck aria-hidden className={className} />
  );
};

/** Keep both counts readable in the phone's narrow header; the dialog carries their full wording and dates. */
const HeldStatus = ({ held, label }: { held: OutboxState; label: string }) => {
  const { t, language } = useLanguage();
  return (
    <>
      <span className="hidden truncate md:block">{label}</span>
      <span className="flex flex-col text-xs md:hidden">
        {held.rejected > 0 ? (
          <span>
            {t("outbox.rejectedShort", {
              count: formatNumber(held.rejected, language),
            })}
          </span>
        ) : null}
        {held.reviewed > 0 ? (
          <span>
            {t("outbox.reviewedShort", {
              count: formatNumber(held.reviewed, language),
            })}
          </span>
        ) : null}
      </span>
    </>
  );
};

/**
 * Sends what this phone is holding while the app is open, and refreshes the herd this person works. Wherever the app
 * is — any signed-in screen, and a Shed Phone's PIN screen, locked on the shelf with work still on it: a phone that
 * found its signal again sends then, not when the next person PINs in.
 */
export const useOutboxSender = () => {
  const queryClient = useQueryClient();
  // Try what is waiting whenever the app is open. The Outbox decides whether it can: no
  // signal, another tab sending, or waiting for somebody to sign in are all answers.
  useEffect(() => {
    const tick = async () => {
      const outbox = phoneOutbox();
      if (!outbox) {
        return;
      }
      try {
        const { sent, verdicts } = await outbox.flush();
        // Whenever the farm has taken anything — or sent anything back — the screen is out
        // of date: a tile left green over an entry that was refused is the phone telling
        // the person a lie, and a dose taken moves the medicine on the shelf too.
        if (sent > 0 || verdicts.length > 0) {
          // The day's work is read again first, and waited for: what the phone still holds as finished empties with
          // the Outbox's own list below, and a list read after that would offer the finished work back as owed.
          const work = orpc.work.key();
          await queryClient.invalidateQueries({ queryKey: work });
          void queryClient.invalidateQueries({
            predicate: (query) => !partialMatchKey(query.queryKey, work),
          });
        }
        // Nobody is switched in on a locked Shed Phone: there is no herd of theirs to read.
        if (getDeviceToken() && !getSwitchToken()) {
          return;
        }
        // The animals of the Pens this person works, kept for the shed where there are no
        // bars: which cow, and whether her milk may go to the tank. Read sparingly — this
        // runs on a battery-limited phone, and a herd does not change by the minute.
        const [{ at }, triedAt] = await Promise.all([
          cachedHerd(),
          herdLastTried(),
        ]);
        if (!herdReadIsDue({ readAt: at, triedAt, now: Date.now() })) {
          return;
        }
        // Written before the read, so a read the farm refuses — a person holding no Role yet — or one that never
        // answers still spaces out the next one.
        await rememberHerdTried(new Date());
        const herd = await client.animals.list({});
        await rememberHerd(
          herd.map((animal) => ({
            id: animal.id,
            tagNumber: animal.tagNumber,
            state: animal.state,
            penId: animal.penId,
            photoUpdatedAt: animal.photoUpdatedAt
              ? new Date(animal.photoUpdatedAt).toISOString()
              : null,
            milkWithdrawalUntil: animal.milkWithdrawalUntil
              ? new Date(animal.milkWithdrawalUntil).toISOString()
              : null,
          })),
          new Date()
        );
        await queryClient.invalidateQueries({
          queryKey: herdCacheQuery.queryKey,
        });
      } catch {
        // No signal, or the farm is not answering. The queue is on the device; the next
        // tick tries again.
      }
      await queryClient.invalidateQueries({ queryKey: ["outbox"] });
    };
    // `tick` swallows its own trouble, so nothing here can reject and there is nothing to
    // catch: an interval that stopped on the first patch of no signal would be a phone that
    // never syncs again.
    tick();
    const timer = setInterval(tick, FLUSH_EVERY_MS);
    return () => clearInterval(timer);
  }, [queryClient]);
};

/**
 * The way back for whoever the farm is waiting for. A Shed Phone signs its person back in with a PIN; a personal phone signs
 * in. Sending a milker to the wrong one of those, with a morning's work in the queue, is the kind of dead end that ends with
 * the work being re-typed on paper — and the PIN screen of a phone still showing somebody asks for nothing, so the phone is
 * locked on the way to it.
 */
const SignBackIn = () => {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const lockHere = useLockHere();
  if (useIsShedPhone()) {
    return (
      <button
        className="min-h-11 shrink-0 font-medium underline underline-offset-2 md:min-h-0"
        onClick={() => {
          void lockHere();
        }}
        type="button"
      >
        {t("outbox.enterPin")}
      </button>
    );
  }
  return (
    <>
      <Link className="font-medium underline underline-offset-2" to="/sign-in">
        {t("outbox.signIn")}
      </Link>
      <Button
        aria-label={t("outbox.retry")}
        // A thumb's width on a phone, the bar's small icon on a desk.
        className="-mr-2 size-11 rounded-full md:size-7"
        onClick={async () => {
          await phoneOutbox()?.resume();
          await queryClient.invalidateQueries({ queryKey: ["outbox"] });
        }}
        size="icon-sm"
        variant="ghost"
      >
        <RefreshCw />
      </Button>
    </>
  );
};

/** Whether what this phone holds waits for its person, and what that is called: their PIN on a Shed Phone, signing in on
 *  their own. */
const useWaitingForThem = (paused: OutboxState["paused"] | undefined) => {
  const isShedPhone = useIsShedPhone();
  const pinWanted = usePinWanted();
  return {
    waiting: paused === "signed_out" || pinWanted,
    words: isShedPhone ? "outbox.pinAgain" : "outbox.signedOut",
  } as const;
};

/**
 * What this phone is still holding, on every screen a Staff member works from — a calm pill in the top bar: all
 * sent, a count waiting, or what needs the person (signed out, work sent back). Its details carry when the phone
 * last sent and, separately, when it last refreshed the herd: sending and fresh data are different questions.
 * The sending itself is `useOutboxSender`'s.
 */
export const SyncBanner = () => {
  const { t, language } = useLanguage();

  const state = useQuery({
    queryKey: ["outbox"],
    queryFn: async () => {
      const outbox = phoneOutbox();
      const carried: OutboxState = (await outbox?.state()) ?? {
        pending: 0,
        rejected: 0,
        reviewed: 0,
        lastSyncAt: null,
        oldestWaitingAt: null,
        paused: "none",
      };
      // Asked here, when the phone is read, rather than while the pill is drawn.
      const since = readableDate(carried.oldestWaitingAt);
      return {
        ...carried,
        waitedLong:
          since !== null && Date.now() - since.getTime() > LONG_WAIT_MS,
      };
    },
    refetchInterval: FLUSH_EVERY_MS,
  });

  const herdAt = useQuery({
    ...herdCacheQuery,
    select: (herd) => (typeof herd?.at === "string" ? herd.at : null),
  });

  const online = useOnline();
  const held = state.data;
  const { waiting, words } = useWaitingForThem(held?.paused);
  if (!held) {
    return null;
  }
  const signedOut = t(words);
  const hasHeld = held.rejected > 0 || held.reviewed > 0;
  const rejected = t("outbox.rejected", {
    count: formatNumber(held.rejected, language),
  });
  const reviewed = t("outbox.awaitingReview", {
    count: formatNumber(held.reviewed, language),
  });
  // Being out of signal is normal on a farm, so the calm state is calm: only something the person must act on —
  // signed out, or work the farm sent back — is drawn as needing attention.
  const attention = waiting || held.rejected > 0;
  const linksToHeld =
    hasHeld && !waiting && (held.rejected > 0 || held.pending === 0);
  const label = (() => {
    if (waiting) {
      return signedOut;
    }
    if (held.rejected > 0 && held.reviewed > 0) {
      return t("outbox.heldCounts", {
        rejected: formatNumber(held.rejected, language),
        reviewed: formatNumber(held.reviewed, language),
      });
    }
    if (held.rejected > 0) {
      return rejected;
    }
    if (held.pending === 0 && held.reviewed > 0) {
      return reviewed;
    }
    if (!online) {
      return held.pending === 0
        ? t("outbox.noSignal")
        : t("outbox.noSignalHeld", {
            count: formatNumber(held.pending, language),
          });
    }
    if (held.pending === 0) {
      return t("outbox.allSent");
    }
    // Work the farm has been without for a while says since when: a phone keeps trying for as long as it takes, and
    // the person deciding whether to walk to where there is signal needs to know how long that has been.
    const since = readableDate(held.oldestWaitingAt);
    return since && held.waitedLong
      ? t("outbox.pendingSince", {
          count: formatNumber(held.pending, language),
          at: formatDate(since, language, "dateTime"),
        })
      : t("outbox.pending", {
          count: formatNumber(held.pending, language),
        });
  })();
  const syncedAt = readableDate(held.lastSyncAt);
  // Today's sending by its time alone: the whole date was cut on a phone's bar before it reached the time.
  const sentToday =
    syncedAt !== null && farmDayOf(syncedAt) === farmDayOf(new Date());
  const lastSent = syncedAt
    ? t("outbox.synced", {
        ago: formatDate(syncedAt, language, sentToday ? "time" : "dateTime"),
      })
    : t("outbox.never");
  const sent = online ? lastSent : t("outbox.writeOn");
  const herdKeptAt = readableDate(herdAt.data);
  const fresh = herdKeptAt
    ? t("outbox.herdFresh", {
        ago: formatDate(herdKeptAt, language, "dateTime"),
      })
    : t("outbox.herdNever");
  return (
    <output
      aria-live="polite"
      className={cn(
        "inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-xl border px-2 py-1 text-xs md:gap-2 md:px-3 md:text-sm lg:rounded-full",
        attention
          ? "border-warning/30 bg-warning-surface text-warning"
          : "bg-muted/60 text-muted-foreground border-transparent"
      )}
      title={[sent, fresh].filter(Boolean).join(" · ")}
    >
      <SyncIcon held={held} online={online} waiting={waiting} />
      {/* On a phone, when it was last sent goes under what is waiting: the bar is the pill's there, and a title is
          read only by a pointer that can hover. */}
      <span className="flex min-w-0 flex-col lg:flex-row lg:items-center lg:gap-2">
        {linksToHeld ? (
          <Link
            className="min-w-0 font-medium underline-offset-2 hover:underline"
            to="/outbox"
          >
            <HeldStatus held={held} label={label} />
          </Link>
        ) : (
          <span className="truncate font-medium">{label}</span>
        )}
        <span
          className={cn(
            "truncate text-xs opacity-80",
            linksToHeld && "hidden md:inline"
          )}
        >
          {sent}
        </span>
      </span>
      <Dialog>
        <DialogTrigger
          aria-label={t("outbox.details")}
          render={
            <Button
              className="-mr-2 size-11 shrink-0 rounded-full md:size-7"
              size="icon-sm"
              variant="ghost"
            />
          }
        >
          <Info aria-hidden />
        </DialogTrigger>
        <DialogContent closeLabel={t("common.close")}>
          <DialogHeader>
            <DialogTitle>{t("outbox.details")}</DialogTitle>
          </DialogHeader>
          {waiting ? <p>{signedOut}</p> : null}
          <p>
            {t("outbox.pending", {
              count: formatNumber(held.pending, language),
            })}
          </p>
          <Link className="underline underline-offset-2" to="/outbox">
            {rejected}
          </Link>
          <Link className="underline underline-offset-2" to="/outbox">
            {reviewed}
          </Link>
          <p className="text-muted-foreground">{lastSent}</p>
          <p className="text-muted-foreground">{fresh}</p>
        </DialogContent>
      </Dialog>
      {waiting ? <SignBackIn /> : null}
    </output>
  );
};
