import type { PaymentMethod } from "@OpenFarm/domain";

import type { AccountTyped } from "@/components/payment-method";
import { PaymentMethodField } from "@/components/payment-method";
import { WhoseHandField } from "@/components/whose-hand";
import { useLanguage } from "@/i18n/language-provider";

/** How the money changed hands, and whose hand the cash is in. */
export const HowPaid = ({
  id,
  paymentMethod,
  account,
  heldBy,
  onMethod,
  onAccount,
  onHeldBy,
  direction = "in",
}: {
  /** What its boxes are named after. */
  id: string;
  paymentMethod: PaymentMethod;
  account: AccountTyped;
  heldBy: string;
  onMethod: (method: PaymentMethod) => void;
  onAccount: (account: AccountTyped) => void;
  onHeldBy: (heldBy: string) => void;
  /** Whether the cash went into the hand or out of it. */
  direction?: "in" | "out";
}) => {
  const { t } = useLanguage();
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <PaymentMethodField
          account={{ typed: account, onChange: onAccount }}
          id={`${id}-paid-by`}
          onChange={onMethod}
          row
          value={paymentMethod}
        />
      </div>
      {paymentMethod === "cash" ? (
        <WhoseHandField
          id={`${id}-whose-hand`}
          label={
            direction === "out" ? t("cash.whoseHandPaid") : t("cash.whoseHand")
          }
          onChange={onHeldBy}
          value={heldBy}
        />
      ) : null}
    </>
  );
};
