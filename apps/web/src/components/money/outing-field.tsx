import { formatDate } from "@OpenFarm/i18n";
import { useQuery } from "@tanstack/react-query";

import { FormField, NativeSelect } from "@/components/page-kit";
import { FloatEstimate } from "@/components/trips/float-estimate";
import { useLanguage } from "@/i18n/language-provider";
import { orpc } from "@/utils/orpc";

/**
 * Whether cash put in somebody's hand is the Farm's Float for an outing: any not counted home yet, Ventures' Floats on
 * it or not (ADR 0038) — and, for the one chosen, how much to send, worked out from the farm's recent buys at its
 * livestock market. Nothing where no outing is out.
 */
export const OutingField = ({
  id,
  tripId,
  onTrip,
  onAmount,
}: {
  id: string;
  tripId: string;
  onTrip: (tripId: string) => void;
  /** The sum the estimate worked out, where the reader takes it. */
  onAmount: (amountMoney: string) => void;
}) => {
  const { t, language } = useLanguage();
  const trips = useQuery(orpc.buyingTrips.list.queryOptions());
  const farmsTrips = (trips.data ?? []).filter(
    (one) => !(one.countedHome ?? false)
  );
  return (
    <>
      {farmsTrips.length === 0 ? null : (
        <FormField
          hint={t("cash.forTripHint")}
          id={id}
          label={t("cash.forTrip")}
        >
          <NativeSelect
            id={id}
            onChange={(event) => onTrip(event.target.value)}
            value={tripId}
          >
            <option value="">{t("cash.noTrip")}</option>
            {farmsTrips.map((one) => (
              <option key={one.id} value={one.id}>
                {`${one.wentTo} · ${formatDate(new Date(one.wentOn), language, "date")}`}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      )}
      {tripId ? (
        <FloatEstimate
          onUse={(amountMoney) => onAmount(String(amountMoney))}
          tripId={tripId}
        />
      ) : null}
    </>
  );
};
