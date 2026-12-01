import { Input } from "@OpenFarm/ui/components/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import {
  FormField,
  FormSheet,
  InsetPanel,
  WorkedOut,
} from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { outingSumOf } from "@/lib/outing-count";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

type OutingFloat = Awaited<
  ReturnType<typeof orpc.buyingTrips.floatsToCount.call>
>[number];

interface Slip {
  movedOn: string;
  reference: string;
}

/** One purse's Float on the outing: what went, what it bought there, and what it should bring back. */
const FloatLine = ({ one }: { one: OutingFloat }) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  // Named, because the guard against untranslated JSX text reads a comparison's angle bracket as a tag.
  const overspent = one.dueMoney < 0;
  return (
    <li className="flex flex-col gap-0.5 py-2">
      <span className="font-medium">
        {one.ventureName ?? t("intake.theFarms")}
      </span>
      <span className="text-muted-foreground text-xs tabular-nums">
        {t("cash.outingLine", {
          handed: asMoney(one.handedMoney),
          bought: asMoney(one.boughtMoney),
          due: asMoney(Math.max(one.dueMoney, 0)),
        })}
      </span>
      {overspent ? (
        <span className="text-destructive text-xs">
          {t("cash.outingOverspent", { over: asMoney(-one.dueMoney) })}
        </span>
      ) : null}
    </li>
  );
};

/** The day and slip one Venture's part went back into its account by. */
const SlipFields = ({
  one,
  slip,
  onChange,
}: {
  one: OutingFloat;
  slip: Slip;
  onChange: (slip: Slip) => void;
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const name = one.ventureName ?? "";
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField
        hint={t("cash.outingSlipHint", { due: asMoney(one.dueMoney) })}
        id={`outing-on-${one.ventureId}`}
        label={t("cash.outingDepositedOn", { venture: name })}
      >
        <Input
          id={`outing-on-${one.ventureId}`}
          onChange={(event) =>
            onChange({ ...slip, movedOn: event.target.value })
          }
          type="date"
          value={slip.movedOn}
        />
      </FormField>
      <FormField
        id={`outing-slip-${one.ventureId}`}
        label={t("cash.outingSlip", { venture: name })}
      >
        <Input
          autoComplete="off"
          id={`outing-slip-${one.ventureId}`}
          maxLength={120}
          onChange={(event) =>
            onChange({ ...slip, reference: event.target.value })
          }
          value={slip.reference}
        />
      </FormField>
    </div>
  );
};

/**
 * Counting an outing home once, for every purse whose Float went on it (ADR 0038): the Farm's and each Venture's,
 * what each bought there and so should bring back, and one box for all the cash that came back together. The app splits
 * it: each Venture's part goes back into its account by the deposit slip named for it, the Farm's into the Owner's
 * hand. The sum is worked out as it is typed, so the refusal it would otherwise meet never needs arithmetic to read.
 */
export const CountOutingSheet = ({
  trip,
  open,
  onOpenChange,
}: {
  trip: { id: string; wentTo: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t } = useLanguage();
  const refused = useRefused();
  const asMoney = useMoney();
  const [cashBack, setCashBack] = useState("");
  const [slips, setSlips] = useState<Record<string, Slip>>({});
  const floats = useQuery({
    ...orpc.buyingTrips.floatsToCount.queryOptions({
      input: { tripId: trip.id },
    }),
    enabled: open,
  });
  const counting = useMutation(
    orpc.buyingTrips.countHome.mutationOptions({
      onError: refused,
      onSuccess: () => {
        setCashBack("");
        setSlips({});
        onOpenChange(false);
        toast.success(t("cash.countedHome"));
      },
    })
  );
  const all = floats.data ?? [];
  const sum = outingSumOf(all, cashBack);
  const backToVentures = all.filter(
    (one) => one.ventureId !== null && one.dueMoney > 0
  );
  const slipOf = (ventureId: string): Slip =>
    slips[ventureId] ?? { movedOn: "", reference: "" };
  const slipsSaid = backToVentures.every((one) => {
    const slip = slipOf(one.ventureId ?? "");
    return slip.movedOn !== "" && slip.reference.trim() !== "";
  });
  const overspent = all.some((one) => one.dueMoney < 0);
  return (
    <FormSheet
      description={t("cash.outingHint")}
      onOpenChange={onOpenChange}
      onSubmit={() =>
        counting.mutate({
          tripId: trip.id,
          cashBackMoney: sum.cashMoney,
          slips: backToVentures.map((one) => {
            const slip = slipOf(one.ventureId ?? "");
            return {
              ventureId: one.ventureId ?? "",
              movedOn: slip.movedOn,
              reference: slip.reference.trim(),
            };
          }),
        })
      }
      open={open}
      pending={counting.isPending}
      ready={all.length > 0 && sum.balances && slipsSaid && !overspent}
      submitLabel={t("cash.countHome")}
      title={t("cash.countHomeTitle", { trip: trip.wentTo })}
    >
      <InsetPanel className="py-0">
        <ul className="divide-border divide-y text-sm">
          {all.map((one) => (
            <FloatLine key={one.ventureId ?? "farm"} one={one} />
          ))}
        </ul>
      </InsetPanel>
      <FormField
        hint={t("cash.outingDue", { due: asMoney(sum.dueMoney) })}
        id="outing-cash"
        label={t("cash.outingCashBack")}
      >
        <Input
          id="outing-cash"
          inputMode="numeric"
          min={0}
          onChange={(event) => setCashBack(event.target.value)}
          type="number"
          value={cashBack}
        />
      </FormField>
      {sum.typed && !sum.balances ? (
        <WorkedOut>
          {t(sum.shortMoney > 0 ? "cash.outingShort" : "cash.outingOver", {
            amount: asMoney(Math.abs(sum.shortMoney)),
          })}
        </WorkedOut>
      ) : null}
      {backToVentures.map((one) => (
        <SlipFields
          key={one.ventureId}
          one={one}
          onChange={(slip) =>
            setSlips({ ...slips, [one.ventureId ?? ""]: slip })
          }
          slip={slipOf(one.ventureId ?? "")}
        />
      ))}
    </FormSheet>
  );
};
