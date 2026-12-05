import { Input } from "@OpenFarm/ui/components/input";
import { useQuery } from "@tanstack/react-query";

import { FormField } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { orpc } from "@/utils/orpc";

/**
 * The Arbitrator both parties name, typed as it goes on the paper — with those named on the farm's Agreements before
 * offered as it is typed (the Owner, 2026-12-06), so one man is written one way on every paper. Offered, never filled
 * in: an Investor names theirs with the Owner afresh each time. Not the farm's people list, whose traders and suppliers
 * are no neutral party.
 */
export const ArbitratorField = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) => {
  const { t } = useLanguage();
  const named = useQuery(orpc.ventures.agreements.arbitrators.queryOptions());
  return (
    <FormField
      hint={t("ventures.arbitratorHint")}
      id="agreement-arbitrator"
      label={t("ventures.arbitrator")}
    >
      <Input
        autoComplete="off"
        id="agreement-arbitrator"
        list="agreement-arbitrators"
        maxLength={200}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      />
      <datalist id="agreement-arbitrators">
        {(named.data ?? []).map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </datalist>
    </FormField>
  );
};
