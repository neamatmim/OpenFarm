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
