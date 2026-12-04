import type { ReceivableKind } from "@OpenFarm/domain";
import type { Language, MessageKey } from "@OpenFarm/i18n";

import { namesIn } from "@/lib/names-in";

/** What a buyer owes or pays for: his cattle, his milk, or something else by its Category. */
export interface OwedFor {
  kind: ReceivableKind;
  /** Missing from an answer kept from before a buyer could owe for anything else. */
  category?: { id: string; nameBn: string; nameEn: string | null } | null;
}

/** What it was, in the reader's words: the Category's own name for what is neither cattle nor milk. */
export const owedForSaid = (
  one: OwedFor,
  t: (key: MessageKey) => string,
  language: Language
): string => {
  if (one.kind === "other") {
    return one.category
      ? namesIn(one.category, language).shown
      : t("receivable.kind.other");
  }
  return t(
    one.kind === "milk" ? "receivable.kind.milk" : "receivable.kind.cattle"
  );
};

/** One of them as a choice's value, and back: "cattle", "milk", or "other:" and the Category. */
export const owedForValue = (
  kind: ReceivableKind,
  categoryId: string | null
): string => (kind === "other" ? `other:${categoryId ?? ""}` : kind);

export const owedForOf = (
  value: string
): { kind: ReceivableKind; categoryId?: string } => {
  if (value.startsWith("other:")) {
    return { kind: "other", categoryId: value.slice("other:".length) };
  }
  return { kind: value === "milk" ? "milk" : "cattle" };
};
