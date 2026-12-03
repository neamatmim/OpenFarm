import { describe, expect, it } from "vitest";

import { STANDARD_DRUGS } from "./standard";
import { FORMULARY_ENTRIES, formularyEntriesFor } from "./veterinary-formulary";

const found = (...names: (string | null)[]) =>
  formularyEntriesFor(names).map((one) => one.name.en);

describe("what the Veterinary Formulary says of a product", () => {
  it("is found by the ingredient in its name, in either script", () => {
    expect(found("অ্যালবেনডাজল কৃমিনাশক", null)).toEqual(["Albendazole"]);
    expect(found("Acimec", "IVERMECTIN 1%")).toEqual(["Ivermectin injection"]);
  });

  it("is found however the keyboard spelled a Bangla letter", () => {
    // সেফট্রায়াক্সোন with its য় written as one letter, and as two.
    expect(found("সেফট্রায়াক্সোন".normalize("NFC"))).toEqual(["Ceftriaxone"]);
    expect(found("সেফট্রায়াক্সোন")).toEqual(["Ceftriaxone"]);
  });

  it("says both where one bottle is two medicines", () => {
    expect(found(STANDARD_DRUGS.penstrep.bn)).toEqual([
      "Penicillin (procaine)",
      "Streptomycin",
    ]);
  });

  it("never takes one medicine for another whose name holds part of its own", () => {
    expect(found("Triclabendazole")).toEqual(["Triclabendazole"]);
    expect(found("Fenbendazole")).toEqual(["Fenbendazole"]);
    expect(found("Amoxicillin")).toEqual(["Amoxicillin injection"]);
    expect(found("Ampicillin")).toEqual(["Ampicillin injection"]);
  });

  it("says nothing of a brand's name that says no ingredient", () => {
    expect(found("Tufnil Vet", null)).toEqual([]);
  });

  it("knows the farm's standard medicines that the book lists, by either of their names", () => {
    const listed = [
      "oxytet",
      "penstrep",
      "ceftiofur",
      "meloxicam",
      "intramammary",
      "albendazole",
      "oxyclozanide",
      "pyrantel",
    ] as const;
    for (const key of listed) {
      const { bn, en } = STANDARD_DRUGS[key];
      expect([key, found(bn)]).toEqual([key, found(en)]);
      expect([key, found(bn).length > 0]).toEqual([key, true]);
    }
  });

  it("gives a label from elsewhere only where it holds longer", () => {
    for (const { name, meat, longer } of FORMULARY_ENTRIES) {
      if (longer) {
        expect([name.en, longer.meatDays > (meat?.high ?? 0)]).toEqual([
          name.en,
          true,
        ]);
      }
    }
  });

  it("gives whole days, the low one first, and a page to look at", () => {
    for (const { name, meat, milk, page } of FORMULARY_ENTRIES) {
      for (const one of [meat, milk]) {
        const sound =
          one === null ||
          (Number.isInteger(one.low) &&
            Number.isInteger(one.high) &&
            one.low >= 0 &&
            one.high >= one.low);
        expect([name.en, sound]).toEqual([name.en, true]);
      }
      expect([name.en, page > 0]).toEqual([name.en, true]);
    }
  });
});
