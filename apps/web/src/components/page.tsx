import { Badge } from "@OpenFarm/ui/components/badge";
import { Button } from "@OpenFarm/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@OpenFarm/ui/components/empty";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { cn } from "@OpenFarm/ui/lib/utils";
import { createLink } from "@tanstack/react-router";
import type { LinkComponent } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CircleDot,
  Info,
  OctagonX,
  RotateCw,
  TriangleAlert,
  CloudOff,
} from "lucide-react";
import type { AnchorHTMLAttributes, ReactNode, Ref } from "react";
import { useState } from "react";

import { useT } from "@/i18n/language-provider";
import { useExplanationsShown } from "@/lib/explanations";
import { initialsOf } from "@/lib/initials";

/** How loud a thing is: the farm's semantic colors, always with a word and an icon beside them. */
export type Tone = "neutral" | "success" | "warning" | "danger" | "info";

const TONE_ICON: Record<Tone, LucideIcon> = {
  neutral: CircleDot,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: OctagonX,
  info: Info,
};

/** Every working page runs the whole width beside the sidebar, the same space standing in on either side, so its
 *  title stands in the same place on every page and a wide screen is used rather than left as an empty band. Only a
 *  single card of a flow — joining, setting up, a step of the day's work — keeps to a column in the middle, where one
 *  line of it is read at a time. */
const WIDTH = {
  narrow: "mx-auto max-w-2xl",
  // A person's own settings: a few short parts, each read as a whole, kept to a width a form is read at (Polaris's
  // settings pages are its small width). Left-aligned, so the title stands where every other page's does.
  settings: "max-w-5xl",
  default: "",
} as const;

/** A page's sides: how far its content stands in from the edge beside the sidebar. */
const PAGE_SIDES = "px-4 md:px-8";

/** The line a page's content runs between, for whatever stands over every page — the top bar — so its first and last
 *  controls stand in as far as the page's title and its widest table do. */
export const PAGE_LINE = cn("w-full", PAGE_SIDES);

/** A page's own title, the one line that says what the page is: larger on a desk, where there is room for it. */
export const PAGE_TITLE = "text-xl font-semibold md:text-2xl";

/** The title of a part of a page — a Section, a card of its own — at one size and weight everywhere. */
export const SECTION_TITLE = "text-base font-semibold";

/** A heading inside a part of a page, under its title: smaller, and as heavy. */
export const SUBHEADING = "text-sm font-semibold";

/** A small, quiet heading over what it names — "What was seen", a person's Nominees, a work board's Steps — that leads
 *  into it rather than standing as a part of its own. Muted, so what is under it is what is read. */
export const LABEL_HEADING = "text-muted-foreground text-xs font-medium";

/** The small capitals above a title or over a list of links, naming the group it belongs to: the page's eyebrow, the
 *  settings' groups, "On this page". Its color is the place's own — the farm's green over a title, muted over links. */
export const OVERLINE = "text-xs font-semibold tracking-wider uppercase";

/** A page's frame: its width — the full width, or narrow for a single card of a flow — and its rhythm. */
export const Page = ({
  children,
  width = "default",
  className,
}: {
  children: ReactNode;
  width?: keyof typeof WIDTH;
  className?: string;
}) => (
  <div
    className={cn(
      "flex w-full flex-col gap-6 py-6 md:gap-8 md:py-8",
      PAGE_SIDES,
      WIDTH[width],
      className
    )}
  >
    {children}
  </div>
);

const BackAnchor = ({
  children,
  className,
  ref,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  ref?: Ref<HTMLAnchorElement>;
}) => (
  <a
    className={cn(
      "text-muted-foreground hover:text-foreground focus-visible:ring-ring -ms-2 -mb-4 inline-flex min-h-11 w-fit items-center gap-1 self-start rounded-md px-2 text-sm font-medium outline-none focus-visible:ring-2 md:-mb-4 md:min-h-9",
      className
    )}
    ref={ref}
    {...rest}
  >
    <ChevronLeft aria-hidden className="size-4" />
    {children}
  </a>
);

const BackAnchorLink = createLink(BackAnchor);

/**
 * The way back from one record or one editor to the list it was opened from, named for that list ("Animals",
 * "Playbook"), drawn above the page's header. Quiet beside the header, but a thumb's height to press; its spacing is
 * for that place above a PageHeader, and `className` sets it anywhere else.
 */
export const BackLink: LinkComponent<typeof BackAnchor> = (props) => (
  <BackAnchorLink {...props} />
);

/** How far apart the letters of a code stand — a one-time code, a PIN, a Pay-in Code — typed or shown, so each can be
 *  checked against the paper or the message it came on: the same spacing on every screen that has one. */
export const CODE_SPACING = "tracking-[0.2em]";

/** The card of a flow — signing in, joining, setting the farm up, a step of the Shed Phone's door or of a piece of
 *  work: one card in a column in the middle, one thing asked of whoever is holding it, spaced the same on every door. */
export const FLOW_CARD = "surface flex flex-col gap-6 p-6 sm:p-8";

/** The head of a flow's card: what this step is, in the flow's own large title, a line of help under it, and anything
 *  more that belongs with the title (`children`) — set in the middle where the card is. */
export const FlowHead = ({
  title,
  hint,
  above,
  centered = false,
  children,
}: {
  title: ReactNode;
  hint?: ReactNode;
  /** A word set over the title: what has just been done, before what comes next. */
  above?: ReactNode;
  centered?: boolean;
  children?: ReactNode;
}) => (
  <div
    className={cn(
      "flex flex-col gap-1.5",
      centered && "items-center text-center"
    )}
  >
    {above}
    <h1 className="text-2xl font-semibold">{title}</h1>
    {hint ? <p className="text-muted-foreground text-sm">{hint}</p> : null}
    {children}
  </div>
);

/** A person's record leads with their initials, as an animal's leads with her photo: whose page it is, at a glance, in
 *  the user menu's own mark, and on a phone as on a desk. Grayed for one who is no longer here — access off, retired. */
export const InitialsMark = ({
  name,
  faded = false,
}: {
  name: string;
  faded?: boolean;
}) => (
  <span
    aria-hidden
    className={cn(
      "grid size-14 shrink-0 place-items-center rounded-full text-lg font-semibold",
      faded
        ? "bg-muted text-muted-foreground"
        : "bg-primary text-primary-foreground"
    )}
  >
    {initialsOf(name)}
  </span>
);

/** What the page is, in one line, what it is for, and what can be done from it — and, on the page of one person or
 *  one thing, a mark of whose record it is before the name (`leading`), as a record's header is drawn. */
export const PageHeader = ({
  title,
  description,
  eyebrow,
  actions,
  meta,
  leading,
  freshness,
}: {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  meta?: ReactNode;
  leading?: ReactNode;
  freshness?: ReactNode;
}) => (
  <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div className="flex min-w-0 items-start gap-4">
      {leading}
      <div className="flex min-w-0 flex-col gap-1.5">
        {eyebrow ? (
          <p className={cn("text-primary", OVERLINE)}>{eyebrow}</p>
        ) : null}
        <h1 className={PAGE_TITLE} data-slot="page-title">
          {title}
        </h1>
        {description ? (
          <p className="text-muted-foreground max-w-2xl text-sm">
            {description}
          </p>
        ) : null}
        {meta ? (
          <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-2 text-sm">
            {meta}
          </div>
        ) : null}
        {freshness}
      </div>
    </div>
    {actions ? (
      <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2">
        {actions}
      </div>
    ) : null}
  </header>
);

/**
 * A section read now and then rather than every time (the Owner, 2026-12-02): the same card as `Section`, folded to its
 * title and what it is for, opening in place with a press. What is inside is drawn either way, so nothing in it is
 * further than that press — and a fold opened stays open while the page is.
 */
export const FoldedSection = ({
  title,
  description,
  children,
  id,
  open = false,
}: {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  id?: string;
  /** Opened from the start: what is inside wants reading today. */
  open?: boolean;
}) => (
  <details className="surface group" id={id} open={open}>
    <summary className="hover:bg-muted/30 flex cursor-pointer list-none items-start gap-3 rounded-[inherit] p-4 md:p-5 [&::-webkit-details-marker]:hidden">
      <ChevronRight
        aria-hidden
        className="text-muted-foreground mt-1 size-4 shrink-0 transition-transform group-open:rotate-90"
      />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className={SECTION_TITLE} data-slot="section-title">
          {title}
        </span>
        {description ? (
          <span className="text-muted-foreground text-sm">{description}</span>
        ) : null}
      </span>
    </summary>
    <div className="flex flex-col gap-4 px-4 pb-4 md:px-5 md:pb-5">
      {children}
    </div>
  </details>
);

/**
 * A section's title and what it is for: the explanation in full, or — where this device has them folded (the Owner,
 * 2026-12-02) — an ⓘ beside the title that says it when pressed. Nothing is taken away either way.
 */
const TitleAndWhy = ({
  title,
  description,
  id,
}: {
  title?: ReactNode;
  description?: ReactNode;
  id?: string;
}) => {
  const t = useT();
  const shown = useExplanationsShown();
  const [asked, setAsked] = useState(false);
  const folded = Boolean(description) && !shown;
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      {title ? (
        <div className="flex items-center gap-1.5">
          <h2
            className={SECTION_TITLE}
            data-slot="section-title"
            id={id ? `${id}-title` : undefined}
          >
            {title}
          </h2>
          {folded ? (
            <button
              aria-expanded={asked}
              aria-label={t("explanations.why")}
              className="text-muted-foreground hover:text-foreground focus-visible:ring-ring -m-1 rounded-full p-1 outline-none focus-visible:ring-2"
              onClick={() => setAsked((was) => !was)}
              type="button"
            >
              <Info aria-hidden className="size-4" />
            </button>
          ) : null}
        </div>
      ) : null}
      {description && (!folded || asked || !title) ? (
        <p className="text-muted-foreground text-sm">{description}</p>
      ) : null}
    </div>
  );
};

/**
 * A part of a page with a name. On a card by default; `plain` for a part that is already a list or a grid of its
 * own cards, where a card around cards is noise.
 */
export const Section = ({
  title,
  description,
  action,
  children,
  plain = false,
  className,
  id,
}: {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  plain?: boolean;
  className?: string;
  id?: string;
}) => (
  <section
    aria-labelledby={title && id ? `${id}-title` : undefined}
    className={cn(
      "flex flex-col gap-4",
      !plain && "surface p-4 md:p-5",
      className
    )}
    id={id}
  >
    {title || action ? (
      <div className="flex flex-wrap items-start justify-between gap-3">
        <TitleAndWhy description={description} id={id} title={title} />
        {action ? (
          <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2">
            {action}
          </div>
        ) : null}
      </div>
    ) : null}
    {children}
  </section>
);

/**
 * A part of a settings page, laid out as Polaris's annotated layout: on a desk its title and what it is for in a column
 * on the left, and the card of what to set on the right, so a page of them reads down one line of titles. On a phone
 * and a tablet the title stands above its card.
 */
export const SettingsSection = ({
  title,
  description,
  action,
  children,
  id,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  id: string;
}) => (
  <section
    aria-labelledby={`${id}-title`}
    className="grid gap-3 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-8"
    id={id}
  >
    <div className="flex min-w-0 flex-col gap-0.5 lg:pt-5">
      <h2
        className={SECTION_TITLE}
        data-slot="section-title"
        id={`${id}-title`}
      >
        {title}
      </h2>
      {description ? (
        <p className="text-muted-foreground text-sm">{description}</p>
      ) : null}
    </div>
    <div className="surface flex min-w-0 flex-col gap-4 p-4 md:p-5">
      {children}
      {action ? (
        <div className="flex flex-wrap items-center gap-2">{action}</div>
      ) : null}
    </div>
  </section>
);

const TILE_TONE: Record<Tone, string> = {
  neutral: "",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  info: "text-info",
};

/** A tile's card: only read, or a button that shows the list below as the tile counts it, ringed while it does. */
const TileFrame = ({
  onSelect,
  selected,
  children,
}: {
  onSelect: (() => void) | undefined;
  selected: boolean;
  children: ReactNode;
}) =>
  onSelect ? (
    <button
      aria-pressed={selected}
      className={cn(
        "surface flex h-full w-full flex-col gap-3 p-4 text-start transition-colors md:p-5",
        "hover:bg-muted/40 focus-visible:ring-ring outline-none focus-visible:ring-2",
        selected && "ring-primary ring-2"
      )}
      onClick={onSelect}
      type="button"
    >
      {children}
    </button>
  ) : (
    <div className="surface flex h-full flex-col gap-3 p-4 md:p-5">
      {children}
    </div>
  );

/** One figure the farm watches: what it is, the figure large and aligned, and what it means. */
export const StatTile = ({
  label,
  value,
  hint,
  icon: Icon,
  tone = "neutral",
  lead = false,
  onSelect,
  selected = false,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  tone?: Tone;
  /** The figure its page is read by, set a size larger than the tiles beside it. */
  lead?: boolean;
  /** What pressing the tile does — show the list below as the figure counts it. A tile without it is only read. */
  onSelect?: () => void;
  /** Whether the list below is showing what this tile counts. */
  selected?: boolean;
}) => (
  <TileFrame onSelect={onSelect} selected={selected}>
    <div className="text-muted-foreground flex items-center justify-between gap-2 text-sm font-medium">
      {/* Wrapped, never cut: "মাংস আটকে রাখার দিন" is wider than a quarter of a desk's row. */}
      <span className="min-w-0 break-words" data-slot="figure-label">
        {label}
      </span>
      {Icon ? (
        <span className="bg-secondary text-secondary-foreground grid size-8 shrink-0 place-items-center rounded-lg">
          <Icon aria-hidden className="size-4" />
        </span>
      ) : null}
    </div>
    <div
      className={cn(
        // Wrapped, not clipped: a Venture's balance carries its paisa, and the longest figure the farm
        // has ran off the side of its tile rather than taking a second line.
        "font-semibold break-words tabular-nums",
        lead ? "text-3xl md:text-4xl" : "text-2xl md:text-3xl",
        TILE_TONE[tone]
      )}
    >
      {value}
    </div>
    {hint ? <div className="text-muted-foreground text-sm">{hint}</div> : null}
  </TileFrame>
);

const BADGE_VARIANT = {
  neutral: "secondary",
  success: "success",
  warning: "warning",
  danger: "danger",
  info: "info",
} as const;

/** On a phone a whole sentence of a status wraps rather than widen the page; in a table, which scrolls, it does not. */
const WRAPS_ON_A_PHONE =
  "max-md:max-w-full max-md:whitespace-normal max-md:in-[td]:whitespace-nowrap";

/** A status as the farm says it: its word, its icon and its color, never the color alone. */
export const StatusBadge = ({
  tone,
  children,
  icon,
  wraps = false,
}: {
  tone: Tone;
  children: ReactNode;
  icon?: LucideIcon;
  /** Inside something narrow — an animal's tile — the words wrap rather than run out past its edge. */
  wraps?: boolean;
}) => {
  const Icon = icon ?? TONE_ICON[tone];
  return (
    <Badge
      className={wraps ? "max-w-full whitespace-normal" : WRAPS_ON_A_PHONE}
      variant={BADGE_VARIANT[tone]}
    >
      <Icon aria-hidden data-icon="inline-start" />
      {children}
    </Badge>
  );
};

/** Nothing here yet — said plainly, with what can be done about it. `bare` inside a Section, whose card already frames
 *  it: a box drawn inside a box only pushes the work below the fold. */
export const EmptyState = ({
  icon: Icon = CircleCheck,
  title,
  description,
  action,
  bare = false,
  compact = false,
  className,
}: {
  icon?: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  bare?: boolean;
  /** One muted line under a section's heading, for a section whose button already says what to do. */
  compact?: boolean;
  className?: string;
}) =>
  compact ? (
    <p
      className={cn(
        "text-muted-foreground flex items-start gap-2 text-sm",
        className
      )}
    >
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      {title}
    </p>
  ) : (
    <Empty
      className={cn(
        bare
          ? "p-0 py-4 md:p-0 md:py-5"
          : "rounded-xl border border-dashed py-10",
        className
      )}
    >
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon aria-hidden />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        {description ? (
          <EmptyDescription>{description}</EmptyDescription>
        ) : null}
      </EmptyHeader>
      {action ? <EmptyContent>{action}</EmptyContent> : null}
    </Empty>
  );

/** An animal's Tag Number as the farm writes it on her ear: set apart, never translated, never broken. */
export const TagChip = ({ children }: { children: ReactNode }) => (
  // A little taller than a line, so drawn a little higher: its number sits on the line of the words beside it.
  <span className="bg-secondary text-secondary-foreground -my-0.5 inline-flex w-fit items-center rounded-md px-2 py-0.5 font-mono text-[0.85em] font-semibold tracking-tight whitespace-nowrap tabular-nums">
    {children}
  </span>
);

/** One record in a list: what identifies it, what it is, its details, and what stands at its end. */
export const RecordRow = ({
  leading,
  title,
  meta,
  trailing,
  className,
}: {
  leading?: ReactNode;
  title: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
  className?: string;
}) => (
  <div
    className={cn(
      "hover:bg-muted/50 has-[a:focus-visible]:ring-ring relative -mx-2 flex items-center gap-3 rounded-lg px-2 py-3 transition-colors duration-150 has-[a:focus-visible]:ring-2",
      className
    )}
  >
    {leading ? <div className="shrink-0">{leading}</div> : null}
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <div className="truncate font-medium">{title}</div>
      {meta ? (
        <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
          {meta}
        </div>
      ) : null}
    </div>
    {trailing ? <div className="shrink-0">{trailing}</div> : null}
  </div>
);

/** A list of records with a quiet line between them. */
export const RecordList = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <div className={cn("divide-border flex flex-col divide-y", className)}>
    {children}
  </div>
);

const NOTICE_TONE: Record<Exclude<Tone, "neutral">, string> = {
  success: "border-success/25 bg-success-surface text-success",
  warning: "border-warning/30 bg-warning-surface text-warning",
  danger: "border-danger/25 bg-danger-surface text-danger",
  info: "border-info/25 bg-info-surface text-info",
};

/**
 * Something the person must know before acting: a hard Gate ("Blocked: milk withdrawal"), a refusal, a warning. The
 * title says what, the body says why and what now.
 */
export const Notice = ({
  tone,
  title,
  children,
  action,
  icon,
}: {
  tone: Exclude<Tone, "neutral">;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  icon?: LucideIcon;
}) => {
  const Icon = icon ?? (tone === "danger" ? CircleAlert : TONE_ICON[tone]);
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-xl border px-4 py-3 text-start",
        NOTICE_TONE[tone]
      )}
      // Only what has gone wrong interrupts: a warning standing on a page as it opens is read in its turn (WCAG 4.1.3),
      // or every page with one would cut into whatever a screen reader was saying.
      role={tone === "danger" ? "alert" : "status"}
    >
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
      {/* On a phone the way out stands under the words: beside them it left the words a column three to a line. */}
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-start sm:gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="font-semibold">{title}</p>
          {children ? (
            <div className="text-foreground/80 text-sm">{children}</div>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
    </div>
  );
};

/** How many rows a table's placeholder draws: about a screen's worth on a laptop. */
const SKELETON_ROWS = 6;

/**
 * A table's placeholder while the farm is asked: on a desk a heading row and rows of bars where its columns will
 * stand, so the page does not jump when the rows come (Carbon: skeletons match the layout, not a spinner); on a phone
 * the one block a list of cards has always had.
 */
export const TableSkeleton = ({ rows = SKELETON_ROWS }: { rows?: number }) => (
  <div aria-hidden>
    <Skeleton className="h-20 rounded-xl md:hidden" />
    <div className="hidden flex-col md:flex">
      <Skeleton className="h-9 rounded-md" />
      {Array.from({ length: rows }, (_, row) => (
        <div className="flex items-center gap-6 border-b py-3.5" key={row}>
          <Skeleton className="h-4 w-1/5" />
          <Skeleton className="h-4 w-1/6" />
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="ms-auto h-4 w-20" />
        </div>
      ))}
    </div>
  </div>
);

/** Said where a page has nothing to show because the farm could not be reached and the phone never kept it: not that there is
 *  nothing, which only the farm can say. */
export const NotKept = ({
  query,
}: {
  query: { data: unknown; isError: boolean };
}) => {
  const t = useT();
  return query.isError && query.data === undefined ? (
    <EmptyState
      bare
      description={t("common.notKeptHint")}
      icon={CloudOff}
      title={t("common.notKept")}
    />
  ) : null;
};

/**
 * What a list shows before the farm has answered: a placeholder while it is being asked, a failure with a way to ask
 * again, and only then the list — so "nothing waiting" is said only when the farm has said it.
 */
export const Loaded = ({
  query,
  children,
  skeleton,
}: {
  query: { data: unknown; isError: boolean; refetch: () => unknown };
  children: ReactNode;
  skeleton?: ReactNode;
}) => {
  const t = useT();
  const retry = (
    <Button onClick={() => query.refetch()} size="sm" variant="outline">
      <RotateCw aria-hidden />
      {t("outbox.retry")}
    </Button>
  );
  if (query.data === undefined && query.isError) {
    return (
      <Notice action={retry} title={t("common.loadFailed")} tone="danger" />
    );
  }
  if (query.data === undefined) {
    // The placeholder is drawn for the eye; a screen reader is told the part is loading (WCAG 4.1.3).
    return (
      <output className="block">
        <span className="sr-only">{t("common.loading")}</span>
        {skeleton ?? <Skeleton aria-hidden className="h-20 rounded-xl" />}
      </output>
    );
  }
  if (query.isError) {
    // What this phone last had stays on screen — a barn with no signal still works from it — but it is not passed
    // off as the farm's answer today.
    return (
      <>
        <Notice
          action={retry}
          title={t("common.refreshFailed")}
          tone="warning"
        />
        {children}
      </>
    );
  }
  return children;
};

/**
 * The one action a Step is waiting for, held above the phone's keyboard and its home bar, so it is never scrolled
 * away from a person with a cow in front of them.
 */
export const StickyAction = ({ children }: { children: ReactNode }) => (
  <div
    data-slot="sticky-action"
    className="bg-background/95 supports-[backdrop-filter]:bg-background/80 sticky bottom-0 z-20 -mx-4 mt-2 border-t px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:p-0"
  >
    {children}
  </div>
);

/** How much of something is done, as a bar: a real progress element, so assistive technology reads its value. */
export const ProgressBar = ({
  value,
  label,
  className,
}: {
  value: number;
  label?: string;
  className?: string;
}) => (
  <progress
    aria-label={label}
    className={cn(
      "[&::-webkit-progress-bar]:bg-muted bg-muted h-2 w-full appearance-none overflow-hidden rounded-full [&::-moz-progress-bar]:rounded-full [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:transition-[width] [&::-webkit-progress-value]:duration-300",
      value >= 100
        ? "[&::-moz-progress-bar]:bg-success [&::-webkit-progress-value]:bg-success"
        : "[&::-moz-progress-bar]:bg-primary [&::-webkit-progress-value]:bg-primary",
      className
    )}
    max={100}
    value={Math.min(100, Math.max(0, value))}
  />
);

/**
 * One word in a row of them, pressed or not: the row wraps, so it holds as many words as the farm has — the words its
 * rounds have used, the ways a Season opens out, the days of a week — and one pressed again lets go. A fixed handful
 * that is always one choice, and fits on a line, is a SegmentedControl instead.
 */
export const Chip = ({
  chosen,
  label,
  onChoose,
}: {
  chosen: boolean;
  label: string;
  onChoose: () => void;
}) => (
  <button
    aria-pressed={chosen}
    className={cn(
      "focus-visible:ring-ring inline-flex h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors duration-150 outline-none focus-visible:ring-2 md:h-8 md:px-3",
      chosen
        ? "border-primary bg-primary text-primary-foreground"
        : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
    )}
    onClick={onChoose}
    type="button"
  >
    {label}
  </button>
);

/** A handful of mutually exclusive choices side by side — real radio buttons, drawn as a segmented control. */
export const SegmentedControl = <T extends string>({
  name,
  label,
  options,
  value,
  onChange,
}: {
  name: string;
  label: string;
  options: readonly { value: T; label: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
}) => (
  <fieldset className="bg-muted flex shrink-0 gap-1 rounded-lg p-1">
    <legend className="sr-only">{label}</legend>
    {options.map((option) => (
      <label
        className={cn(
          "has-[:focus-visible]:ring-ring flex h-8 cursor-pointer items-center rounded-md px-3 text-sm font-medium transition-colors duration-150 has-[:focus-visible]:ring-2",
          value === option.value
            ? "bg-card text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground"
        )}
        data-slot="segment"
        key={option.value || "all"}
      >
        <input
          checked={value === option.value}
          className="sr-only"
          name={name}
          onChange={() => onChange(option.value)}
          type="radio"
          value={option.value}
        />
        {option.label}
      </label>
    ))}
  </fieldset>
);
