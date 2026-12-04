import type { Language, MessageKey } from "@OpenFarm/i18n";
import { formatNumber } from "@OpenFarm/i18n";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  BookOpen,
  BookOpenCheck,
  BriefcaseBusiness,
  Building2,
  CalendarCheck,
  ChartColumn,
  ClipboardCheck,
  ClipboardList,
  Eye,
  FileBadge,
  HandCoins,
  Handshake,
  HeartHandshake,
  HeartPulse,
  History,
  House,
  LayoutDashboard,
  ListX,
  MapPinned,
  Milk,
  PawPrint,
  Pill,
  ScrollText,
  ShieldAlert,
  Sprout,
  Stethoscope,
  Store,
  Telescope,
  TrendingUp,
  Truck,
  Warehouse,
  Wheat,
} from "lucide-react";

/** The Roles a person can hold. A person may hold several; what they see is the union. */
export type Role = "owner" | "manager" | "staff" | "vet";

/** Who a destination is for. */
export type Audience =
  | "anyone"
  | "owner"
  | "runsTheFarm"
  | "vet"
  | "vetOrRunsTheFarm"
  | "notRunningTheFarm";

export interface NavItem {
  to: string;
  label: MessageKey;
  /** Its word on the phone's bar, where its own is too long to be read whole there. */
  barLabel?: MessageKey;
  icon: LucideIcon;
  audience: Audience;
  /** How many wait there, in the reader's own digits, drawn on the phone's bar; nothing for none. */
  count?: string;
  /** Kept off the sidebar (the Owner, 2026-12-02), reached from the page it belongs with and through Go to: the
   *  sidebar entry it belongs under, which is lit while it is open. */
  tucked?: string;
  /** Whether any of them is new to the reader, which sets the count in the brand's color. */
  fresh?: boolean;
}

export interface NavGroup {
  label: MessageKey;
  items: NavItem[];
}

/**
 * Every destination, grouped the way the farm's work is: the day, the herd, its health, milk and feed, money,
 * what an inspector asks for, and running the farm's own system — its identity and parameters among it. Filtered by
 * the Roles a person holds — a filter for finding things, never the permission itself; every screen and procedure
 * still checks.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "nav.group.today",
    items: [
      {
        to: "/overview",
        label: "nav.farm",
        icon: LayoutDashboard,
        audience: "owner",
      },
      {
        to: "/home",
        label: "nav.theDay",
        icon: House,
        audience: "runsTheFarm",
      },
      {
        to: "/work",
        label: "nav.today",
        icon: ClipboardList,
        audience: "anyone",
      },
      {
        to: "/review-queue",
        label: "nav.signOff",
        icon: ClipboardCheck,
        audience: "runsTheFarm",
      },
      // The trail as somebody who does not run the farm reads it: only what they recorded themselves.
      {
        to: "/audit",
        label: "nav.myRecords",
        icon: History,
        audience: "notRunningTheFarm",
      },
    ],
  },
  {
    label: "nav.group.herd",
    items: [
      {
        to: "/animals",
        label: "nav.animals",
        icon: PawPrint,
        audience: "anyone",
      },
      {
        to: "/sheds",
        label: "nav.herd",
        icon: Warehouse,
        audience: "runsTheFarm",
      },
      {
        to: "/intakes",
        label: "nav.intake",
        icon: Truck,
        audience: "runsTheFarm",
      },
      {
        to: "/fattening",
        label: "nav.fattening",
        icon: TrendingUp,
        audience: "runsTheFarm",
      },
      {
        to: "/fattening/guide",
        label: "nav.fatteningGuide",
        icon: BookOpen,
        audience: "runsTheFarm",
        // With the other guides, and a press away on the Fattening page.
        tucked: "/guides",
      },
      {
        to: "/ready-for-sale",
        label: "nav.ready",
        icon: Activity,
        audience: "runsTheFarm",
        // Its animals are the Sales page's first tab; its own page is a press away from there.
        tucked: "/sales",
      },
      { to: "/sales", label: "nav.sale", icon: Store, audience: "runsTheFarm" },
      {
        to: "/trips",
        label: "nav.trips",
        icon: MapPinned,
        audience: "runsTheFarm",
      },
      {
        to: "/fertility",
        label: "nav.fertility",
        icon: HeartHandshake,
        audience: "vetOrRunsTheFarm",
      },
      {
        to: "/cull-list",
        label: "nav.culling",
        icon: ListX,
        audience: "owner",
        // Reached from Fertility and from the overview's herd.
        tucked: "/fertility",
      },
    ],
  },
  {
    label: "nav.group.health",
    items: [
      { to: "/vet", label: "nav.vet", icon: Stethoscope, audience: "vet" },
      {
        to: "/observations",
        label: "nav.observations",
        icon: Eye,
        audience: "runsTheFarm",
      },
      {
        to: "/drugs",
        label: "nav.drugs",
        icon: Pill,
        audience: "vetOrRunsTheFarm",
      },
    ],
  },
  {
    label: "nav.group.milkFeed",
    items: [
      { to: "/milk", label: "nav.milk", icon: Milk, audience: "runsTheFarm" },
      {
        to: "/feed",
        label: "nav.feed",
        icon: Wheat,
        audience: "runsTheFarm",
      },
      {
        to: "/crops",
        label: "nav.crops",
        icon: Sprout,
        audience: "runsTheFarm",
      },
    ],
  },
  {
    label: "nav.group.money",
    items: [
      {
        to: "/money",
        label: "nav.money",
        icon: HandCoins,
        audience: "runsTheFarm",
      },
      {
        to: "/attendance",
        label: "nav.attendance",
        icon: CalendarCheck,
        audience: "runsTheFarm",
      },
      {
        to: "/forecast",
        label: "nav.forecast",
        icon: Telescope,
        audience: "owner",
      },
      {
        to: "/monthly-report",
        label: "nav.months",
        icon: ChartColumn,
        audience: "owner",
      },
      {
        to: "/returns",
        label: "nav.returns",
        icon: TrendingUp,
        audience: "owner",
        // Reached from the monthly report, where its figures are summed up.
        tucked: "/monthly-report",
      },
      {
        to: "/ventures",
        label: "nav.ventures",
        icon: Handshake,
        audience: "owner",
      },
      {
        to: "/ventures/guide",
        label: "nav.ventureGuide",
        icon: BookOpen,
        audience: "runsTheFarm",
        // With the other guides, and a press away on the Ventures, on each one's own page and on the Manager's home.
        tucked: "/guides",
      },
      {
        to: "/investors",
        label: "nav.investors",
        icon: BriefcaseBusiness,
        audience: "owner",
      },
    ],
  },
  {
    label: "nav.group.compliance",
    items: [
      {
        to: "/inspector-view",
        label: "nav.inspector",
        icon: FileBadge,
        audience: "runsTheFarm",
      },
      {
        to: "/notifiable-diseases",
        label: "nav.notifiable",
        icon: ShieldAlert,
        audience: "vetOrRunsTheFarm",
      },
      {
        to: "/audit",
        label: "nav.audit",
        icon: ScrollText,
        audience: "runsTheFarm",
      },
    ],
  },
  {
    label: "nav.group.admin",
    items: [
      {
        to: "/farm",
        label: "nav.identity",
        icon: Building2,
        audience: "runsTheFarm",
      },
      {
        to: "/sops",
        label: "nav.sops",
        icon: BookOpenCheck,
        audience: "runsTheFarm",
      },
      {
        to: "/guides",
        label: "nav.guides",
        icon: BookOpen,
        audience: "runsTheFarm",
      },
    ],
  },
];

/** Whether a destination is for somebody holding these Roles. */
export const isFor = (audience: Audience, roles: readonly Role[]): boolean => {
  const runsTheFarm = roles.includes("owner") || roles.includes("manager");
  const isVet = roles.includes("vet");
  switch (audience) {
    case "anyone": {
      return true;
    }
    case "owner": {
      return roles.includes("owner");
    }
    case "runsTheFarm": {
      return runsTheFarm;
    }
    case "vet": {
      return isVet;
    }
    case "vetOrRunsTheFarm": {
      return isVet || runsTheFarm;
    }
    default: {
      return !runsTheFarm;
    }
  }
};

/** The groups and destinations a person holding these Roles works from, empty groups left out. Somebody holding no
 *  Role yet has only the invitation code to enter, so nothing is offered. */
export const navFor = (roles: readonly Role[]): NavGroup[] =>
  roles.length === 0
    ? []
    : NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) => isFor(item.audience, roles)),
      })).filter((group) => group.items.length > 0);

/** The sidebar's groups for these Roles: every destination they are offered but those tucked under another. */
export const sidebarFor = (roles: readonly Role[]): NavGroup[] =>
  navFor(roles)
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.tucked === undefined),
    }))
    .filter((group) => group.items.length > 0);

/** The sidebar entries lit for a page: its own, or the one a tucked page belongs under. A page inside another's address
 *  with an entry of its own — a guide under the Ventures' — lights its own and not the other's. */
export const litFor = (roles: readonly Role[], pathname: string): string[] => {
  const here = (to: string) => pathname === to || pathname.startsWith(`${to}/`);
  const open = navFor(roles)
    .flatMap((group) => group.items)
    .filter((item) => here(item.to));
  const nearest = Math.max(...open.map((item) => item.to.length));
  return open
    .filter((item) => item.to.length === nearest)
    .map((item) => item.tucked ?? item.to);
};

/** The one Role a person holding several lands as: the widest view of the farm they have. */
export const primaryRole = (roles: readonly Role[]): Role => {
  if (roles.includes("owner")) {
    return "owner";
  }
  if (roles.includes("manager")) {
    return "manager";
  }
  return roles.includes("vet") ? "vet" : "staff";
};

/** The phone's bottom bar for the Role a person lands as: the few places they go all day, and More for the rest. */
export const BOTTOM_BAR: Record<Role, NavItem[]> = {
  owner: [
    {
      to: "/overview",
      // The page's own name, as the sidebar and its title say it: one name for one page (the Owner, 2026-12-02).
      label: "nav.farm",
      barLabel: "nav.farmShort",
      icon: LayoutDashboard,
      audience: "owner",
    },
    {
      to: "/money",
      label: "nav.money",
      barLabel: "nav.moneyShort",
      icon: HandCoins,
      audience: "runsTheFarm",
    },
    {
      to: "/sops",
      label: "nav.sops",
      icon: BookOpenCheck,
      audience: "runsTheFarm",
    },
  ],
  manager: [
    {
      to: "/home",
      label: "nav.theDay",
      barLabel: "nav.theDayShort",
      icon: House,
      audience: "runsTheFarm",
    },
    {
      to: "/review-queue",
      label: "nav.signOff",
      barLabel: "nav.signOffShort",
      icon: ClipboardCheck,
      audience: "runsTheFarm",
    },
    {
      to: "/animals",
      label: "nav.animals",
      icon: PawPrint,
      audience: "anyone",
    },
  ],
  vet: [
    { to: "/vet", label: "nav.vet", icon: HeartPulse, audience: "vet" },
    {
      to: "/animals",
      label: "nav.animals",
      icon: PawPrint,
      audience: "anyone",
    },
    {
      to: "/drugs",
      label: "nav.drugs",
      icon: Pill,
      audience: "vetOrRunsTheFarm",
    },
  ],
  staff: [
    {
      to: "/work",
      label: "nav.today",
      barLabel: "nav.todayShort",
      icon: ClipboardList,
      audience: "anyone",
    },
    {
      to: "/animals",
      label: "nav.animals",
      icon: PawPrint,
      audience: "anyone",
    },
  ],
};

/** The bar with how many wait at each of its places, by address, in the reader's own digits: nothing on a place where
 *  none waits, or that nobody has counted, since a "0" badge is one more thing to read for nothing. */
export const barWithCounts = (
  items: readonly NavItem[],
  waiting: Partial<Record<string, number>>,
  language: Language
): NavItem[] =>
  items.map((item) => {
    const count = waiting[item.to] ?? 0;
    return count > 0 ? { ...item, count: formatNumber(count, language) } : item;
  });

/** Where each Role lands when it opens the app. */
export const LANDING: Record<Role, "/overview" | "/home" | "/vet" | "/work"> = {
  owner: "/overview",
  manager: "/home",
  vet: "/vet",
  staff: "/work",
};
