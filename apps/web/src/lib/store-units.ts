import { feedUnitEach, feedUnitWord } from "@OpenFarm/domain";
import type { Language } from "@OpenFarm/i18n";

/** How a Farm Product's own measures are said; a kilo, a liter and a bundle are the feed's. */
const PRODUCT_MEASURES: Readonly<
  Record<
    string,
    { many: Record<Language, string>; one: Record<Language, string> }
  >
> = {
  sack: {
    many: { bn: "বস্তা", en: "sacks" },
    one: { bn: "বস্তা", en: "sack" },
  },
  trolley: {
    many: { bn: "ট্রলি", en: "trolleys" },
    one: { bn: "ট্রলি", en: "trolley" },
  },
};

/** A measure of anything in the stores, in the reader's language. */
export const storeUnit = (unit: string, language: Language): string =>
  PRODUCT_MEASURES[unit]?.many[language] ?? feedUnitWord(unit, language);

/** One of it, for a rate. */
export const storeUnitEach = (unit: string, language: Language): string =>
  PRODUCT_MEASURES[unit]?.one[language] ?? feedUnitEach(unit, language);
