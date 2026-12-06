import { eq, inArray } from "@OpenFarm/db/operators";
import {
  DIAGNOSIS_OUTCOMES,
  diagnosis,
  dlsReport,
  prescription,
  treatment,
} from "@OpenFarm/db/schema/health";
import { sopInstance } from "@OpenFarm/db/schema/instance";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { clearNoticesAbout } from "../alerts-store";
import type { Trail, Tx } from "../audit";
import { audited } from "../audit";
import { directProcedureOf } from "../direct-entry-store";
import {
  diagnosisNoteInput,
  diseaseInput,
  raiseNotifiableAlerts,
  readDiagnosis,
  reconsiderTheReport,
} from "../health-store";
import type { RaisedAlert } from "../instances-store";
import { tellItWasTakenBack } from "../notice";
import { pushRaised } from "../push-send";
import { requireClinicalInScope } from "../scope";
import { textTheSafetyAlerts } from "../sms-send";
import { callOffWork } from "../work-transitions";
import type { CorrectionKind } from "./correction";
import { changeOf, correctionInput, herVenturesAround } from "./correction";

const loadDiagnosis = (tx: Tx, farmId: string, id: string) =>
  tx.query.diagnosis.findFirst({ where: { id, farmId } });

/**
 * What putting a Diagnosis right may change: what she has, shown by the name the farm reads, the Vet's note — a note
 * set to nothing is cleared — and how it ended, set to nothing when she is being seen to after all.
 */
export const diagnosisCorrectionInput = correctionInput({
  disease: changeOf(diseaseInput, z.string()),
  note: changeOf(diagnosisNoteInput.nullable(), z.string().nullable()),
  outcome: changeOf(
    z.enum(DIAGNOSIS_OUTCOMES).nullable(),
    z.string().nullable()
  ),
  /** Written against the wrong animal: taken away by the Vet who wrote it, with a reason kept in the trail. */
  voided: changeOf(z.literal(true), z.boolean()),
});

const refuse = (message: string, refusal: string) =>
  new ORPCError("BAD_REQUEST", { message, data: { refusal } });

/**
 * The courses prescribed for a Diagnosis taken away with it, where none of their doses has been given: the work of each
 * dose owed is called off, and the doses and courses go. A dose given is the record of something put into an animal,
 * and is put right on its Step first.
 */
const takeAwayItsCourses = async (
  tx: Tx,
  row: { id: string; farmId: string },
  trail: Trail
) => {
  const courses = await tx.query.prescription.findMany({
    where: { diagnosisId: row.id, farmId: row.farmId },
    columns: { id: true },
  });
  const ids = courses.map((one) => one.id);
  const given = await tx.query.treatment.findFirst({
    where: { prescriptionId: { in: ids }, givenAt: { isNotNull: true } },
    columns: { id: true },
  });
  if (given) {
    throw refuse(
      "A dose of its course has been given: put that dose right on its step first",
      "prescribed_for_it"
    );
  }
  const owed = await tx.query.treatment.findMany({
    where: { prescriptionId: { in: ids } },
    columns: { instanceId: true },
  });
  const work = owed.flatMap((one) => (one.instanceId ? [one.instanceId] : []));
  if (work.length > 0) {
    await callOffWork(tx, row.farmId, inArray(sopInstance.id, work), {
      trail,
      by: "course_stopped",
    });
  }
  await tx.delete(treatment).where(inArray(treatment.prescriptionId, ids));
  await tx.delete(prescription).where(inArray(prescription.id, ids));
};

/**
 * A Diagnosis written against the wrong animal, taken away: a notifiable disease on the wrong cow could leave her list
 * only by being renamed, which said something false about her. Refused while what was done on it stands — a dose of its
 * course given, her death put down to it, a letter that has reached the office — each put right on its own first. A
 * course with nothing given goes with it.
 * A letter not yet taken goes with it, and the work to take it.
 */
const voidTheDiagnosis = async (
  tx: Tx,
  row: { id: string; farmId: string },
  now: Date,
  trail: Trail
) => {
  const [prescribed, died, report] = await Promise.all([
    tx.query.prescription.findFirst({
      where: { diagnosisId: row.id },
      columns: { id: true },
    }),
    tx.query.mortality.findFirst({
      where: { diagnosisId: row.id },
      columns: { id: true },
    }),
    tx.query.dlsReport.findFirst({
      where: { diagnosisId: row.id },
      columns: { id: true, instanceId: true, deliveredAt: true },
    }),
  ]);
  if (prescribed) {
    await takeAwayItsCourses(tx, row, trail);
  }
  if (died) {
    throw refuse(
      "Her death is put down to it: put her death right first",
      "her_death_names_it"
    );
  }
  if (report?.deliveredAt) {
    throw refuse(
      "Its report has reached the office: a letter that went, went",
      "report_delivered"
    );
  }
  if (report) {
    if (report.instanceId) {
      await callOffWork(tx, row.farmId, eq(sopInstance.id, report.instanceId), {
        trail,
        by: "report_withdrawn",
      });
    }
    await tx.delete(dlsReport).where(eq(dlsReport.id, report.id));
  }
  await tx.delete(diagnosis).where(eq(diagnosis.id, row.id));
  const cleared = await clearNoticesAbout(tx, row.farmId, [row.id], now);
  // A disease that woke somebody is taken back in their pocket too.
  const takenBack = await tellItWasTakenBack(tx, row.farmId, cleared, now);
  const takenAway: {
    notifiable: false;
    reportInstanceId: null;
    alerts: RaisedAlert[];
  } = {
    notifiable: false,
    reportInstanceId: null,
    alerts: takenBack,
  };
  return takenAway;
};

/** Whether the farm must report what she now has, the work to deliver the report, and who to tell. */
interface Reconsidered {
  notifiable: boolean;
  reportInstanceId: string | null;
  alerts: RaisedAlert[];
}

/**
 * A Diagnosis put right. The Vet's own, and the window does not close — an animal's clinical history matters for as long
 * as she is on the farm. Another Vet's conclusion is not this Vet's to change, and the Manager may read it but never
 * write it (roles matrix): only their standing as the Vet is asked about.
 */
export const diagnosisCorrection: CorrectionKind<
  NonNullable<Awaited<ReturnType<typeof loadDiagnosis>>>,
  z.infer<typeof diagnosisCorrectionInput>["changes"],
  Reconsidered
> = {
  entity: "diagnosis",
  table: diagnosis,
  roles: ["vet"],
  visitingVet: true,
  // A Diagnosis carries the doses given for it, which are charged to her Venture.
  // A Diagnosis is the head of the chain her doses hang from, and the Owner's window on it never closes.
  venturesOf: herVenturesAround((row) => row.diagnosedAt),
  missing: "No such diagnosis",
  load: loadDiagnosis,
  entry: (row) => ({
    enteredAt: row.recordedAt,
    enteredBy: row.diagnosedBy,
    isHealthEntry: true,
  }),
  requireInScope: (scope, row) => requireClinicalInScope(scope, row.animalId),
  // The English beside the name follows the name.
  shownAs: { disease: (to) => to.bn },
  shown: (_tx, row) =>
    Promise.resolve({
      disease: row.disease,
      note: row.note,
      outcome: row.outcome,
      voided: false,
    }),
  apply: async (tx, row, to, { context, now }) => {
    if (to.voided) {
      return await voidTheDiagnosis(tx, row, now, audited(context).recordEvent);
    }
    const disease = to.disease ?? {
      bn: row.disease,
      en: row.diseaseEn ?? undefined,
    };
    await tx
      .update(diagnosis)
      .set({
        ...(to.disease
          ? { disease: to.disease.bn, diseaseEn: to.disease.en ?? null }
          : {}),
        ...(to.note === undefined ? {} : { note: to.note || null }),
        ...(to.outcome === undefined
          ? {}
          : {
              outcome: to.outcome,
              closedAt: to.outcome ? now : null,
              closedBy: to.outcome ? context.actor.id : null,
            }),
      })
      .where(eq(diagnosis.id, row.id));
    // A Correction can start the duty or end it. Named a disease on the list where it did not before, the letter is owed
    // from now; named something off the list, a report nobody has delivered is withdrawn and the work to deliver it
    // closed — leaving the Manager under orders to write about a disease the Vet has taken back would be worse than never
    // having raised it.
    const her = await tx.query.animal.findFirst({
      where: { id: row.animalId, farmId: row.farmId },
      columns: { id: true, penId: true, tagNumber: true },
    });
    if (!her) {
      throw new ORPCError("NOT_FOUND");
    }
    const owed = await reconsiderTheReport(tx, {
      farmId: row.farmId,
      diagnosisId: row.id,
      disease,
      animalId: her.id,
      penId: her.penId,
      now,
      trail: audited(context).recordEvent,
      procedureIfNone: () => directProcedureOf(tx, context, "dlsReport", now),
    });
    let takenBack: RaisedAlert[] = [];
    if (!owed.notifiable) {
      // Taken off the notifiable list: the report work is closed above, and the notice that ordered it goes with it —
      // in the pocket of anybody it woke as well.
      const cleared = await clearNoticesAbout(tx, row.farmId, [row.id], now, [
        "notifiable_diagnosis",
      ]);
      takenBack = await tellItWasTakenBack(tx, row.farmId, cleared, now);
    }
    const alerts = owed.notifiable
      ? await raiseNotifiableAlerts(
          tx,
          row.farmId,
          {
            diagnosisId: row.id,
            tagNumber: her.tagNumber,
            disease: disease.bn,
          },
          now
        )
      : takenBack;
    return {
      notifiable: owed.notifiable,
      reportInstanceId: owed.instanceId,
      alerts,
    };
  },
  trail: (tx, row) => readDiagnosis(tx, row.id),
  // Outside the transaction: a push is a call to somebody else's server, and a hung one would hold a lock the whole shed
  // is waiting on. A text message is the same, and this is one of the two the farm sends them for.
  afterwards: async (context, { alerts }) => {
    await pushRaised(context, alerts, context.clock.now());
    await textTheSafetyAlerts(context, alerts);
  },
};
