import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Archive,
  ArchiveRestore,
  Check,
  Copy,
  Pencil,
  UserRoundPen,
} from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";

import type { Investor } from "@/components/investors/investor-types";
import {
  AgreeingReadiness,
  PortalAccess,
  standingOf,
} from "@/components/investors/portal-access";
import { SUBHEADING, Section } from "@/components/page";
import { ConfirmDialog, InsetPanel } from "@/components/page-kit";
import { KIND_WORDS } from "@/components/ventures/request-parts";
import { useLanguage } from "@/i18n/language-provider";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

import { DataCopyAct } from "./data-copy";
import { InvestorErasure } from "./erasure";
import { Nominees } from "./nominees";
import { phoneLink } from "./phone-link";
import { SignatorySheet } from "./signatory-sheet";

/** How long "copied" stays on the button before it offers to copy again. */
const COPIED_FOR_MS = 2000;

/** One thing the farm wrote down, or plainly that it did not. A blank is said in words rather than left
 *  as an empty line, so a missing NID reads as missing rather than as a page that failed to draw. */
const Detail = ({
  label,
  children,
  wide = false,
}: {
  label: string;
  children?: ReactNode;
  wide?: boolean;
}) => {
  const { t } = useLanguage();
  const given = children !== "" && children !== null && children !== undefined;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", wide && "sm:col-span-2")}>
      <dt className="text-muted-foreground text-xs">{label}</dt>
      {/* Wrapped rather than truncated, its lines kept as typed: she is holding the stamped paper and checking
          the farm's copy against it, and half an address is worse than none. */}
      <dd
        className={cn(
          "text-sm break-words whitespace-pre-line",
          !given && "text-muted-foreground"
        )}
      >
        {given ? children : t("investors.notGiven")}
      </dd>
    </div>
  );
};

/** Their email, and whether they have confirmed it in the portal — until they do, no signing code goes there (ADR
 *  0022). Nothing, for none given or an answer cached before the farm kept one. */
const TheirEmail = ({ investor }: { investor: Investor }) => {
  const { t, language } = useLanguage();
  if (!investor.email) {
    return null;
  }
  return (
    <span className="flex flex-col gap-0.5">
      <span>{investor.email}</span>
      <span className="text-muted-foreground text-xs">
        {investor.emailConfirmedAt
          ? t("investors.emailConfirmed", {
              day: formatDate(new Date(investor.emailConfirmedAt), language),
            })
          : t("investors.emailNotConfirmed")}
      </span>
    </span>
  );
};

/** A part of the record under the same heading it was written under, so the paper and the form read alike. */
const DetailCard = ({
  title,
  action,
  children,
}: {
  title: string;
  /** An act on this part of the record, beside its heading. */
  action?: ReactNode;
  children: ReactNode;
}) => (
  <Section action={action} title={title}>
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">{children}</dl>
  </Section>
);

/** The account the money goes to, set apart as it will be read out or pasted into a bank's app, with a button
 *  that copies it where the browser allows one. */
const BankAccount = ({ account }: { account: string }) => {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(account);
      setCopied(true);
      setTimeout(() => setCopied(false), COPIED_FOR_MS);
    } catch {
      // A browser that will not share its clipboard still shows the account, to be read and typed.
      setCopied(false);
    }
  };
  return (
    <InsetPanel className="flex items-start justify-between gap-3">
      <p className="min-w-0 text-sm break-words whitespace-pre-line tabular-nums select-all">
        {account}
      </p>
      <Button onClick={handleCopy} size="sm" type="button" variant="outline">
        {copied ? (
          <Check aria-hidden className="text-success" />
        ) : (
          <Copy aria-hidden />
        )}
        {copied ? t("investors.copied") : t("investors.copyAccount")}
      </Button>
    </InsetPanel>
  );
};

/** The acts at the head of somebody's page: the copy of everything the farm holds on them, and putting their record
 *  right. */
export const InvestorActs = ({
  investor,
  onEdit,
}: {
  investor: Pick<Investor, "id" | "name">;
  onEdit: () => void;
}) => {
  const { t } = useLanguage();
  return (
    <div className="flex flex-wrap gap-2">
      <DataCopyAct investorId={investor.id} name={investor.name} />
      <Button onClick={onEdit} type="button">
        <Pencil aria-hidden data-icon="inline-start" />
        {t("investors.edit")}
      </Button>
    </div>
  );
};

/**
 * Whether the farm may still sign somebody, and the act that changes it: retiring asks first and says what it does
 * not do — nothing is deleted — and while their money is in a Venture still running it is dim, with why written
 * under it rather than left to a tooltip; retired, they are brought back from here.
 */
const OnFile = ({ investor }: { investor: Investor }) => {
  const { t, language } = useLanguage();
  const refused = useRefused();
  const [asking, setAsking] = useState(false);
  const retiring = useMutation(
    orpc.investors.retire.mutationOptions({
      onError: refused,
      onSuccess: () => {
        setAsking(false);
        toast.success(t("investors.retiredToast"));
      },
    })
  );
  const bringingBack = useMutation(
    orpc.investors.restore.mutationOptions({
      onError: refused,
      onSuccess: () => {
        toast.success(t("investors.restored"));
      },
    })
  );
  // A list cached before retiring existed has no such field: somebody on it is simply not retired.
  const { retiredAt } = investor;
  const stillIn = investor.unitsHeld > 0;
  if (retiredAt) {
    return (
      <Section
        description={t("investors.retiredOn", {
          day: formatDate(new Date(retiredAt), language),
        })}
        title={t("investors.page.onFile")}
      >
        <Button
          className="self-start"
          disabled={bringingBack.isPending}
          onClick={() => bringingBack.mutate({ id: investor.id })}
          size="sm"
          type="button"
          variant="outline"
        >
          <ArchiveRestore aria-hidden data-icon="inline-start" />
          {t("investors.restore")}
        </Button>
      </Section>
    );
  }
  return (
    <Section
      description={t("investors.retireWhy")}
      title={t("investors.page.onFile")}
    >
      <Button
        className="text-danger hover:text-danger self-start"
        disabled={stillIn}
        onClick={() => setAsking(true)}
        size="sm"
        type="button"
        variant="outline"
      >
        <Archive aria-hidden data-icon="inline-start" />
        {t("investors.retire")}
      </Button>
      {stillIn ? (
        <p className="text-muted-foreground text-xs">
          {t("investors.stillIn")}
        </p>
      ) : null}
      <ConfirmDialog
        confirmLabel={t("investors.retire")}
        description={t("investors.retireWhy")}
        onConfirm={() => retiring.mutate({ id: investor.id })}
        onOpenChange={setAsking}
        open={asking}
        pending={retiring.isPending}
        title={t("investors.retireTitle", { name: investor.name })}
      />
    </Section>
  );
};

/** What each paper read in the portal is called. */
const PAPER_READ = {
  joining_letter: "portal.paper.joining",
  progress_statement: "portal.paper.progress",
  settlement_statement: "portal.paper.settlement",
} as const;

/** How many of the papers they read, and of what they did to their Requests, are listed before the rest are left to
 *  the trail. */
const READ_SHOWN = 5;

/** What an Investor has done in the portal, as the Owner reads it. */
type PortalDone = Awaited<
  ReturnType<typeof orpc.investors.portalActivity.call>
>;

/**
 * What they did to their Requests to Join in the portal, the latest first, beside the papers they read: each made,
 * changed or withdrawn, with the Units it said, on which Venture, and when. Nothing for somebody who never asked.
 */
const TheirRequestChanges = ({
  changes,
  when,
}: {
  changes: NonNullable<PortalDone>["requestChanges"];
  when: (at: Date | null) => string | null;
}) => {
  const { t, language } = useLanguage();
  if (changes.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-muted-foreground text-xs">
        {t("portal.activity.requested")}
      </span>
      <ul className="flex flex-col divide-y rounded-lg border text-sm">
        {changes.slice(0, READ_SHOWN).map((one) => (
          <li className="flex flex-col gap-0.5 px-3 py-2" key={one.id}>
            <span className="font-medium">
              {`${t(KIND_WORDS[one.kind], {
                units: formatNumber(one.units, language),
              })} · ${one.ventureName}`}
            </span>
            <span className="text-muted-foreground text-xs">
              {when(one.at)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

/**
 * What an Investor has done in the portal, for the Owner: when they came in, when they were last in, how many places
 * they are signed in, the latest papers they read — each already an Export under their name in the trail — and what
 * they did to their Requests to Join.
 * Nothing for somebody who never took an invitation up.
 */
const PortalActivity = ({ investor }: { investor: Investor }) => {
  const { t, language } = useLanguage();
  const activity = useQuery(
    orpc.investors.portalActivity.queryOptions({ input: { id: investor.id } })
  );
  const theirs = useQuery(
    orpc.investors.agreements.queryOptions({ input: { id: investor.id } })
  );
  const done = activity.data;
  if (!done) {
    return null;
  }
  const ventureOf = new Map(
    (theirs.data?.agreements ?? []).map((one) => [one.id, one.venture.name])
  );
  const when = (at: Date | null) =>
    at ? formatDate(new Date(at), language, "dateTime") : null;
  return (
    <div className="flex flex-col gap-3 border-t pt-4">
      <h3 className={SUBHEADING}>{t("portal.activity.title")}</h3>
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-1">
        <Detail label={t("portal.activity.cameIn")}>
          {when(done.acceptedAt)}
        </Detail>
        <Detail label={t("portal.activity.lastIn")}>
          {when(done.lastSeenAt)}
        </Detail>
        <Detail label={t("portal.activity.signedIn")}>
          {t("portal.activity.places", { count: done.signedInOn.length })}
        </Detail>
      </dl>
      <div className="flex flex-col gap-1.5">
        <span className="text-muted-foreground text-xs">
          {t("portal.activity.read")}
        </span>
        {done.read.length === 0 ? (
          <span className="text-muted-foreground text-sm">
            {t("portal.activity.readNothing")}
          </span>
        ) : (
          <ul className="flex flex-col divide-y rounded-lg border text-sm">
            {done.read.slice(0, READ_SHOWN).map((one) => (
              <li
                className="flex flex-col gap-0.5 px-3 py-2"
                key={`${one.agreementId}-${String(one.at)}`}
              >
                <span className="font-medium">
                  {t(PAPER_READ[one.paper])}
                  {ventureOf.get(one.agreementId)
                    ? ` · ${ventureOf.get(one.agreementId)}`
                    : ""}
                </span>
                <span className="text-muted-foreground text-xs">
                  {when(one.at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <TheirRequestChanges changes={done.requestChanges ?? []} when={when} />
    </div>
  );
};

/**
 * An Organization as the farm wrote it down (ADR 0020): the Organization and its own papers, then the one Signatory it
 * acts through and the paper that names them — the mobile on the record is the Signatory's.
 */
const OrganizationCards = ({
  investor,
  organization,
}: {
  investor: Investor;
  organization: NonNullable<Investor["organization"]>;
}) => {
  const { t, language } = useLanguage();
  const [changing, setChanging] = useState(false);
  return (
    <>
      <DetailCard title={t("investors.section.organization")}>
        <Detail label={t("investors.organizationName")} wide>
          {investor.name}
        </Detail>
        <Detail label={t("investors.tradeLicense")}>
          {organization.tradeLicense}
        </Detail>
        <Detail label={t("investors.rjscNumber")}>
          {organization.rjscNumber}
        </Detail>
        <Detail label={t("investors.tin")}>{organization.tin}</Detail>
        <Detail label={t("investors.address")}>{investor.address}</Detail>
      </DetailCard>
      <DetailCard
        action={
          investor.retiredAt ? null : (
            <Button
              onClick={() => setChanging(true)}
              size="sm"
              type="button"
              variant="outline"
            >
              <UserRoundPen aria-hidden data-icon="inline-start" />
              {t("investors.changeSignatory")}
            </Button>
          )
        }
        title={t("investors.section.signatory")}
      >
        <Detail label={t("investors.signatoryName")}>
          {organization.signatory.name}
        </Detail>
        <Detail label={t("investors.signatoryRole")}>
          {organization.signatory.role}
        </Detail>
        <Detail label={t("investors.signatoryPhone")}>
          {phoneLink(investor.phone)}
        </Detail>
        <Detail label={t("investors.signatoryEmail")}>
          <TheirEmail investor={investor} />
        </Detail>
        <Detail label={t("investors.signatoryNid")}>
          {organization.signatory.nid}
        </Detail>
        <Detail label={t("investors.authority")} wide>
          {organization.authorityOn
            ? t("investors.authorityDated", {
                paper: organization.authority,
                day: formatDate(
                  new Date(`${organization.authorityOn}T00:00:00Z`),
                  language
                ),
              })
            : organization.authority}
        </Detail>
      </DetailCard>
      <SignatorySheet
        investor={investor}
        onOpenChange={setChanging}
        open={changing}
      />
    </>
  );
};

/**
 * Everything the farm holds about who one Investor is, in the parts it was written in — who they are, where their
 * money goes, and their nominee — with their way into the portal beside it, and whether the farm may still sign
 * them.
 *
 * The NID and the bank account are asked for when the person is recorded, because the stamped Agreement
 * needs the one and the payout needs the other — and shown back here, so the Owner can check what she typed
 * against the paper in her hand.
 */
export const InvestorProfile = ({
  investor,
  portalOpen,
  agreementsInApp = false,
}: {
  investor: Investor;
  /** Whether the farm has its Investor portal open. */
  portalOpen: boolean;
  /** Whether the farm's switch for agreeing in the app is on: only then is it said whether they can. */
  agreementsInApp?: boolean;
}) => {
  const { t } = useLanguage();
  return (
    <div className="grid items-start gap-4 lg:grid-cols-3">
      <div className="flex flex-col gap-4 lg:col-span-2">
        {investor.organization ? (
          <OrganizationCards
            investor={investor}
            organization={investor.organization}
          />
        ) : (
          <DetailCard title={t("investors.section.who")}>
            <Detail label={t("investors.name")}>{investor.name}</Detail>
            <Detail label={t("investors.phone")}>
              {phoneLink(investor.phone)}
            </Detail>
            <Detail label={t("investors.email")}>
              <TheirEmail investor={investor} />
            </Detail>
            <Detail label={t("investors.nid")}>{investor.nid}</Detail>
            <Detail label={t("investors.address")}>{investor.address}</Detail>
          </DetailCard>
        )}
        <DetailCard title={t("investors.section.money")}>
          <Detail label={t("investors.bank")} wide>
            {investor.bankAccount ? (
              <BankAccount account={investor.bankAccount} />
            ) : null}
          </Detail>
        </DetailCard>
        {/* An Organization names no Nominee: its share is its own (ADR 0020). */}
        {investor.organization ? null : (
          <Nominees
            agreementsInApp={agreementsInApp}
            investor={investor}
            portalOpen={portalOpen}
          />
        )}
      </div>
      <div className="flex flex-col gap-4">
        <Section description={t("portal.recordHint")} title={t("portal.title")}>
          <PortalAccess investor={investor} portalOpen={portalOpen} />
          {agreementsInApp ? <AgreeingReadiness investor={investor} /> : null}
          {standingOf(investor) === "in" ||
          standingOf(investor) === "taken_away" ? (
            <PortalActivity investor={investor} />
          ) : null}
        </Section>
        <OnFile investor={investor} />
        <InvestorErasure investor={investor} />
      </div>
    </div>
  );
};
