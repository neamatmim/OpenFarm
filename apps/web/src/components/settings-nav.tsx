import type { MessageKey } from "@OpenFarm/i18n";
import { cn } from "@OpenFarm/ui/lib/utils";
import { Link, useRouterState } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  Archive,
  Building2,
  CalendarRange,
  ChevronDown,
  Contact,
  Dna,
  FileSignature,
  Globe,
  ListChecks,
  MoonStar,
  SlidersHorizontal,
  Smartphone,
  Users,
  Wallet,
} from "lucide-react";
import { Fragment, useId, useState } from "react";

import { useIsOwner } from "@/components/money";
import { OVERLINE } from "@/components/page";
import { useT } from "@/i18n/language-provider";

interface SettingsSectionLink {
  to:
    | "/farm"
    | "/farm/rules"
    | "/farm/money"
    | "/farm/financial-year"
    | "/farm/portal"
    | "/farm/agreement-templates"
    | "/farm/people"
    | "/farm/shed-phones"
    | "/farm/breeds"
    | "/farm/counterparties"
    | "/farm/eid-dates"
    | "/farm/backups"
    | "/farm/going-live";
  label: MessageKey;
  icon: LucideIcon;
  /** The Owner's alone, as its page is. */
  owner?: boolean;
}

/** Every part of the farm's settings, in the order a farm is set up and under a heading each (the Owner, 2026-12-02):
 *  the farm itself and how it behaves, its money, what its Investors see, who works on it, its lists, and keeping it —
 *  copied off its machine, and how far it is from running on the app. */
const GROUPS: readonly {
  label: MessageKey;
  sections: readonly SettingsSectionLink[];
}[] = [
  {
    label: "settings.group.farm",
    sections: [
      { to: "/farm", label: "settings.section.farm", icon: Building2 },
      {
        to: "/farm/rules",
        label: "settings.section.rules",
        icon: SlidersHorizontal,
      },
    ],
  },
  {
    label: "settings.group.money",
    sections: [
      { to: "/farm/money", label: "settings.section.money", icon: Wallet },
      {
        to: "/farm/financial-year",
        label: "settings.section.years",
        icon: CalendarRange,
      },
    ],
  },
  {
    label: "settings.group.investors",
    sections: [
      {
        to: "/farm/portal",
        label: "settings.section.portal",
        icon: Globe,
        owner: true,
      },
      {
        to: "/farm/agreement-templates",
        label: "nav.templates",
        icon: FileSignature,
        owner: true,
      },
    ],
  },
  {
    label: "settings.group.people",
    sections: [
      { to: "/farm/people", label: "nav.people", icon: Users },
      { to: "/farm/shed-phones", label: "nav.devices", icon: Smartphone },
    ],
  },
  {
    label: "settings.group.lists",
    sections: [
      { to: "/farm/breeds", label: "nav.breeds", icon: Dna },
      {
        to: "/farm/counterparties",
        label: "nav.counterparties",
        icon: Contact,
      },
      { to: "/farm/eid-dates", label: "settings.section.eid", icon: MoonStar },
    ],
  },
  {
    label: "settings.group.keeping",
    sections: [
      { to: "/farm/backups", label: "nav.backups", icon: Archive },
      {
        to: "/farm/going-live",
        label: "settings.section.goingLive",
        icon: ListChecks,
      },
    ],
  },
];

/** The part a page is in: its own, or the one a page inside it belongs to, as one person's is People's. */
const partOf = (
  sections: readonly SettingsSectionLink[],
  pathname: string
): SettingsSectionLink | undefined =>
  sections.find((one) => one.to === pathname) ??
  sections.find(
    (one) => one.to !== "/farm" && pathname.startsWith(`${one.to}/`)
  );

/**
 * The farm's settings in one place, as GitHub's, Shopify's and Microsoft 365's are: its parts listed down the left on
 * a desk, the part open beside them, and on a phone behind one button that names the part open, under the same headings:
 * a row to swipe along hid ten of the thirteen past its edge. Each part is a page of its own, so a link can go straight to
 * one; the Farm details part is `/farm` itself, matched exactly.
 */
export const SettingsNav = () => {
  const t = useT();
  const owner = useIsOwner();
  const shown = GROUPS.map((group) => ({
    ...group,
    sections: group.sections.filter((section) => !section.owner || owner),
  })).filter((group) => group.sections.length > 0);
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const listId = useId();
  // Open only over the page it was opened on: choosing a part goes to it, and the list is put away.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const here = partOf(
    shown.flatMap((group) => group.sections),
    pathname
  );
  return (
    <nav
      aria-label={t("nav.identity")}
      className="lg:bg-card/40 border-b lg:w-60 lg:shrink-0 lg:border-e lg:border-b-0"
    >
      <p
        className={cn(
          "text-muted-foreground hidden px-6 pt-8 pb-2 lg:block",
          OVERLINE
        )}
      >
        {t("nav.identity")}
      </p>
      <button
        aria-controls={listId}
        aria-expanded={open}
        className="focus-visible:ring-ring flex min-h-12 w-full items-center gap-2.5 px-4 text-start text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset lg:hidden"
        onClick={() => setOpenOn(open ? null : pathname)}
        type="button"
      >
        {here ? (
          <here.icon
            aria-hidden
            className="text-muted-foreground size-4 shrink-0"
          />
        ) : null}
        <span className="min-w-0 flex-1 truncate font-medium">
          {here ? t(here.label) : t("nav.identity")}
        </span>
        <span className="text-muted-foreground shrink-0">
          {t("settings.allParts")}
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            "text-muted-foreground size-4 shrink-0 transition-transform",
            open && "rotate-180"
          )}
        />
      </button>
      <ul
        className={cn(
          "grid-cols-2 gap-1 px-2 pb-3 lg:sticky lg:top-14 lg:flex lg:flex-col lg:gap-0.5 lg:px-3 lg:py-0",
          open ? "grid" : "hidden"
        )}
        id={listId}
      >
        {shown.map((group, index) => (
          <Fragment key={group.label}>
            {/* A heading over each group, across both columns on a phone. */}
            <li
              aria-hidden
              className={cn(
                "text-muted-foreground col-span-2 px-3 pb-1 text-xs font-medium",
                index === 0 ? "pt-1" : "pt-3 lg:pt-4"
              )}
            >
              {t(group.label)}
            </li>
            {group.sections.map(({ to, label, icon: Icon }) => (
              <li className="min-w-0" key={to}>
                <Link
                  activeOptions={{ exact: to === "/farm" }}
                  className={cn(
                    "text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring relative flex h-11 items-center gap-2.5 rounded-md px-3 text-sm outline-none focus-visible:ring-2 md:h-9 lg:whitespace-nowrap",
                    "data-[status=active]:bg-muted data-[status=active]:text-foreground data-[status=active]:font-medium",
                    // The current part is marked as the sidebar marks its page: a bar at its edge, on a desk.
                    "lg:data-[status=active]:before:bg-primary lg:data-[status=active]:before:absolute lg:data-[status=active]:before:inset-y-2 lg:data-[status=active]:before:start-0 lg:data-[status=active]:before:w-[3px] lg:data-[status=active]:before:rounded-full"
                  )}
                  onClick={() => setOpenOn(null)}
                  to={to}
                >
                  <Icon aria-hidden className="size-4 shrink-0" />
                  {t(label)}
                </Link>
              </li>
            ))}
          </Fragment>
        ))}
      </ul>
    </nav>
  );
};
