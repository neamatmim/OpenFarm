import { Button } from "@OpenFarm/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@OpenFarm/ui/components/dropdown-menu";
import { useNavigate } from "@tanstack/react-router";
import {
  Eye,
  HandCoins,
  Milk,
  PackagePlus,
  PawPrint,
  Plus,
  Store,
} from "lucide-react";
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

/**
 * "Write", from any page: what happened, chosen by what it was rather than by which page it belongs to, and its form opens
 * there. What was seen of an animal is written where the reader stands. Whoever does not run the farm has that one thing to
 * write outside their work, so the button opens it at once.
 */
export const WriteMenu = ({ roles }: { roles: readonly Role[] }) => {
  const t = useT();
  const navigate = useNavigate();
  const [seeing, setSeeing] = useState(false);
  if (roles.length === 0) {
    return null;
  }
  const words = (
    <>
      <Plus aria-hidden />
      <span className="hidden sm:inline">{t("write.open")}</span>
    </>
  );
  return (
    <>
      {isFor("runsTheFarm", roles) ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button aria-label={t("write.open")} className="px-2.5 sm:px-3" />
            }
          >
            {words}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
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
        <Button
          aria-label={t("write.sighting")}
          className="px-2.5 sm:px-3"
          onClick={() => setSeeing(true)}
          type="button"
        >
          <Eye aria-hidden />
          <span className="hidden sm:inline">{t("write.sighting")}</span>
        </Button>
      )}
      <SightingOfAny onOpenChange={setSeeing} open={seeing} />
    </>
  );
};
