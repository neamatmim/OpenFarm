import { VENTURE_STATES } from "@OpenFarm/domain";
import type { MessageKey } from "@OpenFarm/i18n";
import { translate } from "@OpenFarm/i18n";
import { describe, expect, it } from "vitest";

import { FATTENING_GUIDE } from "./fattening-guide";
import type { GuideSection, Said } from "./guide";
import { guideSaid, wordsNamedIn } from "./guide";
import { GUIDE_OF_STATE, VENTURE_GUIDE } from "./venture-guide";

const GUIDES: readonly (readonly GuideSection[])[] = [
  VENTURE_GUIDE,
  FATTENING_GUIDE,
];

/** Every text of every guide, in both languages. */
const allSaid = (): Said[] =>
  GUIDES.flat().flatMap((part) => [
    part.title,
    part.lead,
    ...(part.checks?.title ? [part.checks.title] : []),
    ...(part.checks?.items ?? []),
    ...(part.steps ?? []).flatMap((step) => [step.title, step.text]),
    ...(part.table ? [...part.table.heads, ...part.table.rows.flat()] : []),
    ...(part.notes ?? []).flatMap((note) => [note.title, note.text]),
  ]);

const inLanguage = (language: "bn" | "en") => ({
  language,
  t: (key: MessageKey) => translate(language, key),
});

describe("the guides in the app", () => {
  it("names only buttons, pages and papers the app has", () => {
    const gone = allSaid()
      .flatMap((said) => [...wordsNamedIn(said.bn), ...wordsNamedIn(said.en)])
      // A key with no words is answered with the key itself.
      .filter((key) => translate("en", key as MessageKey) === key);
    expect(gone).toEqual([]);
  });

  it("names the same ones in both languages", () => {
    const apart = allSaid().filter(
      (said) =>
        wordsNamedIn(said.bn).toSorted().join(",") !==
        wordsNamedIn(said.en).toSorted().join(",")
    );
    expect(apart).toEqual([]);
  });

  it("is read with nothing left to fill", () => {
    for (const language of ["bn", "en"] as const) {
      const unfilled = allSaid()
        .map((said) => guideSaid(said, inLanguage(language)))
        .filter((text) => /[[\]{}]/u.test(text) || text.trim() === "");
      expect(unfilled).toEqual([]);
    }
  });

  it("has a head for every cell, and no two parts at one address", () => {
    for (const guide of GUIDES) {
      expect(new Set(guide.map((part) => part.id)).size).toBe(guide.length);
      for (const { table } of guide) {
        expect(
          table?.rows.every((row) => row.length === table.heads.length) ?? true
        ).toBe(true);
      }
    }
  });

  it("has a part for where every Venture is", () => {
    const ids = new Set(VENTURE_GUIDE.map((part) => part.id));
    for (const state of VENTURE_STATES) {
      expect(ids).toContain(GUIDE_OF_STATE[state]);
    }
  });
});
