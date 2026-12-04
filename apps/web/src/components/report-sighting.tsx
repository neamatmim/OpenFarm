import type { ObservationWord } from "@OpenFarm/domain";
import {
  OBSERVATION_WORDS,
  OBSERVATION_WORD_NEEDING_A_NOTE,
  observationWordsFor,
} from "@OpenFarm/domain";
import type { MessageKey } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Textarea } from "@OpenFarm/ui/components/textarea";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { Eye } from "lucide-react";
import type { ReactNode } from "react";
import { useId, useState } from "react";

import { FormDialog, FormField } from "@/components/page-kit";
import { useRecordObservation } from "@/components/record-observation";
import { SearchablePicker } from "@/components/searchable-picker";
import { useLanguage } from "@/i18n/language-provider";
import { usePenNames } from "@/lib/pen-names";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

/** Shared controls for recording a sighting and putting a refused one right. */
export const SightingFields = ({
  saw,
  note,
  onSaw,
  onNote,
  words = OBSERVATION_WORDS,
}: {
  saw: string;
  note: string;
  onSaw: (value: string) => void;
  onNote: (value: string) => void;
  /** The words offered: every one, unless the animal's State rules some out. */
  words?: readonly ObservationWord[];
}) => {
  const { t, language } = useLanguage();
  const ids = useId();
  const needsNote = saw === OBSERVATION_WORD_NEEDING_A_NOTE;
  return (
    <>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">
          {t("sighting.what")}
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {words.map((sighting) => (
            <Button
              aria-pressed={saw === sighting.value}
              className="h-auto min-h-11 justify-start py-2 text-start whitespace-normal md:h-auto"
              key={sighting.value}
              onClick={() => onSaw(sighting.value)}
              type="button"
              variant={saw === sighting.value ? "default" : "outline"}
            >
              {language === "en" ? sighting.en : sighting.bn}
            </Button>
          ))}
        </div>
      </fieldset>
      <FormField
        id={`${ids}-note`}
        label={needsNote ? t("sighting.noteNeeded") : t("sighting.note")}
      >
        <Textarea
          id={`${ids}-note`}
          maxLength={500}
          onChange={(event) => onNote(event.target.value)}
          required={needsNote}
          rows={3}
          value={note}
        />
      </FormField>
    </>
  );
};

/**
 * Saying what was seen of an animal, with no round asking — a limp at the gate, bulling in the yard. It reaches the Vet's
 * inbox, and a heat begins the breeding work, just as on the round. With no signal it waits on the phone.
 */
const SightingDialog = ({
  her,
  open,
  onOpenChange,
  children,
}: {
  /** The animal, or nothing until one is chosen. */
  her: { tagNumber: string; state: string } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What chooses her, where the page is not hers. */
  children?: ReactNode;
}) => {
  const { t } = useLanguage();
  const refused = useRefused();
  const [saw, setSaw] = useState("");
  const [note, setNote] = useState("");
  const done = (message: string) => {
    toast.success(message);
    onOpenChange(false);
    setSaw("");
    setNote("");
  };
  const record = useRecordObservation({
    onSuccess: (how) =>
      done(t(how === "sent" ? "sighting.recorded" : "sighting.queued")),
    onError: refused,
  });
  const needsNote = saw === OBSERVATION_WORD_NEEDING_A_NOTE;
  // "Giving less milk" chosen of one and then another picked who gives none: it is no longer offered, so not sent.
  const words = observationWordsFor(her?.state ?? "");
  const offered = words.some((one) => one.value === saw);
  return (
    <FormDialog
      description={t("sighting.hint")}
      onOpenChange={onOpenChange}
      onSubmit={() => {
        if (her) {
          record.mutate({
            tagNumber: her.tagNumber,
            saw,
            note: note.trim() || undefined,
          });
        }
      }}
      open={open}
      pending={record.isPending}
      ready={her !== null && offered && (!needsNote || note.trim() !== "")}
      submitLabel={t("sighting.save")}
      title={[t("sighting.report"), her?.tagNumber].filter(Boolean).join(" · ")}
    >
      {children}
      {her ? (
        <SightingFields
          note={note}
          onNote={setNote}
          onSaw={setSaw}
          saw={saw}
          words={words}
        />
      ) : null}
    </FormDialog>
  );
};

/** What was seen of an animal, from any page: which one first, then what. */
export const SightingOfAny = ({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t } = useLanguage();
  const id = useId();
  const [tagNumber, setTagNumber] = useState("");
  const animals = useQuery({
    ...orpc.animals.list.queryOptions({ input: { includeExited: false } }),
    enabled: open,
  });
  const penNames = usePenNames(open);
  const her = animals.data?.find((one) => one.tagNumber === tagNumber) ?? null;
  return (
    <SightingDialog
      her={her}
      onOpenChange={(now) => {
        onOpenChange(now);
        if (!now) {
          setTagNumber("");
        }
      }}
      open={open}
    >
      <FormField id={id} label={t("sighting.whichOne")}>
        <SearchablePicker
          empty={t("sighting.noAnimals")}
          id={id}
          loading={animals.isPending}
          ofTags
          onChange={setTagNumber}
          options={(animals.data ?? []).map((one) => ({
            value: one.tagNumber,
            label: one.tagNumber,
            detail: [
              one.penId ? penNames.get(one.penId) : undefined,
              t(`state.${one.state}` as MessageKey),
              ...one.aliases,
            ]
              .filter(Boolean)
              .join(" · "),
          }))}
          placeholder={t("sighting.findHer")}
          value={tagNumber}
        />
      </FormField>
    </SightingDialog>
  );
};

/** The button on her own page that says what was seen of her. */
export const ReportSighting = ({
  tagNumber,
  state,
  className,
}: {
  tagNumber: string;
  /** Her State: "giving less milk" is offered of a cow in milk alone. */
  state: string;
  /** Where the button sits in the header it is drawn in. */
  className?: string;
}) => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        className={cn("w-fit", className)}
        onClick={() => setOpen(true)}
        type="button"
      >
        <Eye aria-hidden data-icon="inline-start" />
        {t("sighting.report")}
      </Button>
      <SightingDialog
        her={{ tagNumber, state }}
        onOpenChange={setOpen}
        open={open}
      />
    </>
  );
};
