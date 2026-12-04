import type { MessageKey } from "@OpenFarm/i18n";
import { formatNumber } from "@OpenFarm/i18n";
import { useQuery } from "@tanstack/react-query";

import { useLanguage } from "@/i18n/language-provider";
import { usePenNames } from "@/lib/pen-names";
import { orpc } from "@/utils/orpc";

export type Reservation = Awaited<
  ReturnType<typeof orpc.reservations.list.call>
>[number];

/** The animals promised to somebody now, by tag, and on which Reservation. */
export const promisedNow = (
  reservations: readonly Reservation[]
): ReadonlyMap<string, Reservation> =>
  new Map(
    reservations.flatMap((one) =>
      one.animals
        .filter((her) => her.promised)
        .map((her) => [her.tagNumber, one] as const)
    )
  );

/** The fattening side first, Ready before the rest: the order they are likeliest to be sold in. */
const rank = (her: { side: string; state: string }) =>
  Number(her.side !== "fattening") * 2 + Number(her.state !== "ready_for_sale");

/** Every animal still here, to be picked by her tag, her Pen and her State: the fattening side first, Ready before the rest,
 *  and none of those left out. */
export const useHerdOptions = (leftOut: ReadonlySet<string>) => {
  const { t } = useLanguage();
  const herd = useQuery(orpc.animals.list.queryOptions({ input: {} }));
  const penNames = usePenNames();
  return {
    loading: herd.isPending,
    options: (herd.data ?? [])
      .filter((her) => !leftOut.has(her.tagNumber))
      .toSorted(
        (a, b) => rank(a) - rank(b) || a.tagNumber.localeCompare(b.tagNumber)
      )
      .map((her) => ({
        value: her.tagNumber,
        label: her.tagNumber,
        detail: [
          her.penId ? penNames.get(her.penId) : undefined,
          t(`state.${her.state}` as MessageKey),
        ]
          .filter(Boolean)
          .join(" · "),
      })),
  };
};

/** A weight as a line says it. */
export const useKg = () => {
  const { t, language } = useLanguage();
  return (kg: number) => t("intake.kg", { kg: formatNumber(kg, language) });
};
