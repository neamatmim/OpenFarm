import type { PaperDocument } from "@OpenFarm/domain";
import { farmDayOf } from "@OpenFarm/domain";
import { formatDate } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Eraser } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

import { SaidDate } from "@/components/list-cells";
import { Notice, Section } from "@/components/page";
import { FormDialog, FormField, NativeSelect } from "@/components/page-kit";
import { PaperDialog } from "@/components/ventures/paper-dialog";
import { useLanguage } from "@/i18n/language-provider";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

import type { Investor } from "./investor-types";

// A Data Erasure (ADR 0050), the Owner's side: somebody asked in writing for what the farm holds on them to be erased. What would
// go and what the law has the farm keep is said before anything does; the answer to send them is laid out once, as it is done.

/** The answer last made, until the Owner closes it: the page it was made on may be gone with whom it was about, so it is shown
 *  on the investors' own page, and kept nowhere on the device. */
let answer: PaperDocument | null = null;
const listening = new Set<() => void>();
const showAnswer = (paper: PaperDocument | null) => {
  answer = paper;
  for (const tell of listening) {
    tell();
  }
};
const listenToAnswer = (tell: () => void) => {
  listening.add(tell);
  return () => {
    listening.delete(tell);
  };
};

/** The answer to print and send, over the investors' page: closed, it is gone, and that is said on it. */
export const ErasureAnswer = () => {
  const { t } = useLanguage();
  const paper = useSyncExternalStore(
    listenToAnswer,
    () => answer,
    () => null
  );
  return (
    <PaperDialog
      description={t("erasure.answerHint")}
      notice={
        <Notice title={t("erasure.answerOnce")} tone="warning">
          {t("erasure.answerOnceWhy")}
        </Notice>
      }
      onClose={() => showAnswer(null)}
      paper={paper}
      title={t("erasure.answerTitle")}
      wording={null}
    />
  );
};

const HOW = ["letter", "message"] as const;
type How = (typeof HOW)[number];

/** Asks the day somebody asked and how, with what will go said over it, and does it. */
const ErasureDialog = ({
  name,
  says,
  open,
  pending,
  onOpenChange,
  onErase,
}: {
  name: string;
  /** What will go, and what is kept. */
  says: string;
  open: boolean;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onErase: (asked: { askedOn: string; askedHow: How }) => void;
}) => {
  const { t } = useLanguage();
  const [askedOn, setAskedOn] = useState(() => farmDayOf(new Date()));
  const [how, setHow] = useState<How | "">("");
  return (
    <FormDialog
      description={says}
      onOpenChange={onOpenChange}
      onSubmit={() => {
        if (how !== "") {
          onErase({ askedOn, askedHow: how });
        }
      }}
      open={open}
      pending={pending}
      ready={askedOn !== "" && how !== ""}
      submitLabel={t("erasure.erase")}
      title={t("erasure.title", { name })}
    >
      <Notice title={t("erasure.forGood")} tone="warning">
        {t("erasure.forGoodWhy")}
      </Notice>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="erasure-on" label={t("erasure.askedOn")}>
          <Input
            id="erasure-on"
            max={farmDayOf(new Date())}
            onChange={(event) => setAskedOn(event.target.value)}
            required
            type="date"
            value={askedOn}
          />
        </FormField>
        <FormField id="erasure-how" label={t("erasure.askedHow")}>
          <NativeSelect
            id="erasure-how"
            onChange={(event) =>
              setHow(HOW.find((one) => one === event.target.value) ?? "")
            }
            value={how}
          >
            <option disabled value="">
              {t("portal.why.choose")}
            </option>
            {HOW.map((one) => (
              <option key={one} value={one}>
                {t(`portal.how.${one}`)}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      </div>
    </FormDialog>
  );
};

/** What the Owner's browser read of them goes too: it keeps what was read a fortnight, to be shown with no signal. Emptied, and
 *  read again where it is on the screen. */
const useForgetWhatWasRead = () => {
  const queries = useQueryClient();
  return async () => {
    await queries.resetQueries({ queryKey: orpc.investors.key() });
    await queries.resetQueries({ queryKey: orpc.audit.key() });
  };
};

/** Erasing what the farm holds on an Investor, at the foot of their record: what it would come to now, and the act. */
export const InvestorErasure = ({ investor }: { investor: Investor }) => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const refused = useRefused();
  const forget = useForgetWhatWasRead();
  const [asking, setAsking] = useState(false);
  const standing = useQuery(
    orpc.investors.erasure.queryOptions({ input: { id: investor.id } })
  );
  const erasing = useMutation(
    orpc.investors.erase.mutationOptions({
      onError: refused,
      onSuccess: async ({ document }) => {
        setAsking(false);
        showAnswer(document);
        await navigate({ to: "/investors" });
        toast.success(t("erasure.done"));
        await forget();
      },
    })
  );
  const would = standing.data;
  const says =
    would?.may && would.scope === "kept_by_law"
      ? t("erasure.keepsSigned", {
          day: formatDate(new Date(`${would.keptUntil}T00:00:00Z`), language),
        })
      : t("erasure.keepsNothing");
  return (
    <Section description={t("erasure.hint")} title={t("erasure.section")}>
      <Button
        className="text-danger hover:text-danger self-start"
        disabled={!would?.may}
        onClick={() => setAsking(true)}
        size="sm"
        type="button"
        variant="outline"
      >
        <Eraser aria-hidden data-icon="inline-start" />
        {t("erasure.erase")}
      </Button>
      {would && !would.may ? (
        <p className="text-muted-foreground text-xs">{t("erasure.stillIn")}</p>
      ) : null}
      {asking ? (
        <ErasureDialog
          name={investor.name}
          onErase={(asked) => erasing.mutate({ id: investor.id, ...asked })}
          onOpenChange={setAsking}
          open
          pending={erasing.isPending}
          says={says}
        />
      ) : null}
    </Section>
  );
};

/** Erasing somebody the farm asked to apply who never became an Investor: the link made for them, and what they sent by it. */
export const ApplicantErasure = ({
  linkId,
  name,
}: {
  linkId: string;
  name: string;
}) => {
  const { t } = useLanguage();
  const refused = useRefused();
  const forget = useForgetWhatWasRead();
  const [asking, setAsking] = useState(false);
  const erasing = useMutation(
    orpc.investors.applications.erase.mutationOptions({
      onError: refused,
      onSuccess: async ({ document }) => {
        setAsking(false);
        showAnswer(document);
        toast.success(t("erasure.done"));
        await forget();
      },
    })
  );
  return (
    <>
      <Button
        onClick={() => setAsking(true)}
        size="sm"
        type="button"
        variant="ghost"
      >
        <Eraser aria-hidden data-icon="inline-start" />
        {t("erasure.erase")}
      </Button>
      {asking ? (
        <ErasureDialog
          name={name}
          onErase={(asked) => erasing.mutate({ linkId, ...asked })}
          onOpenChange={setAsking}
          open
          pending={erasing.isPending}
          says={t("erasure.keepsNothing")}
        />
      ) : null}
    </>
  );
};

/** Every Data Erasure the farm has made, which the Act has it able to show; nothing on a farm nobody has asked. */
export const ErasuresSection = () => {
  const { t, language } = useLanguage();
  const made = useQuery(orpc.investors.erasures.queryOptions());
  if (!made.data || made.data.length === 0) {
    return null;
  }
  return (
    <Section description={t("erasure.madeHint")} title={t("erasure.made")}>
      <ul className="divide-border divide-y">
        {made.data.map((one) => (
          <li
            className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0"
            key={one.id}
          >
            <span className="font-medium">
              {one.investorId && one.name ? (
                <Link
                  className="underline-offset-4 hover:underline"
                  params={{ investorId: one.investorId }}
                  to="/investors/$investorId"
                >
                  {one.name}
                </Link>
              ) : (
                t("erasure.nobody")
              )}
            </span>
            <span className="text-muted-foreground flex flex-wrap gap-x-1.5 text-xs">
              <span>
                {t("erasure.askedLine", {
                  day: formatDate(
                    new Date(`${one.askedOn}T00:00:00Z`),
                    language
                  ),
                  how: t(`portal.how.${one.askedHow}`),
                })}
              </span>
              <span>·</span>
              <span>
                {t("erasure.doneOn")} <SaidDate at={one.erasedAt} />
              </span>
              {one.keptUntil ? (
                <>
                  <span>·</span>
                  <span>
                    {t("erasure.restUntil", {
                      day: formatDate(
                        new Date(`${one.keptUntil}T00:00:00Z`),
                        language
                      ),
                    })}
                  </span>
                </>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
};
