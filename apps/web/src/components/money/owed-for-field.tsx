import { useQuery } from "@tanstack/react-query";

import { FormField, NativeSelect } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { namesIn } from "@/lib/names-in";
import { owedForValue } from "@/lib/owed-for";
import { orpc } from "@/utils/orpc";

/** What a buyer owes or pays for, chosen: cattle, milk, or anything else the farm has a Category of money coming in for. */
export const OwedForField = ({
  id,
  value,
  onChange,
}: {
  id: string;
  /** As `owedForValue` says it. */
  value: string;
  onChange: (value: string) => void;
}) => {
  const { t, language } = useLanguage();
  const others = useQuery(orpc.receivables.soldOtherwise.queryOptions());
  return (
    <FormField id={id} label={t("receivable.kind")}>
      <NativeSelect
        id={id}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        <option value="cattle">{t("receivable.kind.cattle")}</option>
        <option value="milk">{t("receivable.kind.milk")}</option>
        {(others.data ?? []).map((one) => (
          <option key={one.id} value={owedForValue("other", one.id)}>
            {namesIn(one, language).shown}
          </option>
        ))}
      </NativeSelect>
    </FormField>
  );
};
