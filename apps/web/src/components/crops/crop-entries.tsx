import type { MessageKey } from "@OpenFarm/i18n";
import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Checkbox } from "@OpenFarm/ui/components/checkbox";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ListPlus } from "lucide-react";
import { useState } from "react";

import { SaidDate } from "@/components/list-cells";
import { EmptyState, Loaded, RecordList, RecordRow } from "@/components/page";
import {
  ChoiceCard,
  FormField,
  FormSheet,
  NativeSelect,
} from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { namesIn } from "@/lib/names-in";
import { useRefused } from "@/lib/refused";
import { storeUnit } from "@/lib/store-units";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

export type CropRead = Awaited<ReturnType<typeof orpc.crops.read.call>>;
export type CropEntry = CropRead["entries"][number];

/** What each kind of record is to a Crop. Money by hand is said by which way it went. */
const WORD = {
  bill: "crops.is.bill",
  receivable: "crops.is.owed",
  cut: "crops.is.cut",
  sale: "crops.is.sale",
  manure: "crops.is.manure",
} as const satisfies Record<Exclude<CropEntry["what"], "money">, MessageKey>;

const wordOf = (one: CropEntry): MessageKey => {
  if (one.what !== "money") {
    return WORD[one.what];
  }
  return one.flow === "cost" ? "crops.is.spent" : "crops.is.taken";
};

/** What one record came to, in taka and in its own measure. */
const Amounts = ({ one }: { one: CropEntry }) => {
  const { language } = useLanguage();
  const asMoney = useMoney();
  return (
    <span className="flex flex-col items-end text-sm tabular-nums">
      {one.amountMoney === null ? null : (
        <span className="font-medium">{asMoney(one.amountMoney)}</span>
      )}
      {one.quantity === null ? null : (
        <span
          className={one.amountMoney === null ? "" : "text-muted-foreground"}
        >
          {formatNumber(one.quantity, language)}{" "}
          {storeUnit(one.unit ?? "kg", language)}
        </span>
      )}
    </span>
  );
};

const Meta = ({ one }: { one: CropEntry }) => {
  const { t } = useLanguage();
  return (
    <>
      <span>{t(wordOf(one))}</span>
      <SaidDate at={one.day} />
      {one.who ? <span>{one.who}</span> : null}
      {one.note ? <span>{one.note}</span> : null}
    </>
  );
};

/** Says a record is no longer this Crop's. The record itself stays where it is. */
const LetGo = ({ one }: { one: CropEntry }) => {
  const { t } = useLanguage();
  const refused = useRefused();
  const say = useMutation(
    orpc.crops.say.mutationOptions({
      onError: refused,
      onSuccess: () => {
        toast.success(t("crops.letGone"));
      },
    })
  );
  return (
    <Button
      disabled={say.isPending}
      onClick={() =>
        say.mutate({ cropId: null, records: [{ what: one.what, id: one.id }] })
      }
      size="sm"
      type="button"
      variant="ghost"
    >
      {t("crops.letGo")}
    </Button>
  );
};

/** How many of a Crop's records its page shows before it is asked for all: a grass is cut every day. */
const SHOWN_FIRST = 20;

/** Every record of a Crop, the latest first. */
export const CropEntries = ({ entries }: { entries: readonly CropEntry[] }) => {
  const { t, language } = useLanguage();
  const [all, setAll] = useState(false);
  if (entries.length === 0) {
    return <EmptyState compact title={t("crops.noEntries")} />;
  }
  return (
    <div className="flex flex-col gap-3">
      <RecordList>
        {(all ? entries : entries.slice(0, SHOWN_FIRST)).map((one) => (
          <RecordRow
            key={one.id}
            meta={<Meta one={one} />}
            title={namesIn(one, language).shown}
            trailing={
              <span className="flex items-center gap-2">
                <Amounts one={one} />
                <LetGo one={one} />
              </span>
            }
          />
        ))}
      </RecordList>
      {all || entries.length <= SHOWN_FIRST ? null : (
        <Button
          className="self-start"
          onClick={() => setAll(true)}
          size="sm"
          type="button"
          variant="outline"
        >
          {t("crops.showEvery", { count: entries.length })}
        </Button>
      )}
    </div>
  );
};

/** What the list of them is narrowed by: the same thing, done the same way — a year of cuts of one grass. */
const kindOf = (one: CropEntry) => `${one.what}:${one.flow}:${one.nameBn}`;

/** The records written before that may be this Crop's, ticked and added together. */
const AddSheet = ({
  cropId,
  onClose,
}: {
  cropId: string;
  onClose: () => void;
}) => {
  const { t, language } = useLanguage();
  const refused = useRefused();
  const offered = useQuery(
    orpc.crops.toAdd.queryOptions({ input: { id: cropId } })
  );
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [only, setOnly] = useState("");
  const kinds = new Map(
    (offered.data ?? []).map((one) => [
      kindOf(one),
      `${namesIn(one, language).shown} · ${t(wordOf(one))}`,
    ])
  );
  const shown = (offered.data ?? []).filter(
    (one) => only === "" || kindOf(one) === only
  );
  const allTicked =
    shown.length > 0 && shown.every((one) => ticked.has(one.id));
  const tick = (ids: readonly string[], on: boolean) =>
    setTicked((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (on) {
          next.add(id);
        } else {
          next.delete(id);
        }
      }
      return next;
    });
  const chosen = (offered.data ?? []).filter((one) => ticked.has(one.id));
  const say = useMutation(
    orpc.crops.say.mutationOptions({
      onError: refused,
      onSuccess: () => {
        toast.success(t("crops.added"));
        onClose();
      },
    })
  );
  return (
    <FormSheet
      description={t("crops.addHint")}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      onSubmit={() =>
        say.mutate({
          cropId,
          records: chosen.map(({ what, id }) => ({ what, id })),
        })
      }
      open
      pending={say.isPending}
      ready={chosen.length > 0}
      submitLabel={
        chosen.length > 0
          ? t("crops.addThese", { count: chosen.length })
          : t("crops.addEarlier")
      }
      title={t("crops.addEarlier")}
      wide
    >
      <Loaded query={offered}>
        {(offered.data ?? []).length === 0 ? (
          <EmptyState bare icon={ListPlus} title={t("crops.nothingToAdd")} />
        ) : (
          <div className="flex flex-col gap-4">
            <div className="grid items-end gap-4 sm:grid-cols-2">
              <FormField id="crop-add-only" label={t("crops.showOnly")}>
                <NativeSelect
                  id="crop-add-only"
                  onChange={(event) => setOnly(event.target.value)}
                  value={only}
                >
                  <option value="">{t("crops.showAll")}</option>
                  {[...kinds].map(([kind, said]) => (
                    <option key={kind} value={kind}>
                      {said}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
              <ChoiceCard htmlFor="crop-add-all">
                <Checkbox
                  checked={allTicked}
                  id="crop-add-all"
                  onCheckedChange={(checked) =>
                    tick(
                      shown.map((one) => one.id),
                      checked === true
                    )
                  }
                />
                {t("crops.tickAll", { count: shown.length })}
              </ChoiceCard>
            </div>
            <RecordList>
              {shown.map((one) => (
                <RecordRow
                  key={one.id}
                  leading={
                    <Checkbox
                      aria-label={namesIn(one, language).shown}
                      checked={ticked.has(one.id)}
                      id={`crop-add-${one.id}`}
                      onCheckedChange={(checked) =>
                        tick([one.id], checked === true)
                      }
                    />
                  }
                  meta={<Meta one={one} />}
                  title={
                    <label htmlFor={`crop-add-${one.id}`}>
                      {namesIn(one, language).shown}
                    </label>
                  }
                  trailing={<Amounts one={one} />}
                />
              ))}
            </RecordList>
          </div>
        )}
      </Loaded>
    </FormSheet>
  );
};

export const AddEarlier = ({ cropId }: { cropId: string }) => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} type="button" variant="outline">
        <ListPlus aria-hidden data-icon="inline-start" />
        {t("crops.addEarlier")}
      </Button>
      {open ? (
        <AddSheet cropId={cropId} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
};
