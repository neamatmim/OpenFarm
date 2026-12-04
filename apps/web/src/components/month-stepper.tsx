import { Button } from "@OpenFarm/ui/components/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { useLanguage } from "@/i18n/language-provider";
import { theMonthAfter, theMonthBefore } from "@/lib/month-steps";
import { saidMonth } from "@/lib/months";

/** One month and the way to the one before it and after it. */
export const MonthStepper = ({
  month,
  onMonth,
  last,
}: {
  month: string;
  onMonth: (month: string) => void;
  /** The last there is to go to; none where the days to come are there too. */
  last?: string;
}) => {
  const { t, language } = useLanguage();
  return (
    <div className="flex items-center gap-2">
      <Button
        aria-label={t("attendance.monthBefore")}
        onClick={() => onMonth(theMonthBefore(month))}
        size="icon"
        type="button"
        variant="outline"
      >
        <ChevronLeft aria-hidden />
      </Button>
      <span className="min-w-36 text-center font-medium">
        {saidMonth(month, language)}
      </span>
      <Button
        aria-label={t("attendance.monthAfter")}
        disabled={last !== undefined && month >= last}
        onClick={() => onMonth(theMonthAfter(month))}
        size="icon"
        type="button"
        variant="outline"
      >
        <ChevronRight aria-hidden />
      </Button>
    </div>
  );
};
