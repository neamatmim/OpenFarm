import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Checkbox } from "@OpenFarm/ui/components/checkbox";
import { Label } from "@OpenFarm/ui/components/label";
import { ListPlus } from "lucide-react";
import { useState } from "react";

import { FormDialog } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";

/** One thing the standard lists offer, as the farm would call it. */
export interface StandardPick {
  key: string;
  name: string;
  /** Said under the name, where it needs saying. */
  note?: string;
  /** Ticked as the list opens: most farms have it. */
  usual: boolean;
}

/** The standard things to tick, one under another. */
export const PickList = ({
  picks,
  ticked,
  disabled = false,
  onToggle,
}: {
  picks: readonly StandardPick[];
  ticked: readonly string[];
  disabled?: boolean;
  onToggle: (key: string) => void;
}) => (
  <div className="grid gap-2 sm:grid-cols-2">
    {picks.map((one) => (
      <Label
        className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 font-normal"
        key={one.key}
      >
        <Checkbox
          checked={ticked.includes(one.key)}
          className="mt-0.5"
          disabled={disabled}
          onCheckedChange={() => onToggle(one.key)}
        />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span>{one.name}</span>
          {one.note ? (
            <span className="text-muted-foreground text-xs">{one.note}</span>
          ) : null}
        </span>
      </Label>
    ))}
  </div>
);

/** The ticks of a list, and how one is turned. */
export const useTicks = (first: readonly string[]) => {
  const [ticked, setTicked] = useState<string[]>([...first]);
  const toggle = (key: string) =>
    setTicked((now) =>
      now.includes(key) ? now.filter((one) => one !== key) : [...now, key]
    );
  return { ticked, toggle };
};

const PicksDialog = ({
  title,
  hint,
  picks,
  pending,
  onAdd,
  onOpenChange,
}: {
  title: string;
  hint: string;
  picks: readonly StandardPick[];
  pending: boolean;
  onAdd: (keys: string[]) => void;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t, language } = useLanguage();
  const { ticked, toggle } = useTicks(
    picks.filter((one) => one.usual).map((one) => one.key)
  );
  return (
    <FormDialog
      description={hint}
      onOpenChange={onOpenChange}
      onSubmit={() => onAdd(ticked)}
      open
      pending={pending}
      ready={ticked.length > 0}
      submitLabel={
        ticked.length === 0
          ? t("standardPicks.addNone")
          : t("standardPicks.add", {
              count: formatNumber(ticked.length, language),
            })
      }
      title={title}
    >
      <PickList
        disabled={pending}
        onToggle={toggle}
        picks={picks}
        ticked={ticked}
      />
    </FormDialog>
  );
};

/** The standard things the farm does not have yet, a button away while there are any: each ticked or left, since what is on a
 *  list is asked after — every feed is counted each week. */
export const StandardPicks = ({
  label,
  hint,
  picks,
  pending,
  onAdd,
}: {
  label: string;
  hint: string;
  picks: readonly StandardPick[];
  pending: boolean;
  /** Adds them; the list closes once it is done. */
  onAdd: (keys: string[], close: () => void) => void;
}) => {
  const [open, setOpen] = useState(false);
  if (picks.length === 0) {
    return null;
  }
  return (
    <>
      <Button onClick={() => setOpen(true)} type="button" variant="outline">
        <ListPlus aria-hidden data-icon="inline-start" />
        {label}
      </Button>
      {open ? (
        <PicksDialog
          hint={hint}
          onAdd={(keys) => onAdd(keys, () => setOpen(false))}
          onOpenChange={setOpen}
          pending={pending}
          picks={picks}
          title={label}
        />
      ) : null}
    </>
  );
};
