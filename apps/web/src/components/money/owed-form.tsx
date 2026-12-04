import { farmDayOf } from "@OpenFarm/domain";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useMutation, useQuery } from "@tanstack/react-query";
import { BookOpenCheck, Plus, X } from "lucide-react";
import { useRef, useState } from "react";

import { PersonPicker } from "@/components/counterparties/person-picker";
import type { SideChoice } from "@/components/money/side-field";
import { SideField } from "@/components/money/side-field";
import { FormField, FormSheet, NativeSelect } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { namesIn } from "@/lib/names-in";
import { useSaveKey } from "@/lib/save-key";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

// What is owed, written many at once: what buyers owed the farm before it used the app, or what the farm owes anybody —
// before the app or since — on a bill with no load written here behind it. One form for both, since the paper it is read
// from is one list of names and sums either way.

/** One of them as it is typed. */
interface Row {
  id: number;
  name: string;
  phone: string;
  kind: "cattle" | "milk";
  /** What a bill is for, by its Category: the first offered, feed, until another is chosen. */
  categoryId: string;
  side: SideChoice;
  amount: string;
  owedOn: string;
  /** The day a buyer promised, or a bill falls due. */
  by: string;
  /** What it was for, or the bill's number. */
  words: string;
}

const emptyRow = (id: number): Row => ({
  id,
  name: "",
  phone: "",
  kind: "cattle",
  categoryId: "",
  side: "",
  amount: "",
  owedOn: "",
  by: "",
  words: "",
});

const isUntouched = (row: Row): boolean =>
  [row.name, row.phone, row.amount, row.owedOn, row.by, row.words].every(
    (one) => one.trim() === ""
  );

const isWhole = (row: Row): boolean =>
  row.name.trim() !== "" && Number(row.amount) > 0 && row.owedOn !== "";

/** What is sent of either: whom, how much and since when. */
const asSent = (row: Row) => ({
  name: row.name.trim(),
  ...(row.phone.trim() === "" ? {} : { phone: row.phone.trim() }),
  amountMoney: Number(row.amount),
  owedOn: row.owedOn,
});

/** Which row a refusal is about, counted from one as the farm counts them. */
const rowOf = (error: unknown): number | null => {
  const row = (error as { data?: { row?: unknown } })?.data?.row;
  return typeof row === "number" ? row : null;
};

type Who = "buyer" | "supplier";

/** A Category a supplier may be owed under. */
type BillCategory = Awaited<
  ReturnType<typeof orpc.suppliers.billCategories.call>
>[number];

/** What the form calls each thing, for a buyer who owes the farm and for a supplier it owes. */
const WORDS = {
  buyer: {
    open: "opening.buyers.open",
    hint: "opening.buyers.hint",
    name: "receivable.buyer",
    by: "receivable.promisedByOptional",
    words: "opening.buyers.for",
    another: "opening.buyers.another",
    saved: "opening.saved",
  },
  supplier: {
    open: "bills.open",
    hint: "bills.hint",
    name: "bills.name",
    by: "bills.due",
    words: "bills.number",
    another: "bills.another",
    saved: "bills.saved",
  },
} as const;

/** What a supplier's bill is for, and — where that is charged to the animals — whose Side's. */
const WhatFor = ({
  id,
  row,
  categories,
  onTyped,
}: {
  id: string;
  row: Row;
  categories: readonly BillCategory[];
  onTyped: (typed: Partial<Row>) => void;
}) => {
  const { t, language } = useLanguage();
  const chosen =
    categories.find((one) => one.id === row.categoryId) ?? categories[0];
  return (
    <>
      <FormField id={`${id}-category`} label={t("bills.for")}>
        <NativeSelect
          id={`${id}-category`}
          onChange={(event) =>
            onTyped({ categoryId: event.target.value, side: "" })
          }
          value={chosen?.id ?? ""}
        >
          {categories.map((one) => (
            <option key={one.id} value={one.id}>
              {namesIn(one, language).shown}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      {chosen?.chargedToAnimals ? (
        <SideField
          id={`${id}-side`}
          onChange={(side) => onTyped({ side })}
          value={row.side}
        />
      ) : null}
    </>
  );
};

const TheRow = ({
  who,
  row,
  categories,
  wrong,
  onTyped,
  onRemove,
}: {
  who: Who;
  row: Row;
  /** What a supplier's bill may be for; none asked of a buyer. */
  categories: readonly BillCategory[];
  /** The farm refused what this one says. */
  wrong: boolean;
  onTyped: (typed: Partial<Row>) => void;
  /** Nothing where it is the only one. */
  onRemove?: () => void;
}) => {
  const { t } = useLanguage();
  const words = WORDS[who];
  const id = `opening-${row.id}`;
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-md border p-3",
        wrong && "border-destructive"
      )}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <FormField id={`${id}-name`} label={t(words.name)}>
            <PersonPicker
              as={who}
              chosenId=""
              id={`${id}-name`}
              name={row.name}
              onChoose={(him) =>
                onTyped({ name: him.name, phone: him.phone ?? row.phone })
              }
              onType={(name) => onTyped({ name })}
            />
          </FormField>
        </div>
        {onRemove ? (
          <Button
            aria-label={t("opening.remove")}
            onClick={onRemove}
            size="icon"
            type="button"
            variant="ghost"
          >
            <X aria-hidden />
          </Button>
        ) : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id={`${id}-amount`} label={t("opening.amount")}>
          <Input
            id={`${id}-amount`}
            inputMode="decimal"
            min={0}
            onChange={(event) => onTyped({ amount: event.target.value })}
            step="0.01"
            type="number"
            value={row.amount}
          />
        </FormField>
        <FormField id={`${id}-phone`} label={t("opening.phone")}>
          <Input
            id={`${id}-phone`}
            inputMode="tel"
            maxLength={40}
            onChange={(event) => onTyped({ phone: event.target.value })}
            value={row.phone}
          />
        </FormField>
        <FormField id={`${id}-owed-on`} label={t("opening.owedOn")}>
          <Input
            id={`${id}-owed-on`}
            max={farmDayOf(new Date())}
            onChange={(event) => onTyped({ owedOn: event.target.value })}
            type="date"
            value={row.owedOn}
          />
        </FormField>
        <FormField
          hint={who === "supplier" ? t("bills.dueHint") : undefined}
          id={`${id}-by`}
          label={t(words.by)}
        >
          <Input
            id={`${id}-by`}
            min={row.owedOn || undefined}
            onChange={(event) => onTyped({ by: event.target.value })}
            type="date"
            value={row.by}
          />
        </FormField>
        {who === "buyer" ? (
          <FormField id={`${id}-kind`} label={t("receivable.kind")}>
            <NativeSelect
              id={`${id}-kind`}
              onChange={(event) =>
                onTyped({
                  kind: event.target.value === "milk" ? "milk" : "cattle",
                })
              }
              value={row.kind}
            >
              <option value="cattle">{t("receivable.kind.cattle")}</option>
              <option value="milk">{t("receivable.kind.milk")}</option>
            </NativeSelect>
          </FormField>
        ) : (
          <WhatFor
            categories={categories}
            id={id}
            onTyped={onTyped}
            row={row}
          />
        )}
        <FormField id={`${id}-words`} label={t(words.words)}>
          <Input
            autoComplete="off"
            id={`${id}-words`}
            maxLength={who === "buyer" ? 300 : 120}
            onChange={(event) => onTyped({ words: event.target.value })}
            value={row.words}
          />
        </FormField>
      </div>
    </div>
  );
};

/** The rows as they are typed: at least one, each under its own id. */
const useRows = () => {
  const next = useRef(1);
  const [rows, setRows] = useState<Row[]>([emptyRow(0)]);
  const fresh = () => {
    const row = emptyRow(next.current);
    next.current += 1;
    return row;
  };
  return {
    rows,
    handleAdd: () => setRows((all) => [...all, fresh()]),
    handleClear: () => setRows([fresh()]),
    remove: (id: number) =>
      setRows((all) => all.filter((one) => one.id !== id)),
    type: (id: number, typed: Partial<Row>) =>
      setRows((all) =>
        all.map((one) => (one.id === id ? { ...one, ...typed } : one))
      ),
  };
};

/**
 * The form many sums owed are written in and the button that opens it, beside the list they will stand in: buyers' from
 * before the app, the Owner's alone, or suppliers' bills, the Manager's too. All of it is written or none, and a row the
 * farm refuses is marked.
 */
export const OwedForm = ({ who }: { who: Who }) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const words = WORDS[who];
  const [open, setOpen] = useState(false);
  const [wrongRow, setWrongRow] = useState<number | null>(null);
  const form = useRows();
  const save = useSaveKey();
  const categories = useQuery({
    ...orpc.suppliers.billCategories.queryOptions(),
    enabled: open && who === "supplier",
  });
  const handlers = {
    onError: (error: unknown) => {
      setWrongRow(rowOf(error));
      save.refused(error);
    },
    onSuccess: () => {
      save.saved();
      setWrongRow(null);
      form.handleClear();
      setOpen(false);
      toast.success(t(words.saved));
    },
  };
  const buyers = useMutation(
    orpc.receivables.writeOpening.mutationOptions(handlers)
  );
  const suppliers = useMutation(
    orpc.suppliers.writeBills.mutationOptions(handlers)
  );
  // A row nobody touched is not one: the last one added, left empty, stops nothing.
  const written = form.rows.filter((one) => !isUntouched(one));
  const total = written.reduce((sum, one) => sum + Number(one.amount), 0);
  const handleSubmit = () => {
    if (who === "buyer") {
      buyers.mutate({
        key: save.key,
        rows: written.map((one) => ({
          ...asSent(one),
          kind: one.kind,
          ...(one.by === "" ? {} : { promisedBy: one.by }),
          ...(one.words.trim() === "" ? {} : { note: one.words.trim() }),
        })),
      });
      return;
    }
    suppliers.mutate({
      key: save.key,
      rows: written.map((one) => ({
        ...asSent(one),
        ...(one.by === "" ? {} : { dueOn: one.by }),
        ...(one.words.trim() === "" ? {} : { number: one.words.trim() }),
        ...(one.categoryId === "" ? {} : { categoryId: one.categoryId }),
        ...(one.side === "" ? {} : { side: one.side }),
      })),
    });
  };
  return (
    <>
      <Button onClick={() => setOpen(true)} type="button" variant="outline">
        <BookOpenCheck aria-hidden data-icon="inline-start" />
        {t(words.open)}
      </Button>
      <FormSheet
        description={t(words.hint)}
        onOpenChange={setOpen}
        onSubmit={handleSubmit}
        open={open}
        pending={buyers.isPending || suppliers.isPending}
        ready={written.length > 0 && written.every(isWhole)}
        submitLabel={t("opening.save")}
        title={t(words.open)}
      >
        <div className="flex flex-col gap-3">
          {form.rows.map((row) => (
            <TheRow
              key={row.id}
              onRemove={
                form.rows.length === 1
                  ? undefined
                  : () => {
                      setWrongRow(null);
                      form.remove(row.id);
                    }
              }
              onTyped={(typed) => form.type(row.id, typed)}
              categories={categories.data ?? []}
              row={row}
              who={who}
              wrong={wrongRow !== null && written[wrongRow - 1]?.id === row.id}
            />
          ))}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button onClick={form.handleAdd} type="button" variant="outline">
              <Plus aria-hidden data-icon="inline-start" />
              {t(words.another)}
            </Button>
            <span className="text-sm font-medium tabular-nums">
              {t("opening.total", { amount: asMoney(total) })}
            </span>
          </div>
        </div>
      </FormSheet>
    </>
  );
};
