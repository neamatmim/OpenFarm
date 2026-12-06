import type { AnimalState, Side } from "@OpenFarm/domain";
import {
  MAY_CALVE_FROM,
  OPEN_INSTANCE_STATES,
  isOpen,
  mayRaiseByHand,
} from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import type { DirectWriter } from "./direct-entry-store";
import { directProcedureOf } from "./direct-entry-store";
import { raiseDueInstances } from "./instances-store";
import { contentOf } from "./sop-content";
import { calvedCauseOf, calvedPrefixOf } from "./work-cause";

/** The cow a Calving record is opened about, as the farm has her now. */
interface Her {
  id: string;
  sex: string;
  side: Side;
  state: AnimalState;
  penId: string;
  lactationNumber: number;
}

/**
 * The farm's Calving record about her, opened now in her Pen — by the milker who finds her calving at night with no
 * round open, so nobody has to wake the Manager to raise it. About her alone: the board lists only her, and her calving
 * is recorded on it by its Step, as on any round (ADR 0004). Opened twice while one is open it is the
 * same work; one closed on "not calved yet" is followed by another.
 *
 * Refused for an animal that cannot calve, as her calving would be. While the Playbook has no procedure whose Step
 * records a Calving, it is opened of the farm's Direct Procedure for one (the Owner, 2026-12-07): a farm that runs on no
 * Playbook still records its calvings and registers its calves.
 */
export const openCalvingRecord = async (
  tx: Tx,
  context: DirectWriter,
  her: Her,
  now: Date
): Promise<{ id: string }> => {
  const farmId = context.farm.id;
  const mayCalve =
    her.sex === "female" &&
    her.side === "dairy" &&
    (MAY_CALVE_FROM as readonly string[]).includes(her.state);
  if (!mayCalve) {
    throw new ORPCError("BAD_REQUEST", {
      message: "She cannot calve",
      data: { refusal: "calving_of_a_cow_not_in_calf" },
    });
  }
  // Work about her that records her calving, open already — the Playbook's or the farm's own, opened before the other
  // was adopted: the one to record on, so her calving is never recorded twice.
  const aboutHer = await tx.query.sopInstance.findMany({
    where: {
      farmId,
      animalId: her.id,
      state: { in: [...OPEN_INSTANCE_STATES] },
    },
    columns: { id: true },
    with: { version: { columns: { content: true } } },
    orderBy: { dueAt: "asc", id: "asc" },
  });
  const calvingOpen = aboutHer.find((one) =>
    contentOf(one.version).steps.some((step) => step.effect?.kind === "calving")
  );
  if (calvingOpen) {
    return { id: calvingOpen.id };
  }
  const live = await tx.query.sopDefinition.findMany({
    where: {
      farmId,
      retiredAt: { isNull: true },
      directKind: { isNull: true },
    },
    with: { currentVersion: true },
    orderBy: { id: "asc" },
  });
  const record = live.find((one) => {
    if (!one.currentVersion) {
      return false;
    }
    const content = contentOf(one.currentVersion);
    return (
      mayRaiseByHand(content) &&
      content.steps.some(
        (step) => step.repeatPerAnimal && step.effect?.kind === "calving"
      )
    );
  });
  const kept = record?.currentVersion
    ? {
        definitionId: record.id,
        versionId: record.currentVersion.id,
        content: contentOf(record.currentVersion),
      }
    : await directProcedureOf(tx, context, "calving", now);
  const { definitionId, versionId, content } = kept;
  const before = await tx.query.sopInstance.findMany({
    where: {
      farmId,
      definitionId,
      cause: { like: `${calvedPrefixOf(her)}%` },
    },
    columns: { id: true, state: true },
  });
  const open = before.find((one) => isOpen(one.state));
  if (open) {
    return { id: open.id };
  }
  // Closed on "not calved yet", the last one is no use to her calving now: another is opened.
  const cause = calvedCauseOf(her, before.length + 1);
  await raiseDueInstances(
    tx,
    farmId,
    [
      {
        definitionId,
        versionId,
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
    where: { farmId, definitionId, cause },
    columns: { id: true },
  });
  if (!opened) {
    throw new Error("The Calving record just opened is not there");
  }
  return opened;
};
