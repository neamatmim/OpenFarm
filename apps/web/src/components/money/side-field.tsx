import type { MessageKey } from "@OpenFarm/i18n";

import { FormField, NativeSelect } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";

const SIDE_WORD = {
  "": "byHand.wholeFarm",
  dairy: "animals.side.dairy",
  fattening: "animals.side.fattening",
} as const satisfies Record<string, MessageKey>;

export type SideChoice = keyof typeof SIDE_WORD;

/** Which Side money entered by hand belongs to, or the whole farm. */
export const SideField = ({
  id,
  onChange,
  value,
}: {
  id: string;
  onChange: (side: SideChoice) => void;
  value: SideChoice;
}) => {
  const { t } = useLanguage();
  return (
    <FormField id={id} label={t("byHand.side")}>
      <NativeSelect
        id={id}
        onChange={(event) =>
          onChange(
            (Object.keys(SIDE_WORD) as SideChoice[]).find(
              (side) => side === event.target.value
            ) ?? ""
          )
        }
        value={value}
      >
        {(Object.keys(SIDE_WORD) as SideChoice[]).map((side) => (
          <option key={side} value={side}>
            {t(SIDE_WORD[side])}
          </option>
        ))}
      </NativeSelect>
    </FormField>
  );
};

/** Every owner's animals on the Side, as a Herd Cost always was: the choice nothing is said for. */
export const EVERY_OWNER = "";
/** The Farm's own animals alone. */
export const FARMS_OWN = "farm";

/** Whose animals a Herd Cost is charged to, as the sheet keeps it: every owner's, the Farm's own, or a Venture's id. */
export type ChargedToChoice = string;

/** Whose animals alone, as the server takes it: nothing for every owner's. */
export const chargedToSent = (
  choice: ChargedToChoice
): { ventureId: string | null } | undefined => {
  if (choice === EVERY_OWNER) {
    return undefined;
  }
  return { ventureId: choice === FARMS_OWN ? null : choice };
};

/**
 * Whose animals of the Side money charged to the animals is split across (the Owner, 2026-12-12): every owner's, the
 * Farm's own alone, or one running Venture's alone.
 */
export const ChargedToField = ({
  id,
  onChange,
  value,
  ventures,
}: {
  id: string;
  onChange: (choice: ChargedToChoice) => void;
  value: ChargedToChoice;
  ventures: readonly { id: string; name: string }[];
}) => {
  const { t } = useLanguage();
  return (
    <FormField
      hint={t("byHand.chargedToHint")}
      id={id}
      label={t("byHand.chargedTo")}
    >
      <NativeSelect
        id={id}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        <option value={EVERY_OWNER}>{t("byHand.chargedToAll")}</option>
        <option value={FARMS_OWN}>{t("byHand.chargedToFarm")}</option>
        {ventures.map((one) => (
          <option key={one.id} value={one.id}>
            {t("byHand.chargedToVenture", { name: one.name })}
          </option>
        ))}
      </NativeSelect>
    </FormField>
  );
};
