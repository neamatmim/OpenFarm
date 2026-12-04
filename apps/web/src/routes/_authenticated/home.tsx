import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  CircleCheck,
  ClipboardCheck,
  Inbox,
  Milk,
  Plus,
  Warehouse,
} from "lucide-react";
import { useEffect, useState } from "react";

import { DataFreshness } from "@/components/data-freshness";
import { FeedPurchaseAttention } from "@/components/feed/feed-purchase-attention";
import { SupplierAttention } from "@/components/feed/supplier-attention";
import { AdultDeathsSection } from "@/components/home/adult-deaths";
import { AttendanceToday } from "@/components/home/attendance-today";
import { CalfLossesSection } from "@/components/home/calf-losses";
import { CoveringToday } from "@/components/home/covering-today";
import { HerdHealthSection } from "@/components/home/herd-health";
import { ManagerQueue, queueWaiting } from "@/components/home/manager-queue";
import { PenProgress } from "@/components/home/pen-progress";
import type { QueueKind } from "@/components/home/queue-kinds";
import { QUEUE_KINDS } from "@/components/home/queue-kinds";
import { SetupLeft } from "@/components/home/setup-left";
import { VenturesAtWork } from "@/components/home/ventures-at-work";
import { PriceToFollowAttention } from "@/components/milk/buyer-statements";
import { EnterMoneySheet } from "@/components/money-entry";
import {
  EmptyState,
  Notice,
  Page,
  PageHeader,
  ProgressBar,
  RecordList,
  Section,
} from "@/components/page";
import type { Figure } from "@/components/page-kit";
import { SummaryFigures } from "@/components/page-kit";
import { useLanguage, useT } from "@/i18n/language-provider";
import { onlyFor } from "@/lib/guard";
import { TAB_SWITCH } from "@/lib/path-tabs";
import { refreshTheScreen } from "@/lib/refresh";
import { orpc } from "@/utils/orpc";

/**
 * The screen the Manager runs the day from: the day's four figures, what needs them — a queue to each kind of thing,
 * loudest first — and beside it how the day is going pen by pen.
 *
 * Every number is a link. A count with no way to reach what it counts is a number people
 * stop believing, and a home screen full of those is a home screen nobody opens.
 */
const ManagerHome = () => {
  const t = useT();
  const { language } = useLanguage();
  const navigate = Route.useNavigate();
  const { queue: queueTab } = Route.useSearch();
  const queryClient = useQueryClient();
  const ensureDue = useMutation(orpc.work.ensureDue.mutationOptions({}));
  const sweep = useMutation(orpc.alerts.sweep.mutationOptions({}));
  const digest = useMutation(orpc.alerts.digest.mutationOptions({}));
  const home = useQuery(orpc.home.get.queryOptions());
  const me = useQuery(orpc.people.me.queryOptions());
  // Answering a Repeat Breeder is the Manager's, the Vet's or the Owner's.
  const mayAnswer =
    me.data?.roles.some(
      (role) => role === "owner" || role === "manager" || role === "vet"
    ) ?? false;
  // The Owner opens every step of setting the farm up; the Manager the steps that are theirs too.
  const isOwner = me.data?.roles.includes("owner") ?? false;
  // Money paid out in the day — the bamboo, the lorry, a repair — is entered from where the Manager starts the day,
  // not three taps deep on the money page.
  const [entering, setEntering] = useState(false);

  // The Manager often opens this before anybody has opened Today, and the day's work is
  // raised by whoever opens the app first. Without this the screen would say the farm had
  // nothing to do at six in the morning, which is the one hour it is certainly wrong.
  const raise = ensureDue.mutateAsync;
  const tell = sweep.mutateAsync;
  const carry = digest.mutateAsync;
  useEffect(() => {
    const run = async () => {
      try {
        await raise();
        await tell();
        await carry();
        // Once, when the last has gone: these three are the saves that do not refresh on their own.
        refreshTheScreen(queryClient);
      } catch {
        // No signal: the screen shows what this phone last knew.
      }
    };
    void run();
  }, [raise, tell, carry, queryClient]);
  const sheds = useQuery(orpc.sheds.list.queryOptions());
  const penNames = new Map(
    (sheds.data ?? []).flatMap((shed) =>
      shed.pens.map((pen) => [pen.id, `${shed.name} / ${pen.name}`] as const)
    )
  );

  // Cached first, error second. A phone with no signal has the farm as it last knew it,
  // and a screen that throws that away to show the word "error" has taken away the only
  // thing it had — the page keeps the time of its last answer beside its title.
  if (!home.data) {
    return (
      <Page>
        <PageHeader title={t("nav.theDay")} />
        {home.isError ? (
          <Notice title={t("common.loadFailed")} tone="danger" />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((n) => (
              <Skeleton className="h-32 rounded-xl" key={n} />
            ))}
          </div>
        )}
      </Page>
    );
  }
  const { queue, pens, tiles } = home.data;
  // Every kind counted, the month's costs not entered yet among them: left out, a day with only the rent to enter
  // read as all clear and hid it.
  const waiting = queueWaiting(queue);
  const count = (n: number) => formatNumber(n, language);
  const donePercent =
    tiles.workRaised === 0
      ? 0
      : Math.round((tiles.workDone / tiles.workRaised) * 100);
  const workDone = (
    <Link className={FIGURE_LINK} search={{}} to="/work">
      {t("home.progress", {
        done: count(tiles.workDone),
        raised: count(tiles.workRaised),
      })}
    </Link>
  );
  const figures: Figure[] = [
    {
      label: t("home.workDone"),
      value: workDone,
      hint: <ProgressBar label={t("home.workDone")} value={donePercent} />,
      icon: ClipboardCheck,
    },
    {
      label: t("home.queue"),
      value: count(waiting),
      hint: waiting === 0 ? t("home.allClear") : t("home.waitingHint"),
      icon: Inbox,
      tone: waiting === 0 ? "success" : "warning",
    },
    {
      label: t("home.cowsHeld"),
      value: (
        // The cows it counts — her milk held — not the whole herd.
        <Link className={FIGURE_LINK} search={{ held: "milk" }} to="/animals">
          {count(tiles.underWithdrawal)}
        </Link>
      ),
      hint: t("home.withdrawal"),
      icon: Milk,
      tone: tiles.underWithdrawal > 0 ? "warning" : "neutral",
    },
    {
      label: t("home.pensWorking"),
      value: count(pens.length),
      hint: t("home.pens"),
      icon: Warehouse,
    },
  ];

  return (
    <Page>
      {/* No button to today's work here: it is in the sidebar, and the work-done figure below is a link to it. */}
      <PageHeader
        actions={
          <Button onClick={() => setEntering(true)} type="button">
            <Plus aria-hidden data-icon="inline-start" />
            {t("byHand.title")}
          </Button>
        }
        description={t("home.subtitle")}
        eyebrow={formatDate(new Date(), language, "date")}
        freshness={<DataFreshness reads={[home, sheds]} />}
        title={t("nav.theDay")}
      />
      <EnterMoneySheet onOpenChange={setEntering} open={entering} />

      <SetupLeft reader={isOwner ? "owner" : "manager"} />
      <SummaryFigures figures={figures} />
      <AttendanceToday />
      <CoveringToday />
      <FeedPurchaseAttention />
      <SupplierAttention />
      <PriceToFollowAttention />

      {/* One column that shrinks to the phone: a grid's own column grows to its widest unbroken line, and a Tag Number
          beside a long date pushed both cards off the screen. On a wide screen what waits and the Ventures share the
          wide column and the pens stand beside them; on a phone the pens' day comes before the year's figures, which
          nobody opens the page for in the morning. */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3 lg:grid-rows-[auto_1fr]">
        <Section
          className="min-w-0 lg:col-span-2"
          description={waiting === 0 ? undefined : t("home.queueHint")}
          id="queue"
          title={t("home.queue")}
        >
          {waiting === 0 ? (
            <EmptyState
              bare
              description={t("home.allClearHint")}
              icon={CircleCheck}
              title={t("home.allClear")}
            />
          ) : (
            <ManagerQueue
              chosen={queueTab}
              mayAnswer={mayAnswer}
              onChoose={(kind) =>
                navigate({ ...TAB_SWITCH, search: { queue: kind } })
              }
              queue={queue}
            />
          )}
        </Section>
        <Section
          className="min-w-0 lg:sticky lg:top-20 lg:col-start-3 lg:row-span-2 lg:row-start-1"
          description={t("home.pensHint")}
          id="pens"
          title={t("home.pens")}
        >
          {pens.length === 0 ? (
            <EmptyState bare icon={Warehouse} title={t("home.nothingRaised")} />
          ) : (
            <RecordList>
              {pens.map((pen) => (
                <PenProgress
                  key={pen.penId}
                  name={penNames.get(pen.penId) ?? pen.penId}
                  pen={pen}
                />
              ))}
            </RecordList>
          )}
        </Section>
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <VenturesAtWork />
          <CalfLossesSection />
          <AdultDeathsSection />
          <HerdHealthSection />
        </div>
      </div>
    </Page>
  );
};

/** A figure that is a way to the list it counts. */
const FIGURE_LINK =
  "focus-visible:ring-ring rounded-md underline-offset-4 outline-none hover:underline focus-visible:ring-2";

export const Route = createFileRoute("/_authenticated/home")({
  beforeLoad: onlyFor("runsTheFarm"),
  component: ManagerHome,
  // Which kind the Manager was reading, so coming back to the page opens on it.
  validateSearch: (search: Record<string, unknown>): { queue?: QueueKind } =>
    QUEUE_KINDS.includes(search.queue as QueueKind)
      ? { queue: search.queue as QueueKind }
      : {},
});
