import { phoneKey } from "@OpenFarm/domain";
import { Button } from "@OpenFarm/ui/components/button";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PhoneCall } from "lucide-react";

import { useLanguage } from "@/i18n/language-provider";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

/**
 * Under the phone on a sheet whose person was chosen from the list: where the number typed is none of his, whether to
 * keep it as another of his (the Owner, 2026-12-02) — asked, never done unbidden, since the man at the lorry may have
 * given somebody else's. Nothing where he has no number yet (the sheet keeps it as his on saving), where the number is
 * somebody else's (the sheet asks about him instead), or for somebody who does not write people down.
 */
export const NumberNotHis = ({
  chosenId,
  phone,
}: {
  chosenId: string;
  phone: string;
}) => {
  const { t } = useLanguage();
  const refused = useRefused();
  const queryClient = useQueryClient();
  const key = phoneKey(phone);
  const me = useQuery(orpc.people.me.queryOptions());
  const people = useQuery({
    ...orpc.counterparties.list.queryOptions(),
    enabled: chosenId !== "",
  });
  const owner = useQuery({
    ...orpc.counterparties.byPhone.queryOptions({ input: { phone } }),
    enabled: chosenId !== "" && key !== null,
  });
  const keep = useMutation(
    orpc.counterparties.addPhone.mutationOptions({
      onSuccess: () => {
        toast.success(t("counterparties.phoneKept"));
        void queryClient.invalidateQueries({
          queryKey: orpc.counterparties.key(),
        });
      },
      onError: refused,
    })
  );
  const writesPeople =
    me.data?.roles.some((role) => role === "owner" || role === "manager") ??
    false;
  const him = people.data?.find((one) => one.id === chosenId);
  const his = him
    ? [him.phone, ...(him.otherPhones ?? [])].map((one) => phoneKey(one))
    : [];
  const somebodyElses =
    owner.data !== undefined &&
    owner.data !== null &&
    owner.data.id !== chosenId;
  if (
    !(writesPeople && him && him.phone && key) ||
    his.includes(key) ||
    somebodyElses ||
    !owner.isSuccess
  ) {
    return null;
  }
  return (
    <div className="bg-muted/40 flex flex-wrap items-center gap-2 rounded-lg border p-2 text-sm">
      <span>{t("counterparties.notHisNumber", { name: him.name })}</span>
      <Button
        disabled={keep.isPending}
        onClick={() => keep.mutate({ id: chosenId, phone })}
        size="sm"
        type="button"
        variant="outline"
      >
        <PhoneCall aria-hidden data-icon="inline-start" />
        {t("counterparties.keepNumber")}
      </Button>
    </div>
  );
};
