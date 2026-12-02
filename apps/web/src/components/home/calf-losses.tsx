import { formatNumber } from "@OpenFarm/i18n";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";

import { Section } from "@/components/page";
import { FigureTerm } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { orpc } from "@/utils/orpc";

/** More than one in ten lost before weaning is too many (DLS NG-GLPP §11.5(a)). */
const TOO_MANY_LOST = 0.1;

/** The year's calves as the farm counts them, or nothing while it has recorded no calving in the year. */
export const useCalfLosses = () => {
  const losses = useQuery(orpc.animals.calfLosses.queryOptions());
  const figure = losses.data;
  return figure && figure.bornAlive + figure.stillborn > 0 ? figure : null;
};

type CalfLosses = NonNullable<ReturnType<typeof useCalfLosses>>;

/** The calves' figures themselves, for the section above or the Owner's losses panel. */
export const CalfLossFigures = ({ figure }: { figure: CalfLosses }) => {
  const { t, language } = useLanguage();
  const share = figure.lostShare ?? 0;
  // The year's losses over every calf born alive can only rise as the young ones live through their weeks of risk, so
  // past one in ten on that count is too many already, whatever the calves old enough say yet.
  const lostSoFar =
    figure.bornAlive === 0 ? 0 : figure.diedBeforeWeaning / figure.bornAlive;
  const tooMany = share > TOO_MANY_LOST || lostSoFar > TOO_MANY_LOST;
  return (
    <>
      <dl className="grid grid-cols-3 gap-4">
        <FigureTerm label={t("calves.bornAlive")} size="panel">
          {formatNumber(figure.bornAlive, language)}
        </FigureTerm>
        <FigureTerm label={t("calves.stillborn")} size="panel">
          {formatNumber(figure.stillborn, language)}
        </FigureTerm>
        <FigureTerm
          label={t("calves.lost")}
          size="panel"
          tone={tooMany ? "danger" : "neutral"}
        >
          {formatNumber(figure.diedBeforeWeaning, language)}
        </FigureTerm>
      </dl>
      {figure.lostShare === null ? null : (
        <p
          className={cn(
            "text-sm",
            tooMany ? "text-danger" : "text-muted-foreground"
          )}
        >
          {t("calves.lostShare", {
            share: formatNumber(Math.round(share * 100), language),
            // A phone's copy from before the farm said which calves the share is over.
            count: formatNumber(figure.oldEnough ?? figure.bornAlive, language),
          })}
        </p>
      )}
      {figure.causes.length > 0 ? (
        <p className="text-muted-foreground text-sm">
          {t("calves.causes", {
            causes: figure.causes
              .map(
                (one) => `${one.cause} (${formatNumber(one.count, language)})`
              )
              .join(", "),
          })}
        </p>
      ) : null}
    </>
  );
};

/**
 * What the farm lost in calves over the last year — the figure that says whether its calf care works: born alive, born
 * dead, and lost before weaning, loud when more than one in ten, with what they died of. Nothing at all on a farm that
 * has recorded no calving in the year.
 */
export const CalfLossesSection = () => {
  const { t } = useLanguage();
  const figure = useCalfLosses();
  return figure ? (
    <Section description={t("calves.hint")} title={t("calves.title")}>
      <CalfLossFigures figure={figure} />
    </Section>
  ) : null;
};
