import { farmDayOf } from "@OpenFarm/domain";
import type { Language, MessageKey } from "@OpenFarm/i18n";
import { formatNumber } from "@OpenFarm/i18n";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Fragment, useState } from "react";

import { Notice } from "@/components/page";
import { FormField, FormSheet } from "@/components/page-kit";
import { FarmAccountField } from "@/components/payment-method";
import { useLanguage } from "@/i18n/language-provider";
import { useFreshFor } from "@/lib/fresh-for";
import { useMoney } from "@/lib/money";
import { lastMonth, saidMonth } from "@/lib/months";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

/** What a line is called in the reader's own language. */
const nameOf = (
  line: { nameBn: string; nameEn: string | null },
  language: Language
) => (language === "en" ? (line.nameEn ?? line.nameBn) : line.nameBn);

const Line = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <div className="flex justify-between gap-2">
    <span className="text-muted-foreground">{label}</span>
    <span className="tabular-nums">{children}</span>
  </div>
);

/** What a total was made of, each thing under the total it belongs to. */
interface Named {
  id: string;
  amount: number;
  nameBn: string;
  nameEn: string | null;
}

const MadeOf = ({
  lines,
  language,
}: {
  lines: readonly Named[];
  language: Language;
}) => {
  const asMoney = useMoney();
  return (
    <>
      {lines.map((one) => (
        <Line key={one.id} label={`· ${nameOf(one, language)}`}>
          {asMoney(one.amount)}
        </Line>
      ))}
    </>
  );
};

/** A month nobody has asked about yet: every figure nothing, every list empty. */
const NOTHING_YET = {
  feedMoney: 0,
  medicineMoney: 0,
  vetMoney: 0,
  herdMoney: 0,
  tripsMoney: 0,
  totalMoney: 0,
  ownMoney: 0,
  usedMoney: 0,
  madeOf: {
    feed: [] as readonly Named[],
    medicine: [] as readonly Named[],
    herd: [] as readonly Named[],
    trips: [] as readonly Named[],
  },
};

/** The month's figure and its parts, each total with the things that made it under it. */
const WhatItIsMadeOf = ({
  consumed,
  language,
}: {
  consumed:
    | {
        feedMoney: number;
        medicineMoney: number;
        vetMoney: number;
        herdMoney: number;
        tripsMoney: number;
        totalMoney: number;
        /** The month's own figure, and what it carries of earlier months already repaid. Missing from an answer
         *  cached before they were said. */
        ownMoney?: number;
        /** What of it the Farm already holds ahead (ADR 0040). Missing from an answer cached before it could. */
        usedMoney?: number;
        carried?: readonly { month: string; amount: number }[];
        madeOf: {
          feed: readonly Named[];
          medicine: readonly Named[];
          herd: readonly Named[];
          trips: readonly Named[];
        };
      }
    | undefined;
  language: Language;
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  // Defaulted once rather than at every figure: the month is either answered or it is not, and ten
  // separate fallbacks only made the same statement ten times.
  const said = consumed ?? NOTHING_YET;
  // Earlier months already repaid that have moved since, more or less: a cost that landed late, or one put right.
  const carried = consumed?.carried ?? [];
  const used = said.usedMoney ?? 0;
  // One head and the things that made it, five times over. The Vet's fee names nobody — a visit is
  // charged to the animals it named, and the visit is the thing.
  const heads: {
    label: MessageKey;
    amount: number;
    lines: readonly Named[];
  }[] = [
    { label: "ventures.feed", amount: said.feedMoney, lines: said.madeOf.feed },
    {
      label: "ventures.medicine",
      amount: said.medicineMoney,
      lines: said.madeOf.medicine,
    },
    { label: "ventures.vet", amount: said.vetMoney, lines: [] },
    {
      label: "ventures.herdCosts",
      amount: said.herdMoney,
      lines: said.madeOf.herd,
    },
    {
      label: "ventures.sellingTrips",
      amount: said.tripsMoney,
      lines: said.madeOf.trips,
    },
  ];
  return (
    <div className="bg-muted flex flex-col gap-1 rounded-md px-3 py-2 text-sm">
      {heads.map((head) => (
        <Fragment key={head.label}>
          <Line label={t(head.label)}>{asMoney(head.amount)}</Line>
          <MadeOf language={language} lines={head.lines} />
        </Fragment>
      ))}
      <div className="mt-1 border-t pt-1 font-medium">
        <Line label={t("ventures.thatMonth")}>
          {asMoney(said.ownMoney ?? said.totalMoney)}
        </Line>
      </div>
      {carried.length === 0 ? null : (
        <>
          <Line label={t("ventures.carriedFromBefore")}>{null}</Line>
          {carried.map((line) => (
            <Line
              key={line.month}
              label={`· ${saidMonth(line.month, language)}`}
            >
              {line.amount < 0
                ? `− ${asMoney(-line.amount)}`
                : asMoney(line.amount)}
            </Line>
          ))}
        </>
      )}
      {used === 0 ? null : (
        <Line label={t("ventures.prepay.takenFirst")}>
          {`− ${asMoney(used)}`}
        </Line>
      )}
      {carried.length === 0 && used === 0 ? null : (
        <div className="mt-1 border-t pt-1 font-medium">
          <Line label={t("ventures.toBeSent")}>
            {asMoney(said.totalMoney - used)}
          </Line>
        </div>
      )}
    </div>
  );
};

/** What holds the month: kilos nothing can price and doses nothing can cost, worded where they are said. */
const PriceMissing = ({
  unpricedKg,
  uncostedDoses,
}: {
  unpricedKg: number;
  uncostedDoses: number;
}) => {
  const { t, language } = useLanguage();
  if (unpricedKg === 0 && uncostedDoses === 0) {
    return null;
  }
  return (
    <Notice title={t("refusal.aPriceIsMissing")} tone="warning">
      {[
        unpricedKg === 0
          ? null
          : t("ventures.unpricedKg", {
              kg: formatNumber(unpricedKg, language),
            }),
        uncostedDoses === 0
          ? null
          : t("ventures.uncostedDoses", {
              doses: formatNumber(uncostedDoses, language),
            }),
      ]
        .filter((one) => one !== null)
        .join(" · ")}
    </Notice>
  );
};

/** The transfer that carries it, as it is typed: its day, what the bank numbered it, and the Farm's account it came into. */
const NOTHING_TYPED = { movedOn: "", reference: "", farmAccountId: "" };
type Typed = typeof NOTHING_TYPED;

const TheTransfer = ({
  typed,
  onTyped,
}: {
  typed: Typed;
  onTyped: (typed: Typed) => void;
}) => {
  const { t } = useLanguage();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField id="reimburse-moved-on" label={t("ventures.movedOn")}>
        <Input
          id="reimburse-moved-on"
          onChange={(event) =>
            onTyped({ ...typed, movedOn: event.target.value })
          }
          type="date"
          value={typed.movedOn}
        />
      </FormField>
      <FarmAccountField
        id="reimburse-reference-account"
        kind="bank"
        onChange={(farmAccountId) => onTyped({ ...typed, farmAccountId })}
        value={typed.farmAccountId}
      />
      <FormField id="reimburse-reference" label={t("ventures.reference")}>
        <Input
          autoComplete="off"
          id="reimburse-reference"
          onChange={(event) =>
            onTyped({ ...typed, reference: event.target.value })
          }
          value={typed.reference}
        />
      </FormField>
    </div>
  );
};

/** What the farm is sent of the transfer: what was typed, or today and nothing else where nothing was sent. */
const transferSaid = (typed: Typed, nothingToSend: boolean) =>
  nothingToSend
    ? { movedOn: farmDayOf(new Date()) }
    : {
        movedOn: typed.movedOn,
        reference: typed.reference,
        ...(typed.farmAccountId ? { farmAccountId: typed.farmAccountId } : {}),
      };

/** What a month comes to for the sheet: its total, what of it there is to send, and what holds it. Nothing while it is read. */
const monthSaid = (
  month:
    | {
        totalMoney: number;
        /** Missing from an answer cached before the Farm could hold any ahead. */
        usedMoney?: number;
        /** Missing from an answer cached before they were said. */
        unpricedKg?: number;
        uncostedDoses?: number;
        /** What the Venture has left to keep its animals with. Missing from an answer cached before it was said. */
        keepLeftMoney?: number;
      }
    | undefined
) => {
  const totalMoney = month?.totalMoney ?? 0;
  const sentMoney = totalMoney - (month?.usedMoney ?? 0);
  const keepLeftMoney = month?.keepLeftMoney;
  // Named, not written inline: the check for untranslated words reads a greater-than as a tag's end.
  const comesToSomething = totalMoney > 0;
  return {
    totalMoney,
    sentMoney,
    // Met whole by what the Farm already holds ahead: no transfer, so no day, account or reference to write.
    nothingToSend: comesToSomething && sentMoney === 0,
    // Feed nothing can price or a dose nothing can cost holds the month: repaid now, they would be repaid at nothing.
    unpricedKg: month?.unpricedKg ?? 0,
    uncostedDoses: month?.uncostedDoses ?? 0,
    // More to send than the Venture has left to keep its animals with: a transfer the account cannot make (the Owner,
    // 2026-12-06). The farm refuses it too; said here first, with what there is and what is needed.
    keepTooLittle:
      keepLeftMoney === undefined || sentMoney <= keepLeftMoney
        ? null
        : { left: Math.max(0, keepLeftMoney), sent: sentMoney },
  };
};

/** What the Venture has to keep its animals with against what is to be sent, and the two ways on: an Advance, or a
 *  payment that came in written down first. The month stays owed meanwhile. */
const KeepTooLittle = ({ left, sent }: { left: number; sent: number }) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  return (
    <Notice
      title={t("ventures.keepTooLittle", {
        left: asMoney(left),
        sent: asMoney(sent),
      })}
      tone="warning"
    />
  );
};

/**
 * The month's Reimbursement: what a Venture's Animals consumed of what the Farm bought.
 *
 * The figure and its parts are shown before anything moves, because the Owner will be asked what it was
 * made of by somebody whose money it is, and "the system worked it out" is not an answer.
 */
export const ReimburseSheet = ({
  venture,
  open,
  onOpenChange,
  onMonth,
}: {
  venture: { id: string; name: string } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The month to open on, "YYYY-MM" — the one a notice said is due; left out, last month. */
  onMonth?: string;
}) => {
  const { t, language } = useLanguage();
  const refused = useRefused();
  const [month, setMonth] = useState(() => onMonth ?? lastMonth());
  const [typed, setTyped] = useState(NOTHING_TYPED);
  useFreshFor(venture?.id, () => {
    setMonth(onMonth ?? lastMonth());
    setTyped(NOTHING_TYPED);
  });
  const consumed = useQuery({
    ...orpc.ventures.consumption.queryOptions({
      input: { ventureId: venture?.id ?? "", month },
    }),
    enabled: venture !== null && /^\d{4}-\d{2}$/u.test(month),
  });
  const reimbursing = useMutation(
    orpc.ventures.reimburse.mutationOptions({
      onError: refused,
      onSuccess: () => {
        setTyped(NOTHING_TYPED);
        onOpenChange(false);
        toast.success(t("ventures.reimbursed"));
      },
    })
  );
  const {
    totalMoney,
    sentMoney,
    nothingToSend,
    unpricedKg,
    uncostedDoses,
    keepTooLittle,
  } = monthSaid(consumed.data);
  const ready =
    venture !== null &&
    totalMoney > 0 &&
    unpricedKg === 0 &&
    uncostedDoses === 0 &&
    keepTooLittle === null &&
    (nothingToSend || (typed.movedOn !== "" && typed.reference.trim() !== ""));
  return (
    <FormSheet
      wide
      description={t("ventures.reimburseHint", {
        venture: venture?.name ?? "",
      })}
      onOpenChange={onOpenChange}
      onSubmit={() =>
        reimbursing.mutate({
          ventureId: venture?.id ?? "",
          month,
          paymentMethod: "bank",
          ...transferSaid(typed, nothingToSend),
          amountMoney: totalMoney,
          sentMoney,
        })
      }
      open={open}
      pending={reimbursing.isPending}
      ready={ready}
      submitLabel={t("ventures.reimburse")}
      title={t("ventures.reimburse")}
    >
      <FormField id="reimburse-month" label={t("ventures.whichMonth")}>
        <Input
          id="reimburse-month"
          onChange={(event) => setMonth(event.target.value)}
          type="month"
          value={month}
        />
      </FormField>
      <WhatItIsMadeOf consumed={consumed.data} language={language} />
      <PriceMissing uncostedDoses={uncostedDoses} unpricedKg={unpricedKg} />
      {/* No transfer to write while the account cannot make it: the notice says what comes first. */}
      {keepTooLittle ? <KeepTooLittle {...keepTooLittle} /> : null}
      {nothingToSend ? (
        <p className="text-sm">{t("ventures.prepay.nothingToSend")}</p>
      ) : null}
      {nothingToSend || keepTooLittle ? null : (
        <TheTransfer onTyped={setTyped} typed={typed} />
      )}
    </FormSheet>
  );
};
