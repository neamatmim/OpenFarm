import { Button } from "@OpenFarm/ui/components/button";
import { Link } from "@tanstack/react-router";
import { Eye } from "lucide-react";
import type { ReactElement } from "react";

import { useLanguage } from "@/i18n/language-provider";

/**
 * The way into one row's own page — an animal, a Venture, an Investor, a person, a piece of work, a procedure, a month —
 * said the same on every list (the Owner, 2026-12-01: "add a view button where possible"). A name or a tag that links
 * there still does; this is the button a hand looks for at the end of the row. A link drawn as a button, so it opens in
 * a new tab like any link (`render={<Link/>}` with `nativeButton={false}`, as Base UI asks).
 */
const ViewButton = ({
  link,
  size = "sm",
}: {
  /** The `<Link>` to the row's page. */
  link: ReactElement;
  /** A table's buttons are small; a phone card keeps a thumb's size. */
  size?: "sm" | "default";
}) => {
  const { t } = useLanguage();
  return (
    <Button nativeButton={false} render={link} size={size} variant="ghost">
      <Eye aria-hidden data-icon="inline-start" />
      {t("common.view")}
    </Button>
  );
};

/** How big the button is: a table's small one, or a phone card's. */
interface Size {
  size?: "sm" | "default";
}

/** Her page. */
export const ViewAnimal = ({
  tagNumber,
  size,
}: { tagNumber: string } & Size) => (
  <ViewButton
    link={<Link params={{ tagNumber }} to="/animals/$tagNumber" />}
    size={size}
  />
);

/** The Venture's page. */
export const ViewVenture = ({
  ventureId,
  size,
}: { ventureId: string } & Size) => (
  <ViewButton
    link={<Link params={{ ventureId }} to="/ventures/$ventureId" />}
    size={size}
  />
);

/** The Investor's page. */
export const ViewInvestor = ({
  investorId,
  size,
}: { investorId: string } & Size) => (
  <ViewButton
    link={<Link params={{ investorId }} to="/investors/$investorId" />}
    size={size}
  />
);

/** The person's page on the farm. */
export const ViewPerson = ({ userId, size }: { userId: string } & Size) => (
  <ViewButton
    link={<Link params={{ userId }} to="/farm/people/$userId" />}
    size={size}
  />
);

/** The piece of work's page. */
export const ViewWork = ({
  instanceId,
  size,
}: { instanceId: string } & Size) => (
  <ViewButton
    link={<Link params={{ instanceId }} to="/work/$instanceId" />}
    size={size}
  />
);

/** The procedure's card. */
export const ViewProcedure = ({
  definitionId,
  size,
}: { definitionId: string } & Size) => (
  <ViewButton
    link={<Link params={{ definitionId }} to="/sops/$definitionId/card" />}
    size={size}
  />
);

/** The farm's month, in the financial year being read, so going back finds it again. */
export const ViewMonth = ({
  month,
  year,
  size,
}: { month: string; year?: string } & Size) => (
  <ViewButton
    link={
      <Link
        params={{ month }}
        search={year === undefined ? {} : { year }}
        to="/monthly-report/$month"
      />
    }
    size={size}
  />
);
