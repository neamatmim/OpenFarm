import type { PaymentMethod } from "@OpenFarm/domain";

import type { AccountTyped } from "@/components/payment-method";
import { PaymentMethodField } from "@/components/payment-method";
import { WhoseHandField } from "@/components/whose-hand";

/** How the money changed hands, and whose hand the cash is in. */
export const HowPaid = ({
  id,
  paymentMethod,
  account,
  heldBy,
  onMethod,
  onAccount,
  onHeldBy,
}: {
  /** What its boxes are named after. */
  id: string;
  paymentMethod: PaymentMethod;
  account: AccountTyped;
  heldBy: string;
  onMethod: (method: PaymentMethod) => void;
  onAccount: (account: AccountTyped) => void;
  onHeldBy: (heldBy: string) => void;
}) => (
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
        onChange={onHeldBy}
        value={heldBy}
      />
    ) : null}
  </>
);
