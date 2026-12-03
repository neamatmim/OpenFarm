import type { MessageKey } from "@OpenFarm/i18n";
import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { Link } from "@tanstack/react-router";
import type { Table as TableInstance } from "@tanstack/react-table";
import type { ReactNode } from "react";

import { MoveCorrection } from "@/components/animal/move-correction";
import { VoidDoseNotPrescribed } from "@/components/animal/take-it-back";
import { WeighInCorrection } from "@/components/animal/weigh-in-correction";
import type { ListFeatures } from "@/components/data-table";
import {
  ActionsHeader,
  DataTable,
  createListColumns,
  listHeader,
  useListTable,
} from "@/components/data-table";
import { TagLink } from "@/components/fattening/fattening-words";
import { Nothing, SaidDate } from "@/components/list-cells";
import { StatusBadge } from "@/components/page";
import { ViewAnimal } from "@/components/view-button";
import { useLanguage, useT } from "@/i18n/language-provider";
import type { orpc } from "@/utils/orpc";

/**
 * An animal's histories as tables, where there is room to read one across: her weigh-ins, her doses, her moves, her
 * services, her pregnancy checks and her calvings — each sortable, newest first as the farm gave them — and as tidy
 * cards on a phone, where a row of five columns is a row nobody can read. Each stands on its section's card.
 */

type AnimalDetail = NonNullable<
  Awaited<ReturnType<typeof orpc.animals.get.call>>
>;

/** One of her records of a kind, as her page's answer holds it. A table asks only for the parts it reads, so a part
 *  of her page that holds less than the whole answer can hand its own records over. */
type RecordOf<K extends "weighIns" | "heats" | "pregnancyChecks" | "calvings"> =
  AnimalDetail[K][number];

/** A moment as a row holds it: a number, so a column of them sorts, whatever shape the answer brought it in. */
const momentOf = (at: Date | string): number => new Date(at).getTime();

/** Something every row has: when it happened. */
interface Dated {
  id: string;
  at: number;
}

const DayCell = ({ row }: { row: { original: Dated } }) => (
  <SaidDate at={row.original.at} />
);

const MomentCell = ({ row }: { row: { original: Dated } }) => (
  <SaidDate at={row.original.at} withTime />
);

/** A date and a time kept on one line: broken over three, a column of them cannot be read down. */
const ONE_LINE = { className: "whitespace-nowrap" };

/** A name somebody may not have left, as a dash when they did not. */
const orDash = (value: string | null): string => value ?? "—";

/** A long history is read a page at a time. */
const HISTORY_PAGE = 20;

/** A history as a table where there is room and as cards on a phone, running to its section card's edges. */
const HistoryTable = <Row extends object>({
  table,
  minWidth,
  card,
}: {
  table: TableInstance<ListFeatures, Row>;
  minWidth: string;
  card: (row: Row) => ReactNode;
}) => (
  <DataTable
    card={card}
    minWidth={minWidth}
    pageSize={HISTORY_PAGE}
    table={table}
  />
);

/** A history's line on a phone: what happened on the first line, and when, and who, muted beneath. */
const HistoryCard = ({
  title,
  detail,
  trailing,
}: {
  title: ReactNode;
  detail: ReactNode;
  trailing?: ReactNode;
}) => (
  <div className="flex items-start justify-between gap-3 text-sm">
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2 font-medium">
        {title}
      </div>
      <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
        {detail}
      </div>
    </div>
    {trailing ? <div className="shrink-0">{trailing}</div> : null}
  </div>
);

// Weigh-ins

interface WeighInRow extends Dated {
  weightKg: number;
  weighedByName: string | null;
  flagged: boolean;
  flaggedNote: string | null;
  /** Typed on her page with its day, and so put right there; a round's reading is put right on its Step. */
  byHand: boolean;
  /** The Owner or the Manager reading, who may put a typed one right. */
  mayCorrect: boolean;
}

/** Put right from her page: a reading typed there, to somebody who may. */
const correctable = (row: WeighInRow) => row.byHand && row.mayCorrect;

const WeighInActionsCell = ({ row }: { row: { original: WeighInRow } }) =>
  correctable(row.original) ? (
    <WeighInCorrection
      reading={{
        id: row.original.id,
        weightKg: row.original.weightKg,
        weighedAt: new Date(row.original.at),
      }}
    />
  ) : null;

const WeightCell = ({ row }: { row: { original: WeighInRow } }) => {
  const { t, language } = useLanguage();
  return (
    <span className="font-medium">
      {t("intake.kg", { kg: formatNumber(row.original.weightKg, language) })}
    </span>
  );
};

/** A reading the farm doubted, said with why — and nothing beside one it did not. */
const QueriedCell = ({ row }: { row: { original: WeighInRow } }) => {
  const { t } = useLanguage();
  if (!row.original.flagged) {
    return null;
  }
  return (
    <StatusBadge tone="warning">
      {row.original.flaggedNote ?? t("weighIn.flagged")}
    </StatusBadge>
  );
};

const weighIn = createListColumns<WeighInRow>();
const weighInColumns = weighIn.columns([
  weighIn.accessor("at", {
    header: listHeader("observations.col.when"),
    cell: DayCell,
    meta: ONE_LINE,
  }),
  weighIn.accessor("weightKg", {
    header: listHeader("weighIn.col.weight"),
    cell: WeightCell,
    meta: { align: "end" },
  }),
  weighIn.accessor((row) => orDash(row.weighedByName), {
    id: "weighedBy",
    header: listHeader("weighIn.col.by"),
  }),
  weighIn.accessor("flagged", {
    header: listHeader("weighIn.flagged"),
    cell: QueriedCell,
  }),
  weighIn.display({
    id: "actions",
    header: ActionsHeader,
    cell: WeighInActionsCell,
    meta: { align: "end" },
  }),
]);

/** A reading on a phone: the figure, whether it was doubted, and when and by whom. */
const WeighInCard = ({ row }: { row: WeighInRow }) => {
  const { t, language } = useLanguage();
  return (
    <HistoryCard
      detail={
        <>
          <span>{formatDate(new Date(row.at), language, "date")}</span>
          {row.weighedByName ? (
            <span>{t("weighIn.by", { name: row.weighedByName })}</span>
          ) : null}
        </>
      }
      trailing={
        correctable(row) ? (
          <WeighInCorrection
            reading={{
              id: row.id,
              weightKg: row.weightKg,
              weighedAt: new Date(row.at),
            }}
          />
        ) : null
      }
      title={
        <>
          <span className="text-base tabular-nums">
            {t("intake.kg", { kg: formatNumber(row.weightKg, language) })}
          </span>
          {row.flagged ? (
            <StatusBadge tone="warning">
              {row.flaggedNote ?? t("weighIn.flagged")}
            </StatusBadge>
          ) : null}
        </>
      }
    />
  );
};

const weighInCard = (row: WeighInRow) => <WeighInCard row={row} />;

/** Every time she has been on the scale: the day, the figure, who read it, and whether the farm doubted it. */
export const WeighInTable = ({
  readings,
  mayCorrect = false,
}: {
  readings: Pick<
    RecordOf<"weighIns">,
    | "id"
    | "weighedAt"
    | "weightKg"
    | "weighedByName"
    | "flagged"
    | "flaggedNote"
    | "byHand"
  >[];
  /** The Owner or the Manager reading, who may put a typed reading right. */
  mayCorrect?: boolean;
}) => {
  const table = useListTable({
    columns: weighInColumns,
    data: readings.map((reading) => ({
      id: reading.id,
      at: momentOf(reading.weighedAt),
      weightKg: reading.weightKg,
      weighedByName: reading.weighedByName,
      flagged: reading.flagged,
      flaggedNote: reading.flaggedNote,
      // Missing from a page kept from before the farm said so: taken as a round's.
      byHand: reading.byHand ?? false,
      mayCorrect,
    })),
    getRowId: (row) => row.id,
  });
  return <HistoryTable card={weighInCard} minWidth="32rem" table={table} />;
};

// What she has been given

interface DoseRow extends Dated {
  given: boolean;
  productNameBn: string;
  productNameEn: string | null;
  fromPrescription: boolean;
  /** Given on somebody's advice, with no course and no Campaign. */
  notPrescribed: boolean;
  /** The Owner or the Manager reading, who may void a dose not prescribed. */
  mayVoid: boolean;
  givenByName: string | null;
}

const GivenAtCell = ({ row }: { row: { original: DoseRow } }) => (
  <SaidDate at={row.original.given ? row.original.at : null} withTime />
);

/** The product in the reader's language — the label is in Bangla, so that is what is kept. */
const ProductCell = ({ row }: { row: { original: DoseRow } }) => {
  const { language } = useLanguage();
  return language === "en" && row.original.productNameEn
    ? row.original.productNameEn
    : row.original.productNameBn;
};

/** Whether a course the Vet wrote gave it, a Campaign over her Pen, or somebody's advice with neither. */
const sourceWord = (row: DoseRow): MessageKey => {
  if (row.fromPrescription) {
    return "prescribe.course";
  }
  return row.notPrescribed ? "dose.give" : "animals.fromCampaign";
};

const SourceCell = ({ row }: { row: { original: DoseRow } }) => {
  const { t } = useLanguage();
  return t(sourceWord(row.original));
};

/** A dose not prescribed is voided from her page: no Step gave it, so there is no Step to put right. */
const DoseActionsCell = ({ row }: { row: { original: DoseRow } }) =>
  row.original.notPrescribed && row.original.mayVoid ? (
    <VoidDoseNotPrescribed id={row.original.id} />
  ) : null;

const dose = createListColumns<DoseRow>();
const doseColumns = dose.columns([
  dose.accessor("at", {
    header: listHeader("observations.col.when"),
    cell: GivenAtCell,
    meta: ONE_LINE,
  }),
  dose.accessor("productNameBn", {
    header: listHeader("prescribe.product"),
    cell: ProductCell,
  }),
  dose.accessor("fromPrescription", {
    header: listHeader("observations.col.from"),
    cell: SourceCell,
  }),
  dose.accessor((row) => orDash(row.givenByName), {
    id: "givenBy",
    header: listHeader("animals.col.givenBy"),
  }),
  dose.display({
    id: "actions",
    header: ActionsHeader,
    cell: DoseActionsCell,
    meta: { align: "end" },
  }),
]);

/** A dose on a phone: what was given, then when, from what, and by whom. */
const DoseCard = ({ row }: { row: DoseRow }) => {
  const { t, language } = useLanguage();
  return (
    <HistoryCard
      detail={
        <>
          {row.given ? (
            <span>{formatDate(new Date(row.at), language, "dateTime")}</span>
          ) : null}
          <span>{t(sourceWord(row))}</span>
          {row.givenByName ? <span>{row.givenByName}</span> : null}
        </>
      }
      trailing={
        row.notPrescribed && row.mayVoid ? (
          <VoidDoseNotPrescribed id={row.id} />
        ) : null
      }
      title={
        language === "en" && row.productNameEn
          ? row.productNameEn
          : row.productNameBn
      }
    />
  );
};

const doseCard = (row: DoseRow) => <DoseCard row={row} />;

/** What she has been given, a course's doses and a Campaign's alike: when, what, from which, and by whom. */
export const DoseTable = ({
  doses,
  mayVoid = false,
}: {
  doses: AnimalDetail["treatments"];
  /** The Owner or the Manager reading. */
  mayVoid?: boolean;
}) => {
  const table = useListTable({
    columns: doseColumns,
    data: doses.map((one) => ({
      id: one.id,
      given: one.givenAt !== null,
      at: one.givenAt ? momentOf(one.givenAt) : 0,
      productNameBn: one.productNameBn,
      productNameEn: one.productNameEn,
      fromPrescription: one.fromPrescription,
      // Missing from a page kept from before the farm said so: taken as a course's or a Campaign's.
      notPrescribed: one.notPrescribed ?? false,
      mayVoid,
      givenByName: one.givenByName,
    })),
    getRowId: (row) => row.id,
  });
  return <HistoryTable card={doseCard} minWidth="36rem" table={table} />;
};

// Moves

interface MoveRow extends Dated {
  fromPenName: string | null;
  toPenName: string;
  reason: string | null;
  instanceId: string | null;
  /** Whether its day may be put right here, by whoever is reading. */
  mayPutRight: boolean;
}

/** The work a Move was part of, where it was part of one; the way to put its day right, where it was written by hand. */
const MoveEnd = ({ row }: { row: MoveRow }) => {
  const { t } = useLanguage();
  if (row.instanceId) {
    return (
      <Link
        className="text-sm font-medium underline-offset-4 hover:underline"
        params={{ instanceId: row.instanceId }}
        to="/work/$instanceId"
      >
        {t("animals.moveFromWork")}
      </Link>
    );
  }
  return row.mayPutRight ? <MoveCorrection move={row} /> : null;
};

const MoveWorkCell = ({ row }: { row: { original: MoveRow } }) => (
  <MoveEnd row={row.original} />
);

const move = createListColumns<MoveRow>();
/** The farm's own words for why she moved — how she came, or that she was weaned — said in the reader's language;
 *  a reason somebody typed is said as they typed it. Shown raw, every animal's first row read "born" on a Bangla page. */
const FARM_MOVE_REASONS: Record<string, MessageKey> = {
  born: "animals.moveReason.born",
  intake: "animals.moveReason.intake",
  registered: "animals.moveReason.registered",
  "opening register": "animals.moveReason.openingRegister",
  weaned: "animals.moveReason.weaned",
};

const ReasonCell = ({ row }: { row: { original: MoveRow } }) => {
  const t = useT();
  const said = row.original.reason;
  if (!said) {
    return <Nothing />;
  }
  const farms = FARM_MOVE_REASONS[said];
  return farms ? t(farms) : said;
};

const moveColumns = move.columns([
  move.accessor("at", {
    header: listHeader("observations.col.when"),
    cell: MomentCell,
    meta: ONE_LINE,
  }),
  move.accessor((row) => orDash(row.fromPenName), {
    id: "fromPen",
    header: listHeader("animals.col.fromPen"),
  }),
  move.accessor("toPenName", { header: listHeader("animals.col.toPen") }),
  move.accessor((row) => orDash(row.reason), {
    id: "reason",
    header: listHeader("animals.reason"),
    cell: ReasonCell,
  }),
  move.display({
    header: ActionsHeader,
    id: "work",
    cell: MoveWorkCell,
    meta: { align: "end" },
  }),
]);

/** A Move on a phone: from which Pen to which, then when and why, with the work that moved her at the end. */
const MoveCard = ({ row }: { row: MoveRow }) => {
  const { t, language } = useLanguage();
  return (
    <HistoryCard
      detail={
        <>
          <span>{formatDate(new Date(row.at), language, "dateTime")}</span>
          {row.reason ? (
            <span>
              {FARM_MOVE_REASONS[row.reason]
                ? t(FARM_MOVE_REASONS[row.reason])
                : row.reason}
            </span>
          ) : null}
        </>
      }
      title={
        row.fromPenName
          ? `${row.fromPenName} → ${row.toPenName}`
          : row.toPenName
      }
      trailing={<MoveEnd row={row} />}
    />
  );
};

const moveCard = (row: MoveRow) => <MoveCard row={row} />;

/** Every Pen she has been in and when she went, with the work that moved her at the end of the row. */
export const MoveTable = ({
  moves,
  mayCorrect,
}: {
  moves: AnimalDetail["moves"];
  /** Whether whoever is reading may put a Move's day right: the Owner and the Manager. */
  mayCorrect: boolean;
}) => {
  const table = useListTable({
    columns: moveColumns,
    data: moves.map((one) => ({
      id: one.id,
      at: momentOf(one.movedAt),
      fromPenName: one.fromPenName,
      toPenName: one.toPenName,
      reason: one.reason,
      instanceId: one.instanceId,
      // How she came is her Intake's, and a crossing is the Side's: only a Move by hand between Pens.
      mayPutRight:
        mayCorrect && one.fromPenName !== null && one.fromSide === one.toSide,
    })),
    getRowId: (row) => row.id,
  });
  return <HistoryTable card={moveCard} minWidth="36rem" table={table} />;
};

// Services

interface ServiceRow extends Dated {
  method: "ai" | "natural";
  sire: string;
  servedBy: string | null;
  /** When the heat it answered was seen; nothing for a service that answered none. */
  heatSeenAt: number | null;
}

const MethodCell = ({ row }: { row: { original: ServiceRow } }) => {
  const { t } = useLanguage();
  return t(row.original.method === "ai" ? "service.ai" : "service.natural");
};

const HeatCell = ({ row }: { row: { original: ServiceRow } }) => (
  <SaidDate at={row.original.heatSeenAt} withTime />
);

const service = createListColumns<ServiceRow>();
const serviceColumns = service.columns([
  service.accessor("at", {
    header: listHeader("observations.col.when"),
    cell: MomentCell,
    meta: ONE_LINE,
  }),
  service.accessor("method", {
    header: listHeader("service.col.method"),
    cell: MethodCell,
  }),
  service.accessor("sire", { header: listHeader("service.sire") }),
  service.accessor((row) => orDash(row.servedBy), {
    id: "servedBy",
    header: listHeader("service.col.servedBy"),
  }),
  service.accessor((row) => row.heatSeenAt ?? undefined, {
    id: "heat",
    header: listHeader("heat.seen"),
    cell: HeatCell,
    meta: ONE_LINE,
  }),
]);

/** A service on a phone: when and how, then the sire, who served her, and the heat it answered. */
const ServiceCard = ({ row }: { row: ServiceRow }) => {
  const { t, language } = useLanguage();
  return (
    <HistoryCard
      detail={
        <>
          <span>
            {t("service.sire")}: {row.sire}
          </span>
          {row.servedBy ? (
            <span>{t("service.servedBy", { name: row.servedBy })}</span>
          ) : null}
          {row.heatSeenAt === null ? null : (
            <span>
              {t("service.afterHeat", {
                when: formatDate(
                  new Date(row.heatSeenAt),
                  language,
                  "dateTime"
                ),
              })}
            </span>
          )}
        </>
      }
      title={`${formatDate(new Date(row.at), language, "dateTime")} · ${t(
        row.method === "ai" ? "service.ai" : "service.natural"
      )}`}
    />
  );
};

const serviceCard = (row: ServiceRow) => <ServiceCard row={row} />;

/** Every time she has been served, beside the heat each one answered. */
export const ServiceTable = ({
  services,
  heats,
}: {
  services: AnimalDetail["services"];
  heats: Pick<RecordOf<"heats">, "id" | "seenAt">[];
}) => {
  const heatSeen = new Map(heats.map((heat) => [heat.id, heat.seenAt]));
  const table = useListTable({
    columns: serviceColumns,
    data: services.map((one) => {
      const answered = one.heatId ? heatSeen.get(one.heatId) : undefined;
      return {
        id: one.id,
        at: momentOf(one.servedAt),
        method: one.method,
        sire: one.sireTagNumber ?? one.sireStraw ?? "—",
        servedBy: one.servedBy,
        heatSeenAt: answered ? momentOf(answered) : null,
      };
    }),
    getRowId: (row) => row.id,
  });
  return <HistoryTable card={serviceCard} minWidth="36rem" table={table} />;
};

// Pregnancy checks

interface CheckRow extends Dated {
  positive: boolean;
  firstServedAt: number;
}

/** What the Vet found, as a word with its color: carrying is good news, not carrying is said plainly. */
const CheckResult = ({ positive }: { positive: boolean }) => {
  const { t } = useLanguage();
  return (
    <StatusBadge tone={positive ? "success" : "neutral"}>
      {t(positive ? "pregnancy.positive" : "pregnancy.negative")}
    </StatusBadge>
  );
};

const ResultCell = ({ row }: { row: { original: CheckRow } }) => (
  <CheckResult positive={row.original.positive} />
);

const ServedOnCell = ({ row }: { row: { original: CheckRow } }) => (
  <SaidDate at={row.original.firstServedAt} withTime />
);

const check = createListColumns<CheckRow>();
const checkColumns = check.columns([
  check.accessor("at", {
    header: listHeader("observations.col.when"),
    cell: DayCell,
    meta: ONE_LINE,
  }),
  check.accessor("positive", {
    header: listHeader("pregnancy.col.result"),
    cell: ResultCell,
  }),
  check.accessor("firstServedAt", {
    header: listHeader("pregnancy.col.servedOn"),
    cell: ServedOnCell,
    meta: ONE_LINE,
  }),
]);

/** A check on a phone: what was found and when, and the service it answered. */
const CheckCard = ({ row }: { row: CheckRow }) => {
  const { t, language } = useLanguage();
  return (
    <HistoryCard
      detail={t("pregnancy.ofService", {
        when: formatDate(new Date(row.firstServedAt), language, "dateTime"),
      })}
      title={
        <>
          <span>{formatDate(new Date(row.at), language, "date")}</span>
          <CheckResult positive={row.positive} />
        </>
      }
    />
  );
};

const checkCard = (row: CheckRow) => <CheckCard row={row} />;

/** What the Vet found each time, and which service it was the answer to. */
export const PregnancyCheckTable = ({
  checks,
}: {
  checks: Pick<
    RecordOf<"pregnancyChecks">,
    "id" | "checkedAt" | "result" | "firstServedAt"
  >[];
}) => {
  const table = useListTable({
    columns: checkColumns,
    data: checks.map((one) => ({
      id: one.id,
      at: momentOf(one.checkedAt),
      positive: one.result === "positive",
      firstServedAt: momentOf(one.firstServedAt),
    })),
    getRowId: (row) => row.id,
  });
  return <HistoryTable card={checkCard} minWidth="28rem" table={table} />;
};

// Calvings

type Calving = RecordOf<"calvings">;

/** A calf as her mother's row names her. */
type Calf = Pick<
  Calving["calves"][number],
  "tagNumber" | "sex" | "calfOutcome"
>;

interface CalvingRow extends Dated {
  ease: Calving["ease"];
  lactationNumber: number;
  calves: Calf[];
}

const EaseCell = ({ row }: { row: { original: CalvingRow } }) => {
  const { t } = useLanguage();
  return t(`calving.ease.${row.original.ease}`);
};

const LactationCell = ({ row }: { row: { original: CalvingRow } }) => {
  const { language } = useLanguage();
  return formatNumber(row.original.lactationNumber, language);
};

/** Each calf by her own number, a stillborn one included. */
const Calves = ({ calves }: { calves: Calf[] }) => {
  const { t } = useLanguage();
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1">
      {calves.map((calf) => (
        <li className="flex items-center gap-1.5" key={calf.tagNumber}>
          <TagLink tagNumber={calf.tagNumber} />
          <span className="text-muted-foreground">
            {t(`animals.sex.${calf.sex}`)}
            {calf.calfOutcome === "stillborn"
              ? ` · ${t("calving.stillborn")}`
              : ""}
          </span>
        </li>
      ))}
    </ul>
  );
};

const CalvesCell = ({ row }: { row: { original: CalvingRow } }) => (
  <Calves calves={row.original.calves} />
);

/** The way to the calf's page, where the calving gave one; twins are each opened by their own number beside them. */
const CalfView = ({
  calves,
  size,
}: {
  calves: Calf[];
  size?: "sm" | "default";
}) => {
  const [calf, ...others] = calves;
  return calf && others.length === 0 ? (
    <ViewAnimal size={size} tagNumber={calf.tagNumber} />
  ) : null;
};

const CalfViewCell = ({ row }: { row: { original: CalvingRow } }) => (
  <CalfView calves={row.original.calves} />
);

const calving = createListColumns<CalvingRow>();
const calvingColumns = calving.columns([
  calving.accessor("at", {
    header: listHeader("observations.col.when"),
    cell: MomentCell,
    meta: ONE_LINE,
  }),
  calving.accessor("ease", {
    header: listHeader("calving.col.ease"),
    cell: EaseCell,
  }),
  calving.accessor("lactationNumber", {
    header: listHeader("calving.col.lactation"),
    cell: LactationCell,
    meta: { align: "end" },
  }),
  calving.display({
    id: "calves",
    header: listHeader("milk.calves"),
    cell: CalvesCell,
  }),
  calving.display({
    id: "view",
    header: ActionsHeader,
    cell: CalfViewCell,
    meta: { align: "end" },
  }),
]);

/** A calving on a phone: when and how it went, the Lactation it began, each calf by her number, and the way to the
 *  calf's page at the side. */
const CalvingCard = ({ row }: { row: CalvingRow }) => {
  const { t, language } = useLanguage();
  return (
    <HistoryCard
      detail={
        <>
          <span>{t("calving.lactation", { number: row.lactationNumber })}</span>
          <Calves calves={row.calves} />
        </>
      }
      title={`${formatDate(new Date(row.at), language, "dateTime")} · ${t(
        `calving.ease.${row.ease}`
      )}`}
      trailing={<CalfView calves={row.calves} size="default" />}
    />
  );
};

const calvingCard = (row: CalvingRow) => <CalvingCard row={row} />;

/** Every time she has calved: when, how it went, which Lactation it began, and what was born. */
export const CalvingTable = ({
  calvings,
}: {
  calvings: (Pick<Calving, "id" | "calvedAt" | "ease" | "lactationNumber"> & {
    calves: Calf[];
  })[];
}) => {
  const table = useListTable({
    columns: calvingColumns,
    data: calvings.map((one) => ({
      id: one.id,
      at: momentOf(one.calvedAt),
      ease: one.ease,
      lactationNumber: one.lactationNumber,
      calves: one.calves,
    })),
    getRowId: (row) => row.id,
  });
  return <HistoryTable card={calvingCard} minWidth="36rem" table={table} />;
};
