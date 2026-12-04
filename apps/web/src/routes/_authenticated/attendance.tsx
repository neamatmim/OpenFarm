import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CalendarCheck, CalendarDays, Users } from "lucide-react";

import { DayTab } from "@/components/attendance/day-tab";
import { MonthTab } from "@/components/attendance/month-tab";
import { PeopleTab } from "@/components/attendance/people-tab";
import { Page, PageHeader } from "@/components/page";
import { PageTabs } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { onlyFor } from "@/lib/guard";
import { TAB_SWITCH } from "@/lib/path-tabs";

type AttendanceTab = "day" | "month" | "people";

const TABS: readonly AttendanceTab[] = ["month", "people"];

/** Who the farm pays for their work: each day marked, a month of them with the wage it comes to, and what was agreed with each
 *  (ADR 0047). */
const AttendancePage = () => {
  const { t } = useLanguage();
  const navigate = useNavigate({ from: Route.fullPath });
  const { tab = "day" } = Route.useSearch();
  const open = (value: AttendanceTab) =>
    navigate({ ...TAB_SWITCH, search: value === "day" ? {} : { tab: value } });
  return (
    <Page>
      <PageHeader
        description={t("attendance.subtitle")}
        title={t("nav.attendance")}
      />
      <PageTabs
        onChange={open}
        tabs={[
          {
            value: "day",
            label: t("attendance.tab.day"),
            icon: CalendarCheck,
            content: <DayTab onPeople={() => open("people")} />,
          },
          {
            value: "month",
            label: t("attendance.tab.month"),
            icon: CalendarDays,
            content: <MonthTab onPeople={() => open("people")} />,
          },
          {
            value: "people",
            label: t("attendance.tab.people"),
            icon: Users,
            content: <PeopleTab />,
          },
        ]}
        value={tab}
      />
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/attendance")({
  beforeLoad: onlyFor("runsTheFarm"),
  component: AttendancePage,
  /** Which tab, kept in the address so the page comes back as it was left; the day's is the page itself. */
  validateSearch: (
    search: Record<string, unknown>
  ): { tab?: AttendanceTab } => {
    const tab = TABS.find((one) => one === search.tab);
    return tab ? { tab } : {};
  },
});
