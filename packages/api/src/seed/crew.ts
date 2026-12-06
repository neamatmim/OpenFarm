import type { PlaybookKey } from "@OpenFarm/domain";

import type { PersonKey } from "./standing";

/**
 * Who does each piece of the Playbook the seed's farm keeps, and who signs it off — and so which pieces it keeps: the
 * whole Standard Playbook but the anthrax vaccinations, which are for a farm where anthrax occurs, the calf's doses
 * and the heifer calf's brucellosis vaccine, which wait on the Vet's withdrawal days, and the dairy tick spray, whose
 * spray keeps a cow's milk out of the tank a day each week.
 */
export const CREW = {
  morningMilking: { worker: "milker", checker: "manager" },
  eveningMilking: { worker: "milker", checker: "manager" },
  feeding: { worker: "feeder", checker: "manager" },
  healthRound: { worker: "stockman", checker: "manager" },
  // What the round saw, answered by the Manager: the Vet rung for the urgent, the rest looked at again.
  seeToUnwell: { worker: "manager" },
  seeToUnwellUrgent: { worker: "manager" },
  insemination: { worker: "manager" },
  pregnancyCheck: { worker: "vet" },
  dryOff: { worker: "stockman", checker: "manager" },
  calvingPrep: { worker: "stockman" },
  calvingRecord: { worker: "milker", checker: "manager" },
  // The newborn calf's first hours, done by whoever finds her.
  newbornCalfCare: { worker: "milker", checker: "manager" },
  newbornSecondFeed: { worker: "milker", checker: "manager" },
  // The cow herself for five days after calving, looked at by whoever milks her.
  afterCalvingCheck: { worker: "milker", checker: "manager" },
  weaning: { worker: "stockman", checker: "manager" },
  weighIn: { worker: "stockman", checker: "manager" },
  heiferWeighIn: { worker: "stockman", checker: "manager" },
  fmdVaccination: { worker: "stockman", checker: "vet" },
  lsdVaccination: { worker: "stockman", checker: "vet" },
  deworming: { worker: "stockman", checker: "vet" },
  treatmentDose: { worker: "stockman", checker: "manager" },
  burial: { worker: "stockman", checker: "manager" },
  dlsReport: { worker: "manager" },
  // The Manager takes the feed in and counts it; the Owner signs the count off.
  stockCount: { worker: "manager", checker: "owner" },
  // The Manager buys the medicine and counts it on the first Friday; the Owner signs the count off.
  medicineCount: { worker: "manager", checker: "owner" },
  // Each Pen counted at lock-up by whoever works it; nobody signs it off — a count that differs is told.
  headCount: { worker: "stockman" },
  // The Manager counts the farm's cash in their own hand on Friday evening; the Owner signs it off.
  cashCount: { worker: "manager", checker: "owner" },
  biosecurity: { worker: "manager" },
  // The bought-in bull's chain, from his arrival to his sale.
  arrivalCheck: { worker: "stockman", checker: "manager" },
  arrivalDeworming: { worker: "stockman", checker: "vet" },
  arrivalFmd: { worker: "stockman", checker: "vet" },
  arrivalLsd: { worker: "stockman", checker: "vet" },
  hsVaccination: { worker: "stockman", checker: "vet" },
  bqVaccination: { worker: "stockman", checker: "vet" },
  tickSpray: { worker: "stockman", checker: "manager" },
  quarantineRelease: { worker: "manager", checker: "vet" },
  shedDisinfection: { worker: "stockman", checker: "manager" },
  fmdBooster: { worker: "stockman", checker: "vet" },
  dewormBooster: { worker: "stockman", checker: "vet" },
  preSale: { worker: "manager" },
  // The Playbook's first step (2026-12-06): the herd's own HS and BQ, the month's mastitis test, the year's tests, and
  // the vaccine fridge read morning and evening.
  herdHsVaccination: { worker: "stockman", checker: "vet" },
  herdBqVaccination: { worker: "stockman", checker: "vet" },
  mastitisTest: { worker: "milker", checker: "manager" },
  brucellaTbTest: { worker: "vet", checker: "manager" },
  vaccineFridge: { worker: "manager" },
} as const satisfies Partial<
  Record<PlaybookKey, { worker: PersonKey; checker?: PersonKey }>
>;

/** A piece of the Playbook the seed's farm keeps. */
export type SeededKey = keyof typeof CREW;

/** Whether the seed's farm keeps this piece of the Playbook. */
export const isSeeded = (key: string): key is SeededKey => key in CREW;
