import { farmDayOf, startOfFarmDay } from "@OpenFarm/domain";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { FormField, FormSheet } from "@/components/page-kit";
import type { AccountTyped } from "@/components/payment-method";
import {
  accountSent,
  NO_ACCOUNT,
  PaymentMethodField,
} from "@/components/payment-method";
import { WhoseHandField } from "@/components/whose-hand";
import { useLanguage } from "@/i18n/language-provider";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

import type { IntakeFields } from "./intake-fields";
import { orNothing } from "./intake-fields";

interface Outing {
  wentTo: string;
  brokerMoney: string;
  transportMoney: string;
  keepMoney: string;
  laborMoney: string;
}

const NOTHING_YET: Outing = {
  wentTo: "",
  brokerMoney: "",
  transportMoney: "",
  keepMoney: "",
  laborMoney: "",
};

/**
 * The outing written up once, when the first of its animals is: where the lorry went and what the day cost
 * beyond the beasts themselves. Recorded from the intake form because this is where the Manager stands when he
 * comes home, but in a sheet of its own and only when asked for — most arrivals come on an outing already written
 * up, or on none. Once recorded, the arrival being written up is put on it.
 */
export const BuyingTripSheet = ({
  open,
  onOpenChange,
  onRecorded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The arrival being written up, to put on the outing; nothing where the outing is written up on its own. */
  onRecorded?: (tripId: string) => void;
}) => {
  const { t } = useLanguage();
  const refused = useRefused();
  const [outing, setOuting] = useState<Outing>(NOTHING_YET);
  const [paymentMethod, setPaymentMethod] =
    useState<IntakeFields["paymentMethod"]>("cash");
  const [account, setAccount] = useState<AccountTyped>(NO_ACCOUNT);
  // Whose hand paid in cash, where the Owner names another's.
  const [heldBy, setHeldBy] = useState("");
  const today = farmDayOf(new Date());
  // The day the lorry went, written up the next morning as often as not. Today is sent as nothing, which the server
  // reads as now; an earlier day as its first moment, so every beast that came home on it came after it went.
  const [wentOnDay, setWentOnDay] = useState(today);
  const regulars = useQuery({
    ...orpc.intakes.regulars.queryOptions(),
    enabled: open,
  });
  const record = useMutation(
    orpc.buyingTrips.record.mutationOptions({
      onError: refused,
      onSuccess: (made) => {
        setOuting(NOTHING_YET);
        setWentOnDay(today);
        onOpenChange(false);
        // The arrival being written up came home on it; the ones after pick it from the list.
        onRecorded?.(made.id);
        toast.success(t(onRecorded ? "intake.tripRecorded" : "trips.recorded"));
      },
    })
  );
  return (
    <FormSheet
      description={t("intake.groupTripHint")}
      onOpenChange={onOpenChange}
      onSubmit={() =>
        record.mutate({
          wentTo: outing.wentTo,
          ...(wentOnDay === today ? {} : { wentOn: startOfFarmDay(wentOnDay) }),
          brokerMoney: orNothing(outing.brokerMoney),
          transportMoney: orNothing(outing.transportMoney),
          keepMoney: orNothing(outing.keepMoney),
          laborMoney: orNothing(outing.laborMoney),
          paymentMethod,
          ...accountSent(paymentMethod, account),
          ...(paymentMethod === "cash" && heldBy ? { heldBy } : {}),
        })
      }
      open={open}
      pending={record.isPending}
      ready={outing.wentTo.trim() !== ""}
      submitLabel={t("intake.recordTrip")}
      title={t("intake.groupTrip")}
    >
      <FormField
        id="trip-livestock-market"
        label={t("intake.tripLivestockMarket")}
      >
        <Input
          autoComplete="off"
          id="trip-livestock-market"
          list="trip-livestock-markets"
          onChange={(event) =>
            setOuting({ ...outing, wentTo: event.target.value })
          }
          required
          value={outing.wentTo}
        />
        {/* The livestock markets the farm goes to most, first: most of its animals come from a few (the Owner,
            2026-12-01), and one written the same way every time is one the comparison can count. */}
        <datalist id="trip-livestock-markets">
          {(regulars.data?.livestockMarkets ?? []).map((one) => (
            <option key={one.name} value={one.name}>
              {one.name}
            </option>
          ))}
        </datalist>
      </FormField>
      <FormField id="trip-went-on" label={t("selling.wentOn")}>
        <Input
          id="trip-went-on"
          max={today}
          onChange={(event) => setWentOnDay(event.target.value || today)}
          required
          type="date"
          value={wentOnDay}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        {(
          [
            ["trip-broker", "intake.tripBroker", "brokerMoney"],
            ["trip-transport", "intake.tripTransport", "transportMoney"],
            ["trip-keep", "intake.tripKeep", "keepMoney"],
            ["trip-labor", "trips.labor", "laborMoney"],
          ] as const
        ).map(([id, label, key]) => (
          <FormField id={id} key={id} label={t(label)}>
            <Input
              autoComplete="off"
              id={id}
              inputMode="numeric"
              onChange={(event) =>
                setOuting({ ...outing, [key]: event.target.value })
              }
              type="number"
              value={outing[key]}
            />
          </FormField>
        ))}
      </div>
      <PaymentMethodField
        account={{ typed: account, onChange: setAccount }}
        id="trip-payment"
        onChange={setPaymentMethod}
        value={paymentMethod}
      />
      {paymentMethod === "cash" ? (
        <WhoseHandField
          id="trip-whose-hand"
          label={t("cash.whoseHandPaid")}
          onChange={setHeldBy}
          value={heldBy}
        />
      ) : null}
    </FormSheet>
  );
};
