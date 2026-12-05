import { looksLikeButIsNot, sameName } from "@OpenFarm/domain";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { PersonPicker } from "@/components/counterparties/person-picker";
import { Notice } from "@/components/page";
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
