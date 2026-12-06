import type { DirectBreeding } from "@OpenFarm/domain";
import {
  MAY_CALVE_FROM,
  appliesToAnimal,
  directContent,
  isExitState,
  statesSetByHand,
  whyNotBetweenPurses,
} from "@OpenFarm/domain";
import { useQuery } from "@tanstack/react-query";

import type { client } from "@/utils/orpc";
import { orpc } from "@/utils/orpc";

/** Her record as her page reads it. */
export type AnimalDetail = NonNullable<
  Awaited<ReturnType<typeof orpc.animals.get.call>>
>;

/** A Pen somebody may move her to, with its shed's name. */
export interface PenChoice {
  id: string;
  name: string;
  shedName: string;
  /** A quarantine pen. Missing from an answer kept from before pens were marked: read as not one. */
  quarantine?: boolean;
  /** How many stand in it, and the head it holds — missing from an answer kept from before Pens were counted. */
  head?: number;
  capacity?: number | null;
}

/** A person's Scope under each Role they hold, as `people.me` tells a screen. */
type MeScopes = Awaited<ReturnType<typeof client.people.me>>["scopes"];

/** The Pens in somebody's Scope — none for a Scope that is the farm, which is not narrowed to any, or their Cases. */
export const pensOf = (scope: MeScopes[keyof MeScopes]): readonly string[] =>
  scope && "penIds" in scope ? scope.penIds : [];

/** The farm's Pens to move her to, once it is known the reader may see them: a visiting Vet moves nobody, and does
 *  not see the farm's layout. */
export const usePens = (me: { scopes: MeScopes } | undefined): PenChoice[] => {
  // Only somebody here only on a visit is kept from them — every Scope they hold their Cases: a visiting Vet who also
  // works the barn or runs the farm moves animals.
  const scopes = Object.values(me?.scopes ?? {});
  const onlyVisiting =
    scopes.length > 0 && scopes.every((scope) => scope?.kind === "cases");
  const sheds = useQuery({
    ...orpc.sheds.list.queryOptions(),
    enabled: me !== undefined && !onlyVisiting,
  });
  return (
    sheds.data?.flatMap((shed) =>
      shed.pens.map((pen) => ({ ...pen, shedName: shed.name }))
    ) ?? []
  );
};

/** What somebody holding these Roles may do on her page. */
export const powersOf = (roles: readonly string[] = [], visiting = false) => {
  const isManager = roles.includes("manager");
  const runsTheFarm = isManager || roles.includes("owner");
  return {
    isVet: roles.includes("vet"),
    // A vet called in for a visit treats her, and does not change her State or cut short a Withdrawal.
    fullVet: roles.includes("vet") && !visiting,
    isManager,
    isOwner: roles.includes("owner"),
    runsTheFarm,
    mayHandle: runsTheFarm || roles.includes("staff"),
    // Barn Staff give the doses and record what they see; what the farm tells the outside world about an animal is
    // not theirs to hand over, so they are not offered it.
    seesPapers: roles.some((role) => role !== "staff"),
  };
};

/** The record-keeping acts her page offers, each written in its own dialog or sheet. */
export type AnimalAct =
  | "move"
  | "state"
  | "retag"
  | "mortality"
  | "disposal"
  | "abortion"
  | "shorten"
  | "purse"
  | "notFound"
  | "writeOff"
  | "dose";

/** What one person may do to her, worked out once for the page: every button and menu item reads from here, so a
 *  control the farm would refuse is never offered — a dead end in the barn. */
export interface AnimalPowers {
  /** Still on the farm: one sold, dead or culled has her record put right, and nothing added to it. */
  stillHere: boolean;
  /** Report what was seen of her: anybody who handles her, and a Vet. */
  mayReport: boolean;
  mayMove: boolean;
  /** Where she may be moved by this person: anywhere for those who run the farm, a Staff member's own Pens. */
  movePens: PenChoice[];
  /** Owner, Manager or a full Vet: a visiting vet does not change her State. */
  mayChangeState: boolean;
  /** A photo and a new ear tag: anybody who handles her. */
  mayHandle: boolean;
  runsTheFarm: boolean;
  isVet: boolean;
  fullVet: boolean;
  seesPapers: boolean;
  /** Sell her between the Farm's herd and a Venture: the Owner's, for a bought Fattening animal still being fattened
   *  and weighed at least once — the one an Internal Sale would take. */
  mayMovePurse: boolean;
  /** Write her off as Lost while the round cannot find her, and find her again once written off: the Owner's. */
  mayWriteOff: boolean;
  /** Open the Calving record about her, found calving with no round open: a cow who may calve, opened by her Pen's
   *  Barn Staff or those who run the farm. */
  mayOpenCalvingRecord: boolean;
  /** Open her service, the Vet's check of it, her dry-off or a calf's weaning about her, to record on its page: each
   *  for an animal it is for, by whoever records it. */
  mayOpen: Record<OpenedByHand, boolean>;
}

/** Her breeding opened about her from her page; her calving is the Calving record's. */
export type OpenedByHand = Exclude<DirectBreeding, "calving">;

/** Whether the work of a kind is for her as she stands: a calf weaned, a cow in milk dried off. */
const isFor = (kind: OpenedByHand, detail: AnimalDetail | undefined) =>
  detail !== undefined &&
  !isExitState(detail.state) &&
  appliesToAnimal(directContent(kind).appliesTo, detail);

/** Which of her breeding this person may open about her: a service those who run the farm, the check of it the Vet,
 *  her dry-off and a calf's weaning whoever handles her — those who run the farm, and her Pen's Barn Staff. */
const openersOf = (
  detail: AnimalDetail | undefined,
  who: { runsTheFarm: boolean; isVet: boolean; handlesHer: boolean }
): Record<OpenedByHand, boolean> => ({
  service: who.runsTheFarm && isFor("service", detail),
  // Of a service: a heifer never served has nothing to check. A page kept from before services were sent has none.
  pregnancyCheck:
    who.isVet &&
    isFor("pregnancyCheck", detail) &&
    detail?.sex === "female" &&
    (detail.services?.length ?? 0) > 0,
  dryOff: who.handlesHer && isFor("dryOff", detail),
  weaning: who.handlesHer && isFor("weaning", detail),
});

/** Whether there is a State she may simply be set to: a Fattening bull's next steps are each a record of their own —
 *  Ready on its page, a Sale, a Mortality — and are not offered to be refused. */
const hasAStateToSet = (detail: AnimalDetail | undefined): boolean =>
  detail !== undefined && statesSetByHand(detail.state).length > 0;

/**
 * Whether this person may open the Calving record about her: a cow who may calve, by the rule her calving is refused
 * by — a Dairy cow in calf, in milk or dry — and theirs to record about, in their Pens or on a farm they run.
 */
const mayOpenCalving = (
  detail: AnimalDetail | undefined,
  who: { runsTheFarm: boolean; mayHandle: boolean; ownPens: readonly string[] }
): boolean =>
  detail !== undefined &&
  detail.sex === "female" &&
  detail.side === "dairy" &&
  (MAY_CALVE_FROM as readonly string[]).includes(detail.state) &&
  (who.runsTheFarm || (who.mayHandle && who.ownPens.includes(detail.penId)));

/** Whether an Internal Sale would take her, by the rule the farm refuses one by. */
const movesBetweenPurses = (detail: AnimalDetail | undefined): boolean =>
  detail !== undefined &&
  whyNotBetweenPurses(detail, {
    weighed: (detail.weighIns?.length ?? 0) > 0,
  }) === null;

/** Everything one person may do to her, from their Roles and Scopes. */
export const useAnimalPowers = (detail: AnimalDetail | undefined) => {
  const me = useQuery(orpc.people.me.queryOptions());
  const { isVet, isOwner, fullVet, runsTheFarm, mayHandle, seesPapers } =
    powersOf(me.data?.roles, me.data?.scopes.vet?.kind === "cases");
  const pens = usePens(me.data);
  const ownPens = pensOf(me.data?.scopes.staff);
  // Sold, died or culled: nothing more is written of her — her record is put right, never added to — so nothing that
  // would add to it is offered, only to be refused.
  const stillHere = detail !== undefined && !isExitState(detail.state);
  // An animal in Quarantine is walked only into a quarantine pen until she is released: nowhere else is offered.
  const movePens = (
    runsTheFarm ? pens : pens.filter((pen) => ownPens.includes(pen.id))
  ).filter((pen) => detail?.state !== "quarantine" || pen.quarantine === true);
  // Somewhere to go: a Pen other than the one she stands in. With none, Move led to a list holding only "—".
  const somewhereToGo = movePens.some((pen) => pen.id !== detail?.penId);
  const powers: AnimalPowers = {
    stillHere,
    mayReport: stillHere && (mayHandle || isVet),
    mayMove:
      stillHere &&
      somewhereToGo &&
      (runsTheFarm || (mayHandle && ownPens.includes(detail.penId))),
    movePens,
    mayChangeState: (runsTheFarm || fullVet) && hasAStateToSet(detail),
    mayHandle: stillHere && mayHandle,
    runsTheFarm,
    isVet,
    fullVet,
    seesPapers,
    mayMovePurse: isOwner && movesBetweenPurses(detail),
    mayWriteOff: isOwner,
    mayOpenCalvingRecord: mayOpenCalving(detail, {
      runsTheFarm,
      mayHandle,
      ownPens,
    }),
    mayOpen: openersOf(detail, {
      runsTheFarm,
      isVet,
      handlesHer:
        detail !== undefined &&
        (runsTheFarm || (mayHandle && ownPens.includes(detail.penId))),
    }),
  };
  return powers;
};

/** How far back a death is offered her Diagnoses to be linked to: two months, the course of most illnesses that kill. */
const DIAGNOSES_OFFERED_DAYS = 60;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Her Diagnoses the Vet made lately — on their own, or answering what a round saw — the latest first, once each: what a
 * death may be linked to, so the register names the disease and the office's reference.
 */
export const herRecentDiagnoses = (
  detail: Pick<AnimalDetail, "diagnoses" | "observations">,
  now: Date
): { id: string; disease: string; diagnosedAt: Date }[] => {
  const since = now.getTime() - DIAGNOSES_OFFERED_DAYS * DAY_MS;
  const all = [
    ...detail.diagnoses,
    ...detail.observations.flatMap((seen) => seen.diagnoses),
  ];
  const once = new Map(all.map((one) => [one.id, one]));
  return [...once.values()]
    .map((one) => ({
      id: one.id,
      disease: one.disease,
      diagnosedAt: new Date(one.diagnosedAt),
    }))
    .filter((one) => one.diagnosedAt.getTime() >= since)
    .toSorted((a, b) => b.diagnosedAt.getTime() - a.diagnosedAt.getTime());
};
