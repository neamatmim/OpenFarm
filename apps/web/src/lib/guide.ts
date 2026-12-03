import type { RoleName } from "@OpenFarm/domain";
import type { Language, MessageKey, MessageParams } from "@OpenFarm/i18n";
import { currencyWords } from "@OpenFarm/i18n";

// What a guide in the app is made of (the Owner, 2026-12-03): how a Venture is run, how cattle are fattened with the app.
// Its own words in both languages rather than the catalogs': a page of prose nobody else says. What the app calls a
// button, a page or a paper is never written in one — `[[a.message.key]]` is that word as the screen says it, so renaming
// a button renames it in the guides, and `guide.test.ts` refuses a key that is gone.

/** One thing said in both languages. */
export interface Said {
  bn: string;
  en: string;
}

/** One step: what it is, what is done, and whose it is where it is not the section's own. */
export interface GuideStep {
  title: Said;
  text: Said;
  who?: RoleName;
}

/** A table of a guide: its heads, and a row for each thing. */
export interface GuideTable {
  heads: Said[];
  rows: Said[][];
}

export interface GuideSection {
  id: string;
  title: Said;
  lead: Said;
  /** Things to have ready, or to have settled, before going on. */
  checks?: { title?: Said; items: Said[] };
  steps?: GuideStep[];
  table?: GuideTable;
  notes?: { title: Said; text: Said }[];
}

/** Whose work a row is, as the farm calls them. */
export const ROLE_SAID = {
  owner: { bn: "[[role.owner]]", en: "[[role.owner]]" },
  manager: { bn: "[[role.manager]]", en: "[[role.manager]]" },
  staff: { bn: "[[role.staff]]", en: "[[role.staff]]" },
  vet: { bn: "[[role.vet]]", en: "[[role.vet]]" },
  staffAndManager: {
    bn: "[[role.staff]], [[role.manager]]",
    en: "[[role.staff]], [[role.manager]]",
  },
  managerAndVet: {
    bn: "[[role.manager]], [[role.vet]]",
    en: "[[role.manager]], [[role.vet]]",
  },
} as const satisfies Record<string, Said>;

/** A word of the app's own, by its message key. */
const APP_WORD = /\[\[(?<key>[\w.]+)\]\]/gu;

/** The message keys a text names. */
export const wordsNamedIn = (text: string): string[] =>
  [...text.matchAll(APP_WORD)].map((found) => found.groups?.key ?? "");

/** A text of a guide as it is read: the app's own words in their places, and the farm's money by its name. */
export const guideSaid = (
  said: Said,
  {
    t,
    language,
  }: {
    t: (key: MessageKey, params?: MessageParams) => string;
    language: Language;
  }
): string => {
  const money = currencyWords(language);
  return said[language]
    .replace(APP_WORD, (_match, key: string) => t(key as MessageKey))
    .replaceAll("{currencySum}", money.sum)
    .replaceAll("{currencyOf}", money.of)
    .replaceAll("{currencyIn}", money.in);
};
