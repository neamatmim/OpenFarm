import { formatDate } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { Label } from "@OpenFarm/ui/components/label";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Scale, Tag } from "lucide-react";
import { useState } from "react";

import { MoveTable, WeighInTable } from "@/components/animal-histories";
import { BodyConditionReadings } from "@/components/body-condition";
import { CorrectionDialog } from "@/components/correction-dialog";
import {
  NEXT_EID,
  WindowChoice,
  windowOf,
  windowReady,
} from "@/components/fattening/window-choice";
import type { WindowPick } from "@/components/fattening/window-choice";
import { EmptyState, RecordList, RecordRow, Section } from "@/components/page";
import { FormDialog, FormField, NativeSelect } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { momentOfField } from "@/lib/farm-moment";
import { keptOnThePhone, queueMove, sendOrKeep } from "@/lib/record-offline";
import { refreshTheScreen } from "@/lib/refresh";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { client, orpc } from "@/utils/orpc";

import type { AnimalDetail, AnimalPowers, PenChoice } from "./animal-types";
import { PenOverCapacity, usePenChoiceLabel } from "./pen-room";

/** Across to Fattening — a bull calf, or an animal put on the wrong side — into a Pen there. A Move like any other, so
 *  whoever may move her may take her across, and a phone out of signal keeps it until it can send it. */
const ChangeSide = ({
  tagNumber,
  pens,
}: {
  tagNumber: string;
  pens: PenChoice[];
}) => {
  const { t } = useLanguage();
  const penLabel = usePenChoiceLabel();
  const queryClient = useQueryClient();
  const toSide = "fattening" as const;
  const [toPenId, setToPenId] = useState("");
  // The Season she joins on the Fattening side: the next Eid, worked out by the farm even for a phone out of signal,
  // unless another window is said.
  const [windowPick, setWindowPick] = useState<WindowPick>(NEXT_EID);
  const move = useMutation({
    ...keptOnThePhone,
    mutationFn: (across: Parameters<typeof client.animals.move>[0]) =>
      sendOrKeep({
        online: navigator.onLine,
        send: (entryId) => client.animals.move({ ...across, entryId }),
        keep: (entryId) => queueMove(across, entryId),
      }),
  });
  return (
    <CorrectionDialog
      description={t("correct.sideHint")}
      onOpen={() => {
        setToPenId("");
        setWindowPick(NEXT_EID);
      }}
      onSave={async (reason) => {
        const across = {
          tagNumber,
          toSide,
          toPenId,
          reason,
          targetWindow: windowOf(windowPick),
        };
        // With signal the farm answers now; without it — bars and no data included — the Move waits on the phone
        // rather than being lost.
        const how = await move.mutateAsync(across);
        if (how === "kept") {
          // Said as well as saved: it goes to the farm when the phone finds signal, not now.
          toast.info(t("animals.moveQueued"));
        } else {
          refreshTheScreen(queryClient);
        }
      }}
      ready={Boolean(toPenId) && windowReady(windowPick)}
      title={t("correct.side")}
      trigger={`${t("correct.toSide")}: ${t(`animals.side.${toSide}`)}`}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`side-pen-${tagNumber}`}>{t("correct.toPen")}</Label>
        <NativeSelect
          id={`side-pen-${tagNumber}`}
          onChange={(event) => setToPenId(event.target.value)}
          required
          value={toPenId}
        >
          <option value="">—</option>
          {pens.map((pen) => (
            <option key={pen.id} value={pen.id}>
              {penLabel(pen)}
            </option>
          ))}
        </NativeSelect>
      </div>
      <PenOverCapacity
        coming={1}
        pen={pens.find((pen) => pen.id === toPenId)}
      />
      <WindowChoice
        id={`side-season-${tagNumber}`}
        onPick={setWindowPick}
        pick={windowPick}
      />
    </CorrectionDialog>
  );
};

/**
 * A reading from the farm's paper, typed on her page with the moment she was on the scale: for an animal who was being
 * weighed before she was in the app, so her gain reads from what she really weighed. The Owner's and the Manager's;
 * the round's own readings are still the scale Step's. Read as the farm's day and time, not the phone's.
 */
const WeighInDialog = ({ tagNumber }: { tagNumber: string }) => {
  const { t } = useLanguage();
  const refused = useRefused();
  const [open, setOpen] = useState(false);
  const [weighedAt, setWeighedAt] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const record = useMutation(
    orpc.animals.weighIn.mutationOptions({
      onSuccess: (reading) => {
        if (reading.flaggedNote === null) {
          toast.success(t("weighIn.recorded"));
        } else {
          toast.warning(t("weighIn.recordedFlagged"));
        }
        setWeighedAt("");
        setWeightKg("");
        setOpen(false);
      },
      onError: refused,
    })
  );
  const kg = Number(weightKg);
  return (
    <>
      <Button onClick={() => setOpen(true)} size="sm" variant="outline">
        <Plus />
        {t("weighIn.record")}
      </Button>
      <FormDialog
        description={t("weighIn.recordHint")}
        onOpenChange={setOpen}
        onSubmit={() =>
          record.mutate({
            tagNumber,
            weightKg: kg,
            weighedAt: new Date(momentOfField(weighedAt)),
          })
        }
        open={open}
        pending={record.isPending}
        ready={weighedAt !== "" && kg > 0}
        submitLabel={t("weighIn.record")}
        title={`${t("weighIn.record")} · ${tagNumber}`}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="weigh-in-when" label={t("weighIn.weighedAt")}>
            <Input
              id="weigh-in-when"
              onChange={(event) => setWeighedAt(event.target.value)}
              required
              type="datetime-local"
              value={weighedAt}
            />
          </FormField>
          <FormField id="weigh-in-kg" label={t("weighIn.weightKg")}>
            <Input
              id="weigh-in-kg"
              inputMode="decimal"
              onChange={(event) => setWeightKg(event.target.value)}
              required
              step="0.1"
              type="number"
              value={weightKg}
            />
          </FormField>
        </div>
      </FormDialog>
    </>
  );
};

/**
 * Where she has stood and what she has weighed: every time she has been on the scale, newest first — the whole list,
 * because fattening is the difference between two readings — every Pen she has been in, and the ear tags she has worn.
 */
export const WeightMovesTab = ({
  detail,
  powers,
}: {
  detail: AnimalDetail;
  powers: AnimalPowers;
}) => {
  const { t, language } = useLanguage();
  const mayCrossSides = powers.mayMove && detail.side === "dairy";
  return (
    <div className="flex flex-col gap-6">
      <Section
        action={
          powers.runsTheFarm && powers.stillHere ? (
            <WeighInDialog tagNumber={detail.tagNumber} />
          ) : undefined
        }
        title={t("weighIn.title")}
      >
        {detail.weighIns.length > 0 ? (
          <WeighInTable
            mayCorrect={powers.runsTheFarm}
            readings={detail.weighIns}
          />
        ) : (
          <EmptyState bare icon={Scale} title={t("gain.noneYet")} />
        )}
      </Section>

      <BodyConditionReadings readings={detail.bodyCondition} />

      <Section
        action={
          mayCrossSides ? (
            <ChangeSide pens={powers.movePens} tagNumber={detail.tagNumber} />
          ) : null
        }
        description={mayCrossSides ? t("correct.sideHint") : undefined}
        title={t("animals.movesHistory")}
      >
        <MoveTable
          mayCorrect={powers.runsTheFarm && powers.stillHere}
          moves={detail.moves}
        />
      </Section>

      {detail.retags.length > 0 ? (
        <Section title={t("animals.retagsHistory")}>
          <RecordList>
            {detail.retags.map((r) => (
              <RecordRow
                key={r.id}
                leading={
                  <Tag aria-hidden className="text-muted-foreground size-4" />
                }
                meta={formatDate(new Date(r.retaggedAt), language, "dateTime")}
                title={r.reason}
              />
            ))}
          </RecordList>
        </Section>
      ) : null}
    </div>
  );
};
