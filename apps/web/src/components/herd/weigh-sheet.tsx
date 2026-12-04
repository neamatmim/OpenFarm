import { startOfFarmDay } from "@OpenFarm/domain";
import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Textarea } from "@OpenFarm/ui/components/textarea";
import { useMutation } from "@tanstack/react-query";
import { ListChecks, Scale } from "lucide-react";
import { useState } from "react";

import { Notice } from "@/components/page";
import { FormField, FormSheet } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useKg } from "@/lib/kg";
import { useRefused } from "@/lib/refused";
import { sayWhy } from "@/lib/saying";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

/** A tag typed that is nobody's, said as a tag rather than as an animal gone from a list. */
const OWN_WORDS = { no_such_animal: "weighSheet.noSuchTag" } as const;

type Taken = Awaited<ReturnType<typeof orpc.animals.importWeighIns.call>>;

/** What a sheet came to, or would: how many were taken, how many were there already, those doubted, and every one the
 *  farm would not take, with its row, her tag, what was written and why. */
const WhatItCameTo = ({ result }: { result: Taken }) => {
  const { t, language } = useLanguage();
  const kg = useKg();
  /** A reading as it is read back: her tag, its day and its weight. */
  const said = (one: { tag: string; day?: string; weightKg?: number }) =>
    [
      one.tag,
      one.day ? formatDate(startOfFarmDay(one.day), language) : "",
      one.weightKg === undefined ? "" : kg(one.weightKg),
    ]
      .filter(Boolean)
      .join(" · ");
  return (
    <div className="flex flex-col gap-3">
      <Notice
        title={t(result.checked ? "weighSheet.checked" : "weighSheet.taken", {
          count: result.taken,
        })}
        tone={result.checked ? "info" : "success"}
      >
        {result.already > 0
          ? t("weighSheet.already", {
              count: result.already,
            })
          : null}
      </Notice>
      {result.refused.length > 0 ? (
        <Notice
          title={t("weighSheet.refused", {
            count: result.refused.length,
          })}
          tone="warning"
        >
          <ul className="flex flex-col gap-0.5">
            {result.refused.map((one) => (
              <li key={`${one.line}-${one.tag}-${one.day ?? one.value}`}>
                {t("herd.line", { line: formatNumber(one.line, language) })}
                {" · "}
                {[said(one), one.value].filter(Boolean).join(" · ")}:{" "}
                {sayWhy({ data: { refusal: one.refusal } }, t, OWN_WORDS)}
              </li>
            ))}
          </ul>
        </Notice>
      ) : null}
      {result.doubted.length > 0 ? (
        <Notice
          title={t("weighSheet.doubted", {
            count: result.doubted.length,
          })}
          tone="warning"
        >
          <ul className="flex flex-col gap-0.5">
            {result.doubted.map((one) => (
              <li key={`${one.tag}-${one.day}`}>{said(one)}</li>
            ))}
          </ul>
        </Notice>
      ) : null}
    </div>
  );
};

/**
 * The farm's paper weigh-ins taken in at once: cells copied out of a spreadsheet and pasted, a reading to a row or a day
 * over each column, checked first if wanted. What the farm would not take stays in the box to be put right; what it took
 * leaves it, and the same sheet sent twice takes nothing twice.
 */
export const ImportWeights = () => {
  const { t } = useLanguage();
  const refused = useRefused();
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState("");
  const taking = useMutation(
    orpc.animals.importWeighIns.mutationOptions({
      onError: refused,
      onSuccess: (result) => {
        if (result.checked) {
          return;
        }
        toast.success(t("weighSheet.taken", { count: result.taken }));
        setSheet(result.leftOver);
        if (result.refused.length === 0 && result.doubted.length === 0) {
          setOpen(false);
          taking.reset();
        }
      },
    })
  );
  const written = sheet.trim() !== "";
  return (
    <>
      <Button onClick={() => setOpen(true)} type="button" variant="outline">
        <Scale aria-hidden data-icon="inline-start" />
        {t("weighSheet.title")}
      </Button>
      <FormSheet
        description={t("weighSheet.description")}
        onOpenChange={(next) => {
          if (!next) {
            taking.reset();
          }
          setOpen(next);
        }}
        onSubmit={() => taking.mutate({ sheet })}
        open={open}
        pending={taking.isPending}
        ready={written}
        submitLabel={t("weighSheet.take")}
        title={t("weighSheet.title")}
      >
        {taking.data ? <WhatItCameTo result={taking.data} /> : null}
        <div className="bg-muted text-muted-foreground flex flex-col gap-3 rounded-md px-3 py-3 text-sm">
          <p>{t("weighSheet.twoWays")}</p>
          <pre className="text-foreground overflow-x-auto font-mono text-xs">
            {t("weighSheet.aDayToAColumn")}
          </pre>
          <pre className="text-foreground overflow-x-auto font-mono text-xs">
            {t("weighSheet.aReadingToARow")}
          </pre>
          <p>{t("weighSheet.days")}</p>
        </div>
        <FormField id="weigh-sheet" label={t("weighSheet.box")}>
          <Textarea
            className="min-h-48 font-mono text-sm"
            id="weigh-sheet"
            onChange={(event) => setSheet(event.target.value)}
            required
            rows={10}
            value={sheet}
          />
        </FormField>
        <div>
          <Button
            disabled={!written || taking.isPending}
            onClick={() => taking.mutate({ sheet, check: true })}
            type="button"
            variant="outline"
          >
            <ListChecks aria-hidden data-icon="inline-start" />
            {t("weighSheet.check")}
          </Button>
        </div>
      </FormSheet>
    </>
  );
};
