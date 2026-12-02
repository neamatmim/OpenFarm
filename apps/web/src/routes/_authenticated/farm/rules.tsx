import { cn } from "@OpenFarm/ui/lib/utils";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";

import { FarmParameters } from "@/components/farm-parameters";
import { useIsOwner } from "@/components/money";
import { OVERLINE, Page, PageHeader } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { PARAMETER_SECTIONS } from "@/lib/parameter-groups";

/** An Advanced rule folded away opens when it is jumped to, from the list beside it or an address naming it. */
const openTheFold = (id: string) => {
  if (id === "") {
    return;
  }
  const fold = document.querySelector(`#${CSS.escape(id)}`);
  if (fold instanceof HTMLDetailsElement) {
    fold.open = true;
  }
};

const JUMP =
  "text-muted-foreground hover:text-foreground hover:border-foreground focus-visible:ring-ring -ml-px block border-l-2 border-transparent px-3 py-1.5 text-sm outline-none focus-visible:ring-2";

/** One list of jumps under its own heading. */
const Jumps = ({
  heading,
  parts,
}: {
  heading: string;
  parts: typeof PARAMETER_SECTIONS;
}) => {
  const { t } = useLanguage();
  return (
    <>
      <p className={cn("text-muted-foreground mb-2 px-3", OVERLINE)}>
        {heading}
      </p>
      <ul className="flex flex-col gap-0.5 border-l">
        {parts.map((part) => (
          <li key={part.id}>
            <a
              className={JUMP}
              href={`#${part.id}`}
              onClick={() => openTheFold(part.id)}
            >
              {t(part.title)}
            </a>
          </li>
        ))}
      </ul>
    </>
  );
};

/** The groups of rules, listed beside them where there is room, each a jump to its place: the everyday ones, then the
 *  Advanced rules, which open as they are jumped to. */
const OnThisPage = () => {
  const { t } = useLanguage();
  const isOwner = useIsOwner();
  const parts = PARAMETER_SECTIONS.filter((part) => !part.owner || isOwner);
  return (
    <nav
      aria-label={t("identity.onThisPage")}
      className="hidden xl:sticky xl:top-20 xl:flex xl:flex-col xl:gap-4"
    >
      <div>
        <Jumps
          heading={t("identity.onThisPage")}
          parts={parts.filter((part) => part.everyday)}
        />
      </div>
      <div>
        <Jumps
          heading={t("params.advanced")}
          parts={parts.filter((part) => !part.everyday)}
        />
      </div>
    </nav>
  );
};

/** An address naming a folded rule, typed or followed, opens it: now, and whenever the address changes. */
const useOpenNamedFold = () => {
  useEffect(() => {
    const open = () => openTheFold(window.location.hash.slice(1));
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
};

/** How the farm behaves: when its digest goes and its quiet hours, how far a reading may drift, how long before late
 *  work is told, when a cow is put on the cull list — the Parameters in their groups, each saved on its own. */
const RulesPage = () => {
  const { t } = useLanguage();
  useOpenNamedFold();
  return (
    <Page>
      <PageHeader
        description={t("settings.rulesWhy")}
        eyebrow={t("nav.identity")}
        title={t("settings.section.rules")}
      />
      <div className="grid items-start gap-8 xl:grid-cols-[12rem_minmax(0,1fr)]">
        <OnThisPage />
        <div className="flex min-w-0 flex-col gap-6">
          <FarmParameters />
        </div>
      </div>
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/farm/rules")({
  component: RulesPage,
});
