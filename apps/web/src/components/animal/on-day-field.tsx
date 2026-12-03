import { farmDayOf } from "@OpenFarm/domain";
import { Input } from "@OpenFarm/ui/components/input";
import { useQuery } from "@tanstack/react-query";

import { powersOf } from "@/components/animal/animal-types";
import { FormField } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { orpc } from "@/utils/orpc";

/**
 * The day something was done, where it is written up later: an animal walked to another Pen, or let out of Quarantine,
 * before anybody wrote it down or before she was in the app (the Owner, 2026-12-04). Today unless another is given. The
 * Owner's and the Manager's to say, so nobody else is asked.
 */
export const OnDayField = ({
  id,
  value,
  onChange,
}: {
  id: string;
  /** The day typed; empty for today. */
  value: string;
  onChange: (day: string) => void;
}) => {
  const { t } = useLanguage();
  const me = useQuery(orpc.people.me.queryOptions());
  const today = farmDayOf(new Date());
  if (!powersOf(me.data?.roles).runsTheFarm) {
    return null;
  }
  return (
    <FormField hint={t("animals.onDayHint")} id={id} label={t("animals.onDay")}>
      <Input
        id={id}
        max={today}
        onChange={(event) =>
          onChange(event.target.value === today ? "" : event.target.value)
        }
        type="date"
        value={value || today}
      />
    </FormField>
  );
};
