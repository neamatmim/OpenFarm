import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { useRef, useState } from "react";

import {
  FormField,
  FormSheet,
  InsetPanel,
  NativeSelect,
} from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import type { client } from "@/utils/orpc";
import { orpc } from "@/utils/orpc";

export type Person = Awaited<
  ReturnType<typeof client.counterparties.list>
>[number];

/** What a person is to the farm, in words: animals bought from him, sold to him, supplies and wages. */
export const WhatHeIs = ({ person }: { person: Person }) => {
  const { t, language } = useLanguage();
  const said = (
    [
      ["sold", "counterparties.sold"],
      ["bought", "counterparties.bought"],
      ["supplies", "counterparties.supplies"],
      ["paid", "counterparties.paid"],
      ["money", "counterparties.money"],
    ] as const
  ).flatMap(([key, word]) =>
    person[key] > 0
      ? [t(word, { count: formatNumber(person[key], language) })]
      : []
  );
  return (
    <span className="text-muted-foreground text-xs">
      {said.length > 0 ? said.join(" · ") : t("counterparties.nothingYet")}
    </span>
  );
};

/**
 * His other numbers beside the main one (the Owner, 2026-12-02): a box each, taken away with its ×, and another added
 * at the foot. Blank boxes are let go when he is saved.
 */
const OtherPhones = ({
  phones,
  onChange,
}: {
  phones: string[];
  onChange: (phones: string[]) => void;
}) => {
  const { t, language } = useLanguage();
  // A box added is the box typed into next: the newest one takes the cursor as it is drawn.
  const added = useRef(false);
  const takeTheCursor = (box: HTMLInputElement | null) => {
    if (box && added.current) {
      added.current = false;
      box.focus();
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">
        {t("counterparties.otherPhones")}
      </span>
      {phones.map((one, index) => (
        // oxlint-disable-next-line react/no-array-index-key -- boxes being typed into have nothing else to go by
        <div className="flex gap-2" key={index}>
          <Input
            aria-label={t("counterparties.otherPhone", {
              count: formatNumber(index + 1, language),
            })}
            autoComplete="off"
            className="min-w-0 flex-1"
            inputMode="tel"
            maxLength={20}
            ref={index === phones.length - 1 ? takeTheCursor : undefined}
            onChange={(event) =>
              onChange(
                phones.map((was, at) =>
                  at === index ? event.target.value : was
                )
              )
            }
            value={one}
          />
          <Button
            aria-label={t("counterparties.removePhone")}
            onClick={() => onChange(phones.filter((_, at) => at !== index))}
            size="icon"
            type="button"
            variant="ghost"
          >
            <X aria-hidden />
          </Button>
        </div>
      ))}
      <Button
        className="self-start"
        onClick={() => {
          added.current = true;
          onChange([...phones, ""]);
        }}
        size="sm"
        type="button"
        variant="outline"
      >
        <Plus aria-hidden data-icon="inline-start" />
        {t("counterparties.addPhone")}
      </Button>
    </div>
  );
};

/** His name, place and phone put right, with why. */
export const EditPersonSheet = ({
  person,
  onClose,
  onNameTaken,
}: {
  person: Person | null;
  onClose: () => void;
  /** The name typed is another record's: the page offers to make the two one. */
  onNameTaken: (otherId: string) => void;
}) => {
  const { t } = useLanguage();
  const refused = useRefused();
  const [name, setName] = useState(person?.name ?? "");
  const [address, setAddress] = useState(person?.address ?? "");
  const [phone, setPhone] = useState(person?.phone ?? "");
  // Missing from a list a phone kept from before a man could have more than one number: none.
  const [others, setOthers] = useState<string[]>(person?.otherPhones ?? []);
  const [reason, setReason] = useState("");
  const putRight = useMutation(
    orpc.counterparties.putRight.mutationOptions({
      onSuccess: () => {
        toast.success(t("counterparties.putRight"));
        onClose();
      },
      onError: (error) => {
        const { data } = error as {
          data?: { refusal?: string; otherId?: string };
        };
        refused(error);
        // Another record goes by that name: the page offers to make the two one, where the Owner may.
        if (data?.refusal === "name_taken" && data.otherId) {
          onNameTaken(data.otherId);
        }
      },
    })
  );
  return (
    <FormSheet
      description={t("counterparties.editHint")}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      onSubmit={() =>
        person &&
        putRight.mutate({
          id: person.id,
          name,
          address: address.trim() || null,
          phone: phone.trim() || null,
          otherPhones: others.map((one) => one.trim()).filter(Boolean),
          reason,
        })
      }
      open={person !== null}
      pending={putRight.isPending}
      ready={name.trim() !== "" && reason.trim() !== ""}
      submitLabel={t("counterparties.save")}
      title={t("counterparties.editTitle", { name: person?.name ?? "" })}
    >
      <FormField id="person-name" label={t("counterparties.col.name")}>
        <Input
          autoComplete="off"
          id="person-name"
          maxLength={120}
          onChange={(event) => setName(event.target.value)}
          value={name}
        />
      </FormField>
      <FormField id="person-place" label={t("counterparties.col.place")}>
        <Input
          autoComplete="off"
          id="person-place"
          maxLength={200}
          onChange={(event) => setAddress(event.target.value)}
          value={address}
        />
      </FormField>
      <FormField id="person-phone" label={t("counterparties.col.phone")}>
        <Input
          autoComplete="off"
          id="person-phone"
          inputMode="tel"
          maxLength={20}
          onChange={(event) => setPhone(event.target.value)}
          value={phone}
        />
      </FormField>
      <OtherPhones onChange={setOthers} phones={others} />
      <FormField id="person-reason" label={t("counterparties.reason")}>
        <Input
          autoComplete="off"
          id="person-reason"
          maxLength={300}
          onChange={(event) => setReason(event.target.value)}
          value={reason}
        />
      </FormField>
    </FormSheet>
  );
};

/**
 * Two records of one man made one: the one opened from is merged into the one chosen, which keeps its name and takes
 * the other's place and phone where it had none. Names that look like his are offered first. The Owner's alone.
 */
export const MergePeopleSheet = ({
  from,
  people,
  firstChoice,
  onClose,
}: {
  from: Person | null;
  people: readonly Person[];
  /** The record offered first: a look-alike, or the one whose name was typed. */
  firstChoice: string | null;
  onClose: () => void;
}) => {
  const { t } = useLanguage();
  const refused = useRefused();
  const alike = new Set(
    from ? [...from.lookAlike, ...(from.samePhone ?? [])] : undefined
  );
  const others = people
    .filter((one) => one.id !== from?.id)
    .toSorted(
      (a, b) =>
        Number(alike.has(b.id)) - Number(alike.has(a.id)) ||
        a.name.localeCompare(b.name)
    );
  const [intoId, setIntoId] = useState(
    firstChoice ?? from?.samePhone?.[0] ?? from?.lookAlike[0] ?? ""
  );
  const [reason, setReason] = useState("");
  const into = others.find((one) => one.id === intoId);
  const merge = useMutation(
    orpc.counterparties.merge.mutationOptions({
      onSuccess: () => {
        toast.success(t("counterparties.merged"));
        onClose();
      },
      onError: refused,
    })
  );
  return (
    <FormSheet
      description={t("counterparties.mergeHint")}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      onSubmit={() => from && merge.mutate({ fromId: from.id, intoId, reason })}
      open={from !== null}
      pending={merge.isPending}
      ready={intoId !== "" && reason.trim() !== ""}
      submitLabel={t("counterparties.merge")}
      title={t("counterparties.mergeTitle", { name: from?.name ?? "" })}
    >
      <FormField id="merge-into" label={t("counterparties.mergeInto")}>
        <NativeSelect
          id="merge-into"
          onChange={(event) => setIntoId(event.target.value)}
          value={intoId}
        >
          <option value="">—</option>
          {others.map((one) => (
            <option key={one.id} value={one.id}>
              {alike.has(one.id) ? `★ ${one.name}` : one.name}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      {from && into ? (
        <InsetPanel className="flex flex-col gap-2 text-sm">
          <p>
            {t("counterparties.mergeSays", {
              from: from.name,
              into: into.name,
            })}
          </p>
          <span className="flex flex-col">
            <span className="font-medium">{from.name}</span>
            <WhatHeIs person={from} />
          </span>
          <span className="flex flex-col">
            <span className="font-medium">{into.name}</span>
            <WhatHeIs person={into} />
          </span>
        </InsetPanel>
      ) : null}
      <FormField id="merge-reason" label={t("counterparties.reason")}>
        <Input
          autoComplete="off"
          id="merge-reason"
          maxLength={300}
          onChange={(event) => setReason(event.target.value)}
          value={reason}
        />
      </FormField>
    </FormSheet>
  );
};
