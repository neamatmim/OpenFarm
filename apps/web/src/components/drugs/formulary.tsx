import type { FormularyDays, FormularyEntry } from "@OpenFarm/domain";
import {
  FORMULARY_ENTRIES,
  VETERINARY_FORMULARY,
  formularyEntriesFor,
} from "@OpenFarm/domain";
import { formatNumber } from "@OpenFarm/i18n";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@OpenFarm/ui/components/table";
import { ExternalLink, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";

import { COLUMN_HEADING } from "@/components/data-table";
import { SUBHEADING, Section } from "@/components/page";
import { FormField, InsetPanel, NativeSelect } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";

import type { DrugProduct } from "./drug-types";

// What the Veterinary Formulary says a medicine holds an animal for, read beside the boxes the Vet writes the days in
// and, every ingredient of it, on the Standards and sources page (the Owner, 2026-12-04). Shown, never written for them.

/** A link out of the app, opened beside it rather than in its place. */
const OutLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <a
    className="text-primary inline-flex items-center gap-1 underline-offset-4 hover:underline"
    href={href}
    rel="noopener noreferrer"
    target="_blank"
  >
    {children}
    <ExternalLink aria-hidden className="size-3.5 shrink-0" />
  </a>
);

/** Days as the book gives them, or that it gives none. */
const useDaysSaid = () => {
  const { t, language } = useLanguage();
  return (days: FormularyDays | null): string => {
    if (days === null) {
      return t("drugs.formulary.notGiven");
    }
    return days.low === days.high
      ? t("drugs.days", { count: formatNumber(days.low, language) })
      : t("drugs.formulary.range", {
          low: formatNumber(days.low, language),
          high: formatNumber(days.high, language),
        });
  };
};

/** A label from elsewhere that holds an animal far longer, so the book's figure is not taken for a settled one. */
const LongerElsewhere = ({ entry }: { entry: FormularyEntry }) => {
  const { t, language } = useLanguage();
  const { longer } = entry;
  if (!longer) {
    return null;
  }
  const said = {
    country: longer.country[language],
    meat: formatNumber(longer.meatDays, language),
  };
  return (
    <span className="text-warning flex items-start gap-1.5 text-xs">
      <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      <span>
        {longer.milkDays === null
          ? t("drugs.formulary.longerNoMilk", said)
          : t("drugs.formulary.longer", {
              ...said,
              milk: formatNumber(longer.milkDays, language),
            })}{" "}
        <OutLink href={longer.link}>{longer.product}</OutLink>
      </span>
    </span>
  );
};

/** One ingredient as the Vet reads it beside the boxes: milk and meat, in the order the boxes stand. */
const EntryBeside = ({
  entry,
  labelSaid,
}: {
  entry: FormularyEntry;
  /** Whether the ingredient above it has already said the same label. */
  labelSaid: boolean;
}) => {
  const { t, language } = useLanguage();
  const daysSaid = useDaysSaid();
  return (
    <li className="flex flex-col gap-1 text-sm">
      <span className="font-medium">
        {entry.name[language]}{" "}
        <span className="text-muted-foreground text-xs font-normal">
          {t("drugs.formulary.page", {
            page: formatNumber(entry.page, language),
          })}
        </span>
      </span>
      <span className="grid grid-cols-2 gap-4">
        <span>
          {t("drugs.formulary.milk")}: {daysSaid(entry.milk)}
        </span>
        <span>
          {t("drugs.formulary.meat")}: {daysSaid(entry.meat)}
        </span>
      </span>
      {labelSaid ? null : <LongerElsewhere entry={entry} />}
    </li>
  );
};

/**
 * What the Formulary says of one product, read from its name. A brand's name says no ingredient, so the Vet chooses it
 * from the label; nothing chosen here is kept.
 */
export const FormularyBeside = ({ product }: { product: DrugProduct }) => {
  const { t, language } = useLanguage();
  const [chosen, setChosen] = useState("");
  const byName = formularyEntriesFor([product.nameBn, product.nameEn]);
  const named = byName.length > 0;
  const entries = named
    ? byName
    : FORMULARY_ENTRIES.filter((entry) => entry.name.en === chosen);
  if (product.vaccine) {
    return (
      <InsetPanel className="text-muted-foreground text-sm">
        {t("drugs.formulary.vaccine")}
      </InsetPanel>
    );
  }
  return (
    <InsetPanel className="flex flex-col gap-3">
      <h3 className={SUBHEADING}>{t("drugs.formulary.title")}</h3>
      {named ? null : (
        <FormField
          hint={t("drugs.formulary.chooseHint")}
          id="formulary-ingredient"
          label={t("drugs.formulary.choose")}
        >
          <NativeSelect
            id="formulary-ingredient"
            onChange={(event) => setChosen(event.target.value)}
            value={chosen}
          >
            <option value="">{t("drugs.formulary.noneChosen")}</option>
            {FORMULARY_ENTRIES.map((entry) => (
              <option key={entry.name.en} value={entry.name.en}>
                {entry.name[language]}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      )}
      {entries.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {entries.map((entry, at) => (
            <EntryBeside
              entry={entry}
              key={entry.name.en}
              labelSaid={
                entry.longer !== undefined &&
                entries[at - 1]?.longer?.link === entry.longer.link
              }
            />
          ))}
        </ul>
      ) : null}
      <p className="text-muted-foreground text-xs">
        {t("drugs.formulary.labelFirst")}{" "}
        <OutLink href={VETERINARY_FORMULARY.link}>
          {VETERINARY_FORMULARY.title[language]}
        </OutLink>
      </p>
    </InsetPanel>
  );
};

/** Every ingredient the farm may meet, with what the book says of it and where. */
export const FormularySection = () => {
  const { t, language } = useLanguage();
  const daysSaid = useDaysSaid();
  return (
    <Section
      className="scroll-mt-20"
      description={t("drugs.formulary.sectionHint")}
      id="withdrawal"
      title={t("drugs.formulary.sectionTitle")}
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className={COLUMN_HEADING}>
              {t("drugs.formulary.col.medicine")}
            </TableHead>
            <TableHead className={COLUMN_HEADING}>
              {t("drugs.formulary.meat")}
            </TableHead>
            <TableHead className={COLUMN_HEADING}>
              {t("drugs.formulary.milk")}
            </TableHead>
            <TableHead className={`${COLUMN_HEADING} text-right`}>
              {t("drugs.formulary.col.page")}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {FORMULARY_ENTRIES.map((entry) => (
            <TableRow className="[&>td]:align-top" key={entry.name.en}>
              <TableCell className="min-w-48 whitespace-normal">
                <span className="flex flex-col gap-0.5">
                  <span>{entry.name[language]}</span>
                  <LongerElsewhere entry={entry} />
                </span>
              </TableCell>
              <TableCell>{daysSaid(entry.meat)}</TableCell>
              <TableCell>{daysSaid(entry.milk)}</TableCell>
              <TableCell className="text-right tabular-nums">
                {formatNumber(entry.page, language)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="text-sm">
        <OutLink href={VETERINARY_FORMULARY.link}>
          {VETERINARY_FORMULARY.title[language]}
        </OutLink>
      </p>
    </Section>
  );
};
