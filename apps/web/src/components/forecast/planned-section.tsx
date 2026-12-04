import { farmDayOf } from "@OpenFarm/domain";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation } from "@tanstack/react-query";
import { Pencil, Plus, X } from "lucide-react";
import { useState } from "react";

import type { Planned } from "@/components/forecast/forecast-words";
import { SaidDate } from "@/components/list-cells";
import {
  RecordList,
  RecordRow,
  Section,
  SegmentedControl,
  StatusBadge,
} from "@/components/page";
import { FormField, FormSheet } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

type Way = Planned["direction"];

/** Something known to be coming or going, written or put right. */
const PlannedSheet = ({
  planned,
  onClose,
}: {
  planned?: Planned;
  onClose: () => void;
}) => {
  const { t } = useLanguage();
  const refused = useRefused();
  const [name, setName] = useState(planned?.name ?? "");
  const [direction, setDirection] = useState<Way>(planned?.direction ?? "in");
  const [amount, setAmount] = useState(
    planned ? String(planned.amountMoney) : ""
  );
  const [day, setDay] = useState(planned?.plannedOn ?? "");
  const saved = () => {
    toast.success(t("forecast.planned.saved"));
    onClose();
  };
  const plan = useMutation(
    orpc.cashForecast.plan.mutationOptions({
      onError: refused,
      onSuccess: saved,
    })
  );
  const change = useMutation(
    orpc.cashForecast.change.mutationOptions({
      onError: refused,
      onSuccess: saved,
    })
  );
  const said = {
    name: name.trim(),
    direction,
    amountMoney: Number(amount),
    plannedOn: day,
  };
  return (
    <FormSheet
      description={t("forecast.planned.hint")}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      onSubmit={() =>
        planned ? change.mutate({ id: planned.id, ...said }) : plan.mutate(said)
      }
      open
      pending={plan.isPending || change.isPending}
      ready={said.name !== "" && said.amountMoney > 0 && day !== ""}
      submitLabel={t("forecast.planned.save")}
      title={t("forecast.planned.add")}
    >
      <SegmentedControl<Way>
        label={t("forecast.planned.way")}
        name="planned-way"
        onChange={setDirection}
        options={[
          { value: "in", label: t("forecast.comesIn") },
          { value: "out", label: t("forecast.goesOut") },
        ]}
        value={direction}
      />
      <FormField id="planned-name" label={t("forecast.planned.name")}>
        <Input
          autoComplete="off"
          id="planned-name"
          maxLength={120}
          onChange={(event) => setName(event.target.value)}
          placeholder={t("forecast.planned.nameLike")}
          required
          value={name}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="planned-amount" label={t("cash.amount")}>
          <Input
            id="planned-amount"
            inputMode="decimal"
            min={0}
            onChange={(event) => setAmount(event.target.value)}
            required
            step="0.01"
            type="number"
            value={amount}
          />
        </FormField>
        <FormField id="planned-day" label={t("forecast.planned.day")}>
          <Input
            id="planned-day"
            min={farmDayOf(new Date())}
            onChange={(event) => setDay(event.target.value)}
            required
            type="date"
            value={day}
          />
        </FormField>
      </div>
    </FormSheet>
  );
};

/** What the Owner plans, and those whose day went by: each put right, or taken off once it is written as what it was. */
export const PlannedSection = ({
  planned,
}: {
  planned: readonly Planned[];
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const refused = useRefused();
  const [writing, setWriting] = useState<Planned | "new" | null>(null);
  const drop = useMutation(
    orpc.cashForecast.drop.mutationOptions({
      onError: refused,
      onSuccess: () => {
        toast.success(t("forecast.planned.dropped"));
      },
    })
  );
  return (
    <Section
      action={
        <Button
          onClick={() => setWriting("new")}
          size="sm"
          type="button"
          variant="outline"
        >
          <Plus aria-hidden data-icon="inline-start" />
          {t("forecast.planned.add")}
        </Button>
      }
      description={t("forecast.planned.sectionHint")}
      title={t("forecast.planned.title")}
    >
      {planned.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {t("forecast.planned.none")}
        </p>
      ) : (
        <RecordList>
          {planned.map((one) => (
            <RecordRow
              key={one.id}
              meta={
                <>
                  <SaidDate at={one.plannedOn} />
                  {one.past ? (
                    <StatusBadge tone="warning">
                      {t("forecast.planned.past")}
                    </StatusBadge>
                  ) : null}
                </>
              }
              title={one.name}
              trailing={
                <span className="flex items-center gap-1">
                  <span
                    className={
                      one.direction === "in"
                        ? "text-success tabular-nums"
                        : "tabular-nums"
                    }
                  >
                    {one.direction === "in" ? "+" : "−"}{" "}
                    {asMoney(one.amountMoney)}
                  </span>
                  <Button
                    aria-label={t("forecast.planned.edit", { name: one.name })}
                    onClick={() => setWriting(one)}
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                  >
                    <Pencil aria-hidden />
                  </Button>
                  <Button
                    aria-label={t("forecast.planned.drop", { name: one.name })}
                    disabled={drop.isPending}
                    onClick={() => drop.mutate({ id: one.id })}
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                  >
                    <X aria-hidden />
                  </Button>
                </span>
              }
            />
          ))}
        </RecordList>
      )}
      {writing ? (
        <PlannedSheet
          onClose={() => setWriting(null)}
          planned={writing === "new" ? undefined : writing}
        />
      ) : null}
    </Section>
  );
};
