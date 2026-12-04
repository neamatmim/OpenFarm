import type { StandardKind } from "@OpenFarm/domain";
import {
  STANDARD_DRUGS,
  STANDARD_FARM_PRODUCTS,
  STANDARD_FEED_ITEMS,
  STANDARD_KINDS,
  STANDARD_MORE_FEED_KEYS,
  STANDARD_MORE_FEEDS,
  STANDARD_NOTIFIABLE_DISEASES,
  STANDARD_RATIONS,
} from "@OpenFarm/domain";
import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Checkbox } from "@OpenFarm/ui/components/checkbox";
import { Input } from "@OpenFarm/ui/components/input";
import { Label } from "@OpenFarm/ui/components/label";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { Spinner } from "@OpenFarm/ui/components/spinner";
import { cn } from "@OpenFarm/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { BookOpen, ChevronRight, CircleCheck } from "lucide-react";
import { useState } from "react";

import { SignedInDoor } from "@/components/auth-screen";
import { FLOW_CARD, FlowHead, Loaded, Notice } from "@/components/page";
import { PickList, useTicks } from "@/components/standard-picks";
import { useLanguage, useT } from "@/i18n/language-provider";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

/** One standard list to start with or not, with what it would bring. */
const StandardChoice = ({
  kind,
  checked,
  disabled,
  onToggle,
}: {
  kind: StandardKind;
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
}) => {
  const { t, language } = useLanguage();
  const count = (n: number) => formatNumber(n, language);
  const hint = {
    feed: t("setup.standard.feedHint", {
      count: count(Object.keys(STANDARD_FEED_ITEMS).length),
    }),
    rations: t("setup.standard.rationsHint", {
      count: count(Object.keys(STANDARD_RATIONS).length),
    }),
    health: t("setup.standard.healthHint", {
      drugs: count(Object.keys(STANDARD_DRUGS).length),
      diseases: count(STANDARD_NOTIFIABLE_DISEASES.length),
    }),
    products: t("setup.standard.productsHint", {
      names: Object.values(STANDARD_FARM_PRODUCTS)
        .map((one) => one[language])
        .join(", "),
    }),
  }[kind];
  return (
    <Label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 font-normal">
      <Checkbox
        checked={checked}
        className="mt-0.5"
        disabled={disabled}
        onCheckedChange={onToggle}
      />
      <span className="flex flex-col gap-0.5">
        <span className="font-medium">{t(`setup.standard.${kind}`)}</span>
        <span className="text-muted-foreground text-sm">{hint}</span>
      </span>
    </Label>
  );
};

/** The standard Rations are held as a Ration saved by hand is, and all of them are asked for at once: which feed stood
 *  in the way, and what the Owner can do about it. */
const RATIONS_REFUSED = {
  feed_retired: "setup.standard.feedRetired",
  bundles_by_the_head: "setup.standard.bundlesByTheHead",
} as const;

/**
 * The Owner's second step: the farm starts with the standard lists, or empty. Offered again whenever the Owner comes
 * back here — asking twice adds nothing, so there is nothing to guard.
 */
const StandardStep = () => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const { ticked: more, toggle: toggleMore } = useTicks([]);
  const [kinds, setKinds] = useState<StandardKind[]>([...STANDARD_KINDS]);
  const [noneChosen, setNoneChosen] = useState(false);
  const refused = useRefused(RATIONS_REFUSED);
  const goOn = () => navigate({ to: "/" });
  const start = useMutation(
    orpc.farm.startWithStandard.mutationOptions({
      onSuccess: async () => {
        toast.success(t("setup.standard.done"));
        await goOn();
      },
      onError: refused,
    })
  );
  const toggle = (kind: StandardKind) =>
    setKinds((now) =>
      now.includes(kind) ? now.filter((one) => one !== kind) : [...now, kind]
    );

  return (
    <SignedInDoor>
      <form
        className={FLOW_CARD}
        onSubmit={(event) => {
          event.preventDefault();
          // Always pressable: nothing chosen is said, and skipping is the button beside it.
          const moreFeeds = STANDARD_MORE_FEED_KEYS.filter((key) =>
            more.includes(key)
          );
          if (kinds.length + moreFeeds.length === 0) {
            setNoneChosen(true);
            return;
          }
          setNoneChosen(false);
          start.mutate({ kinds, moreFeeds });
        }}
      >
        <FlowHead
          above={
            <p className="text-success text-sm font-medium">
              {t("setup.done")}
            </p>
          }
          hint={t("setup.standard.intro")}
          title={t("setup.standard.title")}
        />
        {noneChosen ? (
          <Notice title={t("setup.standard.chooseOne")} tone="danger" />
        ) : null}
        <div className="flex flex-col gap-2">
          {STANDARD_KINDS.map((kind) => (
            <StandardChoice
              checked={kinds.includes(kind)}
              disabled={start.isPending}
              key={kind}
              kind={kind}
              onToggle={() => toggle(kind)}
            />
          ))}
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="font-medium">{t("setup.standard.more")}</legend>
          <p className="text-muted-foreground text-sm">
            {t("setup.standard.moreHint")}
          </p>
          <PickList
            disabled={start.isPending}
            onToggle={toggleMore}
            picks={STANDARD_MORE_FEED_KEYS.map((key) => ({
              key,
              name: STANDARD_MORE_FEEDS[key][language],
              usual: false,
            }))}
            ticked={more}
          />
        </fieldset>
        <p className="text-muted-foreground flex items-start gap-2 text-sm">
          <BookOpen aria-hidden className="mt-0.5 size-4 shrink-0" />
          {t("setup.standard.playbook")}
        </p>
        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <Button
            className="h-12 text-base sm:flex-1 md:h-9 md:text-sm"
            disabled={start.isPending}
            type="submit"
          >
            {start.isPending ? <Spinner /> : null}
            {t("setup.standard.start")}
          </Button>
          <Button
            className="h-12 text-base sm:flex-1 md:h-9 md:text-sm"
            disabled={start.isPending}
            onClick={goOn}
            type="button"
            variant="outline"
          >
            {t("setup.standard.skip")}
          </Button>
        </div>
      </form>
    </SignedInDoor>
  );
};

/** First run: the signed-in person names the Farm and becomes its Owner, then chooses what it starts with. */
const SetupPage = () => {
  const t = useT();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const current = useQuery(orpc.farm.current.queryOptions());
  const me = useQuery(orpc.people.me.queryOptions());
  const isOwner = me.data?.roles.includes("owner") ?? false;
  const refused = useRefused();
  const bootstrap = useMutation(
    orpc.farm.bootstrap.mutationOptions({
      onSuccess: () => {
        toast.success(t("setup.done"));
        // Who they are was last asked before the farm existed, and the screens behind sign-in read that answer
        // before asking again: left in place, it sends the new Owner straight back here. Forget it, so this
        // page asks afresh, finds the farm and the Owner's Role, and offers the standard lists.
        queryClient.removeQueries({ queryKey: orpc.people.me.queryKey() });
      },
      onError: refused,
    })
  );

  // Whose the farm is, asked again once it exists: until the answer is in, neither step is right.
  if (current.data && !me.data) {
    // The step's card held in its place, as every page holds its own — or, if who they are could not be asked, why.
    return (
      <SignedInDoor>
        <Loaded
          query={me}
          skeleton={<Skeleton aria-hidden className="h-96 rounded-xl" />}
        >
          {null}
        </Loaded>
      </SignedInDoor>
    );
  }

  if (current.data && isOwner) {
    return <StandardStep />;
  }

  if (current.data) {
    return (
      <SignedInDoor>
        <div className={cn(FLOW_CARD, "items-center text-center")}>
          <span className="bg-success-surface text-success grid size-14 place-items-center rounded-xl">
            <CircleCheck aria-hidden className="size-7" />
          </span>
          <p className="text-lg font-semibold">{t("setup.done")}</p>
          <Button
            className="h-12 w-full text-base md:h-9 md:text-sm"
            onClick={() => navigate({ to: "/" })}
          >
            {t("setup.goOn")}
            <ChevronRight data-icon="inline-end" />
          </Button>
        </div>
      </SignedInDoor>
    );
  }

  return (
    <SignedInDoor>
      <form
        className={FLOW_CARD}
        onSubmit={(event) => {
          event.preventDefault();
          bootstrap.mutate({ name });
        }}
      >
        <FlowHead hint={t("setup.intro")} title={t("setup.title")} />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="farm-name">{t("setup.farmName")}</Label>
          <Input
            autoComplete="organization"
            id="farm-name"
            onChange={(e) => setName(e.target.value)}
            required
            value={name}
          />
        </div>
        <Button
          className="h-12 text-base md:h-9 md:text-sm"
          disabled={bootstrap.isPending}
          type="submit"
        >
          {bootstrap.isPending ? <Spinner /> : null}
          {t("setup.create")}
        </Button>
      </form>
    </SignedInDoor>
  );
};

export const Route = createFileRoute("/_authenticated/setup")({
  component: SetupPage,
});
