import { SidebarInset, SidebarProvider } from "@OpenFarm/ui/components/sidebar";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { useMatches } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";

import { useOutboxSender } from "@/components/sync-banner";
import { useLanguage } from "@/i18n/language-provider";
import { useFinishedHere } from "@/lib/finished-here";
import { useKeepTheDirectForms } from "@/lib/keep-the-direct-forms";
import { useKeepTheWork } from "@/lib/keep-the-work";
import { useShedPhoneKeeper } from "@/lib/shed-phone";
import { useNow } from "@/lib/use-now";
import { owedNowBy } from "@/lib/work-groups";
import { orpc } from "@/utils/orpc";

import { AppSidebar } from "./app-sidebar";
import { BottomBar } from "./bottom-bar";
import type { NavItem, Role } from "./navigation";
import { BOTTOM_BAR, barWithCounts, primaryRole } from "./navigation";
import { TopBar } from "./top-bar";
import { WriteMenu } from "./write-menu";

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    /** A screen that belongs to the work in hand — a Step being worked — where the phone's bottom bar steps aside
     *  so the completion action owns the bottom of the screen. */
    focusedWork?: boolean;
  }
}

/** Wide enough for the sidebar and a table beside it. Below this a tablet keeps the sidebar to its icons. */
const ROOM_FOR_THE_SIDEBAR = "(min-width: 1024px)";

/** Where this device keeps whether its reader closed the sidebar on a laptop. */
const SIDEBAR_KEPT = "openfarm.sidebar";

/** The reader's own choice on this device, where the device will say: browser storage can be shut. */
const keptChoice = (): boolean | null => {
  try {
    const kept = window.localStorage.getItem(SIDEBAR_KEPT);
    return kept === null ? null : kept === "open";
  } catch {
    return null;
  }
};

const keepChoice = (open: boolean) => {
  try {
    window.localStorage.setItem(SIDEBAR_KEPT, open ? "open" : "closed");
  } catch {
    // Not kept, then: the sidebar opens again next time, as it always did.
  }
};

/**
 * Whether the sidebar stands open: open on a laptop, down to its icons on a tablet, where the whole sidebar would
 * leave a table half the screen. On a laptop it opens as its reader last left it on this device, as Carbon's shell
 * leaves the choice to the person; closed there, it stays closed after a reload. Whoever opens or closes it has it
 * their way until the screen itself changes width across the line — a tablet turned on its side — and then it
 * follows the screen again. A phone has its own drawer and is not this. The Investor portal's sidebar follows the
 * same rule.
 */
export const useSidebarOpen = () => {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    const room = window.matchMedia(ROOM_FOR_THE_SIDEBAR);
    const follow = () => setOpen(room.matches && (keptChoice() ?? true));
    follow();
    room.addEventListener("change", follow);
    return () => room.removeEventListener("change", follow);
  }, []);
  const choose = useCallback((next: boolean) => {
    setOpen(next);
    if (window.matchMedia(ROOM_FOR_THE_SIDEBAR).matches) {
      keepChoice(next);
    }
  }, []);
  return [open, choose] as const;
};

/**
 * The Role's bottom bar with how much waits at its places: Today's work carries the work owed now that this person
 * may start, and the Manager's checks what waits for Sign-off and for a decision. Asked with the very questions those
 * pages ask, so the bar and the page share one answer, and only where the bar has the place at all.
 */
const RoleBottomBar = ({
  items,
  me,
  roles,
}: {
  items: readonly NavItem[];
  roles: readonly Role[];
  me: string | undefined;
}) => {
  const { language } = useLanguage();
  const now = useNow();
  const counts = (to: string) => items.some((item) => item.to === to);
  const countsWork = counts("/work");
  const countsChecks = counts("/review-queue");
  const today = useQuery({
    ...orpc.work.today.queryOptions({ input: {} }),
    enabled: countsWork,
  });
  const finishedHere = useFinishedHere(countsWork);
  // Counts, not the queues: a bar on every page asks for two numbers, never every piece of work with its Steps.
  const signOff = useQuery({
    ...orpc.work.signOffWaiting.queryOptions(),
    enabled: countsChecks,
  });
  const deciding = useQuery({
    ...orpc.reviewQueue.waiting.queryOptions(),
    enabled: countsChecks,
  });
  const waiting = {
    "/work": owedNowBy(today.data ?? [], { me, now, finishedHere }),
    "/review-queue":
      (signOff.data?.waiting ?? 0) + (deciding.data?.waiting ?? 0),
  };
  return (
    <BottomBar
      items={barWithCounts(items, waiting, language)}
      write={<WriteMenu bar roles={roles} />}
    />
  );
};

/**
 * Every signed-in page: the grouped sidebar, the top bar, the page, and on a phone the Role's bottom bar. The page
 * itself decides its width and layout; the shell only frames it.
 */
export const AppShell = ({ children }: { children: ReactNode }) => {
  useShedPhoneKeeper();
  useOutboxSender();
  const me = useQuery(orpc.people.me.queryOptions());
  const focused = useMatches({
    select: (matches) => matches.some((match) => match.staticData?.focusedWork),
  });
  const roles = (me.data?.roles ?? []) as Role[];
  const [sidebarOpen, setSidebarOpen] = useSidebarOpen();
  // For those whose work is in the sheds: an Owner who is nothing else does none of it from a list.
  useKeepTheWork({
    me: me.data?.id,
    enabled: roles.some((role) => role !== "owner"),
  });
  // Barn Staff's direct feeding and milking, so either opens in a shed with no signal.
  useKeepTheDirectForms(
    roles.includes("staff") &&
      !roles.some((role) => role === "owner" || role === "manager")
  );

  return (
    <SidebarProvider onOpenChange={setSidebarOpen} open={sidebarOpen}>
      <AppSidebar farmName={me.data?.farm?.name ?? null} roles={roles} />
      <SidebarInset className="min-w-0">
        <TopBar roles={roles} />
        <main
          className={cn(
            "flex-1 outline-none",
            focused ? "pb-6" : "pb-24 md:pb-10"
          )}
          id="main"
          tabIndex={-1}
        >
          {children}
        </main>
      </SidebarInset>
      {focused || roles.length === 0 ? null : (
        <RoleBottomBar
          items={BOTTOM_BAR[primaryRole(roles)]}
          me={me.data?.id}
          roles={roles}
        />
      )}
    </SidebarProvider>
  );
};
