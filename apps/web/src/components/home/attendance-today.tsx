import { farmDayOf } from "@OpenFarm/domain";
import { buttonVariants } from "@OpenFarm/ui/components/button";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CalendarCheck } from "lucide-react";

import { Section } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { orpc } from "@/utils/orpc";

/** Today's Attendance, while somebody's day is not marked: the one thing of it that is forgotten. Nothing on a farm that
 *  keeps no list, nor once everybody is marked. */
export const AttendanceToday = () => {
  const { t } = useLanguage();
  const today = farmDayOf(new Date());
  const people = useQuery(
    orpc.attendance.day.queryOptions({ input: { day: today } })
  );
  const left = (people.data ?? []).filter(
    (one) => one.mark === null && !one.wagePaid
  );
  if (left.length === 0) {
    return null;
  }
  return (
    <Section
      action={
        <Link
          className={buttonVariants({ size: "sm", variant: "outline" })}
          to="/attendance"
        >
          <CalendarCheck aria-hidden data-icon="inline-start" />
          {t("attendance.markThem")}
        </Link>
      }
      description={left.map((one) => one.name).join(", ")}
      title={t("attendance.todayLeft", { count: left.length })}
    >
      {null}
    </Section>
  );
};
