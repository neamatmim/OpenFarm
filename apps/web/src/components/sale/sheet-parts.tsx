import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { useId, useState } from "react";

import { NewPersonDialog } from "@/components/counterparties/new-person-dialog";
import { NumberNotHis } from "@/components/counterparties/number-not-his";
import { PersonPicker } from "@/components/counterparties/person-picker";
import { PhoneBelongsTo } from "@/components/counterparties/phone-belongs-to";
import { SECTION_TITLE } from "@/components/page";
import { FormField } from "@/components/page-kit";
import { BuyerOwes } from "@/components/receivable-fields";
import { useLanguage } from "@/i18n/language-provider";

// What every sheet that sells or promises an animal asks the same way: who the buyer is, and what carries her.

/** A part of the sheet with a name, and — for the buyer — the button that fills it in from the last sale. */
export const SheetPart = ({
  title,
  action,
  children,
}: {
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) => {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-4 border-t pt-5 first:border-t-0 first:pt-0"
    >
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
        <h3 className={SECTION_TITLE} id={id}>
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
};

/** One text box of the sheet, labeled. */
export const TextField = ({
  id,
  label,
  value,
  onChange,
  maxLength,
  required = false,
  hint,
  inputMode,
  type,
  step,
}: {
  id: string;
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
  required?: boolean;
  hint?: ReactNode;
  inputMode?: "decimal" | "numeric" | "tel";
  type?: "number";
  step?: string;
}) => (
  <FormField hint={hint} id={id} label={label}>
    <Input
      autoComplete="off"
      id={id}
      inputMode={inputMode}
      maxLength={maxLength}
      min={type === "number" ? 0 : undefined}
      onChange={(event) => onChange(event.target.value)}
      required={required}
      step={step}
      type={type}
      value={value}
    />
  </FormField>
);

/** A buyer written down here, his name spelled once and right: the sale fills itself in with him. */
const NewBuyer = ({
  onAdded,
}: {
  onAdded: (patch: {
    buyerName: string;
    buyerId: string;
    buyerAddress: string;
    buyerPhone: string;
  }) => void;
}) => {
  const { t } = useLanguage();
  const [adding, setAdding] = useState(false);
  return (
    <>
      <Button
        className="self-start"
        onClick={() => setAdding(true)}
        size="sm"
        type="button"
        variant="outline"
      >
        <Plus aria-hidden data-icon="inline-start" />
        {t("counterparties.newBuyer")}
      </Button>
      <NewPersonDialog
        onAdded={(person) =>
          onAdded({
            buyerName: person.name,
            buyerId: person.id,
            buyerAddress: person.address ?? "",
            buyerPhone: person.phone ?? "",
          })
        }
        onOpenChange={setAdding}
        open={adding}
        who="buyer"
      />
    </>
  );
};

/** The buyer as a sheet holds him. */
export interface BuyerTyped {
  buyerName: string;
  /** The buyer chosen from the farm's list, where he was: that man, whatever the name box says. */
  buyerId: string;
  buyerAddress: string;
  buyerPhone: string;
}

export const NO_BUYER: BuyerTyped = {
  buyerName: "",
  buyerId: "",
  buyerAddress: "",
  buyerPhone: "",
};

/** The buyer as the farm is sent him. */
export const buyerSent = (typed: BuyerTyped) => ({
  ...(typed.buyerId ? { id: typed.buyerId } : {}),
  name: typed.buyerName,
  address: typed.buyerAddress || undefined,
  phone: typed.buyerPhone || undefined,
});

/** Who he is: chosen from the farm's list or written down, with what he owes already, and whose number was typed. */
export const BuyerFields = ({
  idPrefix,
  typed,
  onEdit,
}: {
  idPrefix: string;
  typed: BuyerTyped;
  onEdit: (patch: Partial<BuyerTyped>) => void;
}) => {
  const { t } = useLanguage();
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-2">
          <FormField id={`${idPrefix}-buyer`} label={t("sale.buyerName")}>
            <PersonPicker
              as="buyer"
              chosenId={typed.buyerId}
              id={`${idPrefix}-buyer`}
              name={typed.buyerName}
              onChoose={(him) =>
                onEdit({
                  buyerName: him.name,
                  buyerId: him.id,
                  buyerAddress: typed.buyerAddress || (him.address ?? ""),
                  buyerPhone: typed.buyerPhone || (him.phone ?? ""),
                })
              }
              // Typed over, the man chosen is let go: the name is what stands now.
              onType={(buyerName) => onEdit({ buyerName, buyerId: "" })}
              required
            />
          </FormField>
          <BuyerOwes name={typed.buyerName} />
          <NewBuyer onAdded={onEdit} />
        </div>
        <TextField
          id={`${idPrefix}-address`}
          label={t("sale.buyerAddress")}
          maxLength={200}
          onChange={(buyerAddress) => onEdit({ buyerAddress })}
          value={typed.buyerAddress}
        />
        <TextField
          id={`${idPrefix}-phone`}
          inputMode="tel"
          label={t("sale.buyerPhone")}
          maxLength={20}
          onChange={(buyerPhone) => onEdit({ buyerPhone })}
          value={typed.buyerPhone}
        />
      </div>
      <PhoneBelongsTo
        name={typed.buyerName}
        onUse={(him) =>
          onEdit({
            buyerName: him.name,
            buyerId: him.id,
            buyerAddress: typed.buyerAddress || (him.address ?? ""),
          })
        }
        phone={typed.buyerPhone}
      />
      <NumberNotHis chosenId={typed.buyerId} phone={typed.buyerPhone} />
    </>
  );
};

/** What carries her, as a sheet holds it: the lorry's papers are made from it. */
export interface TransportTyped {
  destination: string;
  vehicle: string;
  driver: string;
}

export const TransportFields = ({
  idPrefix,
  typed,
  onEdit,
}: {
  idPrefix: string;
  typed: TransportTyped;
  onEdit: (patch: Partial<TransportTyped>) => void;
}) => {
  const { t } = useLanguage();
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <TextField
        id={`${idPrefix}-destination`}
        label={t("sale.destination")}
        maxLength={200}
        onChange={(destination) => onEdit({ destination })}
        required
        value={typed.destination}
      />
      <TextField
        id={`${idPrefix}-vehicle`}
        label={t("sale.vehicle")}
        maxLength={60}
        onChange={(vehicle) => onEdit({ vehicle })}
        required
        value={typed.vehicle}
      />
      <TextField
        id={`${idPrefix}-driver`}
        label={t("sale.driver")}
        maxLength={120}
        onChange={(driver) => onEdit({ driver })}
        required
        value={typed.driver}
      />
    </div>
  );
};
