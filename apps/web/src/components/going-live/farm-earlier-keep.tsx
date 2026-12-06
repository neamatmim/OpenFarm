import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Loaded, Section } from "@/components/page";
import { FormField, FormSheet } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { saidMonth } from "@/lib/months";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

type Month = Awaited<
  ReturnType<typeof orpc.goingLive.earlierKeep.get.call>
>[number];

/** One month as it is typed. */
interface Typed {
  feed: string;
  medicine: string;
}

const asTyped = (one: Month): Typed => ({
  feed: one.feedMoney === 0 ? "" : String(one.feedMoney),
  medicine: one.medicineMoney === 0 ? "" : String(one.medicineMoney),
});

/** A month none of the Farm's own fattening animals stood in has nobody to fall on: named apart, not typed and refused. */
const isEmpty = (one: Month) =>
  !one.anyStood && one.feedMoney + one.medicineMoney === 0;

const isChanged = (one: Month, typed: Typed) =>
  JSON.stringify(asTyped(one)) !== JSON.stringify(typed);

/** The month a refusal is about, as the farm names it beside the word. */
const monthOf = (error: unknown): string | null => {
  const month = (error as { data?: { month?: unknown } })?.data?.month;
  return typeof month === "string" ? month : null;
};

/** One month of the form: its feed and its medicine, and a word where the app already fed them that month. */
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
  const id = `farm-earlier-${one.month}`;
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
      {one.fedHere ? (
        <p className="text-muted-foreground text-sm">
          {t("goingLive.earlier.fedHere")}
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id={`${id}-feed`} label={t("goingLive.earlier.feed")}>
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
          label={t("goingLive.earlier.medicine")}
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
    </fieldset>
  );
};

/** Every month of the Farm's own keep before the app in one form, each with its feed and its medicine. */
const FarmEarlierKeepSheet = ({
  months,
  open,
  onOpenChange,
}: {
  months: ReturnType<typeof useFarmEarlierKeep>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t, language } = useLanguage();
  const refused = useRefused();
  const [typed, setTyped] = useState<Record<string, Typed>>({});
  const [wrongMonth, setWrongMonth] = useState<string | null>(null);
  const saving = useMutation(
    orpc.goingLive.earlierKeep.save.mutationOptions({
      onError: (error) => {
        setWrongMonth(monthOf(error));
        refused(error);
      },
      onSuccess: () => {
        setTyped({});
        setWrongMonth(null);
        onOpenChange(false);
        toast.success(t("goingLive.earlier.saved"));
      },
    })
  );
  const all = months.data ?? [];
  const empty = all.filter(isEmpty);
  const toWrite = all.filter((one) => !isEmpty(one));
  const said = (one: Month) => typed[one.month] ?? asTyped(one);
  const changed = all.filter((one) => isChanged(one, said(one)));
  return (
    <FormSheet
      description={t("goingLive.earlier.hint")}
      onOpenChange={onOpenChange}
      onSubmit={() =>
        saving.mutate({
          months: changed.map((one) => ({
            month: one.month,
            feedMoney: Number(said(one).feed),
            medicineMoney: Number(said(one).medicine),
          })),
        })
      }
      open={open}
      pending={saving.isPending}
      ready={changed.length > 0}
      submitLabel={t("goingLive.earlier.save")}
      title={t("goingLive.earlier.title")}
    >
      <p className="bg-muted text-muted-foreground rounded-md px-3 py-2 text-sm">
        {t("goingLive.earlier.onlyPaper")}
      </p>
      <Loaded query={months}>
        <div className="flex flex-col gap-3">
          {empty.length > 0 ? (
            <p className="text-muted-foreground text-sm">
              {t("goingLive.earlier.noneStood", {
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

/** The Farm's own months before the app, read only where the Owner may read them: an animal's money is hers. */
const useFarmEarlierKeep = (isOwner: boolean) =>
  useQuery({
    ...orpc.goingLive.earlierKeep.get.queryOptions(),
    enabled: isOwner,
  });

/**
 * What the Farm's own fattening animals were kept on before the app, from the paper (the Owner, 2026-12-06): what is
 * written so far, and the form to write it. Their Margin then counts the months they ate before the app; nothing is
 * added to the money, since these books did not pay for it.
 */
export const FarmEarlierKeep = ({ isOwner }: { isOwner: boolean }) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  const [open, setOpen] = useState(false);
  const months = useFarmEarlierKeep(isOwner);
  const written = (months.data ?? []).filter(
    (one) => one.feedMoney + one.medicineMoney > 0
  );
  const total = written.reduce(
    (sum, one) => sum + one.feedMoney + one.medicineMoney,
    0
  );
  return (
    <Section
      className="scroll-mt-6"
      description={t("goingLive.earlier.hint")}
      id="earlier-keep"
      title={t("goingLive.earlier.title")}
    >
      {isOwner ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted-foreground text-sm">
            {written.length === 0
              ? t("goingLive.earlier.noneYet")
              : t("goingLive.earlier.written", {
                  months: formatNumber(written.length, language),
                  total: asMoney(total),
                })}
          </p>
          <Button onClick={() => setOpen(true)} variant="outline">
            {t("goingLive.earlier.act")}
          </Button>
          <FarmEarlierKeepSheet
            months={months}
            onOpenChange={setOpen}
            open={open}
          />
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">
          {t("goingLive.earlier.ownerOnly")}
        </p>
      )}
    </Section>
  );
};
