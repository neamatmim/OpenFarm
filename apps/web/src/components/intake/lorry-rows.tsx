import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { cn } from "@OpenFarm/ui/lib/utils";
import { Plus, Trash2 } from "lucide-react";

import { useBreeds } from "@/components/breed-field";
import { Section } from "@/components/page";
import { NativeSelect, WorkedOut } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { breedName } from "@/lib/breed";
import { useMoney } from "@/lib/money";

import type { LorryRow } from "./intake-fields";
import { blankRowAfter, lorryMoneyOf, rowsTyped } from "./intake-fields";

/** The figures each row asks for, in the order the seller's slip and the scale give them. */
const FIGURES = [
  { key: "purchasePriceMoney", label: "intake.price", decimal: false },
  { key: "marketTollMoney", label: "intake.market_toll", decimal: false },
  { key: "weightKg", label: "intake.weight", decimal: true },
  { key: "estimatedAgeMonths", label: "intake.age", decimal: false },
] as const;

/** One animal's row: her sex, her figures and her breed, and a way to take the row away. */
const RowFields = ({
  row,
  index,
  refused,
  breeds,
  onEdit,
  onRemove,
}: {
  row: LorryRow;
  index: number;
  /** The farm refused this row when the lorry was sent. */
  refused: boolean;
  breeds: readonly { id: string; name: string }[];
  onEdit: (row: LorryRow) => void;
  onRemove: () => void;
}) => {
  const { t, language } = useLanguage();
  const number = formatNumber(index + 1, language);
  return (
    <li
      className={cn(
        "grid grid-cols-2 items-end gap-2 rounded-lg border p-2 sm:grid-cols-[2.5rem_7rem_repeat(4,minmax(0,1fr))_9rem_2.5rem]",
        refused && "border-destructive bg-destructive/5"
      )}
    >
      <span className="text-muted-foreground self-center text-sm tabular-nums">
        {t("intake.manyRow", { number })}
      </span>
      <NativeSelect
        aria-label={t("animals.sex")}
        onChange={(event) =>
          onEdit({
            ...row,
            sex: event.target.value === "female" ? "female" : "male",
          })
        }
        value={row.sex}
      >
        <option value="male">{t("animals.sex.male")}</option>
        <option value="female">{t("animals.sex.female")}</option>
      </NativeSelect>
      {FIGURES.map((figure) => (
        <Input
          aria-label={t(figure.label)}
          inputMode={figure.decimal ? "decimal" : "numeric"}
          key={figure.key}
          min={0}
          onChange={(event) =>
            onEdit({ ...row, [figure.key]: event.target.value })
          }
          placeholder={t(figure.label)}
          step={figure.decimal ? "0.1" : "1"}
          type="number"
          value={row[figure.key]}
        />
      ))}
      <NativeSelect
        aria-label={t("animals.breed")}
        onChange={(event) => onEdit({ ...row, breedId: event.target.value })}
        value={row.breedId}
      >
        <option value="">{t("breeds.choose")}</option>
        {breeds.map((one) => (
          <option key={one.id} value={one.id}>
            {one.name}
          </option>
        ))}
      </NativeSelect>
      <Button
        aria-label={t("intake.manyRemove", { number })}
        onClick={onRemove}
        size="icon"
        type="button"
        variant="ghost"
      >
        <Trash2 aria-hidden />
      </Button>
    </li>
  );
};

/**
 * Several animals off one lorry, a row each (the Owner, 2026-12-02): her sex, price, toll, weight, age and breed —
 * what the seller's slip and the scale give for her alone. What the lorry shares is asked once, above. A new row starts
 * as the one above it was, and the lorry's total is worked out as it is typed, for checking against the seller's slip.
 */
export const LorryRows = ({
  rows,
  refusedRow,
  onRows,
}: {
  rows: readonly LorryRow[];
  /** The row the farm refused, counted from one, while its refusal is said. */
  refusedRow: number | null;
  onRows: (rows: LorryRow[]) => void;
}) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const breeds = useBreeds();
  const offered = (breeds.data ?? [])
    .filter((one) => one.retiredAt === null)
    .map((one) => ({ id: one.id, name: breedName(one, language) ?? "" }))
    .toSorted((a, b) => a.name.localeCompare(b.name, language));
  const typed = rowsTyped(rows);
  return (
    <Section
      description={t("intake.manyHint")}
      id="intake-many"
      title={t("intake.manyTitle")}
    >
      <ul className="flex flex-col gap-2">
        {rows.map((row, index) => (
          <RowFields
            breeds={offered}
            // oxlint-disable-next-line react/no-array-index-key -- a row is its place on the lorry; it has no other name
            key={index}
            index={index}
            onEdit={(edited) =>
              onRows(rows.map((one, at) => (at === index ? edited : one)))
            }
            onRemove={() => onRows(rows.filter((_, at) => at !== index))}
            refused={refusedRow === index + 1}
            row={row}
          />
        ))}
      </ul>
      <Button
        className="self-start"
        onClick={() => onRows([...rows, blankRowAfter(rows.at(-1))])}
        size="sm"
        type="button"
        variant="outline"
      >
        <Plus aria-hidden data-icon="inline-start" />
        {t("intake.manyAdd")}
      </Button>
      {typed.length === 0 ? null : (
        <WorkedOut>
          {t("intake.manyTotal", {
            count: formatNumber(typed.length, language),
            money: asMoney(lorryMoneyOf(rows)),
          })}
        </WorkedOut>
      )}
    </Section>
  );
};
