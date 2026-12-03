import { addDays, farmDayOf, farmDaysApart } from "@OpenFarm/domain";
import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, Utensils } from "lucide-react";
import { useState } from "react";

import { useCorrecting } from "@/components/correction-dialog";
import {
  ActionsHeader,
  DataTable,
  createListColumns,
  listHeader,
  useListTable,
} from "@/components/data-table";
import {
  EmptyState,
  Loaded,
  Section,
  StatusBadge,
  TableSkeleton,
} from "@/components/page";
import {
  FormDialog,
  FormField,
  NativeSelect,
  RowMenu,
} from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { choice, day, optionalDay } from "@/lib/correcting";
import { isChangedSince } from "@/lib/correction-refusal";
import { namesIn } from "@/lib/names-in";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

import type { RationRow } from "./feed-types";
import { rationNamed } from "./feed-types";

// Which Ration a Pen was on, from which day to which (the Owner, 2026-12-04): read, written up when it was missed, put
// right and taken out. The farm keeps one Ration a Pen at a time, and moves the days beside the one put right.

type Spell = Awaited<
  ReturnType<typeof orpc.feed.rations.spells.list.call>
>[number];

/** What the page is doing to which spell. */
interface Act {
  kind: "correct" | "remove";
  spell: Spell;
}

interface SpellRow extends Spell {
  handleAct: (act: Act) => void;
}

interface SpellCell {
  row: { original: SpellRow };
}

/** A farm day in the reader's words. */
const useDaySaid = () => {
  const { language } = useLanguage();
  return (said: string) =>
    formatDate(new Date(`${said}T06:00:00.000Z`), language, "date");
};

/** How many days the Pen was on it, the first and the last counted. */
const daysOn = (spell: Spell): number =>
  farmDaysApart(spell.fromDay, spell.untilDay ?? farmDayOf(new Date())) + 1;

const RationCell = ({ row }: SpellCell) => {
  const { language } = useLanguage();
  return (
    <span className="font-medium">{namesIn(row.original, language).shown}</span>
  );
};

const FromCell = ({ row }: SpellCell) => {
  const daySaid = useDaySaid();
  return <span>{daySaid(row.original.fromDay)}</span>;
};

/** Its last day, or that the Pen is on it. */
const UntilCell = ({ row }: SpellCell) => {
  const { t } = useLanguage();
  const daySaid = useDaySaid();
  const { untilDay } = row.original;
  return untilDay === null ? (
    <StatusBadge tone="success">{t("rationSpells.running")}</StatusBadge>
  ) : (
    <span>{daySaid(untilDay)}</span>
  );
};

const DaysCell = ({ row }: SpellCell) => {
  const { t, language } = useLanguage();
  return (
    <span className="whitespace-nowrap tabular-nums">
      {t("drugs.days", { count: formatNumber(daysOn(row.original), language) })}
    </span>
  );
};

const ActsCell = ({ row }: SpellCell) => {
  const { t, language } = useLanguage();
  const { handleAct, ...spell } = row.original;
  return (
    <RowMenu
      actions={[
        {
          label: t("rationSpells.correct"),
          icon: Pencil,
          handleSelect: () => handleAct({ kind: "correct", spell }),
        },
        {
          label: t("rationSpells.remove"),
          icon: Trash2,
          handleSelect: () => handleAct({ kind: "remove", spell }),
          destructive: true,
        },
      ]}
      label={namesIn(spell, language).shown}
    />
  );
};

const column = createListColumns<SpellRow>();
const spellColumns = column.columns([
  column.accessor((spell) => spell.nameBn, {
    id: "ration",
    header: listHeader("rationSpells.col.ration"),
    cell: RationCell,
  }),
  column.accessor((spell) => spell.fromDay, {
    id: "from",
    header: listHeader("rationSpells.col.from"),
    cell: FromCell,
  }),
  column.accessor((spell) => spell.untilDay ?? "9999", {
    id: "until",
    header: listHeader("rationSpells.col.until"),
    cell: UntilCell,
  }),
  column.accessor(daysOn, {
    id: "days",
    header: listHeader("rationSpells.col.days"),
    cell: DaysCell,
    meta: { align: "end" },
  }),
  column.display({
    id: "acts",
    header: ActionsHeader,
    cell: ActsCell,
    meta: { align: "end" },
  }),
]);

/** One spell on a phone: the Ration, its days beneath, and its acts. */
const SpellCard = ({ spell }: { spell: SpellRow }) => {
  const row = { original: spell };
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="flex min-w-0 flex-col gap-1 text-sm">
        <RationCell row={row} />
        <span className="text-muted-foreground flex flex-wrap items-center gap-1.5">
          <FromCell row={row} />
          <span aria-hidden>–</span>
          <UntilCell row={row} />
          <span aria-hidden>·</span>
          <DaysCell row={row} />
        </span>
      </span>
      <ActsCell row={row} />
    </div>
  );
};

const spellCard = (spell: SpellRow) => <SpellCard spell={spell} />;

/** The Ration a spell is of, any of the farm's: a Pen may have been on one retired since. */
const RationField = ({
  id,
  rations,
  value,
  onChange,
}: {
  id: string;
  rations: readonly RationRow[];
  value: string;
  onChange: (rationId: string) => void;
}) => {
  const { t, language } = useLanguage();
  return (
    <FormField id={id} label={t("rationSpells.col.ration")}>
      <NativeSelect
        id={id}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        {rations.map((one) => (
          <option key={one.id} value={one.id}>
            {namesIn(rationNamed(one), language).shown}
            {one.retiredAt ? ` · ${t("feed.retired")}` : ""}
          </option>
        ))}
      </NativeSelect>
    </FormField>
  );
};

/** A spell's first day and its last, the last left empty for a Ration still running, or one the next took over from. */
const DaysFields = ({
  id,
  from,
  until,
  onFrom,
  onUntil,
}: {
  id: string;
  from: string;
  until: string;
  onFrom: (said: string) => void;
  onUntil: (said: string) => void;
}) => {
  const { t } = useLanguage();
  const today = farmDayOf(new Date());
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <FormField id={`${id}-from`} label={t("rationSpells.col.from")}>
          <Input
            id={`${id}-from`}
            max={today}
            onChange={(event) => onFrom(event.target.value)}
            required
            type="date"
            value={from}
          />
        </FormField>
        <FormField id={`${id}-until`} label={t("rationSpells.col.until")}>
          <Input
            id={`${id}-until`}
            max={today}
            onChange={(event) => onUntil(event.target.value)}
            type="date"
            value={until}
          />
        </FormField>
      </div>
      <p className="text-muted-foreground text-xs">
        {t("rationSpells.untilHint")}
      </p>
    </>
  );
};

/** Why, asked of every correction: the trail keeps it beside what the record said. */
const WhyField = ({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (said: string) => void;
}) => {
  const { t } = useLanguage();
  return (
    <FormField id={id} label={t("correct.why")}>
      <Input
        id={id}
        maxLength={200}
        onChange={(event) => onChange(event.target.value)}
        required
        value={value}
      />
    </FormField>
  );
};

/** A Ration the Pen was on and nobody wrote. */
const AddSpellDialog = ({
  penId,
  penName,
  rations,
  open,
  onOpenChange,
}: {
  penId: string;
  penName: string;
  rations: readonly RationRow[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t } = useLanguage();
  const refused = useRefused();
  const [rationId, setRationId] = useState(rations[0]?.id ?? "");
  const [from, setFrom] = useState("");
  const [until, setUntil] = useState("");
  const add = useMutation(
    orpc.feed.rations.spells.add.mutationOptions({
      onSuccess: () => {
        toast.success(t("rationSpells.added"));
        onOpenChange(false);
      },
      onError: refused,
    })
  );
  return (
    <FormDialog
      description={t("rationSpells.addHint")}
      onOpenChange={onOpenChange}
      onSubmit={() =>
        add.mutate({
          penId,
          rationId,
          fromDay: from,
          ...(until ? { untilDay: until } : {}),
        })
      }
      open={open}
      pending={add.isPending}
      ready={rationId !== "" && from !== ""}
      submitLabel={t("common.save")}
      title={`${t("rationSpells.add")} — ${penName}`}
    >
      <RationField
        id="add-spell-ration"
        onChange={setRationId}
        rations={rations}
        value={rationId}
      />
      <DaysFields
        from={from}
        id="add-spell"
        onFrom={setFrom}
        onUntil={setUntil}
        until={until}
      />
    </FormDialog>
  );
};

/** Somebody put the history right since the page was drawn: the dialog closes and the page is read again (ADR 0005). */
const useHistoryRefused = (onClose: () => void) => {
  const refused = useRefused();
  const queryClient = useQueryClient();
  return async (error: unknown) => {
    if (isChangedSince(error)) {
      onClose();
      await queryClient.invalidateQueries();
    }
    refused(error);
  };
};

/** A spell put right: its Ration, its days, or both. */
const CorrectSpellDialog = ({
  spell,
  rations,
  onClose,
}: {
  spell: Spell;
  rations: readonly RationRow[];
  onClose: () => void;
}) => {
  const { t, language } = useLanguage();
  const handleRefused = useHistoryRefused(onClose);
  const [reason, setReason] = useState("");
  const correcting = useCorrecting({
    rationId: choice(spell.rationId),
    fromDay: day(new Date(`${spell.fromDay}T06:00:00.000Z`)),
    untilDay: optionalDay(spell.untilDay),
  });
  const correct = useMutation(
    orpc.feed.rations.spells.correct.mutationOptions({
      onSuccess: () => {
        toast.success(t("correct.saved"));
        onClose();
      },
      onError: handleRefused,
    })
  );
  return (
    <FormDialog
      description={t("rationSpells.correctHint")}
      onOpenChange={onClose}
      onSubmit={() =>
        correct.mutate({
          id: spell.id,
          reason: reason.trim(),
          changes: correcting.changes(),
        })
      }
      open
      pending={correct.isPending}
      ready={correcting.changed && reason.trim() !== ""}
      submitLabel={t("correct.save")}
      title={`${t("rationSpells.correct")} — ${namesIn(spell, language).shown}`}
    >
      <RationField
        id="correct-spell-ration"
        onChange={(value) => correcting.set("rationId", value)}
        rations={rations}
        value={correcting.typed.rationId ?? ""}
      />
      <DaysFields
        from={correcting.typed.fromDay ?? ""}
        id="correct-spell"
        onFrom={(value) => correcting.set("fromDay", value)}
        onUntil={(value) => correcting.set("untilDay", value)}
        until={correcting.typed.untilDay ?? ""}
      />
      <WhyField id="correct-spell-why" onChange={setReason} value={reason} />
    </FormDialog>
  );
};

/** Whether one spell ended where the other began: the same day, or the day before it. */
const tookOverFrom = (earlier: Spell | undefined, later: Spell): boolean =>
  earlier?.untilDay === later.fromDay ||
  earlier?.untilDay === addDays(later.fromDay, -1);

/** A spell that never was, taken out — with what the Pen is then said to have been on in its place. */
const RemoveSpellDialog = ({
  spell,
  before,
  onClose,
}: {
  spell: Spell;
  /** The one before it in the Pen's history. */
  before: Spell | undefined;
  onClose: () => void;
}) => {
  const { t, language } = useLanguage();
  const handleRefused = useHistoryRefused(onClose);
  const [reason, setReason] = useState("");
  const remove = useMutation(
    orpc.feed.rations.spells.remove.mutationOptions({
      onSuccess: () => {
        toast.success(t("rationSpells.removed"));
        onClose();
      },
      onError: handleRefused,
    })
  );
  return (
    <FormDialog
      description={
        before && tookOverFrom(before, spell)
          ? t("rationSpells.removeGoesOn", {
              ration: namesIn(before, language).shown,
            })
          : t("rationSpells.removeLeavesNone")
      }
      onOpenChange={onClose}
      onSubmit={() => remove.mutate({ id: spell.id, reason: reason.trim() })}
      open
      pending={remove.isPending}
      ready={reason.trim() !== ""}
      submitLabel={t("rationSpells.remove")}
      title={`${t("rationSpells.remove")} — ${namesIn(spell, language).shown}`}
    >
      <WhyField id="remove-spell-why" onChange={setReason} value={reason} />
    </FormDialog>
  );
};

/** A Pen's Ration history, the latest first. */
export const RationHistory = ({
  pen,
  rations,
}: {
  pen: { id: string; name: string };
  rations: readonly RationRow[];
}) => {
  const { t } = useLanguage();
  const spells = useQuery(
    orpc.feed.rations.spells.list.queryOptions({ input: { penId: pen.id } })
  );
  const [adding, setAdding] = useState(false);
  const [act, setAct] = useState<Act | null>(null);
  const listed = spells.data ?? [];
  const table = useListTable({
    columns: spellColumns,
    data: listed.map((spell) => ({ ...spell, handleAct: setAct })),
    getRowId: (spell) => spell.id,
  });
  const beforeIt = act
    ? listed[listed.findIndex((one) => one.id === act.spell.id) + 1]
    : undefined;
  const handleClose = () => setAct(null);
  return (
    <Section
      action={
        rations.length > 0 ? (
          <Button
            onClick={() => setAdding(true)}
            type="button"
            variant="outline"
          >
            <Plus aria-hidden data-icon="inline-start" />
            {t("rationSpells.add")}
          </Button>
        ) : null
      }
      description={t("rationSpells.hint")}
      title={t("rationSpells.title", { pen: pen.name })}
    >
      <Loaded query={spells} skeleton={<TableSkeleton rows={3} />}>
        {listed.length === 0 ? (
          <EmptyState bare icon={Utensils} title={t("rationSpells.none")} />
        ) : (
          <DataTable card={spellCard} pageSize={10} table={table} />
        )}
      </Loaded>
      {/* Mounted afresh each time, so one spell's days are never the start of the next. */}
      <AddSpellDialog
        key={adding ? "adding" : "shut"}
        onOpenChange={setAdding}
        open={adding}
        penId={pen.id}
        penName={pen.name}
        rations={rations}
      />
      {act?.kind === "correct" ? (
        <CorrectSpellDialog
          key={act.spell.id}
          onClose={handleClose}
          rations={rations}
          spell={act.spell}
        />
      ) : null}
      {act?.kind === "remove" ? (
        <RemoveSpellDialog
          before={beforeIt}
          key={act.spell.id}
          onClose={handleClose}
          spell={act.spell}
        />
      ) : null}
    </Section>
  );
};

/** A Pen put on a Ration, and from which day: today, or the day it was changed where it is written up later. */
export const PutOnRation = ({
  pen,
  ration,
}: {
  pen: { id: string; name: string } | undefined;
  ration: RationRow;
}) => {
  const { t, language } = useLanguage();
  const refused = useRefused();
  const today = farmDayOf(new Date());
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(today);
  const assign = useMutation(
    orpc.feed.rations.assign.mutationOptions({
      onSuccess: () => {
        toast.success(t("rationSpells.putOn"));
        setOpen(false);
      },
      onError: refused,
    })
  );
  return (
    <>
      <Button
        disabled={pen === undefined}
        onClick={() => {
          setFrom(today);
          setOpen(true);
        }}
        size="sm"
        type="button"
        variant="outline"
      >
        {t("feed.assign")}
      </Button>
      <FormDialog
        description={t("rationSpells.putOnHint")}
        onOpenChange={setOpen}
        onSubmit={() => {
          if (pen) {
            assign.mutate({
              penId: pen.id,
              rationId: ration.id,
              // Today is now, as the farm writes it.
              ...(from === today ? {} : { fromDay: from }),
            });
          }
        }}
        open={open}
        pending={assign.isPending}
        ready={from !== ""}
        submitLabel={t("feed.assign")}
        title={`${namesIn(rationNamed(ration), language).shown} — ${pen?.name ?? ""}`}
      >
        <FormField
          id={`put-on-${ration.id}`}
          label={t("rationSpells.col.from")}
        >
          <Input
            id={`put-on-${ration.id}`}
            max={today}
            onChange={(event) => setFrom(event.target.value)}
            required
            type="date"
            value={from}
          />
        </FormField>
      </FormDialog>
    </>
  );
};
