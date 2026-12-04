import { Button } from "@OpenFarm/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@OpenFarm/ui/components/dropdown-menu";
import { useNavigate } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  Eye,
  HandCoins,
  Milk,
  PackagePlus,
  PawPrint,
  Plus,
  Store,
} from "lucide-react";
import type { ComponentProps } from "react";
import { useState } from "react";

import { SightingOfAny } from "@/components/report-sighting";
import { useT } from "@/i18n/language-provider";

import type { Role } from "./navigation";
import { isFor } from "./navigation";

/** What is written down most on a farm, in the order a day brings it, each where its own page keeps it. */
const WRITTEN = [
  { to: "/milk", label: "write.milk", icon: Milk },
  { to: "/feed", label: "write.feed", icon: PackagePlus },
  { to: "/money", label: "write.money", icon: HandCoins },
  { to: "/intakes", label: "write.intake", icon: PawPrint },
  { to: "/sales", label: "write.sale", icon: Store },
] as const;

/** A press on the phone's bar, as tall as its places and with its word under it. */
const BAR_PRESS =
  "focus-visible:ring-ring text-primary flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-xs font-medium outline-none focus-visible:ring-2";

/** What is pressed: a button in the desk's top bar, or one of the places on a phone's bottom bar. */
const Press = ({
  bar,
  icon: Icon,
  word,
  ...props
}: {
  bar: boolean;
  icon: LucideIcon;
  word: string;
} & ComponentProps<"button">) =>
  bar ? (
    <button
      {...props}
      className={BAR_PRESS}
      data-slot="bottom-bar-item"
      type="button"
    >
      <span className="bg-primary text-primary-foreground grid h-7 w-12 place-items-center rounded-full">
        <Icon aria-hidden className="size-5" />
      </span>
      <span className="max-w-full truncate">{word}</span>
    </button>
  ) : (
    <Button {...props} type="button">
      <Icon aria-hidden data-icon="inline-start" />
      {word}
    </Button>
  );

/**
 * "Write", from any page: what happened, chosen by what it was rather than by which page it belongs to, and its form opens
 * there. What was seen of an animal is written where the reader stands. Whoever does not run the farm has that one thing to
 * write outside their work, so the button opens it at once. In the top bar on a desk, and on a phone among the places at the
 * thumb, where the top bar's room is the sync status's.
 */
export const WriteMenu = ({
  roles,
  bar = false,
}: {
  roles: readonly Role[];
  /** Drawn as a place on the phone's bottom bar. */
  bar?: boolean;
}) => {
  const t = useT();
  const navigate = useNavigate();
  const [seeing, setSeeing] = useState(false);
  if (roles.length === 0) {
    return null;
  }
  return (
    <>
      {isFor("runsTheFarm", roles) ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Press bar={bar} icon={Plus} word={t("write.open")} />}
          />
          <DropdownMenuContent
            align={bar ? "center" : "end"}
            className="w-60"
            side={bar ? "top" : "bottom"}
          >
            {WRITTEN.map(({ to, label, icon: Icon }) => (
              <DropdownMenuItem
                className="min-h-11 md:min-h-9"
                key={to}
                onClick={() =>
                  to === "/intakes"
                    ? navigate({ to })
                    : navigate({ to, search: { write: true } })
                }
              >
                <Icon aria-hidden />
                {t(label)}
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem
              className="min-h-11 md:min-h-9"
              onClick={() => setSeeing(true)}
            >
              <Eye aria-hidden />
              {t("write.sighting")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <Press
          bar={bar}
          icon={Eye}
          onClick={() => setSeeing(true)}
          word={t(bar ? "write.seen" : "write.sighting")}
        />
      )}
      <SightingOfAny onOpenChange={setSeeing} open={seeing} />
    </>
  );
};
