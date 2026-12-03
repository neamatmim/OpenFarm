import { Link } from "@tanstack/react-router";

import { useLanguage } from "@/i18n/language-provider";
import { GUIDE_OF_STATE } from "@/lib/venture-guide";
import type { Venture } from "@/lib/ventures";

/** From a Venture's own page, the way to what its stage asks for. */
export const GuideToThisStage = ({ state }: { state: Venture["state"] }) => {
  const { t } = useLanguage();
  return (
    <Link
      className="text-primary w-fit text-sm underline-offset-4 hover:underline"
      hash={GUIDE_OF_STATE[state]}
      to="/ventures/guide"
    >
      {t("ventures.guide.thisStage")}
    </Link>
  );
};
