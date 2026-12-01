import { Input } from "@OpenFarm/ui/components/input";
import { Textarea } from "@OpenFarm/ui/components/textarea";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { FormField, FormSheet, InsetPanel } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useFreshFor } from "@/lib/fresh-for";
import { useMoney } from "@/lib/money";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

/** The day and the reference of the transfer that sends one movement's money back. */
interface SentBack {
  movedOn: string;
  reference: string;
}

const NOTHING_SENT: SentBack = { movedOn: "", reference: "" };

/** The Agreement being rescinded, as its row on the Investors tab knows it. */
export interface Rescinding {
  ventureId: string;
  agreementId: string;
  name: string;
  cattlePartLeftMoney: number;
}

/**
 * The Owner rescinds one Investor's Agreement whose Cattle Part is not all in (ADR 0036): all its Units freed, every taka
 * it paid sent back. Asks for the day and the reference of each refund, one per payment that came in, as calling a
 * Venture off does, and why. The sheet says plainly that the signed paper does not provide for it.
 */
export const RescindSheet = ({
  what,
  onOpenChange,
}: {
  what: Rescinding | null;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t } = useLanguage();
  const refused = useRefused();
  const asMoney = useMoney();
  const [reason, setReason] = useState("");
  const [sentBack, setSentBack] = useState<Record<string, SentBack>>({});
  useFreshFor(what?.agreementId, () => {
    setReason("");
    setSentBack({});
  });
  const movements = useQuery({
    ...orpc.ventures.movements.list.queryOptions({
      input: { ventureId: what?.ventureId ?? "" },
    }),
    enabled: what !== null,
  });
  const all = movements.data ?? [];
  const backAlready = new Set(
    all.flatMap((one) =>
      one.kind === "refund" && one.refundsId ? [one.refundsId] : []
    )
  );
  const took = all.filter(
    (one) =>
      one.kind === "capital_in" &&
      one.agreementId === what?.agreementId &&
      !backAlready.has(one.id)
  );
  const paidMoney = took.reduce((sum, one) => sum + one.amountMoney, 0);
  const rescinding = useMutation(
    orpc.ventures.agreements.rescind.mutationOptions({
      onError: refused,
      onSuccess: () => {
        setReason("");
        setSentBack({});
        onOpenChange(false);
        toast.success(t("ventures.rescind.done"));
      },
    })
  );
  const eachAnswered = took.every((one) => {
    const back = sentBack[one.id];
    return back && back.movedOn !== "" && back.reference.trim() !== "";
  });
  const ready =
    what !== null &&
    !movements.isPending &&
    reason.trim() !== "" &&
    eachAnswered;
  const say = (movementId: string, said: Partial<SentBack>) =>
    setSentBack((before) => ({
      ...before,
      [movementId]: { ...NOTHING_SENT, ...before[movementId], ...said },
    }));
  return (
    <FormSheet
      description={t("ventures.rescind.hint", {
        name: what?.name ?? "",
        short: asMoney(what?.cattlePartLeftMoney ?? 0),
        paid: asMoney(paidMoney),
      })}
      onOpenChange={onOpenChange}
      onSubmit={() =>
        rescinding.mutate({
          agreementId: what?.agreementId ?? "",
          reason,
          refunds: took.map((one) => ({
            movementId: one.id,
            movedOn: sentBack[one.id]?.movedOn ?? "",
            reference: sentBack[one.id]?.reference ?? "",
          })),
        })
      }
      open={what !== null}
      pending={rescinding.isPending}
      ready={ready}
      submitLabel={t("ventures.rescind.act")}
      title={t("ventures.rescind.title", { name: what?.name ?? "" })}
    >
      <InsetPanel>
        <p className="text-warning text-sm">{t("ventures.rescind.paper")}</p>
      </InsetPanel>
      <FormField id="rescind-reason" label={t("ventures.rescind.reason")}>
        <Textarea
          id="rescind-reason"
          onChange={(event) => setReason(event.target.value)}
          rows={2}
          value={reason}
        />
      </FormField>
      {took.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {t("ventures.nothingToSendBack")}
        </p>
      ) : (
        took.map((one) => (
          <InsetPanel className="flex flex-col gap-3" key={one.id}>
            <p className="text-sm font-medium">
              {`${asMoney(one.amountMoney)} · ${one.reference}`}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                id={`rescind-day-${one.id}`}
                label={t("ventures.refundedOn")}
              >
                <Input
                  id={`rescind-day-${one.id}`}
                  onChange={(event) =>
                    say(one.id, { movedOn: event.target.value })
                  }
                  type="date"
                  value={sentBack[one.id]?.movedOn ?? ""}
                />
              </FormField>
              <FormField
                id={`rescind-reference-${one.id}`}
                label={t("ventures.reference")}
              >
                <Input
                  autoComplete="off"
                  id={`rescind-reference-${one.id}`}
                  onChange={(event) =>
                    say(one.id, { reference: event.target.value })
                  }
                  value={sentBack[one.id]?.reference ?? ""}
                />
              </FormField>
            </div>
          </InsetPanel>
        ))
      )}
    </FormSheet>
  );
};
