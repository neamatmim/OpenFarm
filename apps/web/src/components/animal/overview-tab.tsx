import {
  isExitState,
  DISPOSALS,
  MORTALITY_KINDS,
  bornAroundOf,
} from "@OpenFarm/domain";
import { formatDate, formatNumber } from "@OpenFarm/i18n";
import type { Language } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { Beef, MapPinOff, Milk, Shovel, TimerOff } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";

import { CorrectWhatSheIs } from "@/components/animal/correct-what-she-is";
import {
  DeathPhotoField,
  DeathPhotos,
  VoidedPhotos,
} from "@/components/animal/death-photo";
import { HerLactation } from "@/components/animal/her-lactation";
import { VoidWriteOff } from "@/components/animal/take-it-back";
import { LatestBodyCondition } from "@/components/body-condition";
import {
  CorrectionAnswer,
  CorrectionChoice,
  CorrectionDialog,
  useCorrecting,
} from "@/components/correction-dialog";
import { TwoProjections } from "@/components/gain";
import { Notice, Section, StatusBadge } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import { breedName } from "@/lib/breed";
import { choice, voiding, words } from "@/lib/correcting";
import { causeWord, disposalWord } from "@/lib/mortality-words";
import type { Photo } from "@/lib/photo";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

import { Fact, FactGrid } from "./animal-facts";
import type { AnimalAct, AnimalDetail, AnimalPowers } from "./animal-types";
import { herRecentDiagnoses } from "./animal-types";
import { SideWord, StateBadge, ageWords, herAge } from "./animal-words";

/** Putting a mortality right: what the farm learned afterwards, or a hurried entry corrected. */
const PutItRight = ({
  detail,
}: {
  detail: Pick<AnimalDetail, "tagNumber" | "diagnoses" | "observations"> & {
    mortality: NonNullable<AnimalDetail["mortality"]>;
  };
}) => {
  const { t, language } = useLanguage();
  // Her Vet's recent conclusions: the one she died of may be linked afterwards, when it came after the death was written.
  const diagnoses = herRecentDiagnoses(
    detail,
    new Date(detail.mortality.happenedAt)
  );
  // The Owner's alone: a death written against the wrong animal is voided, and she comes back as she was.
  const me = useQuery(orpc.people.me.queryOptions());
  const mayVoid = me.data?.roles.includes("owner") ?? false;
  const correcting = useCorrecting({
    ...(mayVoid ? { voided: voiding() } : {}),
    kind: choice(detail.mortality.kind),
    cause: words(detail.mortality.cause),
    // An answer kept from before the link was shown has none: nothing is linked.
    diagnosisId: choice(detail.mortality.diagnosisId ?? null),
    // Left as it is unless somebody chooses: a Correction to a stillborn calf's cause writes no disposal nobody said.
    disposal: choice(detail.mortality.disposal),
  });
  const correct = useMutation(
    orpc.animals.correctMortality.mutationOptions({})
  );
  // A newer photograph of her: added beside the one kept, never in its place.
  const [photo, setPhoto] = useState<Photo | null>(null);
  return (
    <CorrectionDialog
      onOpen={correcting.handleOpen}
      onSave={async (reason) => {
        await correct.mutateAsync({
          tagNumber: detail.tagNumber,
          changes: correcting.changes(),
          reason,
          ...(photo ? { photo } : {}),
        });
        setPhoto(null);
      }}
      ready={correcting.changed || photo !== null}
      title={t("mortality.correct")}
      trigger={t("mortality.correct")}
    >
      <CorrectionChoice
        label={t("mortality.kind")}
        onChange={(value) => correcting.set("kind", value)}
        options={MORTALITY_KINDS.map((one) => ({
          value: one,
          label: t(`mortality.${one}`),
        }))}
        value={correcting.typed.kind ?? ""}
      />
      <CorrectionAnswer
        label={t("mortality.cause")}
        onChange={(value) => correcting.set("cause", value)}
        value={correcting.typed.cause ?? ""}
      />
      {diagnoses.length > 0 ? (
        <CorrectionChoice
          label={t("mortality.diagnosis")}
          onChange={(value) => correcting.set("diagnosisId", value)}
          options={diagnoses.map((one) => ({
            value: one.id,
            label: `${one.disease} · ${formatDate(one.diagnosedAt, language, "date")}`,
          }))}
          unchosen={
            detail.mortality.diagnosisId
              ? undefined
              : t("mortality.noDiagnosis")
          }
          value={correcting.typed.diagnosisId ?? ""}
        />
      ) : null}
      <CorrectionChoice
        label={t("mortality.disposal")}
        onChange={(value) => correcting.set("disposal", value)}
        options={DISPOSALS.map((one) => ({
          value: one,
          label: t(`mortality.${one}`),
        }))}
        unchosen={
          detail.mortality.disposal
            ? undefined
            : t("mortality.awaitingDisposal")
        }
        value={correcting.typed.disposal ?? ""}
      />
      <DeathPhotoField id="mortality-newer-photo" onChange={setPhoto} />
      {mayVoid ? (
        <CorrectionChoice
          label={t("correct.void")}
          onChange={(value) => correcting.set("voided", value)}
          options={[{ value: "void", label: t("correct.voidDeath") }]}
          unchosen={t("correct.keep")}
          value={correcting.typed.voided ?? ""}
        />
      ) : null}
    </CorrectionDialog>
  );
};

/**
 * An animal registered twice, or a calf written down who was never born, taken back — while nothing has been written
 * about her since; one bought in is voided from her Intake. Her page is gone with her, so the herd list follows.
 */
const VoidRegistration = ({ tagNumber }: { tagNumber: string }) => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const correcting = useCorrecting({ voided: voiding() });
  const correct = useMutation(
    orpc.animals.correctRegistration.mutationOptions({})
  );
  return (
    <CorrectionDialog
      onOpen={correcting.handleOpen}
      onSave={async (reason) => {
        await correct.mutateAsync({
          tagNumber,
          changes: correcting.changes(),
          reason,
        });
        await navigate({ to: "/animals" });
      }}
      ready={correcting.changed}
      title={t("correct.registration")}
      trigger={t("correct.registration")}
    >
      <CorrectionChoice
        label={t("correct.voidWhy")}
        onChange={(value) => correcting.set("voided", value)}
        options={[{ value: "void", label: t("correct.voidAnimal") }]}
        unchosen={t("correct.keep")}
        value={correcting.typed.voided ?? ""}
      />
    </CorrectionDialog>
  );
};

/**
 * How she left the herd, for an animal who died or was culled: when, of what, and what was done with her. Disposal is
 * evidence an inspector may ask for, so a disposal nobody has written yet is said in the warning color, with the way
 * to write it for those who may.
 */
const HowSheWent = ({
  detail,
  mayRecord,
  onAct,
}: {
  detail: AnimalDetail;
  mayRecord: boolean;
  onAct: (act: AnimalAct) => void;
}) => {
  const { t, language } = useLanguage();
  const gone = detail.mortality;
  if (!gone) {
    return null;
  }
  return (
    <Section
      action={
        mayRecord ? (
          <>
            {gone.disposal ? null : (
              <Button
                onClick={() => onAct("disposal")}
                size="sm"
                type="button"
                variant="outline"
              >
                <Shovel aria-hidden data-icon="inline-start" />
                {t("mortality.recordDisposal")}
              </Button>
            )}
            <PutItRight
              detail={{
                tagNumber: detail.tagNumber,
                diagnoses: detail.diagnoses,
                observations: detail.observations,
                mortality: gone,
              }}
            />
          </>
        ) : null
      }
      title={t(`mortality.${gone.kind}`)}
    >
      <FactGrid>
        <Fact label={t("mortality.happenedAt")}>
          {formatDate(new Date(gone.happenedAt), language, "dateTime")}
        </Fact>
        <Fact label={t("mortality.cause")}>{causeWord(gone.cause, t)}</Fact>
        <Fact label={t("mortality.disposal")}>
          {gone.disposal ? (
            disposalWord(gone.disposal, t)
          ) : (
            <StatusBadge tone="warning">
              {disposalWord(gone.disposal, t)}
            </StatusBadge>
          )}
        </Fact>
        {gone.disposalNote ? (
          <Fact label={t("mortality.disposalNote")}>{gone.disposalNote}</Fact>
        ) : null}
        {gone.recordedByName ? (
          <Fact label={t("animals.recordedBy")}>{gone.recordedByName}</Fact>
        ) : null}
      </FactGrid>
      <DeathPhotos tagNumber={detail.tagNumber} />
    </Section>
  );
};

/** One hold, milk or meat: until when, said in full — a date cut short is no use to a buyer — and whether it bites
 *  now. */
const HoldLine = ({
  icon: Icon,
  held,
  heldWord,
  children,
}: {
  icon: LucideIcon;
  held: boolean;
  heldWord: string;
  children: ReactNode;
}) => (
  <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
    <Icon
      aria-hidden
      className="text-muted-foreground mt-0.5 size-5 shrink-0"
    />
    <span className="min-w-0 flex-1 font-medium">{children}</span>
    {held ? <StatusBadge tone="warning">{heldWord}</StatusBadge> : null}
  </li>
);

/**
 * What is holding her back, and — for the Vet, and only the Vet — the way to shorten it.
 *
 * Both holds are shown whether or not they are in force: "held until Tuesday" and "fit for sale from the 30th" are the
 * two things anybody looking at a treated cow wants to know, and a page that only mentions them while they bite
 * teaches nobody to look.
 */
const Withdrawals = ({
  detail,
  mayShorten,
  onAct,
}: {
  detail: AnimalDetail;
  mayShorten: boolean;
  onAct: (act: AnimalAct) => void;
}) => {
  const { t, language } = useLanguage();
  if (!(detail.milkWithdrawalUntil || detail.meatWithdrawalUntil)) {
    return null;
  }
  // A hold gone by is said as one: "held until September" in December reads as held.
  const milkHeld = detail.underMilkWithdrawal
    ? "animals.milkHeldUntil"
    : "animals.milkFreeSince";
  return (
    <Section
      action={
        mayShorten ? (
          <Button
            onClick={() => onAct("shorten")}
            size="sm"
            type="button"
            variant="outline"
          >
            <TimerOff aria-hidden data-icon="inline-start" />
            {t("withdrawal.shorten")}
          </Button>
        ) : null
      }
      title={t("animals.withdrawal")}
    >
      <ul className="divide-border flex flex-col divide-y">
        {detail.milkWithdrawalUntil ? (
          <HoldLine
            held={detail.underMilkWithdrawal}
            heldWord={t("animals.milkHeld")}
            icon={Milk}
          >
            {t(milkHeld, {
              date: formatDate(
                new Date(detail.milkWithdrawalUntil),
                language,
                "dateTime"
              ),
            })}
          </HoldLine>
        ) : null}
        {detail.meatWithdrawalUntil ? (
          <HoldLine
            held={detail.underMeatWithdrawal}
            heldWord={t("animals.meatHeld")}
            icon={Beef}
          >
            {/* To the hour: the hold ends at the hour of the dose, and on the morning of its day a sale is still
                refused. */}
            {t("animals.meatHeldUntil", {
              date: formatDate(
                new Date(detail.meatWithdrawalUntil),
                language,
                "dateTime"
              ),
            })}
          </HoldLine>
        ) : null}
      </ul>
      {detail.shortened ? (
        <Notice
          title={t("animals.withdrawalShortened", {
            reason: detail.shortened.reason ?? "",
          })}
          tone="warning"
        >
          {/* What her doses alone said. A shortened hold is the thing a slaughter vet asks about, so the figure it
              was shortened from stays on the page. */}
          {detail.shortened.wasMilkUntil
            ? t("animals.withdrawalWas", {
                date: formatDate(
                  new Date(detail.shortened.wasMilkUntil),
                  language,
                  "dateTime"
                ),
              })
            : null}
        </Notice>
      ) : null}
    </Section>
  );
};

/** Her Lactation as a fact: which one, and how many days into it a cow in milk is. */
const lactationWords = (
  detail: AnimalDetail,
  t: ReturnType<typeof useLanguage>["t"]
) => {
  const which = t("calving.lactation", { number: detail.lactationNumber });
  return detail.daysInMilk === null
    ? which
    : `${which} · ${t("animals.daysInMilk", { days: detail.daysInMilk })}`;
};

/** When she was born: the day where it was written down, and for an animal bought without one, the month the seller's
 *  word points to, marked as the estimate it is. */
const bornWords = (
  detail: AnimalDetail,
  t: ReturnType<typeof useLanguage>["t"],
  language: Language
): string => {
  if (detail.birthDate) {
    return formatDate(new Date(detail.birthDate), language, "date");
  }
  // A page this phone kept from before the farm sent the seller's word has none, until it is read again.
  const told = detail.ageAtIntake ?? null;
  if (told === null) {
    return "—";
  }
  const month = formatDate(bornAroundOf(told), language, "monthYear");
  return t("animals.bornAround", { month });
};

/** Who she is, as facts: everything her register says about her, and what her records work out. */
const AboutHer = ({ detail }: { detail: AnimalDetail }) => {
  const { t, language } = useLanguage();
  const [latest] = detail.weighIns;
  return (
    <Section title={t("animals.about")}>
      <FactGrid className="lg:grid-cols-4">
        <Fact label={t("animals.state")}>
          <StateBadge state={detail.state} />
        </Fact>
        <Fact label={t("animals.side")}>
          <SideWord side={detail.side} />
        </Fact>
        <Fact
          label={t(
            isExitState(detail.state) ? "animals.lastPen" : "animals.pen"
          )}
        >
          {detail.pen.shed.name} / {detail.pen.name}
        </Fact>
        <Fact label={t("animals.sex")}>{t(`animals.sex.${detail.sex}`)}</Fact>
        <Fact label={t("animals.breed")}>
          {breedName(detail.breed, language) ?? "—"}
        </Fact>
        <Fact label={t("animals.birthDate")}>
          {bornWords(detail, t, language)}
        </Fact>
        <Fact label={t("animals.age")}>
          {ageWords(t, herAge(detail)) ?? "—"}
        </Fact>
        <Fact label={t("animals.source")}>
          {t(`animals.source.${detail.source}`)}
        </Fact>
        {detail.officialTag ? (
          <Fact label={t("animals.officialTag")}>{detail.officialTag}</Fact>
        ) : null}
        {detail.lactationNumber > 0 ? (
          <Fact label={t("calving.col.lactation")}>
            {lactationWords(detail, t)}
          </Fact>
        ) : null}
        {detail.expectedCalvingAt ? (
          <Fact label={t("pregnancy.expectedOn")}>
            {formatDate(new Date(detail.expectedCalvingAt), language, "date")}
          </Fact>
        ) : null}
        {latest ? (
          <Fact label={t("gain.now")}>
            {t("intake.kg", { kg: formatNumber(latest.weightKg, language) })}
            <span className="text-muted-foreground font-normal">
              {" · "}
              {formatDate(new Date(latest.weighedAt), language, "date")}
            </span>
          </Fact>
        ) : null}
        {(detail.bodyCondition ?? []).length > 0 ? (
          <Fact label={t("bodyCondition.title")}>
            <LatestBodyCondition readings={detail.bodyCondition} />
          </Fact>
        ) : null}
      </FactGrid>
    </Section>
  );
};

/** Words the farm keeps in both languages, in the reader's: the English where there is one and they read English. */
const inTheirs = (said: { bn: string; en?: string }, language: Language) =>
  language === "en" && said.en ? said.en : said.bn;

type FirstDayLine = NonNullable<AnimalDetail["firstDay"]>[number];

/** What one Step recorded of her, said as the procedure said it: liters, kilos, a choice, or done. */
const answerWords = (
  line: FirstDayLine,
  language: Language,
  t: ReturnType<typeof useLanguage>["t"]
): string => {
  // A skip here is as often "well — nothing to note" as "not done": its own words say which.
  if (line.skipReason) {
    return line.skipReason;
  }
  const said = line.answers.map((answer) => {
    if (answer.kind === "number") {
      const unit = answer.unit ? ` ${inTheirs(answer.unit, language)}` : "";
      return `${formatNumber(answer.value, language)}${unit}`;
    }
    if (answer.kind === "choice") {
      return inTheirs(answer.label, language);
    }
    return t("calf.done");
  });
  return said.join(" · ") || t("calf.done");
};

/**
 * Her first day, for a calf born here: when she had her first colostrum and how much, her navel, her weight — every
 * Step done for her in the hours after birth, read from the work itself. Nothing for an animal the farm did not see
 * born, or one whose first day nobody recorded.
 */
const HerFirstDay = ({ detail }: { detail: AnimalDetail }) => {
  const { t, language } = useLanguage();
  // Missing from an answer a phone kept from before the first day was read.
  const lines = detail.firstDay ?? [];
  if (lines.length === 0) {
    return null;
  }
  return (
    <Section description={t("calf.firstDayHint")} title={t("calf.firstDay")}>
      <ul className="divide-border flex flex-col divide-y text-sm">
        {lines.map((line) => (
          <li
            className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2"
            key={`${new Date(line.at).getTime()}-${line.step.bn}`}
          >
            <span className="flex flex-col">
              <span className="font-medium">
                {inTheirs(line.step, language)}
              </span>
              <span className="text-muted-foreground text-xs">
                {formatDate(new Date(line.at), language, "dateTime")}
              </span>
            </span>
            <span className="tabular-nums">
              {answerWords(line, language, t)}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
};

/** Written off as Lost: when, and why — and, for the Owner who wrote her off, the Found that brings her back. */
const WrittenOff = ({
  detail,
  mayFind,
}: {
  detail: AnimalDetail;
  mayFind: boolean;
}) => {
  const { t, language } = useLanguage();
  // Said as it went: refused — found already by somebody else, or she has gone — is told, not swallowed.
  const refused = useRefused();
  const found = useMutation(
    orpc.animals.found.mutationOptions({
      onSuccess: () =>
        toast.success(t("animals.foundDone", { tag: detail.tagNumber })),
      onError: refused,
    })
  );
  const gone = detail.missing?.writtenOff;
  if (!gone) {
    return null;
  }
  return (
    <Notice
      action={
        mayFind ? (
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={found.isPending}
              onClick={() => found.mutate({ tagNumber: detail.tagNumber })}
              size="sm"
              type="button"
              variant="outline"
            >
              {t("animals.foundAfterAll")}
            </Button>
            <VoidWriteOff tagNumber={detail.tagNumber} />
          </div>
        ) : null
      }
      icon={MapPinOff}
      title={t("animals.writtenOff", {
        day: formatDate(new Date(gone.at), language, "date"),
      })}
      tone="warning"
    >
      {gone.cause}
      {gone.stolen && gone.gdNumber
        ? ` · ${t("animals.writtenOffStolen", { gd: gone.gdNumber })}`
        : ""}
    </Notice>
  );
};

/** The round could not find her: where it looked, since when, and — for those who run the farm — the Found that closes
 *  it; for the Owner, writing her off as Lost. First on her page, because nothing else about her matters until the farm
 *  knows where she is. */
const NotFound = ({
  detail,
  powers,
  onAct,
}: {
  detail: AnimalDetail;
  powers: AnimalPowers;
  onAct: (act: AnimalAct) => void;
}) => {
  const { t, language } = useLanguage();
  // Said as it went: refused — found already by somebody else, or she has gone — is told, not swallowed.
  const refused = useRefused();
  const found = useMutation(
    orpc.animals.found.mutationOptions({
      onSuccess: () =>
        toast.success(t("animals.foundDone", { tag: detail.tagNumber })),
      onError: refused,
    })
  );
  if (!detail.missing || detail.missing.writtenOff) {
    return null;
  }
  return (
    <Notice
      action={
        powers.runsTheFarm ? (
          <>
            <Button
              disabled={found.isPending}
              onClick={() => found.mutate({ tagNumber: detail.tagNumber })}
              size="sm"
              type="button"
              variant="outline"
            >
              {t("animals.found")}
            </Button>
            {powers.mayWriteOff ? (
              <Button
                onClick={() => onAct("writeOff")}
                size="sm"
                type="button"
                variant="outline"
              >
                {t("animals.writeOff")}
              </Button>
            ) : null}
          </>
        ) : null
      }
      icon={MapPinOff}
      title={t("animals.missing", {
        pen: detail.missing.penName,
        day: formatDate(new Date(detail.missing.since), language, "date"),
      })}
      tone="danger"
    >
      {t("animals.missingHint")}
    </Notice>
  );
};

/** Her page at a glance: how she left, if she has, across the top; then, as a record page is laid out on a desk
 *  (Polaris's two-thirds and one-third, the Investor's own page), how a fattening animal is gaining and who she is
 *  beside what holds her back. On a phone and a tablet it is one column, in that order. */
export const OverviewTab = ({
  detail,
  powers,
  onAct,
}: {
  detail: AnimalDetail;
  powers: AnimalPowers;
  onAct: (act: AnimalAct) => void;
}) => {
  // The third column holds what holds her back; with nothing holding her, who she is takes the whole width.
  const held = Boolean(
    detail.milkWithdrawalUntil || detail.meatWithdrawalUntil
  );
  return (
    <div className="flex flex-col gap-6">
      <NotFound detail={detail} onAct={onAct} powers={powers} />
      <WrittenOff detail={detail} mayFind={powers.mayWriteOff} />
      <HowSheWent
        detail={detail}
        mayRecord={powers.runsTheFarm}
        onAct={onAct}
      />
      <div className={cn("grid items-start gap-6", held && "lg:grid-cols-3")}>
        <div
          className={cn("flex min-w-0 flex-col gap-6", held && "lg:col-span-2")}
        >
          {detail.fattening ? <TwoProjections view={detail.fattening} /> : null}
          <HerFirstDay detail={detail} />
          <HerLactation detail={detail} />
          <AboutHer detail={detail} />
          {powers.runsTheFarm ? (
            <VoidedPhotos tagNumber={detail.tagNumber} />
          ) : null}
          {powers.runsTheFarm && powers.stillHere ? (
            <div className="flex flex-wrap gap-2">
              <CorrectWhatSheIs her={detail} />
              {detail.intake ? null : (
                <VoidRegistration tagNumber={detail.tagNumber} />
              )}
            </div>
          ) : null}
        </div>
        {held ? (
          <div className="flex min-w-0 flex-col gap-6 max-lg:order-first">
            <Withdrawals
              detail={detail}
              mayShorten={powers.fullVet && powers.stillHere}
              onAct={onAct}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
};
