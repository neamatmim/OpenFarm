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

import type { IntakeFields, LorryRow } from "./intake-fields";
import { blankRowAfter, lorryMoneyOf, rowsTyped } from "./intake-fields";
import { useSuggestedTarget } from "./suggested-target";

/** Where a row's boxes stand where there is room, so the headings above line up with them. */
const ROW_COLUMNS =
  "sm:grid-cols-[2.5rem_6.5rem_repeat(4,minmax(0,1fr))_8.5rem_minmax(0,1fr)_2.5rem]";

/** The headings over the rows where there is room: on a phone each box says what it is inside it. */
const RowHeadings = () => {
  const { t } = useLanguage();
  const headings = [
    t("intake.manyRowHeading"),
    t("animals.sex"),
    t("intake.price"),
    t("intake.market_toll"),
    t("intake.weight"),
    t("intake.age"),
    t("animals.breed"),
    t("intake.targetWeight"),
  ];
  return (
    <div
      aria-hidden
      className={cn(
        "text-muted-foreground hidden gap-2 px-2 text-xs sm:grid",
        ROW_COLUMNS
      )}
    >
      {headings.map((heading) => (
        <span className="truncate" key={heading}>
          {heading}
        </span>
      ))}
    </div>
  );
};

/** The figures each row asks for, in the order the seller's slip and the scale give them; her target comes after her
 *  breed. */
const FIGURES = [
  { key: "purchasePriceMoney", label: "intake.price", decimal: false },
  { key: "marketTollMoney", label: "intake.market_toll", decimal: false },
  { key: "weightKg", label: "intake.weight", decimal: true },
  { key: "estimatedAgeMonths", label: "intake.age", decimal: false },
] as const;

/**
 * What the empty target box says: what the farm's Rations suggest she weigh by her window, for her weight — the figure
 * saved when nobody types one — or, where no Ration says, that the farm's own target is used.
 */
const useTargetPlaceholder = (row: LorryRow, lorry: IntakeFields): string => {
  const { t, language } = useLanguage();
  const suggested = useSuggestedTarget({
    ...lorry,
    sex: row.sex,
    breedId: row.breedId,
    weightKg: row.weightKg,
  });
  return suggested
    ? formatNumber(suggested.lowKg, language)
    : t("intake.manyTargetFarms");
};

/** One animal's row: her sex, her figures, her breed and her target, and a way to take the row away. */
const RowFields = ({
  row,
  lorry,
  index,
  refused,
  breeds,
  onEdit,
  onRemove,
}: {
  row: LorryRow;
  /** What the lorry shares, which what she should weigh by her window is worked out with. */
  lorry: IntakeFields;
  index: number;
  /** The farm refused this row when the lorry was sent. */
  refused: boolean;
  breeds: readonly { id: string; name: string }[];
  onEdit: (row: LorryRow) => void;
  onRemove: () => void;
}) => {
  const { t, language } = useLanguage();
  const number = formatNumber(index + 1, language);
  const targetPlaceholder = useTargetPlaceholder(row, lorry);
  return (
    <li
      className={cn(
        "grid grid-cols-2 items-end gap-2 rounded-lg border p-2",
        ROW_COLUMNS,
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
      <Input
        aria-label={t("intake.targetWeight")}
        inputMode="decimal"
        min={0}
        onChange={(event) =>
          onEdit({ ...row, targetWeightKg: event.target.value })
        }
        placeholder={targetPlaceholder}
        step="0.1"
        type="number"
        value={row.targetWeightKg}
      />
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
 * what the seller's slip and the scale give for her alone — and what she is fed towards, blank for what the Rations
 * suggest for her weight. What the lorry shares is asked once, above. A new row starts
 * as the one above it was, and the lorry's total is worked out as it is typed, for checking against the seller's slip.
 */
export const LorryRows = ({
  rows,
  lorry,
  refusedRow,
  onRows,
}: {
  rows: readonly LorryRow[];
  /** What the lorry shares, as the sheet reads it: whose they are and their window, for each one's suggested target. */
  lorry: IntakeFields;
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
      <RowHeadings />
      <ul className="flex flex-col gap-2">
        {rows.map((row, index) => (
          <RowFields
            breeds={offered}
            // oxlint-disable-next-line react/no-array-index-key -- a row is its place on the lorry; it has no other name
            key={index}
            index={index}
            lorry={lorry}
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
