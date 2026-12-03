import { formatNumber } from "@OpenFarm/i18n";
import { cn } from "@OpenFarm/ui/lib/utils";
import { Link } from "@tanstack/react-router";

import { COLUMN_HEADING } from "@/components/data-table";
import { SUBHEADING, Section, StatusBadge } from "@/components/page";
import { InsetPanel } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import type {
  GuideSection,
  GuideStep,
  GuideTable,
  Said,
} from "@/lib/venture-guide";
import { GUIDE_OF_STATE, VENTURE_GUIDE, guideSaid } from "@/lib/venture-guide";
import type { Venture } from "@/lib/ventures";

/** The guide's texts in the reader's language, with the app's own words in their places. */
const useSaid = () => {
  const words = useLanguage();
  return (said: Said) => guideSaid(said, words);
};

/** The steps of one stage, in order, each with whose it is where it is not the section's own. */
const Steps = ({ steps }: { steps: readonly GuideStep[] }) => {
  const { t, language } = useLanguage();
  const said = useSaid();
  return (
    <ol className="flex flex-col gap-4">
      {steps.map((step, at) => (
        <li className="flex gap-3" key={step.title.en}>
          <span
            aria-hidden
            className="bg-muted text-muted-foreground flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-medium tabular-nums"
          >
            {formatNumber(at + 1, language)}
          </span>
          <span className="flex min-w-0 flex-col gap-1 pt-0.5">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{said(step.title)}</span>
              {step.who ? (
                <StatusBadge tone="neutral">
                  {t(`role.${step.who}`)}
                </StatusBadge>
              ) : null}
            </span>
            <span className="text-muted-foreground max-w-prose text-sm">
              {said(step.text)}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
};

/** A table of the guide: rows across where there is room; on a phone each row a card, every figure under its name. */
const Rows = ({ table }: { table: GuideTable }) => {
  const said = useSaid();
  return (
    <table className="w-full text-sm">
      <thead className="hidden border-b md:table-header-group">
        <tr>
          {table.heads.map((head) => (
            <th
              className={cn(COLUMN_HEADING, "py-2 pe-4 text-start align-top")}
              key={head.en}
              scope="col"
            >
              {said(head)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y">
        {table.rows.map((row, at) => (
          <tr
            className="flex flex-col gap-1.5 py-3 md:table-row"
            key={`${row[0]?.en}-${at}`}
          >
            {row.map((cell, column) => (
              <td
                className={cn(
                  "align-top md:py-2.5 md:pe-4",
                  column === 0 && "font-medium"
                )}
                key={table.heads[column]?.en}
              >
                {column === 0 ? null : (
                  <span className="text-muted-foreground block text-xs md:hidden">
                    {table.heads[column] ? said(table.heads[column]) : null}
                  </span>
                )}
                {said(cell)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

/** What to have ready, or to have settled, before going on. */
const Checks = ({
  checks,
}: {
  checks: NonNullable<GuideSection["checks"]>;
}) => {
  const said = useSaid();
  return (
    <div className="flex flex-col gap-2">
      {checks.title ? (
        <h3 className={SUBHEADING}>{said(checks.title)}</h3>
      ) : null}
      <ul className="marker:text-muted-foreground grid list-disc gap-x-10 gap-y-2 ps-5 text-sm lg:grid-cols-2">
        {checks.items.map((item) => (
          <li key={item.en}>{said(item)}</li>
        ))}
      </ul>
    </div>
  );
};

const GuidePart = ({ part }: { part: GuideSection }) => {
  const said = useSaid();
  return (
    <Section
      className="scroll-mt-20"
      description={said(part.lead)}
      id={part.id}
      title={said(part.title)}
    >
      {part.checks ? <Checks checks={part.checks} /> : null}
      {part.steps ? <Steps steps={part.steps} /> : null}
      {part.table ? <Rows table={part.table} /> : null}
      {part.notes ? (
        <div className="grid gap-3 md:grid-cols-2">
          {part.notes.map((note) => (
            <InsetPanel className="flex flex-col gap-1" key={note.title.en}>
              <h3 className={SUBHEADING}>{said(note.title)}</h3>
              <p className="text-muted-foreground text-sm">{said(note.text)}</p>
            </InsetPanel>
          ))}
        </div>
      ) : null}
    </Section>
  );
};

/** How a Venture is run, stage by stage, with a way to each part from the top. */
export const VentureGuide = () => {
  const { t } = useLanguage();
  const said = useSaid();
  return (
    <>
      <nav aria-label={t("identity.onThisPage")}>
        <ul className="flex flex-wrap gap-2">
          {VENTURE_GUIDE.map((part) => (
            <li key={part.id}>
              <Link
                className="hover:bg-muted flex min-h-9 items-center rounded-full border px-3 text-sm"
                hash={part.id}
                to="/ventures/guide"
              >
                {said(part.title)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {VENTURE_GUIDE.map((part) => (
        <GuidePart key={part.id} part={part} />
      ))}
    </>
  );
};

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
