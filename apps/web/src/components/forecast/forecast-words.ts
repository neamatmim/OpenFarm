import type { ForecastKind } from "@OpenFarm/domain";
import type { MessageKey } from "@OpenFarm/i18n";

import type { orpc } from "@/utils/orpc";

export type Forecast = Awaited<ReturnType<typeof orpc.cashForecast.get.call>>;
export type Planned = Forecast["planned"][number];

export const KIND_WORD = {
  milk: "forecast.kind.milk",
  buyers: "forecast.kind.buyers",
  reservations: "forecast.kind.reservations",
  ventures: "forecast.kind.ventures",
  other_in: "forecast.kind.otherIn",
  planned_in: "forecast.kind.plannedIn",
  feed: "forecast.kind.feed",
  medicine: "forecast.kind.medicine",
  suppliers: "forecast.kind.suppliers",
  wages: "forecast.kind.wages",
  monthly_costs: "forecast.kind.monthlyCosts",
  other_out: "forecast.kind.otherOut",
  planned_out: "forecast.kind.plannedOut",
} as const satisfies Record<ForecastKind, MessageKey>;
