import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Checkbox } from "@OpenFarm/ui/components/checkbox";
import { Input } from "@OpenFarm/ui/components/input";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRightLeft } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";

import type { PenChoice } from "@/components/animal/animal-types";
import { pensOf, powersOf, usePens } from "@/components/animal/animal-types";
import type { HerdRow } from "@/components/animal/herd-list";
import { GroupInPen } from "@/components/animal/in-pen-for";
import { OnDayField } from "@/components/animal/on-day-field";
import {
  PenOverCapacity,
  usePenChoiceLabel,
} from "@/components/animal/pen-room";
import type { RowSelection } from "@/components/data-table";
import {
  BatchBar,
  ChoiceCard,
  FormDialog,
  FormField,
  NativeSelect,
} from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { queueMove, sendOrKeep } from "@/lib/record-offline";
import { refreshTheScreen } from "@/lib/refresh";
import { sayWhy } from "@/lib/saying";
import { toast } from "@/lib/toast";
import { client, orpc } from "@/utils/orpc";

/**
 * The animals ticked on the herd list, moved to one Pen together — a weaning, a release from Quarantine, a Pen
 * re-banded — rather than one page and one Move dialog each. Every animal is still her own Move, asked of the farm one
 * after another with signal and held on the phone without it, so each is refused or taken on its own and the trail
 * reads the same as moves made one at a time.
 */
export const GroupMove = ({
  chosen,
  pens,
  onDone,
  onClear,
  more,
}: {
  chosen: HerdRow[];
  /** Where this person may move them: every Pen for those who run the farm, a Staff member's own. */
  pens: PenChoice[];
  onDone: () => void;
  onClear: () => void;
  /** Whatever else this person may do with the ticked animals, beside the Move: a dose for them all. */
  more?: ReactNode;
}) => {
  const { t, language } = useLanguage();
  const queryClient = useQueryClient();
  const penLabel = usePenChoiceLabel();
  const [open, setOpen] = useState(false);
  const [toPenId, setToPenId] = useState("");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [movedOn, setMovedOn] = useState("");
  const [releasing, setReleasing] = useState(false);
  const me = useQuery(orpc.people.me.queryOptions());
  const { runsTheFarm } = powersOf(me.data?.roles);
  const inQuarantine = chosen.some((one) => one.state === "quarantine");
  // Let out first, where whoever runs the farm says so: the farm still refuses one with an arrival dose owed.
  const letOut = releasing && inQuarantine && runsTheFarm;
  // An animal in Quarantine is walked only into a quarantine pen until she is released, so a group with one in it is.
  const offered =
    inQuarantine && !letOut
      ? pens.filter((pen) => pen.quarantine === true)
      : pens;
  const count = formatNumber(chosen.length, language);

  const moveThem = async () => {
    setPending(true);
    let moved = 0;
    let queued = 0;
    // Each refused, by her tag, with why — said, not sent to her page, which never said it.
    const refused: string[] = [];
    // One already standing there has nowhere to go: she is said, not moved.
    const toGo = chosen.filter((each) => each.penId !== toPenId);
    const already = chosen.length - toGo.length;
    for (const one of toGo) {
      const wanted = {
        tagNumber: one.tagNumber,
        toPenId,
        reason: reason || undefined,
        ...(movedOn ? { movedOn } : {}),
      };
      try {
        if (letOut && one.state === "quarantine") {
          // oxlint-disable-next-line no-await-in-loop -- let out, then walked: one animal before the next
          await client.animals.setState({
            tagNumber: one.tagNumber,
            state: "fattening",
            reason: reason || undefined,
            ...(movedOn ? { on: movedOn } : {}),
          });
        }
        // One after another: each is its own Move, and the farm answers one before the next is asked. Not answered —
        // a weak signal the phone thought was signal — is kept on the phone, as one made out of signal is; only the
        // farm's own no is a refusal.
        // oxlint-disable-next-line no-await-in-loop
        const how = await sendOrKeep({
          online: navigator.onLine,
          send: (entryId) => client.animals.move({ ...wanted, entryId }),
          keep: (entryId) => queueMove(wanted, entryId),
        });
        if (how === "sent") {
          moved += 1;
        } else {
          queued += 1;
        }
      } catch (error) {
        refused.push(`${one.tagNumber}: ${sayWhy(error, t)}`);
      }
    }
    setPending(false);
    setOpen(false);
    setToPenId("");
    setReason("");
    setMovedOn("");
    setReleasing(false);
    if (moved > 0) {
      toast.success(
        t("animals.groupMoved", {
          count: formatNumber(moved, language),
        })
      );
    }
    if (queued > 0) {
      toast.info(
        t("animals.groupQueued", { count: formatNumber(queued, language) })
      );
    }
    if (already > 0) {
      toast.info(
        t("animals.groupAlreadyThere", {
          count: formatNumber(already, language),
        })
      );
    }
    refreshTheScreen(queryClient);
    if (refused.length > 0) {
      // Who, and why, and the ticks kept: somebody has something to do about them.
      toast.error(
        t("animals.groupRefused", {
          count: formatNumber(refused.length, language),
        }),
        { description: refused.join(" · ") }
      );
      return;
    }
    onDone();
  };

  return (
    <>
      <BatchBar onClear={onClear} said={t("animals.groupChosen", { count })}>
        {more}
        <Button onClick={() => setOpen(true)} type="button">
          <ArrowRightLeft aria-hidden data-icon="inline-start" />
          {t("animals.groupMove", { count })}
        </Button>
      </BatchBar>
      <FormDialog
        description={chosen.map((one) => one.tagNumber).join(", ")}
        onOpenChange={setOpen}
        onSubmit={moveThem}
        open={open}
        pending={pending}
        ready={toPenId !== ""}
        submitLabel={t("animals.groupMove", { count })}
        title={t("animals.groupMove", { count })}
      >
        <GroupInPen animals={chosen} />
        {inQuarantine && runsTheFarm ? (
          <ChoiceCard htmlFor="group-move-release">
            <Checkbox
              checked={releasing}
              id="group-move-release"
              onCheckedChange={(on) => {
                setReleasing(on === true);
                setToPenId("");
              }}
            />
            {t("animals.groupRelease")}
          </ChoiceCard>
        ) : null}
        <FormField id="group-move-pen" label={t("animals.moveTo")}>
          <NativeSelect
            id="group-move-pen"
            onChange={(event) => setToPenId(event.target.value)}
            required
            value={toPenId}
          >
            <option value="">—</option>
            {offered.map((pen) => (
              <option key={pen.id} value={pen.id}>
                {penLabel(pen)}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <PenOverCapacity
          coming={chosen.filter((one) => one.penId !== toPenId).length}
          pen={offered.find((pen) => pen.id === toPenId)}
        />
        <OnDayField id="group-move-on" onChange={setMovedOn} value={movedOn} />
        <FormField id="group-move-reason" label={t("animals.reason")}>
          <Input
            id="group-move-reason"
            onChange={(event) => setReason(event.target.value)}
            value={reason}
          />
        </FormField>
      </FormDialog>
    </>
  );
};

/**
 * Which of the herd list's animals this person may tick to move together, and where to: as her own page offers a Move —
 * any animal still here for those who run the farm, a Staff member's in the Pens they keep. Nothing to tick for anybody
 * who may move none.
 */
export const useHerdTicking = (
  rows: HerdRow[]
): {
  selection: RowSelection<HerdRow> | undefined;
  chosen: HerdRow[];
  movePens: PenChoice[];
  /** Whether a dose not prescribed may be written for them: the Owner's and the Manager's, as for one. */
  mayDose: boolean;
  handleClear: () => void;
} => {
  const { t } = useLanguage();
  const me = useQuery(orpc.people.me.queryOptions());
  const { runsTheFarm, mayHandle } = powersOf(
    me.data?.roles,
    me.data?.scopes.vet?.kind === "cases"
  );
  const pens = usePens(me.data);
  const ownPens = pensOf(me.data?.scopes.staff);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(() => new Set());
  // The list holds only animals still here, so whose Pen she stands in is all there is to ask.
  const mayMove = (row: HerdRow) =>
    runsTheFarm ||
    (mayHandle && row.penId !== null && ownPens.includes(row.penId));
  const chosen = rows.filter((row) => ticked.has(row.id) && mayMove(row));
  return {
    selection: rows.some(mayMove)
      ? {
          selected: new Set(chosen.map((row) => row.id)),
          onChange: setTicked,
          selectable: mayMove,
          label: (row) => t("animals.groupTick", { tag: row.tagNumber }),
        }
      : undefined,
    chosen,
    movePens: runsTheFarm
      ? pens
      : pens.filter((pen) => ownPens.includes(pen.id)),
    mayDose: runsTheFarm,
    handleClear: () => setTicked(new Set()),
  };
};
