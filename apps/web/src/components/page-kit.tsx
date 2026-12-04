import { formatNumber } from "@OpenFarm/i18n";
import { Button, buttonVariants } from "@OpenFarm/ui/components/button";
import {
  AlertDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@OpenFarm/ui/components/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@OpenFarm/ui/components/dropdown-menu";
import { Input } from "@OpenFarm/ui/components/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@OpenFarm/ui/components/sheet";
import { Spinner } from "@OpenFarm/ui/components/spinner";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@OpenFarm/ui/components/tabs";
import { cn } from "@OpenFarm/ui/lib/utils";
import { Link, useBlocker } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  Camera,
  ChevronDown,
  EllipsisVertical,
  ChevronRight,
} from "lucide-react";
import type {
  ComponentProps,
  FormEvent,
  HTMLAttributes,
  ReactNode,
} from "react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import type { Tone } from "@/components/page";
import { Notice, SECTION_TITLE, StatTile } from "@/components/page";
import { useLanguage } from "@/i18n/language-provider";
import type { RefusalWay } from "@/lib/open-form";
import { holdOpenForm } from "@/lib/open-form";

/**
 * The pieces every working page is built from, so a Manager who has learned one page has learned them all: the figures a
 * page is judged by, tabs by what somebody came to do, a bar of filters over a list, a menu at the end of a row, and the
 * sheet or dialog a form is written in.
 */

const TONE_TEXT: Record<Tone, string> = {
  neutral: "",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  info: "text-info",
};

export interface Figure {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  /** Keep this figure's line under it on a phone too, where the rest drop theirs: a line the figure cannot be read
   *  without, such as an account it counts nothing for. */
  hintOnPhone?: boolean;
  icon?: LucideIcon;
  tone?: Tone;
  /** The figure the page is read by, set larger than the rest — at most one. */
  lead?: boolean;
  /** What pressing it does — show the list below as it counts it — and whether the list is showing that now. */
  onSelect?: () => void;
  selected?: boolean;
}

/** How loud a figure's value is: a term among many, an ordinary figure, a range set above the facts about it, the
 *  figures beside the one that matters most, and the counts a home panel is read by — large on a phone, larger where
 *  there is room. */
const FIGURE_SIZE = {
  sm: "text-sm font-medium",
  md: "font-medium",
  lg: "text-lg font-semibold",
  xl: "text-xl font-semibold",
  panel: "text-lg font-semibold sm:text-xl",
} as const;

/**
 * One figure under its name, inside a `<dl>`: a small label, the value, and a line under it saying what it means. One
 * shape for every figure a page states, so a label reads the same everywhere and only how loud the value is changes.
 */
export const FigureTerm = ({
  label,
  children,
  hint,
  tone = "neutral",
  size = "md",
  className,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  tone?: Tone;
  size?: keyof typeof FIGURE_SIZE;
  /** Where it sits in the grid around it — a sentence of a term may want the whole row. */
  className?: string;
}) => (
  <div className={cn("flex min-w-0 flex-col gap-0.5", className)}>
    <dt className="text-muted-foreground text-xs" data-slot="figure-label">
      {label}
    </dt>
    <dd
      className={cn(
        FIGURE_SIZE[size],
        "break-words tabular-nums",
        TONE_TEXT[tone]
      )}
    >
      {children}
    </dd>
    {hint ? <dd className="text-muted-foreground text-xs">{hint}</dd> : null}
  </div>
);

/** A page's few figures: tiles where there is room, and one small card on a phone so its first screen still reaches the
 *  work below. */
export const SummaryFigures = ({
  figures,
  hintsOnPhone = false,
}: {
  figures: Figure[];
  /** Keep each figure's line under it on a phone too, for a reader who has no work below and needs the figure's
   *  meaning more than the room: the Investor, for whom "not paid yet" is the point of the figure. Labels wrap either
   *  way. */
  hintsOnPhone?: boolean;
}) => (
  <>
    <dl className="surface grid grid-cols-2 gap-x-4 gap-y-3 p-4 md:hidden">
      {figures.map(({ onSelect, ...figure }) => (
        <div
          className={cn(
            "relative flex min-w-0 flex-col gap-0.5",
            figure.lead && "col-span-2",
            figure.selected && "ring-primary -m-1.5 rounded-md p-1.5 ring-2"
          )}
          key={figure.label}
        >
          {/* A figure that shows the list below as it counts it: the whole of it pressable, named by its label. */}
          {onSelect ? (
            <button
              aria-label={figure.label}
              aria-pressed={figure.selected ?? false}
              className="absolute inset-0 z-10 rounded-md"
              onClick={onSelect}
              type="button"
            />
          ) : null}
          {/* Wrapped, never cut: a Bangla label of three words may not fit half a 360px phone, and "দুধ আটকে…" said
              nothing of which hold it counted. */}
          <dt
            className="text-muted-foreground text-xs break-words"
            data-slot="figure-label"
          >
            {figure.label}
          </dt>
          <dd
            className={cn(
              "font-semibold tabular-nums",
              figure.lead ? "text-2xl" : "text-lg",
              TONE_TEXT[figure.tone ?? "neutral"]
            )}
          >
            {figure.value}
          </dd>
          {(hintsOnPhone || figure.hintOnPhone) && figure.hint ? (
            <dd className="text-muted-foreground text-xs">{figure.hint}</dd>
          ) : null}
        </div>
      ))}
    </dl>
    <div
      className={cn(
        "hidden grid-cols-2 gap-4 md:grid",
        figures.length >= 4 && "xl:grid-cols-4",
        figures.length === 3 && "xl:grid-cols-3"
      )}
    >
      {figures.map(({ onSelect, ...figure }) => (
        <StatTile
          hint={figure.hint}
          icon={figure.icon}
          key={figure.label}
          label={figure.label}
          lead={figure.lead}
          onSelect={onSelect}
          selected={figure.selected}
          tone={figure.tone}
          value={figure.value}
        />
      ))}
    </div>
  </>
);

/** How long a tab's place is held while its content loads in, unless the reader scrolls first. */
const SETTLE_MS = 3000;

/** What the reader does to scroll for themselves, which ends any place being held for them. */
const READER_SCROLLS = ["wheel", "touchstart", "keydown"] as const;

/** How tall what is pinned over the page is: the page's scroll padding is kept to it (globals.css). */
const pinnedTop = () =>
  // A computed length reads "56px", which Number() makes NaN.
  // oxlint-disable-next-line unicorn/prefer-number-coercion
  Number.parseFloat(
    getComputedStyle(document.documentElement).scrollPaddingTop
  );

/**
 * Scrolls the window to `top`, and again as the page grows — a tab's content may still be loading, too short to
 * scroll that far — until it is reached, the reader scrolls for themselves, or a moment has passed. Gives back what
 * stops it early.
 */
const scrollOnceTall = (top: number) => {
  window.scrollTo({ top });
  const reached = () => window.scrollY >= Math.floor(top) - 1;
  if (reached()) {
    return;
  }
  const holding = new AbortController();
  const stop = () => holding.abort();
  const grows = new ResizeObserver(() => {
    window.scrollTo({ top });
    if (reached()) {
      stop();
    }
  });
  const timer = window.setTimeout(stop, SETTLE_MS);
  holding.signal.addEventListener("abort", () => {
    grows.disconnect();
    window.clearTimeout(timer);
  });
  grows.observe(document.body);
  for (const kind of READER_SCROLLS) {
    window.addEventListener(kind, stop, {
      passive: true,
      signal: holding.signal,
    });
  }
  return stop;
};

export interface PageTab<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
  /** A number that wants attention on the tab itself — work waiting, stock running low. Nothing is shown for none. */
  count?: number;
  /** Red where what the count counts has already gone wrong — work gone late; amber otherwise. */
  countTone?: "danger";
  content: ReactNode;
}

/**
 * A page's tabs, by what somebody came to do. The page keeps the chosen tab in its address (`validateSearch`), so it
 * comes back as it was left, and switches with `TAB_SWITCH` so the router leaves the scroll to this. On a phone the
 * row of tabs scrolls sideways under the page.
 *
 * A tab gone back to comes back where it was scrolled to while the page has been open. One not yet read opens where
 * the reader is, unless they had scrolled past the row of tabs: then at its start, the row just under the top bar.
 */
export const PageTabs = <T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: PageTab<T>[];
  value: T;
  onChange: (value: T) => void;
}) => {
  const { language } = useLanguage();
  const strip = useRef<HTMLDivElement>(null);
  const scrolledTo = useRef(new Map<T, number>());
  const shown = useRef(value);
  // Before the new tab is painted, so it never shows at the old one's place first.
  useLayoutEffect(() => {
    const left = shown.current;
    if (left === value) {
      return;
    }
    shown.current = value;
    const saved = scrolledTo.current.get(value);
    const row = strip.current;
    if (saved === undefined && !row) {
      return;
    }
    const was = scrolledTo.current.get(left) ?? window.scrollY;
    return scrollOnceTall(
      saved ??
        Math.min(
          was,
          window.scrollY + (row?.getBoundingClientRect().top ?? 0) - pinnedTop()
        )
    );
  }, [value]);
  // Whether more tabs lie past the row's right edge on a phone: the edge fades while they do, the only cue that the
  // row scrolls sideways at all — "টাকা ও কাগজপত্র" sat out of sight on the animal page.
  const [moreToTheRight, setMoreToTheRight] = useState(false);
  const askWhatIsHidden = useCallback(() => {
    const row = strip.current;
    setMoreToTheRight(
      row !== null && row.scrollLeft + row.clientWidth < row.scrollWidth - 1
    );
  }, []);
  useEffect(() => {
    askWhatIsHidden();
    window.addEventListener("resize", askWhatIsHidden);
    return () => window.removeEventListener("resize", askWhatIsHidden);
  }, [askWhatIsHidden]);
  // A page opened on a tab far along the row — from its address — brings that tab into sight on a phone, sideways
  // only, so the page itself does not jump.
  useEffect(() => {
    const row = strip.current;
    const active = row?.querySelector<HTMLElement>(
      `[data-tab="${CSS.escape(value)}"]`
    );
    if (!(row && active)) {
      return;
    }
    const left = active.offsetLeft - row.offsetLeft;
    const right = left + active.offsetWidth;
    if (left < row.scrollLeft || right > row.scrollLeft + row.clientWidth) {
      row.scrollLeft = Math.max(0, left - 16);
    }
  }, [value]);
  return (
    <Tabs
      className="gap-4"
      onValueChange={(next) => {
        scrolledTo.current.set(value, window.scrollY);
        onChange(next as T);
      }}
      value={value}
    >
      <div
        className={cn(
          "-mx-4 overflow-x-auto border-b px-4 md:mx-0 md:px-0",
          moreToTheRight &&
            "[mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)]"
        )}
        onScroll={askWhatIsHidden}
        ref={strip}
      >
        {/* As specific as the kit's own height, or its 32px wins and the tabs are 25px under a thumb: on a phone each tab is
            44px itself, the row as tall as they are. */}
        <TabsList
          className="gap-4 group-data-horizontal/tabs:h-auto md:group-data-horizontal/tabs:h-9"
          variant="line"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <TabsTrigger
                className="h-11 flex-none px-1 md:h-[calc(100%-1px)]"
                data-tab={tab.value}
                key={tab.value}
                value={tab.value}
              >
                {Icon ? <Icon aria-hidden /> : null}
                {tab.label}
                {tab.count ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-xs font-semibold tabular-nums",
                      tab.countTone === "danger"
                        ? "bg-danger/15 text-danger"
                        : "bg-warning/15 text-warning"
                    )}
                  >
                    {formatNumber(tab.count, language)}
                  </span>
                ) : null}
              </TabsTrigger>
            );
          })}
        </TabsList>
      </div>
      {tabs.map((tab) => (
        <TabsContent key={tab.value} value={tab.value}>
          {tab.content}
        </TabsContent>
      ))}
    </Tabs>
  );
};

/** A group of a page's tabs: one tab on the top row, standing for the tabs under it. */
export interface TabGroup<G extends string, T extends string> {
  value: G;
  label: string;
  icon?: LucideIcon;
  tabs: PageTab<T>[];
}

/** The tabs of one group, as a small row of their own under the page's tabs, and the one chosen beneath it. */
const TabsOfAGroup = <T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: PageTab<T>[];
  value: T;
  onChange: (value: T) => void;
}) => {
  const { language } = useLanguage();
  const [only] = tabs;
  if (tabs.length === 1 && only) {
    return only.content;
  }
  return (
    <Tabs
      className="gap-4"
      onValueChange={(next) => onChange(next as T)}
      value={value}
    >
      <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <TabsList className="group-data-horizontal/tabs:h-auto">
          {tabs.map((tab) => (
            <TabsTrigger
              className="h-9 flex-none px-3 md:h-7"
              key={tab.value}
              value={tab.value}
            >
              {tab.label}
              {tab.count ? (
                <span className="bg-warning/15 text-warning rounded-full px-1.5 text-xs font-semibold tabular-nums">
                  {formatNumber(tab.count, language)}
                </span>
              ) : null}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {tabs.map((tab) => (
        <TabsContent key={tab.value} value={tab.value}>
          {tab.content}
        </TabsContent>
      ))}
    </Tabs>
  );
};

/**
 * A page with more tabs than a row holds, put in a few groups by what somebody came to do (the Owner, 2026-12-02):
 * the groups on the page's own row, the tabs of the chosen one in a small row under it. Every tab keeps its own
 * address — the page still says which tab it is on, and a group opens on its first. A group's count is its tabs'.
 */
export const GroupedTabs = <G extends string, T extends string>({
  groups,
  value,
  onChange,
}: {
  groups: TabGroup<G, T>[];
  /** The tab the page is on; its group is the one shown. */
  value: T;
  onChange: (value: T) => void;
}) => {
  const shown = groups.filter((group) => group.tabs.length > 0);
  const current =
    shown.find((group) => group.tabs.some((tab) => tab.value === value)) ??
    shown[0];
  if (!current) {
    return null;
  }
  return (
    <PageTabs
      onChange={(next) => {
        const first = shown.find((group) => group.value === next)?.tabs[0];
        if (first) {
          onChange(first.value);
        }
      }}
      tabs={shown.map((group) => ({
        value: group.value,
        label: group.label,
        icon: group.icon,
        count: group.tabs.reduce((sum, tab) => sum + (tab.count ?? 0), 0),
        content: (
          <TabsOfAGroup
            onChange={onChange}
            tabs={group.tabs}
            value={group === current ? value : (group.tabs[0]?.value ?? value)}
          />
        ),
      }))}
      value={current.value}
    />
  );
};

/**
 * A page's views as a menu down its side, the way an account or settings page is laid out: the menu on the left and
 * the chosen view beside it on a desk, the menu stacked above the view on a phone. The same tabs `PageTabs` takes, so
 * a page can move between the two; arrow keys move up and down the menu. The page keeps the chosen view in its
 * address, as with `PageTabs`.
 */
export const SideTabs = <T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: PageTab<T>[];
  value: T;
  onChange: (value: T) => void;
  /** What the menu is, for a screen reader. */
  label: string;
}) => (
  <Tabs
    className="flex-col gap-6 lg:flex-row lg:items-start"
    onValueChange={(next) => onChange(next as T)}
    orientation="vertical"
    value={value}
  >
    <TabsList
      aria-label={label}
      className="w-full shrink-0 items-stretch gap-0.5 bg-transparent p-0 lg:sticky lg:top-20 lg:w-56"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        return (
          <TabsTrigger
            className="data-active:bg-muted dark:data-active:bg-muted h-10 flex-none justify-start gap-2.5 px-3 after:hidden data-active:font-semibold dark:data-active:border-transparent"
            key={tab.value}
            value={tab.value}
          >
            {Icon ? <Icon aria-hidden /> : null}
            {tab.label}
          </TabsTrigger>
        );
      })}
    </TabsList>
    {tabs.map((tab) => (
      <TabsContent className="min-w-0" key={tab.value} value={tab.value}>
        {tab.content}
      </TabsContent>
    ))}
  </Tabs>
);

/** The farm's dropdown: the phone's own picker, drawn as the input beside it is (the kit's NativeSelect, shadcn's).
 *  Label it — with a `Label`, or `aria-label` in a filter bar. */
export { NativeSelect } from "@OpenFarm/ui/components/native-select";

/** The filters over a list, in a row above it where there is room and stacked on a phone. */
export const FilterBar = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <div
    className={cn(
      "flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center",
      className
    )}
  >
    {children}
  </div>
);

/**
 * Carbon's batch bar: over a list while rows of it are ticked, how many are ticked, a way to let them all go, and what
 * to do with them (`children`). One bar on every list that ticks rows, so it is found in the same place on each.
 */
export const BatchBar = ({
  said,
  onClear,
  busy = false,
  children,
}: {
  /** How many are ticked, in words: read out as it changes. */
  said: ReactNode;
  onClear: () => void;
  /** While what was asked of them is being done, letting them go waits. */
  busy?: boolean;
  children: ReactNode;
}) => {
  const { t } = useLanguage();
  return (
    <div className="bg-accent text-accent-foreground flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-2">
      <span aria-live="polite" className="text-sm font-medium">
        {said}
      </span>
      <div className="flex items-center gap-2">
        <Button disabled={busy} onClick={onClear} type="button" variant="ghost">
          {t("common.clearSelection")}
        </Button>
        {children}
      </div>
    </div>
  );
};

export interface RowAction {
  label: string;
  icon?: LucideIcon;
  handleSelect: () => void;
  /** Drawn in the danger color, after a line: an act that takes something away. */
  destructive?: boolean;
  disabled?: boolean;
  /** Why a dim act is dim, said under it: a grayed-out line with no reason reads as broken. */
  hint?: string;
}

/** One act in a row's menu, with its icon; an act that takes something away in the danger color. */
const RowActionItem = ({ action }: { action: RowAction }) => {
  const Icon = action.icon;
  const { handleSelect } = action;
  return (
    <DropdownMenuItem
      className={cn(action.destructive && "text-danger")}
      disabled={action.disabled}
      onClick={handleSelect}
    >
      {Icon ? <Icon aria-hidden /> : null}
      {action.hint ? (
        <span className="flex flex-col">
          <span>{action.label}</span>
          <span className="text-muted-foreground text-xs">{action.hint}</span>
        </span>
      ) : (
        action.label
      )}
    </DropdownMenuItem>
  );
};

/**
 * The one act a row can do, as a button of its own: a menu that only ever opens onto one item is a click to find
 * a button that could have been on the row.
 */
const RowActionButton = ({
  action,
  size = "sm",
}: {
  action: RowAction;
  /** A row's button is small; a page header's stands as tall as the buttons beside it. */
  size?: "sm" | "default";
}) => {
  const Icon = action.icon;
  return (
    <Button
      className={cn(action.destructive && "text-danger hover:text-danger")}
      disabled={action.disabled}
      onClick={action.handleSelect}
      size={size}
      title={action.hint}
      type="button"
      variant="outline"
    >
      {Icon ? <Icon aria-hidden data-icon="inline-start" /> : null}
      {action.label}
    </Button>
  );
};

/** The acts of a menu, the safe ones first and those that take something away after a line, one look in a row's menu
 *  and a header's. */
const ActsMenuContent = ({ actions }: { actions: RowAction[] }) => {
  const safe = actions.filter((action) => !action.destructive);
  const destructive = actions.filter((action) => action.destructive);
  return (
    <DropdownMenuContent align="end" className="w-56">
      {safe.map((action) => (
        <RowActionItem action={action} key={action.label} />
      ))}
      {safe.length > 0 && destructive.length > 0 ? (
        <DropdownMenuSeparator />
      ) : null}
      {destructive.map((action) => (
        <RowActionItem action={action} key={action.label} />
      ))}
    </DropdownMenuContent>
  );
};

/** The menu at the end of a row, for everything a row can do beyond its one main act. Nothing is drawn when there is
 *  nothing to do, and a button rather than a menu when there is only one thing — whoever is looking, since what a
 *  row offers often depends on who is looking at it. */
export const RowMenu = ({
  label,
  actions,
  named,
}: {
  /** What the menu is for, for a screen reader: usually the row's name. */
  label: string;
  actions: RowAction[];
  /** A menu of one kind of thing — a man's three papers — says what it holds on its face, rather than hiding
   *  behind the dots a row's miscellany does. */
  named?: { text: string; icon?: LucideIcon };
}) => {
  if (actions.length === 0) {
    return null;
  }
  const [only] = actions;
  if (actions.length === 1 && only) {
    return <RowActionButton action={only} />;
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          named ? (
            <Button aria-label={label} size="sm" variant="outline">
              {named.icon ? (
                <named.icon aria-hidden data-icon="inline-start" />
              ) : null}
              {named.text}
              <ChevronDown aria-hidden data-icon="inline-end" />
            </Button>
          ) : (
            <Button
              aria-label={label}
              // A phone's thumb gets the 44px every other control there has; a desk keeps the row's own height.
              className="size-11 md:size-8"
              size="icon-sm"
              variant="ghost"
            >
              <EllipsisVertical aria-hidden />
            </Button>
          )
        }
      />
      <ActsMenuContent actions={actions} />
    </DropdownMenu>
  );
};

/**
 * Everything else that may be done to the one thing a page is about — an animal, a Venture — behind a "More" button in
 * its header, as tall as the buttons beside it: the header's RowMenu. Nothing is drawn when there is nothing to do, and
 * one act is a button with its own name rather than "More" opening onto a list of one.
 */
export const HeaderMenu = ({
  label,
  actions,
}: {
  /** What the menu is for, for a screen reader: usually the record's name. */
  label: string;
  actions: RowAction[];
}) => {
  const { t } = useLanguage();
  if (actions.length === 0) {
    return null;
  }
  const [only] = actions;
  if (actions.length === 1 && only) {
    return <RowActionButton action={only} size="default" />;
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button aria-label={label} type="button" variant="outline">
            <EllipsisVertical aria-hidden data-icon="inline-start" />
            {t("common.more")}
          </Button>
        }
      />
      <ActsMenuContent actions={actions} />
    </DropdownMenu>
  );
};

/** What a form still needs, said when its act is pressed too soon: the words, and the field they are about. */
export interface StillMissing {
  said: string;
  /** The id of the field to go to. */
  at?: string;
}

interface FormPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  /** The words on the button that saves: what the form does, never just "OK". */
  submitLabel: ReactNode;
  /** May hand back a promise — a save to the phone's own queue with no signal — and the act stays pressed until it
   *  settles, so a second tap cannot record the same thing twice. */
  onSubmit: () => unknown;
  /** Whether everything the form needs has been given. */
  ready: boolean;
  /**
   * What is still missing, in the form's own words and with the field to go to. The act is pressable either way:
   * pressed too soon, it says this at its foot — or, without it, the kit's own words and the first field its checks
   * find wrong.
   */
  missing?: StillMissing | null;
  pending: boolean;
  /** False for a form whose typing is not worth keeping — a password asked again — which closes without asking
   *  whether to discard it. */
  keepsWhatIsTyped?: boolean;
  /** Restored drafts and controls that do not dispatch a native change event. */
  hasUnsavedChanges?: boolean;
  children: ReactNode;
}

/**
 * Asking before an act that takes something away — retiring a product, a Category — so a stray tap in a row's menu is
 * not the end of it. The question names what goes; the line under it says what that means; the act is in red. An
 * alert dialog, so it is announced as a question to answer and a tap beside it does not dismiss it.
 */
export const ConfirmDialog = ({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
  pending = false,
  cancelLabel,
  takesAway = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description: ReactNode;
  confirmLabel: ReactNode;
  onConfirm: () => void;
  pending?: boolean;
  /** The words on the button that stays: "Cancel" unless the question wants its own ("Keep editing"). */
  cancelLabel?: ReactNode;
  /** Whether the act takes something away, and is in red; an act that only writes many things at once is not. */
  takesAway?: boolean;
}) => {
  const { t } = useLanguage();
  return (
    <AlertDialog onOpenChange={onOpenChange} open={open}>
      {/* Over the sheet it is asked from, whose edge covered its corner. */}
      <DialogContent className="z-60" closeLabel={t("common.close")}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            onClick={() => onOpenChange(false)}
            type="button"
            variant="outline"
          >
            {cancelLabel ?? t("common.cancel")}
          </Button>
          <Button
            disabled={pending}
            onClick={onConfirm}
            type="button"
            variant={takesAway ? "destructive" : "default"}
          >
            {pending ? <Spinner /> : null}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </AlertDialog>
  );
};

/** Mounted only while work can be lost. Browser reloads use the browser's own confirmation. */
export const UnsavedChangesGuard = () => {
  const { t } = useLanguage();
  const leaving = useBlocker({
    shouldBlockFn: () => true,
    enableBeforeUnload: true,
    withResolver: true,
  });
  return (
    <ConfirmDialog
      open={leaving.status === "blocked"}
      title={t("form.leaveTitle")}
      description={t("form.leaveWhy")}
      confirmLabel={t("form.leave")}
      cancelLabel={t("form.keepEditing")}
      onConfirm={() => leaving.proceed?.()}
      onOpenChange={(open) => {
        if (!open) {
          leaving.reset?.();
        }
      }}
    />
  );
};

/** The first control a form's own checks say is wrong: a required box left empty, a figure out of its range. */
const firstWrong = (form: HTMLFormElement | null) =>
  form?.querySelector<HTMLElement>(":invalid, [aria-invalid='true']") ?? null;

/**
 * What every form in the kit does around its fields (docs/research/next-improvements.md §3):
 *
 * - **A refusal is said at its top**, where the person is, not in a toast beside it (GOV.UK: errors stay with what
 *   they are about); `useRefused` finds the open form through `lib/open-form.ts`.
 * - **Its act is never gray for want of something.** Pressed too soon it says what is missing — the form's own
 *   words where it gives them, the kit's otherwise — and goes to the field, or to the first one its checks find wrong.
 * - **Typed work is not closed on unasked.** Closed with changes in it, by Cancel, Escape, the cross or a tap
 *   beside it, it asks first — "close without saving?", since some forms keep what was typed for next time and some
 *   do not. A form the page closes itself, once saved, is not asked about.
 */
const useFormKeeping = ({
  open,
  onOpenChange,
  ready,
  missing,
  onSubmit,
  pending,
  keepsWhatIsTyped = true,
  hasUnsavedChanges = false,
}: Pick<
  FormPanelProps,
  | "open"
  | "onOpenChange"
  | "ready"
  | "missing"
  | "onSubmit"
  | "pending"
  | "keepsWhatIsTyped"
  | "hasUnsavedChanges"
>) => {
  const { t } = useLanguage();
  const form = useRef<HTMLFormElement>(null);
  const top = useRef<HTMLDivElement>(null);
  // Pressed too soon at least once since it opened: from then on what is missing is said, and changes as it is given.
  const [asked, setAsked] = useState(false);
  const [refusal, setRefusal] = useState<{
    words: string;
    way?: RefusalWay;
  } | null>(null);
  const [changed, setChanged] = useState(false);
  const unsaved = keepsWhatIsTyped && (changed || hasUnsavedChanges);
  const [discarding, setDiscarding] = useState(false);
  // An act whose save is still going: a second tap before the first has settled is the same thing recorded twice.
  const [saving, setSaving] = useState(false);
  const savingNow = useRef(false);
  // Closed, it forgets: opened again, it says nothing until pressed too soon again.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) {
      setAsked(false);
      setRefusal(null);
      setChanged(false);
      setDiscarding(false);
    }
  }
  useEffect(() => {
    if (!open) {
      return;
    }
    return holdOpenForm((words, way) => {
      setRefusal({ words, way });
      top.current?.scrollTo({ top: 0, behavior: "smooth" });
    });
  }, [open]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setRefusal(null);
    if (ready) {
      if (savingNow.current || pending) {
        return;
      }
      const saved = onSubmit();
      if (saved instanceof Promise) {
        savingNow.current = true;
        setSaving(true);
        // oxlint-disable-next-line prefer-await-to-then
        void saved.finally(() => {
          savingNow.current = false;
          setSaving(false);
        });
      }
      return;
    }
    setAsked(true);
    const field =
      (missing?.at
        ? document.querySelector<HTMLElement>(`#${CSS.escape(missing.at)}`)
        : null) ?? firstWrong(form.current);
    field?.scrollIntoView({ behavior: "smooth", block: "center" });
    field?.focus({ preventScroll: true });
  };
  const requestClose = () => {
    if (unsaved && !pending) {
      setDiscarding(true);
      return;
    }
    onOpenChange(false);
  };
  const handleOpenChange = (next: boolean) => {
    if (next) {
      onOpenChange(true);
    } else {
      requestClose();
    }
  };
  const stillMissing =
    asked && !ready ? (missing?.said ?? t("form.notReady")) : null;
  const refused = refusal ? (
    <Notice
      action={
        refusal.way ? (
          <Link
            className={buttonVariants({ size: "sm", variant: "outline" })}
            to={refusal.way.to}
          >
            {refusal.way.label}
          </Link>
        ) : null
      }
      title={refusal.words}
      tone="danger"
    />
  ) : null;
  const askToDiscard = (
    <>
      {open && unsaved && !pending && !saving ? <UnsavedChangesGuard /> : null}
      <ConfirmDialog
        cancelLabel={t("form.keepEditing")}
        confirmLabel={t("form.discard")}
        description={t("form.discardWhy")}
        onConfirm={() => {
          setDiscarding(false);
          onOpenChange(false);
        }}
        onOpenChange={setDiscarding}
        open={discarding}
        title={t("form.discardTitle")}
      />
    </>
  );
  return {
    form,
    top,
    handleSubmit: submit,
    handleCancel: requestClose,
    handleOpenChange,
    handleChange: () => setChanged(keepsWhatIsTyped),
    stillMissing,
    refused,
    askToDiscard,
    busy: pending || saving,
  };
};

/**
 * A form that is a piece of work of its own — feed in, a sale, milk handed over — in a sheet beside the page, so the
 * page it came from stays in sight. A title and a line of what it does above; the fields, labeled, in a body that
 * scrolls; cancel and the act itself pinned at the foot.
 *
 * `wide` is for a record with more to it than a handful of fields — a person, written down in sections — where two
 * columns on a computer read better than one long column. `full` is for a form written in rows of several fields at
 * once, such as a Venture Plan's lines, which a two-column sheet would wrap (Carbon: "complex, lengthier" forms get
 * the room of a page; Fluent's large drawer).
 */
export const FormSheet = ({
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  onSubmit,
  ready,
  missing,
  pending,
  keepsWhatIsTyped,
  hasUnsavedChanges,
  children,
  wide = false,
  full = false,
}: FormPanelProps & { wide?: boolean; full?: boolean }) => {
  const { t } = useLanguage();
  const {
    form,
    top,
    handleSubmit,
    handleCancel,
    handleOpenChange,
    handleChange,
    stillMissing,
    refused,
    askToDiscard,
    busy,
  } = useFormKeeping({
    open,
    onOpenChange,
    ready,
    missing,
    onSubmit,
    pending,
    keepsWhatIsTyped,
    hasUnsavedChanges,
  });
  return (
    <Sheet onOpenChange={handleOpenChange} open={open}>
      <SheetContent
        className={cn(
          "gap-0 data-[side=right]:w-full",
          full && "data-[side=right]:sm:max-w-5xl",
          wide && !full && "data-[side=right]:sm:max-w-3xl",
          !(wide || full) && "data-[side=right]:sm:max-w-lg"
        )}
        closeLabel={t("common.close")}
      >
        <SheetHeader className="border-b">
          <SheetTitle>{title}</SheetTitle>
          {description ? (
            <SheetDescription>{description}</SheetDescription>
          ) : null}
        </SheetHeader>
        {/* What is missing is said in the farm's words: the browser's own check of a required box would stop the
            press first, in the browser's language, and say nothing at the foot. */}
        <form
          className="flex min-h-0 flex-1 flex-col"
          noValidate
          onChangeCapture={handleChange}
          onSubmit={handleSubmit}
          ref={form}
        >
          <div
            className="flex flex-1 flex-col gap-5 overflow-y-auto p-4"
            ref={top}
          >
            {refused}
            {children}
          </div>
          <SheetFooter className="flex-row flex-wrap items-center justify-end border-t">
            {stillMissing ? (
              <p className="text-warning me-auto text-sm" role="alert">
                {stillMissing}
              </p>
            ) : null}
            <Button onClick={handleCancel} type="button" variant="outline">
              {t("common.cancel")}
            </Button>
            <Button disabled={busy} type="submit">
              {busy ? <Spinner /> : null}
              {submitLabel}
            </Button>
          </SheetFooter>
        </form>
        {askToDiscard}
      </SheetContent>
    </Sheet>
  );
};

/** A short form — a level, a name, a reason — in a dialog over the page, with cancel and the act itself at its foot. */
export const FormDialog = ({
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  onSubmit,
  ready,
  missing,
  pending,
  keepsWhatIsTyped,
  hasUnsavedChanges,
  children,
  className,
}: FormPanelProps & { className?: string }) => {
  const { t } = useLanguage();
  const {
    form,
    top,
    handleSubmit,
    handleCancel,
    handleOpenChange,
    handleChange,
    stillMissing,
    refused,
    askToDiscard,
    busy,
  } = useFormKeeping({
    open,
    onOpenChange,
    ready,
    missing,
    onSubmit,
    pending,
    keepsWhatIsTyped,
    hasUnsavedChanges,
  });
  return (
    <Dialog onOpenChange={handleOpenChange} open={open}>
      {/* Taller than a phone's screen, the fields scroll between the title and the buttons, which stay in sight: the
          sighting dialog's title and Cancel were off a 360×640 screen, and Save went under the keyboard. */}
      <DialogContent
        className={cn("flex flex-col overflow-hidden", className)}
        closeLabel={t("common.close")}
      >
        <form
          className="flex min-h-0 flex-col gap-4"
          noValidate
          onChangeCapture={handleChange}
          onSubmit={handleSubmit}
          ref={form}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description ? (
              <DialogDescription>{description}</DialogDescription>
            ) : null}
          </DialogHeader>
          <div
            className="-mx-4 flex min-h-0 flex-col gap-4 overflow-y-auto px-4 py-0.5"
            ref={top}
          >
            {refused}
            {children}
          </div>
          {stillMissing ? (
            <p className="text-warning text-sm" role="alert">
              {stillMissing}
            </p>
          ) : null}
          <DialogFooter>
            <Button onClick={handleCancel} type="button" variant="outline">
              {t("common.cancel")}
            </Button>
            <Button disabled={busy} type="submit">
              {busy ? <Spinner /> : null}
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
        {askToDiscard}
      </DialogContent>
    </Dialog>
  );
};

/**
 * One part of a longer form under its own heading — who the person is, where the money goes — with a line of what
 * it is for. Its fields sit two to a row where there is room; a field that needs the whole row says so with
 * `sm:col-span-2`.
 */
export const FormSection = ({
  title,
  description,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
}) => (
  <div className="border-t pt-5 first:border-t-0 first:pt-0">
    <fieldset>
      <legend className={SECTION_TITLE}>{title}</legend>
      {description ? (
        <p className="text-muted-foreground mt-1 text-xs">{description}</p>
      ) : null}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  </div>
);

/**
 * A labeled field: its label, the control, and a line of help or of what is wrong beneath. The help and the error
 * are tied to the control with the field's `id` (`aria-describedby`, and `aria-invalid` with an error), so a screen
 * reader says them with it (WCAG 1.3.1, 3.3.1).
 */
export const FormField = ({
  id,
  label,
  hint,
  error,
  children,
  className,
}: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  /** What is wrong with what was given, said in red under it. */
  error?: ReactNode;
  children: ReactNode;
  className?: string;
}) => {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ");
  const wrong = Boolean(error);
  // Tied to the control by its id, wherever in the field it sits: inside a wrapper with its unit, or its own child.
  useEffect(() => {
    const control = document.querySelector(`#${CSS.escape(id)}`);
    if (!control) {
      return;
    }
    if (describedBy) {
      control.setAttribute("aria-describedby", describedBy);
    } else {
      control.removeAttribute("aria-describedby");
    }
    if (wrong) {
      control.setAttribute("aria-invalid", "true");
    } else {
      control.removeAttribute("aria-invalid");
    }
  }, [id, describedBy, wrong]);
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label
        className="text-sm font-medium"
        data-slot="form-label"
        htmlFor={id}
      >
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-danger text-xs font-medium" id={errorId}>
          {error}
        </p>
      ) : null}
      {hint ? (
        <p className="text-muted-foreground text-xs" id={hintId}>
          {hint}
        </p>
      ) : null}
    </div>
  );
};

/**
 * A figure typed with its unit written inside the box at its end — "কেজি", "৳/কেজি" — so the label says only what the
 * figure is. The app's own Input, so it stands as tall as every other box beside it.
 */
export const UnitInput = ({
  unit,
  className,
  ...props
}: ComponentProps<typeof Input> & { unit: string }) => (
  <div className="relative">
    <Input
      autoComplete="off"
      className={cn("pe-16 tabular-nums", className)}
      {...props}
    />
    <span className="text-muted-foreground pointer-events-none absolute inset-y-0 end-3 flex items-center text-sm">
      {unit}
    </span>
  </div>
);

/** What a quiet box may be, for what it holds: a part of a page, a line of words, a list's item, its terms, a set of
 *  fields. */
type InsetTag = "div" | "dl" | "fieldset" | "li" | "p";

/**
 * A quiet box inside a card or a sheet — what a figure was read from, one step of a list, the fields that belong to
 * one person — set off from what is around it by a light fill and a hairline. One fill, one border and one corner
 * wherever it is, so two of them side by side never look like two different things.
 */
export const InsetPanel = ({
  as: Tag = "div",
  className,
  ...props
}: HTMLAttributes<HTMLElement> & { as?: InsetTag }) => (
  <Tag
    className={cn("bg-muted/40 rounded-lg border p-3", className)}
    {...props}
  />
);

/**
 * A figure the form works out as it is typed — what a kilo fetched, the doses to come, what is owed at payday — in a
 * quiet box under the boxes it came from: said, not asked for, so nobody tries to type into it.
 */
export const WorkedOut = ({ children }: { children: ReactNode }) => (
  <p className="bg-muted text-muted-foreground rounded-md px-3 py-2 text-sm tabular-nums">
    {children}
  </p>
);

/**
 * One thing to tick, drawn as a box the whole of which is pressable — "some of it is still owed", "she was stolen" —
 * and tinted while it is ticked. The `Checkbox` and its words go inside; `htmlFor` is the checkbox's id. As tall as a
 * button beside it: a thumb's 44px on a phone, 36px at a desk.
 */
export const ChoiceCard = ({
  htmlFor,
  children,
}: {
  htmlFor: string;
  children: ReactNode;
}) => (
  <label
    className="has-data-checked:border-primary/40 has-data-checked:bg-primary/5 hover:bg-muted/50 flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm md:min-h-9"
    htmlFor={htmlFor}
  >
    {children}
  </label>
);

/**
 * A button that takes a photograph or picks a picture, in the farm's own words: the browser's own file button speaks the
 * browser's language — "Choose file", "No file chosen" — whatever the app is read in. The file input is inside it,
 * hidden but still in reach of the keyboard and a screen reader. Drawn as every other button is, and as tall: an
 * outline unless it is the one thing the part is for, as the certificate's is.
 *
 * The input keeps `capture="environment"` unless told `fromCamera={false}`, which is what makes a phone open its
 * camera rather than its files: almost every one of these is a photograph somebody takes standing in front of the
 * thing.
 */
export const UploadButton = ({
  id,
  label,
  busy = false,
  disabled = false,
  primary = false,
  fromCamera = true,
  onChange,
}: {
  id: string;
  label: ReactNode;
  /** While what was taken is being kept: a turning mark in place of the camera, and nothing more to take. */
  busy?: boolean;
  disabled?: boolean;
  /** Drawn as the part's main act, filled, rather than as an outline. */
  primary?: boolean;
  /** False for a picture somebody already has — a screenshot of a transfer — which a phone told to open its camera
   *  would not let them choose. */
  fromCamera?: boolean;
  onChange: NonNullable<ComponentProps<"input">["onChange"]>;
}) => (
  <label
    className={cn(
      buttonVariants({ variant: primary ? "default" : "outline" }),
      "has-[:focus-visible]:border-ring has-[:focus-visible]:ring-ring w-fit cursor-pointer has-[:disabled]:pointer-events-none has-[:disabled]:opacity-50 has-[:focus-visible]:ring-2"
    )}
    htmlFor={id}
  >
    {busy ? (
      <Spinner data-icon="inline-start" />
    ) : (
      <Camera aria-hidden data-icon="inline-start" />
    )}
    {label}
    <input
      accept="image/*"
      capture={fromCamera ? "environment" : undefined}
      className="sr-only"
      disabled={busy || disabled}
      id={id}
      onChange={onChange}
      type="file"
    />
  </label>
);

/**
 * The part of a form most entries leave alone, folded under what they all ask: opened when it is wanted, and what is typed in
 * it stays when it is folded again. Nothing a form cannot be saved without goes in here.
 */
export const MoreFields = ({
  title,
  description,
  children,
}: {
  title: string;
  /** What is in it, so nobody opens it to find out. */
  description: string;
  children: ReactNode;
}) => (
  <details className="group rounded-lg border">
    <summary className="hover:bg-muted/30 focus-visible:ring-ring flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-[inherit] px-3 py-2 outline-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden">
      <ChevronRight
        aria-hidden
        className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-90"
      />
      <span className="flex min-w-0 flex-col">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-muted-foreground text-xs">{description}</span>
      </span>
    </summary>
    <div className="flex flex-col gap-4 px-3 pt-1 pb-3">{children}</div>
  </details>
);

/** A day as a period may be read from: whole, and of this century — a year half typed is 0002, then 0020. */
const WHOLE_DAY = /^20\d{2}-\d{2}-\d{2}$/u;

/**
 * One end of a period. What is half typed or rubbed out stays in the box and is not read as a day: the page keeps the period
 * it has until there is another, and leaving the box puts that back.
 */
const PeriodDay = ({
  id,
  day,
  onDay,
  mayBeEmpty,
}: {
  id: string;
  day: string;
  onDay: (day: string) => void;
  mayBeEmpty: boolean;
}) => {
  const [typing, setTyping] = useState<string | null>(null);
  return (
    <Input
      className="sm:w-44"
      id={id}
      onBlur={() => setTyping(null)}
      onChange={(event) => {
        const typed = event.target.value;
        const isRead = WHOLE_DAY.test(typed) || (mayBeEmpty && typed === "");
        setTyping(isRead ? null : typed);
        if (isRead) {
          onDay(typed);
        }
      }}
      type="date"
      value={typing ?? day}
    />
  );
};

/**
 * The period a page reads, as two days side by side with their names over them — on a phone as much as at a desk, so
 * whatever they are the period for is never far from them — and whatever goes with them after: the shortcuts to a
 * year, a way to clear them. Drawn bare, wherever it stands: over a page's figures, or at the top of a part of a page.
 */
export const PeriodFilter = ({
  label,
  fromLabel,
  toLabel,
  from,
  to,
  onFrom,
  onTo,
  mayBeOpen = false,
  children,
}: {
  label: string;
  fromLabel: string;
  toLabel: string;
  from: string;
  to: string;
  onFrom: (day: string) => void;
  onTo: (day: string) => void;
  /** Whether either end may be left empty, for a list that then shows everything. */
  mayBeOpen?: boolean;
  children?: ReactNode;
}) => {
  const id = useId();
  return (
    <fieldset className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end">
      <legend className="sr-only">{label}</legend>
      <FormField id={`${id}-from`} label={fromLabel}>
        <PeriodDay
          day={from}
          id={`${id}-from`}
          mayBeEmpty={mayBeOpen}
          onDay={(day) => {
            onFrom(day);
            // A period never runs backwards: the other end comes along, and is there to be seen beside it.
            if (day && to && day > to) {
              onTo(day);
            }
          }}
        />
      </FormField>
      <FormField id={`${id}-to`} label={toLabel}>
        <PeriodDay
          day={to}
          id={`${id}-to`}
          mayBeEmpty={mayBeOpen}
          onDay={(day) => {
            onTo(day);
            if (day && from && day < from) {
              onFrom(day);
            }
          }}
        />
      </FormField>
      {children ? (
        <div className="col-span-2 flex flex-wrap gap-2">{children}</div>
      ) : null}
    </fieldset>
  );
};
