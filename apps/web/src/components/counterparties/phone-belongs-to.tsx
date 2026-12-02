import { phoneKey, sameName } from "@OpenFarm/domain";
import { Button } from "@OpenFarm/ui/components/button";
import { useQuery } from "@tanstack/react-query";
import { UserCheck } from "lucide-react";

import { useLanguage } from "@/i18n/language-provider";
import { orpc } from "@/utils/orpc";

/** Whom the farm has under a number, as the sheet is told. */
export interface KnownByPhone {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
}

/**
 * Under a phone typed on the Intake or the Sale: where the farm already has that number under another name, whether
 * the man at the lorry is him (the Owner, 2026-12-02) — and, with one press, him, so one man is not made two records
 * under two names. Nothing while the number is too short to say, nobody has it, or it is his own name already.
 */
export const PhoneBelongsTo = ({
  phone,
  name,
  onUse,
}: {
  phone: string;
  /** The name typed beside it. */
  name: string;
  onUse: (him: KnownByPhone) => void;
}) => {
  const { t } = useLanguage();
  const key = phoneKey(phone);
  const known = useQuery({
    ...orpc.counterparties.byPhone.queryOptions({ input: { phone } }),
    enabled: key !== null,
  });
  const him = key === null ? null : (known.data ?? null);
  if (!him || sameName(him.name, name)) {
    return null;
  }
  return (
    <div className="bg-muted/40 flex flex-wrap items-center gap-2 rounded-lg border p-2 text-sm">
      <span>{t("counterparties.phoneIsHis", { name: him.name })}</span>
      <Button
        onClick={() => onUse(him)}
        size="sm"
        type="button"
        variant="outline"
      >
        <UserCheck aria-hidden data-icon="inline-start" />
        {t("counterparties.useHim", { name: him.name })}
      </Button>
    </div>
  );
};
