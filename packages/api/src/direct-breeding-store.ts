import type {
  AnimalState,
  CalfSex,
  DirectBreeding,
  Side,
} from "@OpenFarm/domain";
import {
  OPEN_INSTANCE_STATES,
  appliesToAnimal,
  directContent,
} from "@OpenFarm/domain";

import type { Tx } from "./audit";
import { latestAttemptOf } from "./breeding-store";
import type { DirectWriter } from "./direct-entry-store";
import { directProcedureOf } from "./direct-entry-store";
import { raiseDueInstances } from "./instances-store";
import { refuse } from "./refuse";
import { contentOf } from "./sop-content";
import { attemptKeyOf } from "./work-cause";

// Direct Entry (the Owner, 2026-12-07): her breeding on a farm whose Playbook raises none of it — a service, the Vet's
// check of it, her dry-off, a calf's weaning — opened about her from her page, as her calving is, and recorded on the
// work's own page by its Step, with every check the Playbook's has.

/** Opened about her from her page: her calving has its own opener, the Calving record's. */
export type OpenedByHand = Exclude<DirectBreeding, "calving">;

/** The animal work is opened about, as the farm has her now. */
interface Her {
  id: string;
  sex: CalfSex;
  side: Side;
  state: AnimalState;
  penId: string;
}

/** The Pens a weaned calf may be walked into: every one the farm keeps but a quarantine Pen, by its shed. */
const weaningPensOf = async (tx: Tx, farmId: string) => {
  const pens = await tx.query.pen.findMany({
    where: { farmId, retiredAt: { isNull: true }, quarantine: false },
    columns: { id: true, name: true },
    with: { shed: { columns: { name: true } } },
    orderBy: { name: "asc", id: "asc" },
  });
  return pens
    .map((pen) => ({ id: pen.id, name: `${pen.shed.name} / ${pen.name}` }))
    .toSorted(
      (a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)
    );
};

/**
 * Opens a piece of her breeding work, now, about her alone, for its page to record — or the one already open: work
 * about her that records the same, the Playbook's or one opened before, is the one to record on, so nothing is recorded
 * twice. A pregnancy check is of her latest service, and is refused where she has none. Refused for an animal the work
 * is not for: a calf served, a dry cow dried off, a heifer weaned.
 */
export const openBreedingWork = async (
  tx: Tx,
  context: DirectWriter,
  kind: OpenedByHand,
  her: Her,
  now: Date
): Promise<{ id: string }> => {
  const farmId = context.farm.id;
  const content = directContent(kind, {
    pens: kind === "weaning" ? await weaningPensOf(tx, farmId) : [],
  });
  if (!appliesToAnimal(content.appliesTo, her)) {
    throw refuse("breeding_not_for_her", "This work is not for her");
  }
  const records = content.steps.flatMap((step) =>
    step.effect ? [step.effect.kind] : []
  );
  const last = records.at(-1);
  const open = await tx.query.sopInstance.findMany({
    where: {
      farmId,
      animalId: her.id,
      state: { in: [...OPEN_INSTANCE_STATES] },
    },
    columns: { id: true },
    with: { version: { columns: { content: true } } },
    orderBy: { dueAt: "asc", id: "asc" },
  });
  const already = open.find((one) =>
    contentOf(one.version).steps.some((step) => step.effect?.kind === last)
  );
  if (already) {
    return { id: already.id };
  }
  let cause = `direct:${kind}:${her.id}:${now.toISOString()}`;
  if (kind === "pregnancyCheck") {
    const latest = await latestAttemptOf(tx, her.id);
    if (!latest) {
      throw refuse(
        "check_without_a_service",
        "She has no service for a check to be of"
      );
    }
    // Of the attempt, as the work a service raises is: the check finds its service by it.
    cause = `${attemptKeyOf(latest)}:direct:${now.toISOString()}`;
  }
  const procedure = await directProcedureOf(tx, context, kind, now, content);
  await raiseDueInstances(
    tx,
    farmId,
    [
      {
        definitionId: procedure.definitionId,
        versionId: procedure.versionId,
        penId: her.penId,
        animalId: her.id,
        dueAt: now,
        cause,
        graceMinutes: content.graceMinutes,
        assignedRole: content.assignedRole,
        checkerRole: content.checkerRole,
      },
    ],
    now
  );
  const opened = await tx.query.sopInstance.findFirst({
    where: { farmId, definitionId: procedure.definitionId, cause },
    columns: { id: true },
  });
  if (!opened) {
    throw new Error("The work just opened is not there");
  }
  return opened;
};
