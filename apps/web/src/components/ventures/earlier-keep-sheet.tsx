import { Checkbox } from "@OpenFarm/ui/components/checkbox";
import { Input } from "@OpenFarm/ui/components/input";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Loaded } from "@/components/page";
import { ChoiceCard, FormField, FormSheet } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useFreshFor } from "@/lib/fresh-for";
import { useMoney } from "@/lib/money";
import { saidMonth } from "@/lib/months";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

type Month = Awaited<
  ReturnType<typeof orpc.ventures.earlierKeep.get.call>
>[number];

/** One month as it is typed. */
interface Typed {
  feed: string;
  medicine: string;
  paid: boolean;
  movedOn: string;
  reference: string;
}

const asTyped = (one: Month): Typed => ({
  feed: one.feedMoney === 0 ? "" : String(one.feedMoney),
  medicine: one.medicineMoney === 0 ? "" : String(one.medicineMoney),
  paid: one.paid !== null,
  movedOn: one.paid?.movedOn ?? "",
  reference: one.paid?.reference ?? "",
});

/** A month none of its animals stood in has nobody to fall on: named apart, rather than typed and refused. */
const isEmpty = (one: Month) =>
  !one.anyStood && one.feedMoney + one.medicineMoney === 0;

const isChanged = (one: Month, typed: Typed) =>
  JSON.stringify(asTyped(one)) !== JSON.stringify(typed);

/** A month paid for before the app says the day and the reference of that transfer. */
const isWhole = (typed: Typed) =>
  !typed.paid || (typed.movedOn !== "" && typed.reference.trim() !== "");

const asSent = (month: string, typed: Typed) => ({
  month,
  feedMoney: Number(typed.feed),
  medicineMoney: Number(typed.medicine),
  paid: typed.paid
    ? { movedOn: typed.movedOn, reference: typed.reference.trim() }
    : null,
});

/** One month of the form: its feed, its medicine, and the transfer that had already paid the Farm for them. */
const TheMonth = ({
  one,
  typed,
  wrong,
  onTyped,
}: {
  one: Month;
  typed: Typed;
  /** The farm refused what this month says. */
  wrong: boolean;
  onTyped: (typed: Typed) => void;
}) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const id = `earlier-${one.month}`;
  const total = Number(typed.feed) + Number(typed.medicine);
  return (
    <fieldset
      className={cn(
        "flex flex-col gap-3 rounded-md border p-3",
        wrong && "border-destructive"
      )}
    >
      <legend className="sr-only">{saidMonth(one.month, language)}</legend>
      <div aria-hidden className="flex items-baseline justify-between gap-3">
        <span className="font-medium">{saidMonth(one.month, language)}</span>
        {total === 0 ? null : (
          <span className="text-muted-foreground text-sm tabular-nums">
            {asMoney(total)}
          </span>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id={`${id}-feed`} label={t("ventures.earlierKeep.feed")}>
          <Input
            id={`${id}-feed`}
            inputMode="decimal"
            min={0}
            onChange={(event) =>
              onTyped({ ...typed, feed: event.target.value })
            }
            step="0.01"
            type="number"
            value={typed.feed}
          />
        </FormField>
        <FormField
          id={`${id}-medicine`}
          label={t("ventures.earlierKeep.medicine")}
        >
          <Input
            id={`${id}-medicine`}
            inputMode="decimal"
            min={0}
            onChange={(event) =>
              onTyped({ ...typed, medicine: event.target.value })
            }
            step="0.01"
            type="number"
            value={typed.medicine}
          />
        </FormField>
      </div>
      {one.reimbursedHere ? (
        <p className="text-muted-foreground text-sm">
          {t("ventures.earlierKeep.reimbursedHere")}
        </p>
      ) : (
        <ChoiceCard htmlFor={`${id}-paid`}>
          <Checkbox
            checked={typed.paid}
            id={`${id}-paid`}
            onCheckedChange={(checked) =>
              onTyped({ ...typed, paid: checked === true })
            }
          />
          {t("ventures.earlierKeep.paid")}
        </ChoiceCard>
      )}
      {typed.paid ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField id={`${id}-moved-on`} label={t("ventures.movedOn")}>
            <Input
              id={`${id}-moved-on`}
              onChange={(event) =>
                onTyped({ ...typed, movedOn: event.target.value })
              }
              type="date"
              value={typed.movedOn}
            />
          </FormField>
          <FormField id={`${id}-reference`} label={t("ventures.reference")}>
            <Input
              autoComplete="off"
              id={`${id}-reference`}
              maxLength={120}
              onChange={(event) =>
                onTyped({ ...typed, reference: event.target.value })
              }
              value={typed.reference}
            />
          </FormField>
        </div>
      ) : null}
    </fieldset>
  );
};

/** The month a refusal is about, as the farm names it beside the word. */
const monthOf = (error: unknown): string | null => {
  const month = (error as { data?: { month?: unknown } })?.data?.month;
  return typeof month === "string" ? month : null;
};

/**
 * What a Venture's animals were kept on in the months before the app, as the Owner's paper says it: every month it has
 * run in one form, each with its feed and its medicine, and whether the Venture had already paid the Farm. It goes to
 * this Venture's own animals and no others; a month left unpaid is owed, and repaid as any month is.
 */
export const EarlierKeepSheet = ({
  venture,
  open,
  onOpenChange,
}: {
  venture: { id: string; name: string } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t, language } = useLanguage();
  const refused = useRefused();
  const [typed, setTyped] = useState<Record<string, Typed>>({});
  const [wrongMonth, setWrongMonth] = useState<string | null>(null);
  const forget = () => {
    setTyped({});
    setWrongMonth(null);
  };
  useFreshFor(venture?.id, forget);
  const months = useQuery({
    ...orpc.ventures.earlierKeep.get.queryOptions({
      input: { ventureId: venture?.id ?? "" },
    }),
    enabled: venture !== null && open,
  });
  const saving = useMutation(
    orpc.ventures.earlierKeep.save.mutationOptions({
      onError: (error) => {
        setWrongMonth(monthOf(error));
        refused(error);
      },
      onSuccess: () => {
        forget();
        onOpenChange(false);
        toast.success(t("ventures.earlierKeep.saved"));
      },
    })
  );
  const all = months.data ?? [];
  const empty = all.filter(isEmpty);
  const toWrite = all.filter((one) => !isEmpty(one));
  const said = (one: Month) => typed[one.month] ?? asTyped(one);
  const changed = all.filter((one) => isChanged(one, said(one)));
  const ready =
    changed.length > 0 && changed.every((one) => isWhole(said(one)));
  return (
    <FormSheet
      description={t("ventures.earlierKeep.hint", {
        venture: venture?.name ?? "",
      })}
      onOpenChange={onOpenChange}
      onSubmit={() =>
        saving.mutate({
          ventureId: venture?.id ?? "",
          months: changed.map((one) => asSent(one.month, said(one))),
        })
      }
      open={open}
      pending={saving.isPending}
      ready={ready}
      submitLabel={t("ventures.earlierKeep.save")}
      title={t("ventures.earlierKeep.act")}
    >
      <p className="bg-muted text-muted-foreground rounded-md px-3 py-2 text-sm">
        {t("ventures.earlierKeep.onlyPaper")}
      </p>
      <Loaded query={months}>
        <div className="flex flex-col gap-3">
          {empty.length > 0 ? (
            <p className="text-muted-foreground text-sm">
              {t("ventures.earlierKeep.noneStood", {
                months: empty
                  .map((one) => saidMonth(one.month, language))
                  .join(", "),
              })}
            </p>
          ) : null}
          {toWrite.map((one) => (
            <TheMonth
              key={one.month}
              onTyped={(next) =>
                setTyped((before) => ({ ...before, [one.month]: next }))
              }
              one={one}
              typed={said(one)}
              wrong={wrongMonth === one.month}
            />
          ))}
        </div>
      </Loaded>
    </FormSheet>
  );
};
