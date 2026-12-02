import { DropdownMenuCheckboxItem } from "@OpenFarm/ui/components/dropdown-menu";

import { useLanguage } from "@/i18n/language-provider";
import { setExplanationsShown, useExplanationsShown } from "@/lib/explanations";

/** Whether each section explains itself in full here, or keeps it behind an ⓘ: ticked in the account menu. */
export const ExplanationsItem = () => {
  const { t } = useLanguage();
  const shown = useExplanationsShown();
  return (
    <DropdownMenuCheckboxItem
      checked={shown}
      onCheckedChange={(checked) => setExplanationsShown(checked === true)}
    >
      {t("explanations.show")}
    </DropdownMenuCheckboxItem>
  );
};
