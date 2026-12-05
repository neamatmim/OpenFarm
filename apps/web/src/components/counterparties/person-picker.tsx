import { formatNumber } from "@OpenFarm/i18n";
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from "@OpenFarm/ui/components/autocomplete";
import { Button } from "@OpenFarm/ui/components/button";
import { useQuery } from "@tanstack/react-query";
import { CircleCheck } from "lucide-react";

import { useLanguage } from "@/i18n/language-provider";
import { orpc } from "@/utils/orpc";

import type { CountedFirst, DealtAs, Pickable } from "./person-match";
import { oftenAs, peopleMatching } from "./person-match";

/** What the count under his name says, on each side of the farm. */
const OFTEN = {
  seller: "counterparties.sold",
  buyer: "counterparties.bought",
  supplier: "counterparties.supplies",
  money: "counterparties.money",
} as const;

/**
 * What one offered person says under his name: where he is, his phone, and how often the farm dealt with him — under
 * the Category chosen, where money was written with him there.
 */
const AboutHim = ({
  one,
  as,
  inFirst,
}: {
  one: Pickable;
  as: DealtAs;
  inFirst: number;
}) => {
  const { t, language } = useLanguage();
  const often = oftenAs(one, as);
  const said = [
    one.address,
    one.phone,
    inFirst > 0
      ? t("counterparties.inCategory", {
          count: formatNumber(inFirst, language),
        })
      : null,
    inFirst === 0 && often > 0
      ? t(OFTEN[as], { count: formatNumber(often, language) })
      : null,
  ].filter(Boolean);
  return said.length > 0 ? (
    <span className="text-muted-foreground block w-full truncate text-xs">
      {said.join(" · ")}
    </span>
  ) : null;
};

/** The press that lets a chosen man go, keeping his name as typed. */
const Chosen = ({ onLetGo }: { onLetGo: () => void }) => {
  const { t } = useLanguage();
  return (
    <span className="text-success flex items-center gap-1.5 text-xs">
      <CircleCheck aria-hidden className="size-3.5" />
      {t("counterparties.chosen")}
      <Button
        className="h-auto px-1 py-0 text-xs"
        onClick={onLetGo}
        type="button"
        variant="link"
      >
        {t("counterparties.unchoose")}
      </Button>
    </span>
  );
};

/**
 * The seller's or the buyer's name, typed — and the people the farm has offered as it is (the Owner, 2026-12-02):
 * chosen from them, the record is that man and no other, whatever the name says; typed over afterwards, he is let go
 * and the name stands. A name nobody has is a new man, as it always was. Arrows and Enter choose without a mouse.
 */
export const PersonPicker = ({
  id,
  as,
  name,
  chosenId,
  required = false,
  first,
  onType,
  onChoose,
}: {
  id: string;
  as: DealtAs;
  name: string;
  /** The man chosen, while he is. */
  chosenId: string;
  required?: boolean;
  /** Some of them counted before everybody, the most first: money written with them under the Category chosen. */
  first?: CountedFirst;
  onType: (name: string) => void;
  onChoose: (him: Pickable) => void;
}) => {
  const people = useQuery(orpc.counterparties.list.queryOptions());
  const offered = peopleMatching(people.data ?? [], name, as, first);
  return (
    <div className="flex flex-col gap-1.5">
      <Autocomplete
        filteredItems={offered}
        itemToStringValue={(one: Pickable) => one.name}
        items={offered}
        // Pressed into, the people dealt with most are offered before a letter is typed.
        openOnInputClick
        onValueChange={(value, details) => {
          // A man pressed in the list is chosen by his own row: names are one to a man, so it is him.
          const pressed =
            details.reason === "item-press"
              ? offered.find((one) => one.name === value)
              : undefined;
          if (pressed) {
            onChoose(pressed);
            return;
          }
          onType(value);
        }}
        value={name}
      >
        <AutocompleteInput id={id} maxLength={120} required={required} />
        <AutocompleteContent>
          <AutocompleteList>
            {(one: Pickable) => (
              <AutocompleteItem key={one.id} value={one}>
                <span className="font-medium">{one.name}</span>
                <AboutHim as={as} inFirst={first?.get(one.id) ?? 0} one={one} />
              </AutocompleteItem>
            )}
          </AutocompleteList>
        </AutocompleteContent>
      </Autocomplete>
      {chosenId ? <Chosen onLetGo={() => onType(name)} /> : null}
    </div>
  );
};
