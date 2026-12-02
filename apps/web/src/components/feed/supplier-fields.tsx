import { Button } from "@OpenFarm/ui/components/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@OpenFarm/ui/components/combobox";
import { FieldGroup } from "@OpenFarm/ui/components/field";
import { Input } from "@OpenFarm/ui/components/input";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useId } from "react";

import type { Searchable } from "@/components/counterparties/person-match";
import { matchesTyped } from "@/components/counterparties/person-match";
import { FormField, NativeSelect, WorkedOut } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useMoney } from "@/lib/money";
import { invoiceOfDraft } from "@/lib/supplier-invoice";
import type { SupplierInvoiceDraft } from "@/lib/supplier-invoice";
import { orpc } from "@/utils/orpc";

import { SupplierInvoiceReference } from "./supplier-invoice-reference";

export const REFUSALS = {
  supplier_missing: "suppliers.missing",
  supplier_retired: "suppliers.retiredRefusal",
  supplier_changed: "suppliers.changed",
  supplier_exists: "suppliers.exists",
  supplier_open_orders: "suppliers.openOrders",
  supplier_invoice_days: "suppliers.invoiceDays",
  supplier_invoice_changed: "suppliers.invoiceChanged",
  supplier_invoice_required: "suppliers.invoiceRequired",
  supplier_invoice_purchase: "suppliers.invoicePurchase",
  supplier_invoice_supplier: "suppliers.invoiceSupplier",
  supplier_payment_limit: "suppliers.paymentLimit",
} as const;

export interface SupplierChoice {
  id: string;
  name: string;
  phone: string;
  creditDays: number;
}
/** A supplier as the farm's directory lists him, as far as choosing him needs. */
type Listed = Searchable & {
  id: string;
  creditDays: number;
  purchaseCount: number;
  retiredAt: Date | string | null;
};

/** A supplier chosen whom the directory sent before he was added: his id and name, and nothing yet bought. */
const justAdded = (id: string, name: string): Listed => ({
  id,
  name,
  address: null,
  phone: null,
  creditDays: 0,
  purchaseCount: 0,
  retiredAt: null,
});

const choiceOf = (row: Listed | null): SupplierChoice =>
  row
    ? {
        id: row.id,
        name: row.name,
        phone: row.phone ?? "",
        creditDays: row.creditDays,
      }
    : { id: "", name: "", phone: "", creditDays: 0 };

/** Where he is and his phone, and how often the farm bought from him, under his name in the list. */
const AboutSupplier = ({ row }: { row: Listed }) => {
  const { t } = useLanguage();
  const said = [
    row.address,
    row.phone,
    row.purchaseCount > 0
      ? t("suppliers.purchaseCount", { count: row.purchaseCount })
      : null,
  ].filter(Boolean);
  return said.length > 0 ? (
    <span className="text-muted-foreground block w-full truncate text-xs">
      {said.join(" · ")}
    </span>
  ) : null;
};

/**
 * The supplier of a Feed Order or Feed Purchase, chosen from the farm's directory and from nothing else: searched by
 * name, place or phone as it is typed (the Owner, 2026-12-02), the most bought from first, and a supplier not yet in
 * it added beside. One retired since he was chosen stays in the box, as a sheet written before is still his.
 */
export const SupplierField = ({
  name,
  supplierId,
  onChange,
  onNewSupplier,
  disabled = false,
}: {
  name: string;
  supplierId: string;
  onChange: (supplier: SupplierChoice) => void;
  onNewSupplier: () => void;
  disabled?: boolean;
}) => {
  const { t } = useLanguage();
  const prefix = useId();
  const suppliers = useQuery(orpc.suppliers.list.queryOptions());
  const fieldId = `${prefix}-supplier`;
  const listed: Listed[] = suppliers.data ?? [];
  // One just added may not be in the list the farm last sent: he is still the one chosen, by the name the sheet has.
  const chosen =
    listed.find((row) => row.id === supplierId) ??
    (supplierId ? justAdded(supplierId, name) : null);
  const offered = [
    ...listed.filter((row) => !row.retiredAt || row.id === supplierId),
    ...(chosen && !listed.includes(chosen) ? [chosen] : []),
  ].toSorted(
    (a, b) => b.purchaseCount - a.purchaseCount || a.name.localeCompare(b.name)
  );
  return (
    <FormField id={fieldId} label={t("purchasing.supplier")}>
      {disabled ? (
        <Input id={fieldId} value={name} readOnly />
      ) : (
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <Combobox
              filter={(row: Listed, typed) => matchesTyped(row, typed)}
              isItemEqualToValue={(row: Listed, other: Listed) =>
                row.id === other.id
              }
              itemToStringLabel={(row: Listed) => row.name}
              itemToStringValue={(row: Listed) => row.id}
              items={offered}
              onValueChange={(row: Listed | null) => onChange(choiceOf(row))}
              openOnInputClick
              required
              value={chosen}
            >
              <ComboboxInput
                id={fieldId}
                placeholder={!supplierId && name ? name : t("suppliers.choose")}
              />
              <ComboboxContent>
                <ComboboxEmpty>{t("picker.noMatch")}</ComboboxEmpty>
                <ComboboxList>
                  {(row: Listed) => (
                    <ComboboxItem key={row.id} value={row}>
                      <span className="font-medium">{row.name}</span>
                      <AboutSupplier row={row} />
                    </ComboboxItem>
                  )}
                </ComboboxList>
              </ComboboxContent>
            </Combobox>
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-11 shrink-0 md:h-9"
            onClick={onNewSupplier}
          >
            <Plus aria-hidden data-icon="inline-start" />
            {t("suppliers.new")}
          </Button>
        </div>
      )}
    </FormField>
  );
};

export const SupplierInvoiceFields = ({
  draft,
  onChange,
  receivedOn,
  price,
  creditDays,
  supplierId,
}: {
  draft: SupplierInvoiceDraft;
  onChange: (change: Partial<SupplierInvoiceDraft>) => void;
  receivedOn: string;
  price: string;
  creditDays: number;
  supplierId: string;
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const prefix = useId();
  const shown = invoiceOfDraft(draft, receivedOn, creditDays);
  return (
    <FieldGroup className="gap-4">
      <FormField id={`${prefix}-terms`} label={t("suppliers.paymentTerms")}>
        <NativeSelect
          id={`${prefix}-terms`}
          value={draft.onCredit ? "credit" : "paid"}
          onChange={(event) =>
            onChange({
              onCredit: event.target.value === "credit",
            })
          }
        >
          <option value="paid">{t("suppliers.fullyPaid")}</option>
          <option value="credit">{t("suppliers.credit")}</option>
        </NativeSelect>
      </FormField>
      <SupplierInvoiceReference
        id={`${prefix}-invoice`}
        draft={draft}
        supplierId={supplierId}
        receivedOn={receivedOn}
        onChange={onChange}
      />
      {draft.onCredit || draft.invoiceNumber.trim() ? (
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          <FormField id={`${prefix}-issued`} label={t("suppliers.invoiceDate")}>
            <Input
              id={`${prefix}-issued`}
              type="date"
              required
              readOnly={!!draft.savedInvoiceId}
              value={shown.invoicedOn}
              max={receivedOn}
              onChange={(event) => onChange({ invoicedOn: event.target.value })}
            />
          </FormField>
          <FormField id={`${prefix}-due`} label={t("suppliers.dueOn")}>
            <Input
              id={`${prefix}-due`}
              type="date"
              required
              readOnly={!!draft.savedInvoiceId}
              value={shown.dueOn}
              min={shown.invoicedOn}
              onChange={(event) => onChange({ dueOn: event.target.value })}
            />
          </FormField>
          {draft.onCredit ? (
            <>
              <FormField id={`${prefix}-paid`} label={t("suppliers.paidNow")}>
                <Input
                  id={`${prefix}-paid`}
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  max={Number(price) || undefined}
                  required
                  value={draft.paidNow}
                  onChange={(event) =>
                    onChange({ paidNow: event.target.value })
                  }
                />
              </FormField>
              <WorkedOut>
                {t("suppliers.deliveryOwing")}:{" "}
                {asMoney(Math.max(0, Number(price) - Number(draft.paidNow)))}
              </WorkedOut>
            </>
          ) : null}
        </FieldGroup>
      ) : null}
    </FieldGroup>
  );
};
