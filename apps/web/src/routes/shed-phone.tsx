import {
  DEFAULT_AUTO_LOCK_MINUTES,
  PIN_LENGTH,
  verifyPin,
} from "@OpenFarm/domain";
import { formatDigits, numberAsTyped } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { Label } from "@OpenFarm/ui/components/label";
import { Spinner } from "@OpenFarm/ui/components/spinner";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ChevronLeft,
  ChevronRight,
  Delete,
  KeyRound,
  Lock,
  Smartphone,
  UserRound,
  WifiOff,
} from "lucide-react";
import type { ReactNode } from "react";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { BackToSignIn, CODE_FIELD, DoorScreen } from "@/components/door-screen";
import { EmptyState, FLOW_CARD, FlowHead, Notice } from "@/components/page";
import { PublicHeader } from "@/components/public-header";
import { useOutboxSender } from "@/components/sync-banner";
import { useLanguage, useT } from "@/i18n/language-provider";
import type { LockedOn } from "@/lib/after-unlock";
import { afterUnlock, insideTheApp } from "@/lib/after-unlock";
import type { RosterEntry } from "@/lib/device";
import {
  getActiveUser,
  getDeviceToken,
  getRoster,
  clearHeldStint,
  holdUnprovedSwitch,
  proveWhatWasLeft,
  isLocked,
  isPinBehindThem,
  setActiveUser,
  setAutoLockMinutes,
  setDeviceToken,
  setRoster,
  setSwitchToken,
  subscribeDevice,
  touchActiveUser,
} from "@/lib/device";
import { useFarmName } from "@/lib/farm-name";
import { initialsOf } from "@/lib/initials";
import {
  countOfflineGuess,
  forgetOfflineGuesses,
  offlineLockedOut,
} from "@/lib/offline-pin-guesses";
import { phoneOutbox } from "@/lib/outbox-client";
import { answeredWithin } from "@/lib/patience";
import { pinAnswerOf } from "@/lib/pin-answer";
import { usePrepareThisPhone } from "@/lib/prepare-this-phone";
import { currentListener } from "@/lib/push";
import { handOverThisPhone } from "@/lib/query-cache";
import { useRefused } from "@/lib/refused";
import { lockAndPutAway } from "@/lib/shed-phone";
import { codeAsTyped, codeInTheLink } from "@/lib/shed-phone-link";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

const LOCK_TICK_MS = 15_000;
const PAD_DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/** The longest code the farm takes, as the server does: ten characters, room for a stray one. */
const CODE_MAX_LENGTH = 16;

/** The page's address after its #, as the browser has it, followed as it changes. */
const subscribeHash = (changed: () => void) => {
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
};
const readHash = () => window.location.hash;

/** The one act of a step, big enough for a thumb at every width: the button's own `md:` height would shrink it on a
 *  tablet in the office, so the height is said at `md` too. */
const BIG_BUTTON = "h-14 w-full text-lg md:h-14 md:text-lg";

/** Every step of the Shed Phone's door is the same card: one thing asked of whoever is holding the phone. */
const CARD = cn(FLOW_CARD, "mx-auto w-full max-w-sm");

/** What this step of the door is, with its picture and a line of help. */
const StepHead = ({
  icon,
  title,
  hint,
}: {
  icon: ReactNode;
  title: string;
  hint?: string;
}) => (
  <div className="flex flex-col items-center gap-3 text-center">
    <span className="bg-secondary text-secondary-foreground grid size-14 place-items-center rounded-xl">
      {icon}
    </span>
    <FlowHead centered hint={hint} title={title} />
  </div>
);

/** A person's initials in a circle — মোঃ and the like left out — so a milker finds their own name by its shape before
 *  reading it. */
const Initial = ({
  name,
  size = "md",
}: {
  name: string;
  size?: "md" | "lg";
}) => (
  <span
    aria-hidden
    className={cn(
      "bg-primary text-primary-foreground grid shrink-0 place-items-center rounded-full font-semibold",
      size === "lg" ? "size-16 text-2xl" : "size-10 text-sm"
    )}
  >
    {initialsOf(name)}
  </span>
);

/** One key of the pad, big enough for a thumb that has just come off a cow. */
const PadKey = ({
  label,
  children,
  onPress,
}: {
  label?: string;
  children: ReactNode;
  onPress: () => void;
}) => (
  <Button
    aria-label={label}
    className="h-16 text-2xl font-semibold tabular-nums md:h-16"
    onClick={onPress}
    type="button"
    variant="outline"
  >
    {children}
  </Button>
);

/** The PIN pad: the digits in the farm's own numerals, and a key to take one back. */
const PinPad = ({
  onDigit,
  onDelete,
}: {
  onDigit: (digit: number) => void;
  onDelete: () => void;
}) => {
  const { t, language } = useLanguage();
  return (
    <div className="grid grid-cols-3 gap-2">
      {PAD_DIGITS.map((digit) => (
        <PadKey
          key={digit}
          label={formatDigits(digit, language)}
          onPress={() => onDigit(digit)}
        >
          {formatDigits(digit, language)}
        </PadKey>
      ))}
      <span aria-hidden />
      <PadKey label={formatDigits(0, language)} onPress={() => onDigit(0)}>
        {formatDigits(0, language)}
      </PadKey>
      <PadKey label={t("device.pinDelete")} onPress={onDelete}>
        <Delete aria-hidden className="size-6" />
      </PadKey>
    </div>
  );
};

/** Somebody is switched in: whose phone it is now, the way to their work, and the way to let the next person have it. */
const WorkingAs = ({
  name,
  phone,
  nothingKept,
}: {
  name: string;
  phone: string | undefined;
  nothingKept: boolean;
}) => {
  const t = useT();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return (
    <div className={cn(CARD, "items-center text-center")}>
      <Initial name={name} size="lg" />
      <FlowHead centered title={t("device.workingAs", { name })}>
        {phone ? (
          <p className="text-muted-foreground inline-flex items-center gap-1.5 text-sm">
            <Smartphone aria-hidden className="size-4" />
            {phone}
          </p>
        ) : null}
      </FlowHead>
      {nothingKept ? (
        <Notice icon={WifiOff} title={t("outbox.noSignal")} tone="warning">
          {t("device.nothingKept", { name })}
        </Notice>
      ) : null}
      <Button className={BIG_BUTTON} onClick={() => navigate({ to: "/work" })}>
        {t("device.startWork")}
        <ChevronRight data-icon="inline-end" />
      </Button>
      <Button
        variant="outline"
        className="h-12 w-full text-base md:h-12 md:text-base"
        onClick={() => {
          void lockAndPutAway(queryClient);
        }}
      >
        <Lock data-icon="inline-start" />
        {t("device.lock")}
      </Button>
    </div>
  );
};

/** The Shed Phone's own screen: set the phone up once, then PIN Switch between people.
 *  Everything after enrollment works with no signal (ADR 0003). */
const DevicePage = () => {
  const t = useT();
  const refused = useRefused();
  const token = useSyncExternalStore(
    subscribeDevice,
    getDeviceToken,
    () => null
  );
  const active = useSyncExternalStore(
    subscribeDevice,
    getActiveUser,
    () => null
  );
  // A phone opened by the QR on the Manager's screen arrives with its code after the #, which the server never sees.
  // Read in the browser (the server drew the page with no hash), it is put in the box at once — the box then holds
  // it as if typed — and taken off the address straight after, below, so the phone's history keeps none of it.
  const hash = useSyncExternalStore(subscribeHash, readHash, () => "");
  const linkedCode = codeInTheLink(hash);
  const [typedCode, setTypedCode] = useState<string | null>(null);
  if (linkedCode !== null && typedCode === null) {
    setTypedCode(linkedCode);
  }
  const code = typedCode ?? "";
  const [chosen, setChosen] = useState<RosterEntry | null>(null);
  const [pin, setPin] = useState("");
  const [checking, setChecking] = useState(false);
  const [, forceTick] = useState(0);

  const where = useQuery({
    ...orpc.devices.current.queryOptions(),
    enabled: Boolean(token),
  });
  const autoLockMinutes =
    where.data?.autoLockMinutes ?? DEFAULT_AUTO_LOCK_MINUTES;
  useEffect(() => {
    if (where.data?.autoLockMinutes) {
      setAutoLockMinutes(where.data.autoLockMinutes);
    }
  }, [where.data?.autoLockMinutes]);
  const navigate = useNavigate();
  // The code, once in the box, leaves the address — through the router, so what it holds agrees — whether or not the
  // phone was already set up when the link was opened.
  useEffect(() => {
    if (linkedCode !== null) {
      navigate({
        hash: "",
        replace: true,
        search: (previous) => previous,
        to: "/shed-phone",
      });
    }
  }, [linkedCode, navigate]);

  // Refresh the roster whenever there is signal; fall back to what the phone saved.
  const roster = useQuery({
    ...orpc.people.roster.queryOptions(),
    enabled: Boolean(token),
    retry: false,
  });
  useEffect(() => {
    if (roster.data) {
      setRoster(roster.data);
    }
  }, [roster.data]);
  const people = roster.data ?? getRoster();

  const claim = useMutation(
    orpc.devices.claim.mutationOptions({
      onSuccess: (result) => {
        setDeviceToken(result.token);
        setTypedCode("");
        toast.success(t("device.enrolled"));
      },
      onError: refused,
    })
  );

  // Re-render on a timer so the phone locks itself while nobody is touching it — and count
  // a tap anywhere as activity, so it never locks under someone's hands mid-task.
  useEffect(() => {
    const timer = window.setInterval(
      () => forceTick((n) => n + 1),
      LOCK_TICK_MS
    );
    const onActivity = () => touchActiveUser();
    window.addEventListener("pointerdown", onActivity);
    window.addEventListener("keydown", onActivity);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("keydown", onActivity);
    };
  }, []);

  const queryClient = useQueryClient();
  const lockedOn = Route.useSearch();
  const switchUser = useMutation(orpc.devices.switchUser.mutationOptions({}));
  const listenAgain = useMutation(orpc.push.subscribe.mutationOptions({}));

  // The handset speaks for whoever is on it now: leaving its subscription under whoever last held it would send one
  // milker's work to the next one's pocket (ADR 0003). Never waited for: it needs a worker a phone just set up has not
  // got yet, and a farm that answers, and the person's work needs neither.
  const speakForThem = useCallback(async () => {
    try {
      const browser = await currentListener();
      if (browser) {
        await listenAgain.mutateAsync(browser);
      }
    } catch {
      // No signal, or this browser is not listening. Either way the Alert is still in the app, and nobody needs
      // telling about it.
    }
  }, [listenAgain]);

  const checkPin = useCallback(
    async (entry: RosterEntry, typed: string) => {
      // Asked of the farm first, so its count of wrong PINs counts every one and a lockout starts; the phone checks
      // against the roster it holds only when the farm cannot answer (ADR 0003).
      try {
        const proved = await answeredWithin(() =>
          switchUser.mutateAsync({ userId: entry.userId, pin: typed })
        );
        setSwitchToken(proved.token);
        clearHeldStint();
        // Before the Outbox is let go: what they did before the phone was restarted goes with it, proved.
        await proveWhatWasLeft(entry.userId, proved.token);
      } catch (error) {
        const answer = pinAnswerOf(error);
        if (answer === "revoked") {
          // Taken off the farm's list: it forgets its token, and the Manager's code enrolls it again.
          setDeviceToken(null);
          refused(error);
          return;
        }
        if (answer === "refused") {
          // A wrong PIN, a lockout, a person who may not work here: said, and nobody let in on the cached roster.
          refused(error);
          return;
        }
        // No signal, so the farm counts nothing: the phone counts its own wrong PINs, as the farm would.
        if (offlineLockedOut(entry.userId, Date.now())) {
          toast.error(t("refusal.tooManyPins"));
          return;
        }
        countOfflineGuess(entry.userId, Date.now());
        const correctHere = await verifyPin(typed, entry.salt, entry.hash);
        if (!correctHere) {
          toast.error(t("device.wrongPin"));
          return;
        }
        forgetOfflineGuesses(entry.userId);
        // No signal: work is captured locally, and the PIN — held in memory, never stored — is proved to the farm
        // as soon as the phone finds signal.
        setSwitchToken(null);
        holdUnprovedSwitch({ userId: entry.userId, pin: typed });
      }
      const leaving = getActiveUser()?.userId;
      setActiveUser({
        userId: entry.userId,
        name: entry.name,
        lastSeenAt: Date.now(),
      });
      // Whatever this phone read for the last person is not this person's to see. A Shed
      // Phone is one device several milkers work from, and a cache kept across a PIN Switch
      // is one milker's work — and Alerts — on the next one's screen (ADR 0003). Their own,
      // put away when they last left the phone, comes back: it is what they work from offline.
      await handOverThisPhone(queryClient, leaving, entry.userId);
      // Somebody is signed in again, so whatever the Outbox stopped holding back can go.
      await phoneOutbox()?.resume();
      void speakForThem();
      setChosen(null);
      await navigate({ href: afterUnlock(lockedOn, entry.userId) });
    },
    [switchUser, speakForThem, queryClient, t, navigate, lockedOn, refused]
  );
  const submitPin = useCallback(
    async (entry: RosterEntry, typed: string) => {
      setChecking(true);
      try {
        await checkPin(entry, typed);
      } catch (error) {
        refused(error);
      }
      setPin("");
      setChecking(false);
    },
    [checkPin, refused]
  );

  // Opened again with somebody's name still on it and nothing behind the name: it asks for the PIN, as it would once
  // they went on to their work.
  useEffect(() => {
    const askIfNothingIsBehindThem = async () => {
      if (getActiveUser() && !(await isPinBehindThem())) {
        await lockAndPutAway(queryClient);
      }
    };
    void askIfNothingIsBehindThem();
  }, [queryClient]);

  if (!token) {
    return (
      <form
        className={cn(CARD, "max-w-none")}
        onSubmit={(event) => {
          event.preventDefault();
          claim.mutate({ code });
        }}
      >
        <StepHead
          hint={t("device.setupHelp")}
          icon={<Smartphone aria-hidden className="size-7" />}
          title={t("device.setup")}
        />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="code">{t("device.code")}</Label>
          {/* Letters and digits, so the letter keyboard, in capitals: a phone's number pad cannot type the code. Spaces
              and dashes where the Manager paused are dropped, and a Bangla keyboard's digits read as the code's. */}
          <Input
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            className={CODE_FIELD}
            id="code"
            inputMode="text"
            maxLength={CODE_MAX_LENGTH}
            onChange={(e) => setTypedCode(codeAsTyped(e.target.value))}
            required
            spellCheck={false}
            value={code}
          />
        </div>
        <Button type="submit" className={BIG_BUTTON} disabled={claim.isPending}>
          {claim.isPending ? <Spinner /> : null}
          {t("device.enroll")}
        </Button>
        {/* Somebody who came here by mistake, or a Manager on their own phone, has a way back. */}
        <BackToSignIn to="/sign-in">{t("auth.backToSignIn")}</BackToSignIn>
      </form>
    );
  }

  const locked = isLocked(active, autoLockMinutes);

  if (!locked && active) {
    return (
      <WorkingAs
        name={active.name}
        nothingKept={lockedOn.nothingKept === true}
        phone={where.data?.device?.name}
      />
    );
  }

  if (chosen) {
    // Typed on the phone's keyboard or tapped on the pad, the PIN goes the same way: digits only, four of them, and
    // checked as soon as the fourth is in.
    const typePin = (typed: string) => {
      if (checking) {
        return;
      }
      // A Bangla keyboard's ১২৩৪ is the PIN 1234.
      const next = numberAsTyped(typed)
        .replaceAll(/\D/gu, "")
        .slice(0, PIN_LENGTH);
      setPin(next);
      if (next.length === PIN_LENGTH) {
        void submitPin(chosen, next);
      }
    };
    return (
      <div className={CARD}>
        <button
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring -ms-2 -mt-2 inline-flex min-h-11 w-fit items-center gap-1 rounded-md px-2 text-sm font-medium outline-none focus-visible:ring-2"
          onClick={() => {
            setChosen(null);
            setPin("");
          }}
          type="button"
        >
          <ChevronLeft aria-hidden className="size-4" />
          {t("device.whoAreYou")}
        </button>
        <div className="flex flex-col items-center gap-3 text-center">
          <Initial name={chosen.name} size="lg" />
          <FlowHead centered title={chosen.name} />
        </div>
        <div className="flex flex-col items-center gap-3">
          <Label htmlFor="pin">
            {checking ? <Spinner /> : null}
            {t(checking ? "device.checkingPin" : "device.enterPin")}
          </Label>
          {/* Four dots that fill as the digits go in: how many there are, and how many are in, at a glance. The field
              under them is what a plugged-in keyboard types into and a screen reader reads. */}
          <div className="relative flex h-12 items-center gap-4">
            {Array.from({ length: PIN_LENGTH }, (_, index) => (
              <span
                aria-hidden
                className={cn(
                  "size-4 rounded-full border-2 transition-colors duration-150",
                  index < pin.length
                    ? "border-primary bg-primary"
                    : "border-muted-foreground/40"
                )}
                key={index}
              />
            ))}
            <Input
              id="pin"
              type="password"
              // The pad below is the keyboard: the phone's own would cover it. A keyboard plugged in still types.
              inputMode="none"
              autoComplete="off"
              autoFocus
              maxLength={PIN_LENGTH}
              value={pin}
              onChange={(e) => typePin(e.target.value)}
              className="absolute inset-0 h-full w-full cursor-default opacity-0 md:h-full"
            />
          </div>
        </div>
        <PinPad
          onDelete={() => setPin((current) => current.slice(0, -1))}
          onDigit={(digit) => typePin(`${pin}${digit}`)}
        />
      </div>
    );
  }

  return (
    <div className={CARD}>
      <StepHead
        icon={<UserRound aria-hidden className="size-7" />}
        title={t("device.whoAreYou")}
      />
      {roster.isError ? (
        <Notice icon={WifiOff} title={t("device.offlineRoster")} tone="info" />
      ) : null}
      {people.length === 0 ? (
        <EmptyState icon={UserRound} title={t("device.noRoster")} />
      ) : (
        <ul className="flex flex-col gap-2">
          {people.map((person) => (
            <li key={person.userId}>
              <Button
                variant="outline"
                className="h-auto min-h-16 w-full justify-start gap-3 py-2 text-start text-lg whitespace-normal md:h-auto"
                onClick={() => setChosen(person)}
              >
                <Initial name={person.name} />
                <span className="min-w-0 flex-1">{person.name}</span>
                <ChevronRight
                  aria-hidden
                  className="text-muted-foreground size-5"
                />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

/** The Shed Phone's own door: the farm's name at the top, and the one card that asks what is needed next. Locked on
 *  the shelf, it still sends what the phone holds whenever its signal comes back. */
const DeviceScreen = () => {
  const t = useT();
  const farmName = useFarmName();
  const token = useSyncExternalStore(
    subscribeDevice,
    getDeviceToken,
    () => null
  );
  // Put back on the shelf while the Outbox was waiting for its person's PIN: what their token proves goes without it, and
  // what nothing proves waits again.
  useEffect(() => {
    void phoneOutbox()?.resume();
  }, []);
  useOutboxSender();
  usePrepareThisPhone(token !== null);
  // Setting a phone up is reached from the sign-in, so it is drawn as the sign-in is: what a Shed Phone is for on the
  // dark side, the code on the other. Once it is set up, the names and the PIN pad have the whole screen: on a phone
  // the dark side is hidden anyway, and on a tablet in the shed it would take half the room from the pad.
  if (!token) {
    return (
      <DoorScreen
        header={<PublicHeader brandOnPhoneOnly />}
        home="/"
        subtitle={farmName ?? undefined}
        promise={{
          title: t("device.promise.title"),
          points: [
            { icon: KeyRound, text: t("device.promise.pin") },
            { icon: WifiOff, text: t("device.promise.offline") },
            { icon: Lock, text: t("device.promise.lock") },
          ],
          foot: t("app.tagline"),
        }}
      >
        <DevicePage />
      </DoorScreen>
    );
  }
  return (
    <div className="flex min-h-svh flex-col">
      <PublicHeader />
      <main
        className="flex flex-1 items-start justify-center px-4 pt-6 pb-12 outline-none sm:items-center sm:pt-0"
        id="main"
        tabIndex={-1}
      >
        <DevicePage />
      </main>
    </div>
  );
};

export const Route = createFileRoute("/shed-phone")({
  component: DeviceScreen,
  /** Where the phone was, and whose it was, when it locked: unlocked by the same person, it goes back there. */
  validateSearch: (search: Record<string, unknown>): LockedOn => {
    const back = insideTheApp(search.back);
    return {
      ...(back && typeof search.for === "string"
        ? { back, for: search.for }
        : {}),
      ...(search.nothingKept === true ? { nothingKept: true } : {}),
    };
  },
});
