import { paidAtTheGate, roundMoney } from "@OpenFarm/domain";
import { formatNumber } from "@OpenFarm/i18n";
import { useMutation, useQuery } from "@tanstack/react-query";

import {
  CorrectionAnswer,
  CorrectionChoice,
  CorrectionDialog,
  useCorrecting,
} from "@/components/correction-dialog";
import { useLanguage } from "@/i18n/language-provider";
import {
  amount,
  counterparty,
  day,
  figure,
  moment,
  voiding,
} from "@/lib/correcting";
import { orpc } from "@/utils/orpc";

/** The Sale a correction is of, as its screen has it. */
interface Sold {
  id: string;
  priceMoney: number;
  buyerName: string;
  // Left out of an answer cached before Receivable was written down: paid in full, as every such Sale was.
  receivableMoney?: number;
  // What he had paid ahead on her; left out of an answer cached before the correction told the two apart.
  earnestMoney?: number;
  promisedBy?: string | null;
  // Left out of an answer cached before a broker was written on a Sale: none was.
  brokerMoney?: number;
  // Left out of an answer cached before the hands hired were written on a Sale: none were.
  laborMoney?: number;
  /** What she weighed on the day, which her Shrink and her price a kilo are read from. */
  weightKg: number;
  /** When she left; left out of an answer cached before a Sale's day could be put right. */
  soldAt?: Date | string;
}

/** What a Sale's correction starts from: the Sale as it was written, and voiding it only for the Owner. */
const answersOf = (sale: Sold, mayVoid: boolean) => ({
  ...(sale.soldAt ? { soldAt: moment(sale.soldAt) } : {}),
  ...(mayVoid ? { voided: voiding() } : {}),
  priceMoney: amount(sale.priceMoney),
  buyer: counterparty(sale.buyerName),
  paidNowMoney: figure(
    roundMoney(
      paidAtTheGate(sale.priceMoney, sale.receivableMoney ?? 0) -
        (sale.earnestMoney ?? 0)
    )
  ),
  promisedBy: day(sale.promisedBy ?? null),
  brokerMoney: figure(sale.brokerMoney ?? 0),
  laborMoney: figure(sale.laborMoney ?? 0),
  weightKg: amount(Number(sale.weightKg)),
});

/**
 * A Sale put right: what she fetched, who took her, what he paid there and then, the day he promised to pay the
 * rest by, and what the broker and the hands hired took.
 *
 * One component, used from the sale screen and from her own page — the same Sale, and a person correcting it from
 * either place is correcting the one record, and whichever screen it is on is read again once the farm takes it.
 */
export const SaleCorrection = ({ sale }: { sale: Sold }) => {
  const { t, language } = useLanguage();
  // The Owner's alone: a Sale written against the wrong animal is voided, and she comes back as she was.
  const me = useQuery(orpc.people.me.queryOptions());
  const mayVoid = me.data?.roles.includes("owner") ?? false;
  const earnestMoney = sale.earnestMoney ?? 0;
  const correcting = useCorrecting(answersOf(sale, mayVoid));
  const correct = useMutation(orpc.sales.correct.mutationOptions({}));
  return (
    <CorrectionDialog
      onOpen={correcting.handleOpen}
      onSave={async (reason) => {
        await correct.mutateAsync({
          id: sale.id,
          reason,
          changes: correcting.changes(),
        });
      }}
      ready={correcting.changed}
      title={t("correct.sale")}
    >
      <CorrectionAnswer
        inputMode="numeric"
        label={t("sale.price")}
        onChange={(value) => correcting.set("priceMoney", value)}
        type="number"
        value={correcting.typed.priceMoney ?? ""}
      />
      <CorrectionAnswer
        inputMode="decimal"
        label={t("sale.weight")}
        onChange={(value) => correcting.set("weightKg", value)}
        type="number"
        value={correcting.typed.weightKg ?? ""}
      />
      <CorrectionAnswer
        label={t("correct.buyer")}
        onChange={(value) => correcting.set("buyer", value)}
        value={correcting.typed.buyer ?? ""}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <CorrectionAnswer
          inputMode="numeric"
          hint={
            earnestMoney > 0
              ? t("sale.earnestBeside", {
                  amount: formatNumber(earnestMoney, language),
                })
              : undefined
          }
          label={t("receivable.paidNow")}
          onChange={(value) => correcting.set("paidNowMoney", value)}
          type="number"
          value={correcting.typed.paidNowMoney ?? ""}
        />
        <CorrectionAnswer
          label={t("receivable.promisedBy")}
          onChange={(value) => correcting.set("promisedBy", value)}
          type="date"
          value={correcting.typed.promisedBy ?? ""}
        />
      </div>
      <CorrectionAnswer
        inputMode="numeric"
        label={t("sale.broker")}
        onChange={(value) => correcting.set("brokerMoney", value)}
        type="number"
        value={correcting.typed.brokerMoney ?? ""}
      />
      <CorrectionAnswer
        inputMode="numeric"
        label={t("sale.labor")}
        onChange={(value) => correcting.set("laborMoney", value)}
        type="number"
        value={correcting.typed.laborMoney ?? ""}
      />
      {sale.soldAt ? (
        <CorrectionAnswer
          label={t("correct.soldAt")}
          onChange={(value) => correcting.set("soldAt", value)}
          type="datetime-local"
          value={correcting.typed.soldAt ?? ""}
        />
      ) : null}
      {mayVoid ? (
        <CorrectionChoice
          label={t("correct.void")}
          onChange={(value) => correcting.set("voided", value)}
          options={[{ value: "void", label: t("correct.voidSale") }]}
          unchosen={t("correct.keep")}
          value={correcting.typed.voided ?? ""}
        />
      ) : null}
    </CorrectionDialog>
  );
};
