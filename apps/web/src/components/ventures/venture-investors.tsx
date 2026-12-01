import { startOfFarmDay, takesSignatures } from "@OpenFarm/domain";
import { formatDate, formatNumber } from "@OpenFarm/i18n";
import type { MessageKey } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Banknote,
  Building2,
  CalendarCheck,
  Copy,
  FileText,
  ImageIcon,
  PenLine,
  Printer,
  Send,
  Undo2,
  Users,
} from "lucide-react";
import { useState } from "react";

import {
  ActionsHeader,
  DataTable,
  createListColumns,
  listHeader,
  useListTable,
} from "@/components/data-table";
import { useInvestorNames } from "@/components/investors/investor-names";
import { Nothing } from "@/components/list-cells";
import { EmptyState, Section, StatusBadge } from "@/components/page";
import { RowMenu } from "@/components/page-kit";
import { AgreementPaperButton } from "@/components/ventures/agreement-paper";
import {
  AgreementPayments,
  VenturePayments,
} from "@/components/ventures/agreement-payments";
import { CorrectAgreement } from "@/components/ventures/correct-agreement";
import { FarmTakesSheet } from "@/components/ventures/farm-takes-sheet";
import type { StatementKind } from "@/components/ventures/investor-papers";
import {
  AgreementAgain,
  EveryProgressDialog,
  PAPER_KINDS,
  StatementDialog,
  useEveryProgress,
  useInvestorPapers,
} from "@/components/ventures/investor-papers";
import { MonthsCapitalSheet } from "@/components/ventures/months-capital-sheet";
import {
  AmendmentOffersInApp,
  OffersInApp,
} from "@/components/ventures/offers-in-app";
import type { Rescinding } from "@/components/ventures/rescind-sheet";
import { RescindSheet } from "@/components/ventures/rescind-sheet";
import {
  AcknowledgeSheet,
  AllPayoutsSheet,
  PayOutSheet,
  SharePaid,
} from "@/components/ventures/settling-up";
import type { VentureActs } from "@/components/ventures/venture-card";
import { Line, moneyOf } from "@/components/ventures/venture-card";
import { ViewInvestor } from "@/components/view-button";
import { useLanguage } from "@/i18n/language-provider";
import { agreedInApp, paperOnFile } from "@/lib/agreed-in-app";
import { useMoney } from "@/lib/money";
import { paidLooksShort } from "@/lib/paid-short";
import type { Venture } from "@/lib/ventures";
import { takesCapitalNow } from "@/lib/ventures";
import type { client } from "@/utils/orpc";
import { orpc } from "@/utils/orpc";

type Agreement = Awaited<
  ReturnType<typeof client.ventures.agreements.list>
>[number];
type Share = Parameters<typeof SharePaid>[0]["share"];

/** How each kind of movement on an Agreement counts towards what it has paid: capital in, and capital sent back. */
const CAPITAL_SIGN: Readonly<Record<string, number>> = {
  capital_in: 1,
  refund: -1,
};

/**
 * What each Agreement has had paid against it: capital in, less any of it sent back. Read off the Venture's
 * own movements, which name the Agreement each taka came in on — the same list the account is added up from.
 */
const paidAgainst = (
  movements: readonly {
    kind: string;
    agreementId: string | null;
    amountMoney: number;
  }[]
) => {
  const paid = new Map<string, number>();
  for (const one of movements) {
    if (one.agreementId === null) {
      continue;
    }
    const sign = CAPITAL_SIGN[one.kind] ?? 0;
    paid.set(
      one.agreementId,
      (paid.get(one.agreementId) ?? 0) + sign * one.amountMoney
    );
  }
  return paid;
};

/** Whether an Agreement offered in the app is standing on an open Venture — offered or agreed, and not yet approved or
 *  withdrawn: it was laid out without the Farm's own Units. */
const useOfferStanding = (venture: Venture) => {
  const offers = useQuery({
    ...orpc.ventures.agreements.offers.list.queryOptions({
      input: { ventureId: venture.id },
    }),
    enabled: venture.state === "open",
  });
  return (offers.data ?? []).some(
    (one) => one.standing === "offered" || one.standing === "agreed"
  );
};

/** Whether the Farm may take Units of its own now: open, a Unit or more to spare for it under half, and only before
 *  anybody signs, so every Investor signs knowing the Farm's own Units. */
const farmMayTake = (
  venture: Venture,
  signed: number,
  unitsLeft: number,
  /** An Agreement offered in the app and not yet approved or withdrawn: laid out without the Farm's Units. */
  offerStanding: boolean
) =>
  venture.state === "open" && signed === 0 && unitsLeft > 1 && !offerStanding;

/** One Investor's papers, in a menu on his row: his three statements, each offered only once it can be made and saying
 *  why not until then — the joining letter and the progress statement once capital has come in, the settlement
 *  statement once the Settlement is approved — and the Agreement itself again: a marked copy to print, and the photo of
 *  the stamped original once the farm has kept one. */
export const PapersMenu = ({
  name,
  agreementId,
  hasPaid,
  settled,
  hasPhoto,
  papers,
}: {
  name: string;
  agreementId: string;
  hasPaid: boolean;
  settled: boolean;
  /** Whether the farm holds the photo of the stamped paper. */
  hasPhoto: boolean;
  papers: ReturnType<typeof useInvestorPapers>;
}) => {
  const { t } = useLanguage();
  const whyNot = (kind: StatementKind): MessageKey | null => {
    if (kind === "settlement") {
      return settled ? null : "statements.notSettledYet";
    }
    return hasPaid ? null : "statements.noCapitalYet";
  };
  return (
    <RowMenu
      actions={[
        ...PAPER_KINDS.map(({ kind, label, icon }) => {
          const why = whyNot(kind);
          return {
            label: t(label),
            icon,
            disabled: papers.busy || why !== null,
            hint: why ? t(why) : undefined,
            handleSelect: () => papers.ask(kind, agreementId),
          };
        }),
        {
          label: t("statements.agreementCopy"),
          icon: Copy,
          disabled: papers.busy,
          handleSelect: () => papers.askCopy(agreementId),
        },
        {
          label: t("statements.signedPaper"),
          icon: ImageIcon,
          disabled: papers.busy || !hasPhoto,
          hint: hasPhoto ? undefined : t("statements.noPaperPhoto"),
          handleSelect: () => papers.askPhoto(agreementId),
        },
      ]}
      label={t("statements.for", { name })}
      named={{ text: t("statements.title"), icon: FileText }}
    />
  );
};

/** One signed paper as the table reads it: the man's name, what he owes and has paid, his share of an approved
 *  Settlement, and what may be done from his row. */
interface InvestorRow extends Agreement {
  name: string;
  owedMoney: number;
  paidMoney: number;
  share: Share | undefined;
  /** Whether the Settlement is approved, and so each row says what it pays. */
  approved: boolean;
  /** The Settlement is approved: the settlement statement may be made. */
  settled: boolean;
  /** The Venture's own Advance is still out, and holds every payout until it is back. */
  advanceFirst: boolean;
  /** Capital is taken against the stamped paper, while the run is still gathering it. */
  mayTakeCapital: boolean;
  /** Its Cattle Part is not all in while the Venture is Open: the Owner may rescind it (ADR 0036). */
  mayRescind: boolean;
  handleRescind: () => void;
  /** Nothing is done to the papers of a called-off Venture. */
  canceled: boolean;
  /** The Venture is still Open: a Cattle Part not yet in is due, not missed. */
  gathering: boolean;
  papers: ReturnType<typeof useInvestorPapers>;
  handleTakeCapital: () => void;
  handlePay: () => void;
  handleAcknowledge: () => void;
}

interface InvestorCell {
  row: { original: InvestorRow };
}

/** Who holds the paper: an Investor's name leads to their own page; the Farm's own capital is held by a record on no
 *  list, so it is only named. */
const HolderName = ({ row }: { row: InvestorRow }) =>
  row.isFarm ? (
    <span className="font-medium">{row.name}</span>
  ) : (
    <Link
      className="font-medium underline-offset-4 hover:underline"
      params={{ investorId: row.investorId }}
      to="/investors/$investorId"
    >
      {row.name}
    </Link>
  );

/** His name, and what he writes on the transfer; an answer cached before the codes has none to show. */
const NameCell = ({ row }: InvestorCell) => {
  const { t } = useLanguage();
  return (
    <span className="flex flex-col">
      <HolderName row={row.original} />
      {/* The Farm's own capital leaves its own books with no Pay-in Code to write on a transfer. */}
      {row.original.payInCode && !row.original.isFarm ? (
        <span className="text-muted-foreground font-mono text-xs">
          {t("ventures.payInCodeIs", { code: row.original.payInCode })}
        </span>
      ) : null}
    </span>
  );
};

const UnitsCell = ({ row }: InvestorCell) => {
  const { language } = useLanguage();
  return <>{formatNumber(row.original.units, language)}</>;
};

const SplitCell = ({ row }: InvestorCell) => {
  const { t, language } = useLanguage();
  return (
    <>
      {t("ventures.page.splitIs", {
        investors: formatNumber(row.original.investorsPercent, language),
        farm: formatNumber(row.original.farmPercent, language),
      })}
    </>
  );
};

/**
 * Paid by the month and running: how many of his Monthly Sums are paid, and the one thing to know next — what he has
 * missed, what is due and not yet late, or the next sum and its day. Missed is said in the warning's color; the
 * Owner rings him, and nothing is ever charged for it. Nothing for a Venture paid before buying, or an answer cached
 * before Ventures were paid by the month.
 */
const SumsLine = ({ sums }: { sums: Agreement["sums"] | undefined }) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  if (!sums) {
    return null;
  }
  const paidOf = t("ventures.sums.paidOf", {
    paid: formatNumber(sums.sumsPaid, language),
    of: formatNumber(sums.sums, language),
  });
  let then: string | null = null;
  if (sums.missedMoney > 0) {
    then = t("ventures.sums.missed", { amount: asMoney(sums.missedMoney) });
  } else if (sums.dueMoney > 0) {
    then = t("ventures.sums.due", { amount: asMoney(sums.dueMoney) });
  } else if (sums.next) {
    then = t("ventures.sums.next", {
      amount: asMoney(sums.next.amount),
      day: formatDate(startOfFarmDay(sums.next.dueOn), language, "date"),
    });
  }
  return (
    <span
      className={cn(
        "block text-xs",
        sums.missedMoney > 0 ? "text-warning" : "text-muted-foreground"
      )}
    >
      {then ? `${paidOf} · ${then}` : paidOf}
    </span>
  );
};

/**
 * Paid by the month and still Open: what of his Units' cattle money has still to come, which the buying waits on — in
 * the warning's color while any is short, so the Owner sees whom to ring. Nothing otherwise, nor for an answer cached
 * before each paper said its own.
 */
const CattlePartLine = ({ left }: { left: number | null | undefined }) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  if (left === null || left === undefined) {
    return null;
  }
  return (
    <span
      className={cn(
        "block text-xs",
        left > 0 ? "text-warning" : "text-muted-foreground"
      )}
    >
      {left > 0
        ? t("ventures.cattlePartLeft", { amount: asMoney(left) })
        : t("ventures.cattlePartIn")}
    </span>
  );
};

/** What he has paid against what his Units are worth, the paid part in the warning's color while he is behind: until
 *  they agree, or paid by the month, while his cattle money is short or once he has missed a sum. */
const PaidCell = ({ row }: InvestorCell) => {
  const asMoney = useMoney();
  const { t } = useLanguage();
  // Rescinded: every taka went back and nothing more is owed; the reason the Owner gave is what is left to say.
  if (row.original.rescinded) {
    return (
      <>
        <span className="text-muted-foreground">
          {t("ventures.rescind.allBack")}
        </span>
        <span className="text-muted-foreground block text-xs">
          {row.original.rescinded.reason}
        </span>
      </>
    );
  }
  const { paidMoney, owedMoney, sums, paymentAllocation, cattlePartLeftMoney } =
    row.original;
  const short =
    (cattlePartLeftMoney ?? 0) > 0 ||
    paidLooksShort({
      paidMoney,
      owedMoney,
      // Paid by the month: the allocation is the schedule's, there whether or not its sums have a standing yet. An
      // answer cached from before either was said reads as paid before buying, as then.
      monthly: Boolean(paymentAllocation ?? sums),
      sums,
    });
  return (
    <>
      <span className={short ? "text-warning" : undefined}>
        {asMoney(paidMoney)}
      </span>
      <span className="text-muted-foreground">{` / ${asMoney(owedMoney)}`}</span>
      <SumsLine sums={sums} />
      <CattlePartLine left={cattlePartLeftMoney} />
    </>
  );
};

/** Whether the farm holds the stamped paper's photo — the thing capital may not be taken without — or the paper was
 *  agreed in the app and needs none. */
const PaperCell = ({ row }: InvestorCell) => {
  const { t } = useLanguage();
  // Rescinded: whatever its paper, it binds nobody now (ADR 0036). An answer cached before it could be has none.
  if (row.original.rescinded) {
    return (
      <StatusBadge tone="neutral">{t("ventures.rescind.badge")}</StatusBadge>
    );
  }
  // The Farm's own Units: it signs nothing with itself, so there is no paper to keep.
  if (row.original.isFarm) {
    return (
      <StatusBadge tone="neutral">{t("farmCapital.ownCapital")}</StatusBadge>
    );
  }
  if (agreedInApp(row.original)) {
    return (
      <StatusBadge tone="success">{t("agreeInApp.agreedBadge")}</StatusBadge>
    );
  }
  return row.original.hasPaper ? (
    <StatusBadge tone="success">{t("ventures.page.paperKept")}</StatusBadge>
  ) : (
    <StatusBadge tone="warning">{t("ventures.page.paperMissing")}</StatusBadge>
  );
};

const PayoutCell = ({ row }: InvestorCell) => {
  const asMoney = useMoney();
  const { share } = row.original;
  return share ? <>{asMoney(share.payoutMoney)}</> : <Nothing />;
};

/** What is done about one man's Agreement: his payout sent and his word on it written down, his capital taken, his
 *  stamped paper photographed, his papers made. */
const RowActions = ({
  row,
  idPrefix,
}: {
  row: InvestorRow;
  /** Where the row is drawn, so the table's and the phone card's photo buttons do not share an id. */
  idPrefix: string;
}) => {
  const { t } = useLanguage();
  // Put right against the stamped paper only while nothing has been paid on it.
  const nothingPaidOnIt = row.paidMoney === 0;
  // A rescinded paper has nothing paid on it because everything went back, not because it is fresh.
  const mayPutRight =
    nothingPaidOnIt && !row.canceled && !row.isFarm && !row.rescinded;
  return (
    <>
      {row.share ? (
        <SharePaid
          advanceFirst={row.advanceFirst}
          onAcknowledge={row.handleAcknowledge}
          onPay={row.handlePay}
          share={row.share}
        />
      ) : null}
      {row.mayTakeCapital ? (
        <Button
          onClick={row.handleTakeCapital}
          size="sm"
          type="button"
          variant="outline"
        >
          <Banknote aria-hidden data-icon="inline-start" />
          {t("ventures.takeCapital")}
        </Button>
      ) : null}
      {row.mayRescind ? (
        <Button
          onClick={row.handleRescind}
          size="sm"
          type="button"
          variant="outline"
        >
          <Undo2 aria-hidden data-icon="inline-start" />
          {t("ventures.rescind.act")}
        </Button>
      ) : null}
      {paperOnFile(row) ||
      row.canceled ||
      row.isFarm ||
      row.rescinded ? null : (
        <AgreementPaperButton agreementId={row.id} idPrefix={idPrefix} />
      )}
      {mayPutRight ? <CorrectAgreement agreement={row} /> : null}
      {/* The Farm's own Units have no papers: no Agreement, no statements to send itself. */}
      {row.canceled || row.isFarm ? null : (
        <PapersMenu
          agreementId={row.id}
          hasPaid={row.paidMoney > 0}
          hasPhoto={row.hasPaper}
          name={row.name}
          papers={row.papers}
          settled={row.settled}
        />
      )}
    </>
  );
};

/** What may be done about his paper, and the way to his own page at the end; the Farm's own record has none. */
const ActionsCell = ({ row }: InvestorCell) => (
  <div className="flex flex-wrap items-center justify-end gap-2">
    <RowActions idPrefix="row" row={row.original} />
    {row.original.isFarm ? null : (
      <ViewInvestor investorId={row.original.investorId} />
    )}
  </div>
);

const column = createListColumns<InvestorRow>();
const investorColumn = column.accessor("name", {
  header: listHeader("ventures.investor"),
  cell: NameCell,
});
const unitsColumn = column.accessor("units", {
  header: listHeader("ventures.units"),
  cell: UnitsCell,
  meta: { align: "end" },
});
const splitColumn = column.accessor("investorsPercent", {
  id: "split",
  header: listHeader("ventures.page.split"),
  cell: SplitCell,
  meta: { align: "end" },
});
const paidColumn = column.accessor("paidMoney", {
  id: "paid",
  header: listHeader("ventures.page.paidOfOwed"),
  cell: PaidCell,
  meta: { align: "end" },
});
const paperColumn = column.accessor((row) => (paperOnFile(row) ? 1 : 0), {
  id: "paper",
  header: listHeader("ventures.page.paper"),
  cell: PaperCell,
});
const payoutColumn = column.accessor((row) => row.share?.payoutMoney, {
  id: "payout",
  header: listHeader("ventures.page.payout"),
  cell: PayoutCell,
  meta: { align: "end" },
});
const actionsColumn = column.display({
  id: "actions",
  header: ActionsHeader,
  cell: ActionsCell,
  meta: { align: "end" },
});
const investorColumns = column.columns([
  investorColumn,
  unitsColumn,
  splitColumn,
  paidColumn,
  paperColumn,
  actionsColumn,
]);
const withPayoutColumns = column.columns([
  investorColumn,
  unitsColumn,
  splitColumn,
  paidColumn,
  paperColumn,
  payoutColumn,
  actionsColumn,
]);

/** One man's paper on a phone: who he is and whether the paper is kept, his figures under them, and what may be done
 *  about it at the foot. */
const InvestorCard = ({ row }: { row: InvestorRow }) => {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-3">
        <NameCell row={{ original: row }} />
        <PaperCell row={{ original: row }} />
      </div>
      <div className="text-sm">
        <Line label={t("ventures.units")}>
          <UnitsCell row={{ original: row }} />
        </Line>
        <Line label={t("ventures.page.split")}>
          <SplitCell row={{ original: row }} />
        </Line>
        <Line label={t("ventures.page.paidOfOwed")}>
          <PaidCell row={{ original: row }} />
        </Line>
        {row.approved ? (
          <Line label={t("ventures.page.payout")}>
            <PayoutCell row={{ original: row }} />
          </Line>
        ) : null}
      </div>
      {/* Paid by the month: the whole schedule a press away, as the desk's row opens to it. */}
      {row.paymentAllocation ? (
        <details className="text-sm">
          <summary className="text-muted-foreground cursor-pointer">
            {t("payments.schedule")}
          </summary>
          <div className="pt-3">
            <AgreementPayments
              allocation={row.paymentAllocation}
              gathering={row.gathering}
              signedOn={row.signedOn}
            />
          </div>
        </details>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <RowActions idPrefix="card" row={row} />
        {row.isFarm ? null : (
          <ViewInvestor investorId={row.investorId} size="default" />
        )}
      </div>
    </div>
  );
};

const investorCard = (row: InvestorRow) => <InvestorCard row={row} />;

/** Paid by the month, a row opens to the Investor's whole schedule: Cattle Part, every Monthly Sum, and where each
 *  stands today. */
const paymentsOf = (row: InvestorRow) =>
  row.paymentAllocation ? (
    <AgreementPayments
      allocation={row.paymentAllocation}
      gathering={row.gathering}
      signedOn={row.signedOn}
    />
  ) : null;

/** The signed papers as rows, with a payout column once the Settlement is approved. */
const InvestorsTable = ({
  rows,
  approved,
}: {
  rows: InvestorRow[];
  approved: boolean;
}) => {
  // An answer cached before the schedule was sent, or a Venture paid before buying, has none to open.
  const scheduled = rows.some((one) => one.paymentAllocation);
  const table = useListTable({
    columns: approved ? withPayoutColumns : investorColumns,
    data: rows,
    getRowId: (row) => row.id,
  });
  return (
    <DataTable
      card={investorCard}
      renderDetail={scheduled ? paymentsOf : undefined}
      table={table}
    />
  );
};

/** A Venture's Settlement as approved, the shares in it. */
type ApprovedShares = NonNullable<
  Awaited<ReturnType<typeof client.ventures.settlement.approved>>
>["shares"];

/**
 * What is done for every Investor of a Venture at once, over its table: a month's capital from one grid, read against
 * the Venture Account's statement (paid by the month); every progress statement printed together, while the run goes
 * on; and every payout sent on one day, once the Settlement is approved and the Owner's own Advance is home.
 */
const TogetherActs = ({
  venture,
  agreed,
  mayPayIn,
  approved,
  advanceFirst,
}: {
  venture: Venture;
  agreed: readonly Agreement[];
  /** Some paper may take capital now. */
  mayPayIn: boolean;
  /** The Settlement as approved, or nothing yet. */
  approved: { shares: ApprovedShares } | null;
  advanceFirst: boolean;
}) => {
  const shares = approved?.shares ?? null;
  const { t } = useLanguage();
  const [monthGrid, setMonthGrid] = useState(false);
  const [sendingAll, setSendingAll] = useState(false);
  const every = useEveryProgress();
  const byTheMonth =
    takesCapitalNow(venture) && venture.capitalPaid === "by_the_month";
  const running = ["buying", "fattening", "selling"].includes(venture.state);
  // A progress paper is an Investor's: the Farm's own Units are sent none, so a Venture held only by them prints none.
  const someInvestor = agreed.some((one) => !one.isFarm);
  const stillToSend = (shares ?? []).some(
    (one) => !one.paid && one.payoutMoney > 0
  );
  return (
    <>
      {byTheMonth && mayPayIn ? (
        <Button
          onClick={() => setMonthGrid(true)}
          size="sm"
          type="button"
          variant="outline"
        >
          <CalendarCheck aria-hidden data-icon="inline-start" />
          {t("ventures.monthGrid")}
        </Button>
      ) : null}
      {running && someInvestor ? (
        <Button
          disabled={every.busy}
          onClick={() => every.ask(venture.id)}
          size="sm"
          type="button"
          variant="outline"
        >
          <Printer aria-hidden data-icon="inline-start" />
          {t("statements.progressAll")}
        </Button>
      ) : null}
      {shares !== null && !advanceFirst && stillToSend ? (
        <Button
          onClick={() => setSendingAll(true)}
          size="sm"
          type="button"
          variant="outline"
        >
          <Send aria-hidden data-icon="inline-start" />
          {t("ventures.allShares")}
        </Button>
      ) : null}
      <EveryProgressDialog every={every} />
      <MonthsCapitalSheet
        onOpenChange={setMonthGrid}
        open={monthGrid}
        venture={monthGrid ? venture : null}
      />
      <AllPayoutsSheet
        farmsOwn={
          new Set(agreed.filter((one) => one.isFarm).map((one) => one.id))
        }
        onOpenChange={setSendingAll}
        open={sendingAll}
        shares={shares ?? []}
        ventureId={venture.id}
      />
    </>
  );
};

/**
 * Who has signed this Venture and on what: their Units, the split those Units earn, the capital they have
 * paid against what the Units are worth, and whether the farm holds the stamped paper's photo — the thing
 * capital may not be taken without.
 *
 * What is done about one man's Agreement is done from his row: his capital taken, his stamped paper photographed,
 * his papers made — the paper shown beneath the table. Signing somebody new sits over the table, and so does capital
 * that came with only the bank's reference to say whose it is.
 */
export const VentureInvestors = ({
  venture,
  acts,
}: {
  venture: Venture;
  acts: VentureActs;
}) => {
  const { t, language } = useLanguage();
  const nameOf = useInvestorNames();
  const input = { input: { ventureId: venture.id } };
  const agreements = useQuery(
    orpc.ventures.agreements.list.queryOptions(input)
  );
  const movements = useQuery(orpc.ventures.movements.list.queryOptions(input));
  const offerStanding = useOfferStanding(venture);
  const paid = paidAgainst(movements.data ?? []);
  const signed = moneyOf(venture).signedFor;
  const { unitsLeft } = moneyOf(venture);
  const papers = useInvestorPapers();
  // Once the Settlement is approved, what each man is owed from it and whether it has gone — sent from his row,
  // as his capital and his papers are.
  const frozen = useQuery(
    orpc.ventures.settlement.approved.queryOptions(input)
  );
  const approved = frozen.data ?? null;
  const shareOf = new Map(
    (approved?.shares ?? []).map((one) => [one.agreementId, one] as const)
  );
  const advanceFirst =
    approved !== null && approved.advanceMoney !== 0 && !approved.advanceRepaid;
  const [paying, setPaying] =
    useState<Parameters<typeof PayOutSheet>[0]["what"]>(null);
  const [saying, setSaying] =
    useState<Parameters<typeof AcknowledgeSheet>[0]["what"]>(null);
  const [farmTaking, setFarmTaking] = useState(false);
  const [rescinding, setRescinding] = useState<Rescinding | null>(null);
  const open = venture.state === "open";
  // Open, or paid by the month and running: the Monthly Sums come in while it buys and fattens.
  const taking = takesCapitalNow(venture);
  const canceled = venture.state === "canceled";
  const settled = venture.settlementApproved ?? false;
  if (agreements.isPending) {
    return <Skeleton className="h-40 rounded-xl" />;
  }
  const agreed = agreements.data ?? [];
  /** Whether a paper may take capital now: its stamped photo is on file and its Units are not all paid for. An answer
   *  cached before `capitalLeftMoney` was sent works it out from what has come in against it. */
  const mayPayIn = (one: Agreement) =>
    paperOnFile(one) &&
    (one.capitalLeftMoney ??
      one.units * venture.unitPriceMoney - (paid.get(one.id) ?? 0)) > 0;
  // Money that lands with only the bank's reference to go on is taken from over the table, where the reference's
  // Pay-in Code chooses whose it is; money already known to be one man's is taken from his row.
  const someoneMayPayIn = agreed.some(mayPayIn);
  const rows = agreed.map((one): InvestorRow => {
    const share = shareOf.get(one.id);
    return {
      ...one,
      // The Farm's own partner record is named as the Farm by the one lookup every screen uses.
      name: nameOf(one.investorId),
      owedMoney: one.units * venture.unitPriceMoney,
      paidMoney: paid.get(one.id) ?? 0,
      share,
      approved: approved !== null,
      settled,
      advanceFirst,
      mayTakeCapital: taking && mayPayIn(one),
      canceled,
      gathering: open,
      papers,
      handleTakeCapital: () => acts.takeCapital(venture, one.id),
      handlePay: () => {
        if (share) {
          setPaying({
            ventureId: venture.id,
            kind: "share",
            title: share.name,
            amountMoney: share.payoutMoney,
            agreementId: one.id,
            farmsOwn: one.isFarm,
          });
        }
      },
      handleAcknowledge: () => {
        if (share) {
          setSaying({
            ventureId: venture.id,
            agreementId: one.id,
            title: share.name,
          });
        }
      },
      // Open, while its Cattle Part is short; buying, only while nothing has been paid on it (ADR 0036, 0037).
      mayRescind:
        !one.isFarm &&
        !one.rescinded &&
        ((open && (one.cattlePartLeftMoney ?? 0) > 0) ||
          (venture.state === "buying" &&
            venture.capitalPaid === "by_the_month" &&
            (paid.get(one.id) ?? 0) === 0)),
      handleRescind: () =>
        setRescinding({
          ventureId: venture.id,
          agreementId: one.id,
          name: nameOf(one.investorId),
          // Open, what the buying waits on; buying, what the schedule says of the Cattle Part.
          cattlePartLeftMoney:
            one.cattlePartLeftMoney ??
            (one.paymentAllocation
              ? one.paymentAllocation.cattleRequiredMoney -
                one.paymentAllocation.cattlePaidMoney
              : 0),
        }),
    };
  });
  const together = (
    <TogetherActs
      advanceFirst={advanceFirst}
      agreed={agreed}
      mayPayIn={someoneMayPayIn}
      approved={approved}
      venture={venture}
    />
  );
  const actions = taking ? (
    <>
      {together}
      {someoneMayPayIn ? (
        <Button
          onClick={() => acts.takeCapital(venture)}
          size="sm"
          type="button"
          variant="outline"
        >
          <Banknote aria-hidden data-icon="inline-start" />
          {t("ventures.takeCapital")}
        </Button>
      ) : null}
      {farmMayTake(venture, agreed.length, unitsLeft, offerStanding) ? (
        <Button
          onClick={() => setFarmTaking(true)}
          size="sm"
          type="button"
          variant="outline"
        >
          <Building2 aria-hidden data-icon="inline-start" />
          {t("farmCapital.take")}
        </Button>
      ) : null}
      {/* Paid by the month, a newcomer may still sign while it buys (ADR 0037). An answer cached before Ventures were
          paid by the month is one paid before buying. */}
      {takesSignatures({
        state: venture.state,
        capitalPaid: venture.capitalPaid ?? "before_buying",
      }) && unitsLeft > 0 ? (
        <Button onClick={() => acts.sign(venture)} size="sm" type="button">
          <PenLine aria-hidden data-icon="inline-start" />
          {t("ventures.sign")}
        </Button>
      ) : null}
    </>
  ) : (
    together
  );
  return (
    <Section
      action={actions}
      description={t("ventures.unitsOfUnits", {
        taken: formatNumber(signed.units, language),
        units: formatNumber(venture.units, language),
        people: formatNumber(signed.people, language),
      })}
      title={t("ventures.page.tab.investors")}
    >
      {rows.length === 0 ? (
        <EmptyState bare icon={Users} title={t("ventures.page.nobodySigned")} />
      ) : (
        <>
          {/* Paid by the month: every Investor's payments at once, before any row is opened. */}
          <VenturePayments
            agreements={rows.flatMap((one) =>
              one.paymentAllocation
                ? [
                    {
                      allocation: one.paymentAllocation,
                      signedOn: one.signedOn,
                    },
                  ]
                : []
            )}
            gathering={open}
          />
          <InvestorsTable approved={approved !== null} rows={rows} />
        </>
      )}
      {open ? <OffersInApp ventureId={venture.id} /> : null}
      {canceled ? null : <AmendmentOffersInApp ventureId={venture.id} />}
      <PayOutSheet
        onOpenChange={(wanted) => {
          if (!wanted) {
            setPaying(null);
          }
        }}
        open={paying !== null}
        what={paying}
      />
      <AcknowledgeSheet
        onOpenChange={(wanted) => {
          if (!wanted) {
            setSaying(null);
          }
        }}
        open={saying !== null}
        what={saying}
      />
      <RescindSheet
        onOpenChange={(wanted) => {
          if (!wanted) {
            setRescinding(null);
          }
        }}
        what={rescinding}
      />
      <FarmTakesSheet
        onOpenChange={setFarmTaking}
        open={farmTaking}
        venture={farmTaking ? venture : null}
      />
      <StatementDialog papers={papers} />
      <AgreementAgain papers={papers} />
    </Section>
  );
};
