import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { CountOutingSheet } from "@/components/money/count-outing-sheet";
import {
  FormField,
  FormSheet,
  InsetPanel,
  NativeSelect,
  WorkedOut,
} from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useFreshFor } from "@/lib/fresh-for";
import { useMoney } from "@/lib/money";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

/** The Float's sum as the Owner types: what went out, what it bought, what should be back, and how far what she typed
 *  is from it — short positive, as notes that should have come home and did not. */
const floatSumOf = (
  float: { amountMoney: number; boughtMoney: number } | null,
  cashBack: string
) => {
  const went = float?.amountMoney ?? 0;
  const bought = float?.boughtMoney ?? 0;
  const shouldBeBack = went - bought;
  const cash = Number(cashBack);
  const short = shouldBeBack - cash;
  return {
    went,
    bought,
    shouldBeBack,
    cash,
    balances: Math.abs(short) < 0.01,
    short,
  };
};

/** Why a Float does not balance, asked with how far it is out and which way. */
const WhyItDiffers = ({
  short,
  why,
  onChange,
}: {
  short: number;
  why: string;
  onChange: (why: string) => void;
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  return (
    <FormField
      hint={t(short > 0 ? "ventures.floatShort" : "ventures.floatOver", {
        amount: asMoney(Math.abs(short)),
      })}
      id="count-why"
      label={t("ventures.floatWhy")}
    >
      <Input
        autoComplete="off"
        id="count-why"
        maxLength={300}
        onChange={(event) => onChange(event.target.value)}
        value={why}
      />
    </FormField>
  );
};

/** The outings still holding this Venture's Float, each with that Float. */
const stillOutFor = <
  T extends {
    floats?: readonly {
      ventureId: string;
      reconciledAt: Date | null;
      amountMoney: number;
      boughtMoney: number;
    }[];
  },
>(
  trips: readonly T[],
  ventureId: string | undefined
) =>
  trips.flatMap((one) => {
    const its = (one.floats ?? []).find(
      (float) => float.ventureId === ventureId && float.reconciledAt === null
    );
    return its ? [{ ...one, its }] : [];
  });

/** An outing other purses' Floats went on too: counted home once, for all of them (ADR 0038). */
const sharedOuting = (trip: {
  farmFloat?: boolean;
  floats?: readonly unknown[];
}): boolean => (trip.farmFloat ?? false) || (trip.floats ?? []).length > 1;

/** The day and the slip the cash went back into the Venture's account by. */
const DepositFields = ({
  movedOn,
  reference,
  onMovedOn,
  onReference,
}: {
  movedOn: string;
  reference: string;
  onMovedOn: (movedOn: string) => void;
  onReference: (reference: string) => void;
}) => {
  const { t } = useLanguage();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField id="count-moved-on" label={t("ventures.depositedOn")}>
        <Input
          id="count-moved-on"
          onChange={(event) => onMovedOn(event.target.value)}
          type="date"
          value={movedOn}
        />
      </FormField>
      <FormField id="count-reference" label={t("ventures.slip")}>
        <Input
          autoComplete="off"
          id="count-reference"
          onChange={(event) => onReference(event.target.value)}
          value={reference}
        />
      </FormField>
    </div>
  );
};

/** An outing other purses' Floats went on too: counted home once, for all of them, in its own sheet (ADR 0038). */
const SharedOuting = ({ onCount }: { onCount: () => void }) => {
  const { t } = useLanguage();
  return (
    <InsetPanel className="flex flex-col items-start gap-2 text-sm">
      <p>{t("cash.outingShared")}</p>
      <Button onClick={onCount} size="sm" type="button" variant="outline">
        {t("cash.outingCountWhole")}
      </Button>
    </InsetPanel>
  );
};

/** What the Owner types to count one Float home. */
interface Typed {
  cashBack: string;
  movedOn: string;
  reference: string;
  why: string;
}

const NOTHING_TYPED: Typed = {
  cashBack: "",
  movedOn: "",
  reference: "",
  why: "",
};

type FloatSum = ReturnType<typeof floatSumOf>;

/** Ready once the cash is typed, balances or says why not, and cash going back names its day and slip. */
const readyToCount = (typed: Typed, sum: FloatSum): boolean =>
  typed.cashBack.trim() !== "" &&
  (sum.balances || typed.why.trim() !== "") &&
  (sum.cash === 0 || (typed.movedOn !== "" && typed.reference.trim() !== ""));

/** One Float counted on its own: the sum worked out, the cash back, why it differs, and where it was deposited. */
const OwnCount = ({
  chosen,
  sum,
  typed,
  onEdit,
}: {
  chosen: boolean;
  sum: FloatSum;
  typed: Typed;
  onEdit: (typed: Typed) => void;
}) => {
  const { t, language } = useLanguage();
  const typedCash = typed.cashBack.trim() !== "";
  return (
    <>
      {chosen ? (
        <WorkedOut>
          {t("ventures.floatSum", {
            went: formatNumber(sum.went, language),
            bought: formatNumber(sum.bought, language),
            back: formatNumber(sum.shouldBeBack, language),
          })}
        </WorkedOut>
      ) : null}
      <FormField
        hint={t("ventures.cashBackHint")}
        id="count-cash"
        label={t("ventures.cashBack")}
      >
        <Input
          id="count-cash"
          inputMode="numeric"
          onChange={(event) =>
            onEdit({ ...typed, cashBack: event.target.value })
          }
          type="number"
          value={typed.cashBack}
        />
      </FormField>
      {chosen && typedCash && !sum.balances ? (
        <WhyItDiffers
          onChange={(why) => onEdit({ ...typed, why })}
          short={sum.short}
          why={typed.why}
        />
      ) : null}
      {sum.cash === 0 ? null : (
        <DepositFields
          movedOn={typed.movedOn}
          onMovedOn={(movedOn) => onEdit({ ...typed, movedOn })}
          onReference={(reference) => onEdit({ ...typed, reference })}
          reference={typed.reference}
        />
      )}
    </>
  );
};

/**
 * The Float counted when the trip comes home.
 *
 * The sheet works the sum out as the Owner types, because the refusal it would otherwise meet is a
 * number she would have to do the arithmetic to understand: what went out, less the animals and the
 * outing's costs, is what should be in her hand to deposit. One that does not balance says by how much, and is
 * counted home only with why — ৳500 lost on the road, or the Farm's notes added for a dear bull.
 */
export const CountFloatSheet = ({
  venture,
  open,
  onOpenChange,
}: {
  /** Whose Floats these are: the card the Owner opened this from. */
  venture: { id: string } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t, language } = useLanguage();
  const refused = useRefused();
  const asMoney = useMoney();
  const [buyingTripId, setBuyingTripId] = useState("");
  const [typed, setTyped] = useState<Typed>(NOTHING_TYPED);
  // The outing being counted home whole, in its own sheet, where other purses' Floats went on it too.
  const [whole, setWhole] = useState<{ id: string; wentTo: string } | null>(
    null
  );
  useFreshFor(venture?.id, () => {
    setBuyingTripId("");
    setTyped(NOTHING_TYPED);
  });
  // Every outing still holding this Venture's Float, however long ago it went: the latest twenty would
  // lose an old one, and a Float nobody can pick is one the run can never count home.
  const trips = useQuery({
    ...orpc.buyingTrips.list.queryOptions({
      input: { openFloatsOf: venture?.id ?? "" },
    }),
    enabled: venture !== null,
  });
  const counting = useMutation(
    orpc.ventures.floats.reconcile.mutationOptions({
      onError: refused,
      onSuccess: () => {
        setBuyingTripId("");
        setTyped(NOTHING_TYPED);
        onOpenChange(false);
        toast.success(t("ventures.floatCounted"));
      },
    })
  );
  // This Venture's outings, still out. A Float belongs to the Venture that funded it, and counting one
  // Venture's money home from another's card would be a slip nobody could see.
  const stillOut = stillOutFor(trips.data ?? [], venture?.id);
  const chosen = stillOut.find((one) => one.id === buyingTripId);
  const shared = chosen !== undefined && sharedOuting(chosen);
  const sum = floatSumOf(chosen?.its ?? null, typed.cashBack);
  return (
    <>
      <FormSheet
        description={t("ventures.countFloatHint")}
        onOpenChange={onOpenChange}
        onSubmit={() =>
          counting.mutate({
            buyingTripId,
            ventureId: venture?.id,
            cashBackMoney: sum.cash,
            movedOn: typed.movedOn || undefined,
            reference: typed.reference || undefined,
            ...(sum.balances ? {} : { differenceReason: typed.why.trim() }),
          })
        }
        open={open}
        pending={counting.isPending}
        ready={buyingTripId !== "" && !shared && readyToCount(typed, sum)}
        submitLabel={t("ventures.countFloat")}
        title={t("ventures.countFloat")}
      >
        <FormField id="count-trip" label={t("ventures.floatTrip")}>
          <NativeSelect
            id="count-trip"
            onChange={(event) => setBuyingTripId(event.target.value)}
            value={buyingTripId}
          >
            <option value="">—</option>
            {stillOut.map((one) => (
              <option key={one.id} value={one.id}>
                {`${one.wentTo} · ${formatDate(one.wentOn, language, "date")} · ${asMoney(
                  one.its.amountMoney
                )}`}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        {chosen && shared ? (
          <SharedOuting onCount={() => setWhole(chosen)} />
        ) : null}
        {shared ? null : (
          <OwnCount
            chosen={chosen !== undefined}
            onEdit={setTyped}
            sum={sum}
            typed={typed}
          />
        )}
      </FormSheet>
      {whole ? (
        <CountOutingSheet
          onOpenChange={(stays) => {
            if (!stays) {
              setWhole(null);
            }
          }}
          open
          trip={whole}
        />
      ) : null}
    </>
  );
};
