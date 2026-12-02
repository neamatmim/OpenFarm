import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@OpenFarm/ui/components/sidebar";
import { Link, useRouterState } from "@tanstack/react-router";
import { Settings, Sprout } from "lucide-react";

import { Wordmark } from "@/components/wordmark";
import { useT } from "@/i18n/language-provider";

import type { Role } from "./navigation";
import { litFor, sidebarFor } from "./navigation";

/** Whether a destination is the page being shown, or a page inside it (an animal inside Animals). */
const isHere = (to: string, pathname: string) =>
  pathname === to || pathname.startsWith(`${to}/`);

/**
 * The farm's whole system on one side of the screen: grouped by the farm's work, filtered by the Roles a person
 * holds, collapsing to icons on a desk and sliding over on a phone.
 */
export const AppSidebar = ({
  roles,
  farmName,
}: {
  roles: readonly Role[];
  farmName: string | null;
}) => {
  const t = useT();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { isMobile, setOpenMobile } = useSidebar();
  const close = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  const lit = litFor(roles, pathname);
  return (
    <Sidebar collapsible="icon" data-app-chrome mobileTitle={t("nav.menu")}>
      {/* The top bar's height and hairline, so the line under it runs on across the sidebar and the farm's name sits
          level with the bar beside it. */}
      <SidebarHeader className="border-sidebar-border h-14 shrink-0 justify-center border-b px-3 py-0 group-data-[collapsible=icon]:px-2.5">
        <Link
          className="focus-visible:ring-sidebar-ring flex h-12 items-center gap-3 rounded-lg px-1 outline-none group-data-[collapsible=icon]:px-0 focus-visible:ring-2"
          onClick={close}
          to="/"
        >
          <span className="bg-sidebar-primary text-sidebar-primary-foreground grid size-9 shrink-0 place-items-center rounded-lg">
            <Sprout aria-hidden className="size-5" />
          </span>
          <span className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
            <Wordmark className="truncate" />
            <span className="text-sidebar-foreground/65 truncate text-xs">
              {farmName ?? t("shell.farm")}
            </span>
          </span>
        </Link>
      </SidebarHeader>
      <SidebarContent className="gap-0 pb-2">
        {sidebarFor(roles).map((group) => (
          <SidebarGroup
            className="py-1.5 group-data-[collapsible=icon]:px-2.5"
            key={group.label}
          >
            <SidebarGroupLabel className="text-sidebar-foreground/70 px-3 text-xs font-semibold">
              {t(group.label)}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {group.items.map((item) => {
                  // Its own page, or one tucked under it.
                  const here = lit.includes(item.to);
                  return (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton
                        className="data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground data-active:before:bg-sidebar-primary relative h-9 gap-3 px-3 text-sm group-data-[collapsible=icon]:size-9! group-data-[collapsible=icon]:justify-center data-active:font-medium data-active:before:absolute data-active:before:inset-y-2 data-active:before:start-0 data-active:before:w-[3px] data-active:before:rounded-full"
                        isActive={here}
                        render={
                          <Link
                            aria-current={here ? "page" : undefined}
                            onClick={close}
                            to={item.to}
                          />
                        }
                        tooltip={t(item.label)}
                      >
                        <item.icon aria-hidden />
                        <span>{t(item.label)}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="border-sidebar-border border-t p-2 group-data-[collapsible=icon]:px-2.5">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="h-9 gap-3 px-3 text-sm group-data-[collapsible=icon]:size-9! group-data-[collapsible=icon]:justify-center"
              isActive={isHere("/settings", pathname)}
              render={
                <Link
                  aria-current={
                    isHere("/settings", pathname) ? "page" : undefined
                  }
                  onClick={close}
                  to="/settings"
                />
              }
              tooltip={t("nav.settings")}
            >
              <Settings aria-hidden />
              <span>{t("nav.settings")}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail aria-label={t("nav.menu")} title={t("nav.menu")} />
    </Sidebar>
  );
};
