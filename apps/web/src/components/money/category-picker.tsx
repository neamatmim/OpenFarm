import { Button } from "@OpenFarm/ui/components/button";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { useState } from "react";

import { categoryName } from "@/components/money";
import { FormField, NativeSelect } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { categoriesFor } from "@/lib/category-order";

interface Pickable {
  id: string;
  nameBn: string;
  nameEn: string | null;
  direction: string;
  outsideTheResults?: boolean | undefined;
  timesLately?: number | undefined;
}

const WAYS = [
  { value: "in", label: "byHand.cameIn", icon: ArrowDownLeft },
  { value: "out", label: "byHand.wentOut", icon: ArrowUpRight },
] as const;

/**
 * Which way the money went, and then what for: one press and a short list, with what the farm writes most at its head.
 * Nothing is chosen until somebody does — the sheet once opened on the first Category by the alphabet, a loan, and a wage
 * written in a hurry was one.
 */
export const CategoryPicker = ({
  categories,
  chosen,
  onChoose,
}: {
  categories: readonly Pickable[];
  chosen: Pickable | undefined;
  onChoose: (id: string) => void;
}) => {
  const { t, language } = useLanguage();
  const [pressed, setPressed] = useState<"in" | "out" | null>(null);
  const ofChosen = chosen?.direction === "in" ? "in" : "out";
  const way = chosen ? ofChosen : pressed;
  const { often, rest } =
    way === null ? { often: [], rest: [] } : categoriesFor(categories, way);
  const asOption = (one: Pickable) => (
    <option key={one.id} value={one.id}>
      {categoryName(
        { categoryBn: one.nameBn, categoryEn: one.nameEn },
        language
      )}
    </option>
  );
  return (
    <div className="flex flex-col gap-4">
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="mb-1.5 text-sm font-medium">
          {t("byHand.whichWay")}
        </legend>
        {WAYS.map(({ value, label, icon: Icon }) => (
          <Button
            aria-pressed={way === value}
            className="h-12 md:h-11"
            key={value}
            onClick={() => {
              setPressed(value);
              if (way !== value) {
                onChoose("");
              }
            }}
            type="button"
            variant={way === value ? "default" : "outline"}
          >
            <Icon aria-hidden data-icon="inline-start" />
            {t(label)}
          </Button>
        ))}
      </fieldset>
      {way === null ? null : (
        <FormField
          hint={
            chosen?.outsideTheResults === true
              ? t("byHand.outsideTheResults")
              : undefined
          }
          id="entry-category"
          label={t("byHand.category")}
        >
          <NativeSelect
            id="entry-category"
            onChange={(event) => onChoose(event.target.value)}
            required
            value={chosen?.id ?? ""}
          >
            <option value="">{t("byHand.pickCategory")}</option>
            {often.length === 0 ? (
              rest.map(asOption)
            ) : (
              <>
                <optgroup label={t("byHand.often")}>
                  {often.map(asOption)}
                </optgroup>
                <optgroup label={t("byHand.rest")}>
                  {rest.map(asOption)}
                </optgroup>
              </>
            )}
          </NativeSelect>
        </FormField>
      )}
    </div>
  );
};
