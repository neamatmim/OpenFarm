import { Input } from "@OpenFarm/ui/components/input";
import { useMutation } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { useState } from "react";

import { FormDialog, FormField } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

/** A person as the farm has just written him down: what the sheet that asked for him fills itself in with. */
export interface Added {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
}

/** Who is being added, which says what the dialog is called. */
type Who = "seller" | "buyer" | "person";

const TITLE = {
  seller: "counterparties.newSeller",
  buyer: "counterparties.newBuyer",
  person: "counterparties.newPerson",
} as const;

/** A submit inside the dialog stays the dialog's: React carries it up through the portal to whatever form opened it,
 *  which would take an animal in, or sell one, with the person. */
const keepTheSubmit = (event: FormEvent) => event.stopPropagation();

/**
 * A seller, a buyer or anybody the farm deals with, written down before anything is bought from or sold to him — his
 * name spelled once and right, his place and phone — as "নতুন যাত্রা" writes an outing (the Owner, 2026-12-02). A name
 * another record goes by is refused. What was added goes back to the sheet that asked, to fill itself in with.
 */
export const NewPersonDialog = ({
  who,
  open,
  onOpenChange,
  onAdded,
}: {
  who: Who;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded?: (person: Added) => void;
}) => {
  const { t } = useLanguage();
  const refused = useRefused();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const add = useMutation(
    orpc.counterparties.add.mutationOptions({
      onSuccess: (person) => {
        toast.success(t("counterparties.added", { name: person.name }));
        setName("");
        setAddress("");
        setPhone("");
        onOpenChange(false);
        onAdded?.(person);
      },
      onError: refused,
    })
  );
  return (
    <div className="contents" onSubmit={keepTheSubmit}>
      <FormDialog
        description={t("counterparties.newHint")}
        onOpenChange={onOpenChange}
        onSubmit={() =>
          add.mutate({
            name,
            address: address.trim() || null,
            phone: phone.trim() || null,
          })
        }
        open={open}
        pending={add.isPending}
        ready={name.trim() !== ""}
        submitLabel={t("counterparties.add")}
        title={t(TITLE[who])}
      >
        <FormField id="new-person-name" label={t("counterparties.col.name")}>
          <Input
            autoComplete="off"
            id="new-person-name"
            maxLength={120}
            onChange={(event) => setName(event.target.value)}
            value={name}
          />
        </FormField>
        <FormField id="new-person-place" label={t("counterparties.col.place")}>
          <Input
            autoComplete="off"
            id="new-person-place"
            maxLength={200}
            onChange={(event) => setAddress(event.target.value)}
            value={address}
          />
        </FormField>
        <FormField id="new-person-phone" label={t("counterparties.col.phone")}>
          <Input
            autoComplete="off"
            id="new-person-phone"
            inputMode="tel"
            maxLength={20}
            onChange={(event) => setPhone(event.target.value)}
            value={phone}
          />
        </FormField>
      </FormDialog>
    </div>
  );
};
