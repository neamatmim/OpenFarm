import { useMutation } from "@tanstack/react-query";

import {
  CorrectionAnswer,
  CorrectionChoice,
  CorrectionDialog,
  useCorrecting,
} from "@/components/correction-dialog";
import { useLanguage } from "@/i18n/language-provider";
import { amount, day, voiding, words } from "@/lib/correcting";
import { orpc } from "@/utils/orpc";

/**
 * A movement of a Venture's money put right: what it says, not whether it happened.
 *
 * The Venture is asked again afterwards because almost everything it shows is read from its movements —
 * what the account holds, what each budget holds, what it owes the Owner.
 */
export const CorrectMovement = ({
  movement,
  iconOnly = false,
}: {
  /** In the money table: the pencil alone (`CorrectionDialog`). */
  iconOnly?: boolean;
  movement: {
    id: string;
    amountMoney: number;
    movedOn: string;
    reference: string;
    /** A capital payment, which alone may be voided: one written twice. */
    kind?: string;
  };
}) => {
  const { t } = useLanguage();
  const correcting = useCorrecting({
    amountMoney: amount(movement.amountMoney),
    movedOn: day(movement.movedOn),
    reference: words(movement.reference),
    voided: voiding(),
  });
  const correct = useMutation(
    orpc.ventures.movements.correct.mutationOptions({})
  );
  return (
    <CorrectionDialog
      description={t("ventures.correctMovementHint")}
      onOpen={correcting.handleOpen}
      onSave={async (reason) => {
        await correct.mutateAsync({
          id: movement.id,
          changes: correcting.changes(),
          reason,
        });
      }}
      ready={correcting.changed}
      iconOnly={iconOnly}
      title={t("ventures.correctMovement")}
      trigger={t("ventures.correctMovement")}
    >
      <CorrectionAnswer
        inputMode="numeric"
        label={t("ventures.amount")}
        onChange={(value) => correcting.set("amountMoney", value)}
        type="number"
        value={correcting.typed.amountMoney ?? ""}
      />
      <CorrectionAnswer
        label={t("ventures.movedOn")}
        onChange={(value) => correcting.set("movedOn", value)}
        type="date"
        value={correcting.typed.movedOn ?? ""}
      />
      <CorrectionAnswer
        label={t("ventures.reference")}
        onChange={(value) => correcting.set("reference", value)}
        value={correcting.typed.reference ?? ""}
      />
      {movement.kind === "capital_in" ? (
        <CorrectionChoice
          label={t("correct.voidWhy")}
          onChange={(value) => correcting.set("voided", value)}
          options={[{ value: "void", label: t("correct.voidCapital") }]}
          unchosen={t("correct.keep")}
          value={correcting.typed.voided ?? ""}
        />
      ) : null}
    </CorrectionDialog>
  );
};

/**
 * An Internal Sale put right — the rate the Owner typed, the day she changed hands, the reference — through the sale
 * itself, so both purses and the Farm's books move together. The Owner's, until a Settlement on either side is approved.
 */
export const CorrectInternalSale = ({
  sale,
  reference,
}: {
  sale: { id: string; rateMoneyPerKg: number; soldOn: string };
  reference: string;
}) => {
  const { t } = useLanguage();
  const correcting = useCorrecting({
    rateMoneyPerKg: amount(sale.rateMoneyPerKg),
    soldOn: day(sale.soldOn),
    reference: words(reference),
  });
  const correct = useMutation(
    orpc.ventures.correctInternalSale.mutationOptions({})
  );
  return (
    <CorrectionDialog
      description={t("ventures.correctInternalSaleHint")}
      onOpen={correcting.handleOpen}
      onSave={async (reason) => {
        await correct.mutateAsync({
          id: sale.id,
          changes: correcting.changes(),
          reason,
        });
      }}
      ready={correcting.changed}
      title={t("ventures.correctInternalSale")}
      trigger={t("ventures.correctMovement")}
    >
      <CorrectionAnswer
        inputMode="decimal"
        label={t("ventures.ratePerKg")}
        onChange={(value) => correcting.set("rateMoneyPerKg", value)}
        type="number"
        value={correcting.typed.rateMoneyPerKg ?? ""}
      />
      <CorrectionAnswer
        label={t("ventures.soldOnDay")}
        onChange={(value) => correcting.set("soldOn", value)}
        type="date"
        value={correcting.typed.soldOn ?? ""}
      />
      <CorrectionAnswer
        label={t("ventures.reference")}
        onChange={(value) => correcting.set("reference", value)}
        value={correcting.typed.reference ?? ""}
      />
    </CorrectionDialog>
  );
};
