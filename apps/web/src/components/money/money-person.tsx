import { looksLikeButIsNot, sameName } from "@OpenFarm/domain";
import { Input } from "@OpenFarm/ui/components/input";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { PersonPicker } from "@/components/counterparties/person-picker";
import { PhoneBelongsTo } from "@/components/counterparties/phone-belongs-to";
import { Notice } from "@/components/page";
import { FormField } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { orpc } from "@/utils/orpc";

/** How often money under this Category was written with each person: whom the picker offers first. */
const useFirstIn = (categoryId: string) => {
  const counted = useQuery(
    orpc.money.peopleIn.queryOptions({ input: { categoryId } })
  );
  return useMemo(
    () => new Map((counted.data ?? []).map((one) => [one.id, one.many])),
    [counted.data]
  );
};

/**
 * Who money went to or came from, typed or chosen from the farm's people (the Owner, 2026-12-05): those money under
 * this Category was written with first, then whoever money was written with most. Chosen, the name is his exactly, so
 * the farm finds him and not a second of him; a name nobody has is still typed, and is a new person.
 */
export const MoneyPersonField = ({
  id,
  categoryId,
  value,
  onChange,
}: {
  id: string;
  categoryId: string;
  value: string;
  onChange: (value: string) => void;
}) => {
  const first = useFirstIn(categoryId);
  // The man chosen, while the box still says his name: typed over, cleared, or a new entry started, he is let go.
  const [chosen, setChosen] = useState<{ id: string; name: string } | null>(
    null
  );
  return (
    <PersonPicker
      as="money"
      chosenId={chosen && sameName(chosen.name, value) ? chosen.id : ""}
      first={first}
      id={id}
      name={value}
      onChoose={(him) => {
        setChosen({ id: him.id, name: him.name });
        onChange(him.name);
      }}
      onType={(name) => {
        setChosen(null);
        onChange(name);
      }}
      required
    />
  );
};

/**
 * Said under a name typed that nobody has, where somebody has one a space, a dot or a letter from it: him, or somebody
 * new? Asked before one man's money is split between two records. Nothing for a name nobody's looks like.
 */
export const LookAlikeNotice = ({ name }: { name: string }) => {
  const { t } = useLanguage();
  const people = useQuery(orpc.counterparties.list.queryOptions());
  const known = people.data ?? [];
  if (name.trim() === "" || known.some((one) => sameName(one.name, name))) {
    return null;
  }
  const alike = known
    .filter((one) => looksLikeButIsNot(name, one.name))
    .map((one) => one.name);
  return alike.length > 0 ? (
    <Notice
      title={t("byHand.lookAlike", { names: alike.join("”, “") })}
      tone="info"
    />
  ) : null;
};

/**
 * Whether the name typed is somebody the farm has not got yet: only then are his mobile and area asked. Somebody it has
 * keeps what it has of him, which a sheet never writes over; it is put right on the people page, with why.
 */
export const useIsANewPerson = (name: string): boolean => {
  const people = useQuery(orpc.counterparties.list.queryOptions());
  return (
    name.trim() !== "" &&
    people.data !== undefined &&
    !people.data.some((one) => sameName(one.name, name))
  );
};

/** What is asked of somebody new: his mobile and his area, both his to leave out. */
export interface NewPersonTyped {
  phone: string;
  place: string;
}

/**
 * The mobile and the area of somebody money is written with for the first time (the Owner, 2026-12-05), neither
 * required — an electricity bill or a van hired once needs no number. A mobile the farm already has under another name
 * asks whether it is him, and with one press makes it him, as the Intake and the Sale sheets do.
 */
export const NewPersonDetails = ({
  name,
  typed,
  onType,
  onUse,
}: {
  name: string;
  typed: NewPersonTyped;
  onType: (patch: Partial<NewPersonTyped>) => void;
  /** Him whose number it is, chosen instead of the name typed. */
  onUse: (name: string) => void;
}) => {
  const { t } = useLanguage();
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="entry-phone" label={t("byHand.phone")}>
          <Input
            autoComplete="off"
            id="entry-phone"
            inputMode="tel"
            maxLength={20}
            onChange={(event) => onType({ phone: event.target.value })}
            value={typed.phone}
          />
        </FormField>
        <FormField id="entry-place" label={t("byHand.place")}>
          <Input
            autoComplete="off"
            id="entry-place"
            maxLength={200}
            onChange={(event) => onType({ place: event.target.value })}
            value={typed.place}
          />
        </FormField>
      </div>
      <PhoneBelongsTo
        name={name}
        onUse={(him) => onUse(him.name)}
        phone={typed.phone}
      />
    </>
  );
};
