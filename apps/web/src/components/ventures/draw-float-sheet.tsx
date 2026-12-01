import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";

import { BuyingTripSheet } from "@/components/intake/buying-trip";
import {
  FormField,
  FormSheet,
  NativeSelect,
  WorkedOut,
} from "@/components/page-kit";
import { FloatEstimate } from "@/components/trips/float-estimate";
import { WhoseHandField } from "@/components/whose-hand";
import { useLanguage } from "@/i18n/language-provider";
import { useFreshFor } from "@/lib/fresh-for";
import { useMoney } from "@/lib/money";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

interface Drawing {
  buyingTripId: string;
  amountMoney: string;
  movedOn: string;
  reference: string;
  /** Who carries its notes: another Owner or Manager, or empty for the Owner's own hand. */
  carriedBy: string;
}

const NOTHING_YET: Drawing = {
  buyingTripId: "",
  amountMoney: "",
  movedOn: "",
  reference: "",
  carriedBy: "",
};

/** An outing this Venture's Float may go on, or more be sent on: none of its Floats counted home. The Farm's Float and
 *  other Ventures' may be on it too, and it may already be bringing their animals home: one lorry goes for every purse
 *  that buys on it (ADR 0038). */
const mayBeFunded = (one: { countedHome?: boolean }) =>
  !(one.countedHome ?? false);

/** This Venture's own Float on an outing, where it has sent one: then the sheet sends more on it (ADR 0039). */
const itsFloatOn = <
  F extends { ventureId: string; amountMoney: number; boughtMoney: number },
>(
  trip: { floats?: readonly F[] } | undefined,
  ventureId: string | undefined
): F | undefined =>
  (trip?.floats ?? []).find((float) => float.ventureId === ventureId);

/** What this Venture's Float on the outing has been given and bought so far, when more is being sent on it. */
const FloatSoFar = ({
  float,
}: {
  float: { amountMoney: number; boughtMoney: number };
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  return (
    <WorkedOut>
      {t("ventures.floatSoFar", {
        given: asMoney(float.amountMoney),
        bought: asMoney(float.boughtMoney),
        left: asMoney(float.amountMoney - float.boughtMoney),
      })}
    </WorkedOut>
  );
};

/**
 * The Buying Float: what the Manager takes to the livestock market, drawn from one Venture for one outing.
 *
 * The sheet says what the Cattle Budget is holding, because that is the figure the Owner is spending
 * against — the rest of the account is what keeps the animals she is about to buy.
 */
export const DrawFloatSheet = ({
  venture,
  open,
  onOpenChange,
}: {
  venture: { cattleBudgetHeldMoney: number; id: string } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t, language } = useLanguage();
  const refused = useRefused();
  const [drawing, setDrawing] = useState<Drawing>(NOTHING_YET);
  useFreshFor(venture?.id, () => setDrawing(NOTHING_YET));
  const trips = useQuery(orpc.buyingTrips.list.queryOptions());
  const me = useQuery(orpc.people.me.queryOptions());
  const [writingTrip, setWritingTrip] = useState(false);
  const sendingMore = useMutation(
    orpc.ventures.floats.more.mutationOptions({
      onError: refused,
      onSuccess: () => {
        setDrawing(NOTHING_YET);
        onOpenChange(false);
        toast.success(t("ventures.floatMoreSent"));
      },
    })
  );
  const drawingIt = useMutation(
    orpc.ventures.floats.draw.mutationOptions({
      onError: refused,
      onSuccess: () => {
        setDrawing(NOTHING_YET);
        onOpenChange(false);
        // The outing this Float was drawn against is no longer one that needs funding, and this sheet's
        // own list is the Trips. Without this it goes on offering the outing until something else asks
        // for them again, and the farm is refused for drawing a Float it has already drawn.
        toast.success(t("ventures.floatDrawn"));
      },
    })
  );
  const amount = Number(drawing.amountMoney);
  const chosen = (trips.data ?? []).find(
    (one) => one.id === drawing.buyingTripId
  );
  // Already given one of this Venture's on the outing: what is sent now is more on it.
  const already = itsFloatOn(chosen, venture?.id);
  const held = venture?.cattleBudgetHeldMoney ?? 0;
  const ready =
    venture !== null &&
    drawing.buyingTripId !== "" &&
    amount <= held &&
    amount > 0 &&
    drawing.movedOn !== "" &&
    drawing.reference.trim() !== "";
  return (
    <>
      {/* The outing is written up in a sheet of its own, with this one stepped aside until it is done: two sheets on one
          edge of the screen show through each other. What was typed here waits, and the new outing comes back chosen. */}
      <BuyingTripSheet
        onOpenChange={setWritingTrip}
        onRecorded={async (tripId) => {
          await trips.refetch();
          setDrawing((was) => ({ ...was, buyingTripId: tripId }));
        }}
        open={open && writingTrip}
      />
      <FormSheet
        description={t("ventures.floatHint", {
          cattle: formatNumber(held, language),
        })}
        onOpenChange={onOpenChange}
        onSubmit={() =>
          (already ? sendingMore : drawingIt).mutate({
            ventureId: venture?.id ?? "",
            buyingTripId: drawing.buyingTripId,
            amountMoney: amount,
            movedOn: drawing.movedOn,
            paymentMethod: "bank",
            reference: drawing.reference,
            // Whose hand its notes are in until it is counted home: the one named, else the Owner's own — or, sent on
            // a Float already out, the hand already carrying it.
            carriedBy: drawing.carriedBy || (already ? undefined : me.data?.id),
          })
        }
        open={open && !writingTrip}
        pending={drawingIt.isPending || sendingMore.isPending}
        ready={ready}
        submitLabel={t(already ? "ventures.floatMore" : "ventures.drawFloat")}
        title={t("ventures.drawFloat")}
      >
        <FormField
          hint={t("ventures.floatTripHint")}
          id="float-trip"
          label={t("ventures.floatTrip")}
        >
          <div className="flex gap-2">
            <NativeSelect
              className="min-w-0 flex-1"
              id="float-trip"
              onChange={(event) =>
                setDrawing({ ...drawing, buyingTripId: event.target.value })
              }
              value={drawing.buyingTripId}
            >
              <option value="">—</option>
              {(trips.data ?? []).filter(mayBeFunded).map((one) => (
                <option key={one.id} value={one.id}>
                  {`${one.wentTo} · ${formatDate(one.wentOn, language, "date")}`}
                  {itsFloatOn(one, venture?.id)
                    ? ` · ${t("ventures.floatAlreadyOn")}`
                    : ""}
                </option>
              ))}
            </NativeSelect>
            <Button
              className="h-11 shrink-0 md:h-9"
              onClick={() => setWritingTrip(true)}
              type="button"
              variant="outline"
            >
              <Plus aria-hidden data-icon="inline-start" />
              {t("intake.newTrip")}
            </Button>
          </div>
        </FormField>
        {already ? <FloatSoFar float={already} /> : null}
        <WhoseHandField
          id="float-carried-by"
          label={t("ventures.carriedBy")}
          onChange={(carriedBy) => setDrawing({ ...drawing, carriedBy })}
          value={drawing.carriedBy}
        />
        <FloatEstimate
          mostMoney={held}
          onUse={(amountMoney) =>
            setDrawing({ ...drawing, amountMoney: String(amountMoney) })
          }
          tripId={drawing.buyingTripId}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            hint={t("ventures.floatMost", {
              cattle: formatNumber(held, language),
            })}
            id="float-amount"
            label={t("ventures.amount")}
          >
            <Input
              id="float-amount"
              inputMode="numeric"
              max={held}
              onChange={(event) =>
                setDrawing({ ...drawing, amountMoney: event.target.value })
              }
              type="number"
              value={drawing.amountMoney}
            />
          </FormField>
          <FormField id="float-moved-on" label={t("ventures.movedOn")}>
            <Input
              id="float-moved-on"
              onChange={(event) =>
                setDrawing({ ...drawing, movedOn: event.target.value })
              }
              type="date"
              value={drawing.movedOn}
            />
          </FormField>
        </div>
        <FormField
          hint={t("ventures.referenceHint")}
          id="float-reference"
          label={t("ventures.reference")}
        >
          <Input
            autoComplete="off"
            id="float-reference"
            onChange={(event) =>
              setDrawing({ ...drawing, reference: event.target.value })
            }
            value={drawing.reference}
          />
        </FormField>
      </FormSheet>
    </>
  );
};
