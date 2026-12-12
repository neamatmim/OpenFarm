import { daysInPenOf, stillSettling } from "@OpenFarm/domain";
import { formatDate, formatNumber } from "@OpenFarm/i18n";

import { useLanguage } from "@/i18n/language-provider";

/** When she came into her Pen, as the farm sends it — or nothing, from a list this phone kept before it said so. */
export type InPenSince = Date | string | null | undefined;

const sinceOf = (since: InPenSince): Date | null =>
  since ? new Date(since) : null;

type Words = Pick<ReturnType<typeof useLanguage>, "t" | "language">;

/**
 * How long she has stood in her Pen, said where she is about to be moved (the Owner, 2026-12-13): "12 days in this pen,
 * since 1 December". Nothing where the farm has not said.
 */
export const inPenSaidOf = (
  since: InPenSince,
  { t, language }: Words
): string | null => {
  const came = sinceOf(since);
  if (!came) {
    return null;
  }
  const days = daysInPenOf(came, new Date());
  return days === 0
    ? t("animals.inPenToday")
    : t("animals.inPenFor", { days, since: formatDate(came, language) });
};

/** The days in her Pen in a few words, beside her tag on a list. */
export const daysInPenShortOf = (
  since: InPenSince,
  { t }: Pick<Words, "t">
): string | null => {
  const came = sinceOf(since);
  return came
    ? t("animals.daysInPenShort", { days: daysInPenOf(came, new Date()) })
    : null;
};

/** Said, not stopped: she came into her Pen less than a week ago, and a Move now is a second upset. */
export const SettlingNote = ({ since }: { since: InPenSince }) => {
  const { t } = useLanguage();
  const came = sinceOf(since);
  return came && stillSettling(came, new Date()) ? (
    <p className="text-warning text-xs font-medium">
      {t("animals.stillSettling")}
    </p>
  ) : null;
};

/**
 * Several animals about to be moved together: the fewest and the most days any has stood in her Pen, and the tags of
 * those not yet a week in it. Nothing where the farm has said none of them.
 */
export const GroupInPen = ({
  animals,
}: {
  animals: readonly { tagNumber: string; inPenSince?: InPenSince }[];
}) => {
  const { t, language } = useLanguage();
  const now = new Date();
  const known = animals.flatMap((one) => {
    const came = sinceOf(one.inPenSince);
    return came ? [{ tagNumber: one.tagNumber, came }] : [];
  });
  if (known.length === 0) {
    return null;
  }
  const days = known.map((one) => daysInPenOf(one.came, now));
  const settling = known.filter((one) => stillSettling(one.came, now));
  return (
    <div className="flex flex-col gap-1">
      <p className="text-muted-foreground text-sm">
        {t("animals.groupInPen", {
          least: formatNumber(Math.min(...days), language),
          most: Math.max(...days),
        })}
      </p>
      {settling.length > 0 ? (
        <p className="text-warning text-xs font-medium">
          {t("animals.groupSettling", {
            tags: settling.map((one) => one.tagNumber).join(", "),
          })}
        </p>
      ) : null}
    </div>
  );
};
