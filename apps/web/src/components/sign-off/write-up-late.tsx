import { NOT_IN_THE_PAPER, farmDayOf, feedUnitWord } from "@OpenFarm/domain";
import type { Language } from "@OpenFarm/i18n";
import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Checkbox } from "@OpenFarm/ui/components/checkbox";
import { Input } from "@OpenFarm/ui/components/input";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { NotebookPen } from "lucide-react";
import { useState } from "react";

import { Loaded, Notice } from "@/components/page";
import { FormField, FormSheet, NativeSelect } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { figuresOf, refusalKeyOf } from "@/lib/correction-refusal";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

import type { Shared, StepSaid, Typed } from "./write-up-late-model";
import {
  answersOf,
  isSharedWhole,
  isWhole,
  placeOf,
  sharedDefault,
  skipReasonOf,
  spreadTotal,
  typedAtFirst,
} from "./write-up-late-model";

type Look = Awaited<ReturnType<typeof orpc.writtenUpLate.open.call>>;
type Group = Look["groups"][number];
type Work = Group["work"][number];
type Refused = Awaited<
  ReturnType<typeof orpc.writtenUpLate.write.call>
>["refused"][number];

/** How many pieces of work go to the farm in one send: a month goes in a handful. */
const AT_ONCE = 20;

const said = (
  words: { bn: string; en?: string | null } | undefined,
  language: Language
) => (language === "en" ? (words?.en ?? words?.bn ?? "") : (words?.bn ?? ""));

/** The days asked about, as the sheet starts: the last week up to today. */
const lastWeek = () => {
  const today = farmDayOf(new Date());
  const from = farmDayOf(new Date(Date.now() - 6 * 24 * 60 * 60 * 1000));
  return { penId: "", from, to: today };
};

/** Which Pen and which days to look at. */
const WhichDays = ({
  asked,
  onAsk,
}: {
  asked: ReturnType<typeof lastWeek>;
  onAsk: (asked: ReturnType<typeof lastWeek>) => void;
}) => {
  const { t } = useLanguage();
  const sheds = useQuery(orpc.sheds.list.queryOptions());
  const [typed, setTyped] = useState(asked);
  const pens = (sheds.data ?? []).flatMap((shed) =>
    shed.pens.map((one) => ({ id: one.id, name: `${shed.name} / ${one.name}` }))
  );
  return (
    <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end">
      <FormField id="late-pen" label={t("late.pen")}>
        <NativeSelect
          id="late-pen"
          onChange={(event) =>
            setTyped({ ...typed, penId: event.target.value })
          }
          value={typed.penId}
        >
          <option value="">{t("late.everyPen")}</option>
          {pens.map((one) => (
            <option key={one.id} value={one.id}>
              {one.name}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      <FormField id="late-from" label={t("late.from")}>
        <Input
          id="late-from"
          max={typed.to}
          onChange={(event) => setTyped({ ...typed, from: event.target.value })}
          type="date"
          value={typed.from}
        />
      </FormField>
      <FormField id="late-to" label={t("late.to")}>
        <Input
          id="late-to"
          max={farmDayOf(new Date())}
          onChange={(event) => setTyped({ ...typed, to: event.target.value })}
          type="date"
          value={typed.to}
        />
      </FormField>
      <Button
        disabled={typed.from === "" || typed.to === ""}
        onClick={() => onAsk(typed)}
        type="button"
        variant="outline"
      >
        {t("late.show")}
      </Button>
    </div>
  );
};

/** One Step answered once for every piece of work: its tick, its choice. */
const SharedStep = ({
  step,
  value,
  onChange,
}: {
  step: Group["steps"][number];
  value: string[];
  onChange: (value: string[]) => void;
}) => {
  const { language } = useLanguage();
  return (
    <div className="flex flex-col gap-2">
      {step.evidence.map((slot, index) => {
        const id = `late-${step.id}-${index}`;
        const set = (next: string) =>
          onChange(value.map((one, at) => (at === index ? next : one)));
        if (slot.type === "tick") {
          return (
            <label className="inline-flex items-center gap-2 text-sm" key={id}>
              <Checkbox
                checked={value[index] === "true"}
                id={id}
                onCheckedChange={(checked) =>
                  set(checked === true ? "true" : "")
                }
              />
              {said(step.text, language)}
            </label>
          );
        }
        return (
          <FormField
            id={id}
            key={id}
            label={said(slot.label ?? step.text, language)}
          >
            <NativeSelect
              id={id}
              onChange={(event) => set(event.target.value)}
              value={value[index] ?? ""}
            >
              {(slot.choices ?? []).map((choice) => (
                <option key={choice.value} value={choice.value}>
                  {said(choice.label, language)}
                </option>
              ))}
            </NativeSelect>
          </FormField>
        );
      })}
    </div>
  );
};

/** What is said once for all: each Step's tick or choice, and why an animal the paper leaves empty is passed. */
const ForAll = ({
  steps,
  shared,
  onShared,
}: {
  steps: Group["steps"];
  shared: Shared;
  onShared: (shared: Shared) => void;
}) => {
  const { t, language } = useLanguage();
  const once = steps.filter((step) => placeOf(step) === "shared");
  const perAnimal = steps.filter((step) => placeOf(step) === "animal");
  return (
    <fieldset className="flex flex-col gap-3 rounded-md border p-3">
      <legend className="px-1 text-sm font-medium">{t("late.forAll")}</legend>
      {once.map((step) => (
        <SharedStep
          key={step.id}
          onChange={(value) =>
            onShared({
              ...shared,
              steps: { ...shared.steps, [step.id]: value },
            })
          }
          step={step}
          value={shared.steps[step.id] ?? sharedDefault(step)}
        />
      ))}
      {perAnimal.map((step) => (
        <FormField
          id={`late-skip-${step.id}`}
          key={step.id}
          label={t("late.emptyAnimal", { step: said(step.text, language) })}
        >
          <NativeSelect
            id={`late-skip-${step.id}`}
            onChange={(event) =>
              onShared({
                ...shared,
                skipWith: { ...shared.skipWith, [step.id]: event.target.value },
              })
            }
            value={skipReasonOf(shared, step.id)}
          >
            <option value={NOT_IN_THE_PAPER.bn}>
              {said(NOT_IN_THE_PAPER, language)}
            </option>
            {step.skipReasons.map((reason) => (
              <option key={reason.bn} value={reason.bn}>
                {said(reason, language)}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      ))}
    </fieldset>
  );
};

/** The feed over every piece of work at once: each Feed Item's total, shared as each session was owed. */
const FeedTotals = ({
  work,
  onSpread,
}: {
  work: readonly Work[];
  onSpread: (feedItemId: string, kgs: number[]) => void;
}) => {
  const { t, language } = useLanguage();
  const [totals, setTotals] = useState<Record<string, string>>({});
  const items = new Map<string, { nameBn: string; nameEn: string | null }>();
  for (const one of work) {
    for (const line of one.feed?.lines ?? []) {
      items.set(line.feedItemId, line);
    }
  }
  if (items.size === 0) {
    return null;
  }
  return (
    <fieldset className="flex flex-col gap-3 rounded-md border p-3">
      <legend className="px-1 text-sm font-medium">{t("late.spread")}</legend>
      <p className="text-muted-foreground text-sm">{t("late.spreadHint")}</p>
      <div className="flex flex-wrap items-end gap-3">
        {[...items].map(([feedItemId, item]) => (
          <FormField
            id={`late-total-${feedItemId}`}
            key={feedItemId}
            label={t("late.total", {
              name: said({ bn: item.nameBn, en: item.nameEn }, language),
            })}
          >
            <div className="flex gap-2">
              <Input
                className="w-28"
                id={`late-total-${feedItemId}`}
                inputMode="decimal"
                min={0}
                onChange={(event) =>
                  setTotals({ ...totals, [feedItemId]: event.target.value })
                }
                step="0.1"
                type="number"
                value={totals[feedItemId] ?? ""}
              />
              <Button
                disabled={(totals[feedItemId] ?? "") === ""}
                onClick={() =>
                  onSpread(
                    feedItemId,
                    spreadTotal(
                      Number(totals[feedItemId]),
                      work.map(
                        (one) =>
                          one.feed?.lines.find(
                            (line) => line.feedItemId === feedItemId
                          )?.targetKg ?? 0
                      )
                    )
                  )
                }
                type="button"
                variant="outline"
              >
                {t("late.spreadApply")}
              </Button>
            </div>
          </FormField>
        ))}
      </div>
    </fieldset>
  );
};

/** One small box on a piece of work's line: a figure or a word, labeled for whoever cannot see the heading. */
const SmallBox = ({
  id,
  label,
  number,
  value,
  onChange,
}: {
  id: string;
  label: string;
  number: boolean;
  value: string;
  onChange: (value: string) => void;
}) => (
  <label className="flex flex-col gap-1 text-xs" htmlFor={id}>
    <span className="text-muted-foreground">{label}</span>
    <Input
      className="h-8 w-24"
      id={id}
      inputMode={number ? "decimal" : undefined}
      min={number ? 0 : undefined}
      onChange={(event) => onChange(event.target.value)}
      step={number ? "0.1" : undefined}
      type={number ? "number" : "text"}
      value={value}
    />
  </label>
);

/** The animals of one per-animal Step on a piece of work: a figure, or a tick, each. */
const AnimalsOf = ({
  work,
  step,
  typed,
  onTyped,
}: {
  work: Work;
  step: StepSaid;
  typed: Typed;
  onTyped: (typed: Typed) => void;
}) => {
  const done = new Set(
    work.done.filter((one) => one.stepId === step.id).map((one) => one.animalId)
  );
  const [slot] = step.evidence;
  const mine = typed.animals[step.id] ?? {};
  const set = (animalId: string, value: string) =>
    onTyped({
      ...typed,
      animals: { ...typed.animals, [step.id]: { ...mine, [animalId]: value } },
    });
  return (
    <div className="flex flex-wrap gap-2">
      {work.owed
        .filter((beast) => !done.has(beast.id))
        .map((beast) => {
          const id = `late-${work.id}-${step.id}-${beast.id}`;
          return slot?.type === "tick" ? (
            <label
              className="inline-flex items-center gap-1 rounded border px-2 py-1 text-xs"
              htmlFor={id}
              key={beast.id}
            >
              <Checkbox
                checked={mine[beast.id] === "true"}
                id={id}
                onCheckedChange={(checked) =>
                  set(beast.id, checked === true ? "true" : "")
                }
              />
              {beast.tagNumber}
            </label>
          ) : (
            <SmallBox
              id={id}
              key={beast.id}
              label={beast.tagNumber}
              number={slot?.type === "number"}
              onChange={(value) => set(beast.id, value)}
              value={mine[beast.id] ?? ""}
            />
          );
        })}
    </div>
  );
};

/** One piece of work's line: its day, whether it is written now, and what it says on its own. */
const WorkLine = ({
  group,
  work,
  typed,
  onTyped,
  refused,
}: {
  group: Group;
  work: Work;
  typed: Typed;
  onTyped: (typed: Typed) => void;
  refused: Refused | undefined;
}) => {
  const { t, language } = useLanguage();
  const id = `late-on-${work.id}`;
  const rows = group.steps.filter((step) => placeOf(step) === "row");
  const animals = group.steps.filter((step) => placeOf(step) === "animal");
  const whole = isWhole(group.steps, work, typed);
  return (
    <li
      className={cn(
        "flex flex-col gap-2 border-b py-3 last:border-b-0",
        !typed.on && "opacity-60",
        (refused || (typed.on && !whole)) && "bg-destructive/5"
      )}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label
          className="inline-flex min-w-56 items-center gap-2 text-sm font-medium"
          htmlFor={id}
        >
          <Checkbox
            checked={typed.on}
            disabled={work.beyondReach}
            id={id}
            onCheckedChange={(checked) =>
              onTyped({ ...typed, on: checked === true })
            }
          />
          {formatDate(new Date(work.dueAt), language, "dateTime")}
          {work.animalTag ? ` · ${work.animalTag}` : ""}
          {work.pen ? (
            <span className="text-muted-foreground font-normal">
              {` · ${work.pen.name}`}
            </span>
          ) : null}
        </label>
        {(work.feed?.lines ?? []).map((line) => (
          <SmallBox
            id={`late-${work.id}-feed-${line.feedItemId}`}
            key={line.feedItemId}
            label={`${said({ bn: line.nameBn, en: line.nameEn }, language)} (${feedUnitWord(line.unit, language)})`}
            number
            onChange={(value) =>
              onTyped({
                ...typed,
                feed: { ...typed.feed, [line.feedItemId]: value },
              })
            }
            value={typed.feed[line.feedItemId] ?? ""}
          />
        ))}
        {rows.flatMap((step) =>
          step.evidence.map((slot, index) => (
            <SmallBox
              id={`late-${work.id}-${step.id}-${index}`}
              key={`${step.id}-${index}`}
              label={said(slot.label ?? slot.unit ?? step.text, language)}
              number={slot.type === "number"}
              onChange={(value) => {
                const before = typed.row[step.id] ?? [];
                const next = step.evidence.map((_, at) =>
                  at === index ? value : (before[at] ?? "")
                );
                onTyped({ ...typed, row: { ...typed.row, [step.id]: next } });
              }}
              value={typed.row[step.id]?.[index] ?? ""}
            />
          ))
        )}
      </div>
      {animals.map((step) => (
        <AnimalsOf
          key={step.id}
          onTyped={onTyped}
          step={step}
          typed={typed}
          work={work}
        />
      ))}
      {work.beyondReach ? (
        <p className="text-muted-foreground text-xs">{t("late.beyondReach")}</p>
      ) : null}
      {refused ? (
        <p className="text-destructive text-xs">
          {t(refusalKeyOf(refused.refusal), figuresOf(refused))}
          {refused.outstanding?.length
            ? ` (${refused.outstanding.join(", ")})`
            : ""}
        </p>
      ) : null}
    </li>
  );
};

/** One procedure's open work, line by line, and what is said once for all of it. */
const GroupForm = ({
  group,
  typed,
  onTyped,
  shared,
  onShared,
  refused,
}: {
  group: Group;
  typed: Record<string, Typed>;
  onTyped: (workId: string, typed: Typed) => void;
  shared: Shared;
  onShared: (shared: Shared) => void;
  refused: ReadonlyMap<string, Refused>;
}) => {
  const typedOf = (work: Work) =>
    typed[work.id] ?? typedAtFirst(group.steps, work);
  return (
    <div className="flex flex-col gap-4">
      <ForAll onShared={onShared} shared={shared} steps={group.steps} />
      <FeedTotals
        onSpread={(feedItemId, kgs) => {
          for (const [index, work] of group.work.entries()) {
            const mine = typedOf(work);
            if (
              work.feed?.lines.some((line) => line.feedItemId === feedItemId)
            ) {
              onTyped(work.id, {
                ...mine,
                feed: { ...mine.feed, [feedItemId]: String(kgs[index] ?? 0) },
              });
            }
          }
        }}
        work={group.work}
      />
      <ul className="flex flex-col">
        {group.work.map((work) => (
          <WorkLine
            group={group}
            key={work.id}
            onTyped={(next) => onTyped(work.id, next)}
            refused={refused.get(work.id)}
            typed={typedOf(work)}
            work={work}
          />
        ))}
      </ul>
    </div>
  );
};

/** The procedures with work open in those days: which to write up, and which the paper cannot answer. */
const Groups = ({
  look,
  chosen,
  onChoose,
}: {
  look: Look;
  chosen: string | null;
  onChoose: (versionId: string) => void;
}) => {
  const { t, language } = useLanguage();
  const count = (n: number) => formatNumber(n, language);
  return (
    <div className="flex flex-col gap-2">
      {look.finished + look.missed > 0 ? (
        <p className="text-muted-foreground text-sm">
          {t("late.closedAlready", {
            finished: count(look.finished),
            missed: count(look.missed),
          })}
        </p>
      ) : null}
      {look.groups.length === 0 ? (
        <Notice title={t("late.none")} tone="info" />
      ) : null}
      <div className="flex flex-wrap gap-2">
        {look.groups.map((group) =>
          group.whyNot ? (
            <p
              className="text-muted-foreground rounded-md border px-3 py-2 text-sm"
              key={group.versionId}
            >
              {`${said(group.name, language)} — ${t(refusalKeyOf(group.whyNot))}`}
            </p>
          ) : (
            <Button
              key={group.versionId}
              onClick={() => onChoose(group.versionId)}
              type="button"
              variant={chosen === group.versionId ? "default" : "outline"}
            >
              {`${said(group.name, language)} · ${t("late.pieces", { count: count(group.work.length) })}`}
            </Button>
          )
        )}
      </div>
    </div>
  );
};

/** The sheet: which Pen and days, which procedure, and its work line by line, sent a few dozen at a time. */
const WriteUpLateSheet = ({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t, language } = useLanguage();
  const refusedSay = useRefused();
  const queryClient = useQueryClient();
  const [asked, setAsked] = useState<ReturnType<typeof lastWeek> | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [typed, setTyped] = useState<Record<string, Typed>>({});
  const [shared, setShared] = useState<Shared>({ steps: {}, skipWith: {} });
  const [refused, setRefused] = useState<Map<string, Refused>>(new Map());
  const [sending, setSending] = useState(false);
  const look = useQuery({
    ...orpc.writtenUpLate.open.queryOptions({
      input: {
        penId: asked?.penId || null,
        from: asked?.from ?? "",
        to: asked?.to ?? "",
      },
    }),
    enabled: open && asked !== null,
  });
  const group = look.data?.groups.find((one) => one.versionId === chosen);
  const typedOf = (work: Work) =>
    group ? (typed[work.id] ?? typedAtFirst(group.steps, work)) : null;
  const toSend = (group?.work ?? []).filter(
    (work) => !work.beyondReach && typedOf(work)?.on
  );
  const ready =
    group !== undefined &&
    toSend.length > 0 &&
    isSharedWhole(group.steps, shared) &&
    toSend.every((work) => {
      const mine = typedOf(work);
      return mine !== null && isWhole(group.steps, work, mine);
    });
  const send = async () => {
    if (!group) {
      return;
    }
    setSending(true);
    const notWritten = new Map<string, Refused>();
    let written = 0;
    try {
      for (let start = 0; start < toSend.length; start += AT_ONCE) {
        const part = toSend.slice(start, start + AT_ONCE);
        // oxlint-disable-next-line no-await-in-loop -- one handful after another, so a month is never one long wait
        const result = await orpc.writtenUpLate.write.call({
          work: part.map((work) => ({
            instanceId: work.id,
            answers: answersOf(
              group.steps,
              work,
              typedOf(work) ?? typedAtFirst(group.steps, work),
              shared
            ),
          })),
        });
        written += result.written.length;
        for (const one of result.refused) {
          notWritten.set(one.instanceId, one);
        }
      }
    } catch (error) {
      refusedSay(error);
    }
    setSending(false);
    setRefused(notWritten);
    await queryClient.invalidateQueries();
    if (written > 0) {
      toast.success(
        t("late.written", { count: formatNumber(written, language) })
      );
    }
    if (notWritten.size === 0 && written > 0) {
      setTyped({});
      setChosen(null);
    }
  };
  return (
    <FormSheet
      description={t("late.hint")}
      full
      onOpenChange={onOpenChange}
      onSubmit={send}
      open={open}
      pending={sending}
      ready={ready}
      submitLabel={t("late.send", {
        count: formatNumber(toSend.length, language),
      })}
      title={t("late.title")}
    >
      <WhichDays
        asked={asked ?? lastWeek()}
        onAsk={(next) => {
          setAsked(next);
          setChosen(null);
          setTyped({});
          setRefused(new Map());
        }}
      />
      {asked ? (
        <Loaded query={look}>
          {look.data ? (
            <Groups
              chosen={chosen}
              look={look.data}
              onChoose={(versionId) => {
                setChosen(versionId);
                setTyped({});
                setShared({ steps: {}, skipWith: {} });
                setRefused(new Map());
              }}
            />
          ) : null}
        </Loaded>
      ) : null}
      {group ? (
        <GroupForm
          group={group}
          onShared={setShared}
          onTyped={(workId, next) =>
            setTyped((before) => ({ ...before, [workId]: next }))
          }
          refused={refused}
          shared={shared}
          typed={typed}
        />
      ) : null}
    </FormSheet>
  );
};

/**
 * Work written up late (the Owner, 2026-12-06): a Pen's feeds for a week, a month's milkings, a Campaign's doses, from
 * the paper in one sitting. The Owner's and the Manager's, beside the late work it clears.
 */
export const WriteUpLate = () => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} type="button" variant="outline">
        <NotebookPen aria-hidden data-icon="inline-start" />
        {t("late.writeUp")}
      </Button>
      <WriteUpLateSheet onOpenChange={setOpen} open={open} />
    </>
  );
};
