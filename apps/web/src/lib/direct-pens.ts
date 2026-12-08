import { addDays, farmDayOf } from "@OpenFarm/domain";
import type { MessageKey } from "@OpenFarm/i18n";
import { useQuery } from "@tanstack/react-query";

import { pensOf } from "@/components/animal/animal-types";
import { orpc } from "@/utils/orpc";

/**
 * The Pens one may write directly for (the Owner, 2026-12-07): every Pen for those who run the farm, and Barn Staff
 * their own — as the farm refuses any other.
 */
export const useDirectPens = (): { id: string; name: string }[] => {
  const me = useQuery(orpc.people.me.queryOptions());
  const sheds = useQuery(orpc.sheds.list.queryOptions());
  const roles = me.data?.roles ?? [];
  const runsTheFarm = roles.includes("owner") || roles.includes("manager");
  const own = pensOf(me.data?.scopes.staff);
  return (sheds.data ?? []).flatMap((shed) =>
    shed.pens
      .filter((pen) => runsTheFarm || own.includes(pen.id))
      .map((pen) => ({ id: pen.id, name: `${shed.name} / ${pen.name}` }))
  );
};

/**
 * How far back one may write directly, as a form says it: the first day a date box offers — yesterday for Barn Staff — and
 * the words for a day older than that, naming who writes it (the survey of 2026-12-08). The farm holds the line itself;
 * this only keeps a person from choosing what it would refuse, and tells them where to turn.
 */
export const useDirectReach = (): { minDay?: string; beyond: MessageKey } => {
  const me = useQuery(orpc.people.me.queryOptions());
  const roles = me.data?.roles ?? [];
  if (roles.includes("owner")) {
    return { beyond: "direct.beyondReach" };
  }
  if (roles.includes("manager")) {
    return { beyond: "direct.beyondReach.manager" };
  }
  return {
    minDay: addDays(farmDayOf(new Date()), -1),
    beyond: "direct.beyondReach.staff",
  };
};

/** How a cow left empty is passed on this person's milking: Barn Staff write what they milked and choose why; those who
 *  run the farm may be writing it up from the paper. */
export const usePassedAs = (): "paper" | "chosen" => {
  const me = useQuery(orpc.people.me.queryOptions());
  const roles = me.data?.roles ?? [];
  return roles.includes("owner") || roles.includes("manager")
    ? "paper"
    : "chosen";
};
