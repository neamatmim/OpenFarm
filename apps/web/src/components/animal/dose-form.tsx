import { daysOfADoseNotPrescribed } from "@OpenFarm/domain";
import { Checkbox } from "@OpenFarm/ui/components/checkbox";
import { Input } from "@OpenFarm/ui/components/input";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { ChoiceCard, FormField, NativeSelect } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { momentOfField } from "@/lib/farm-moment";
import { orpc } from "@/utils/orpc";

/** What the chosen medicine will hold her for: its own days, the Vet's default, or nothing yet — ask the Vet. */
const DoseDays = ({
  product,
  byDefault,
}: {
  product: {
    milkWithdrawalDays: number | null;
    meatWithdrawalDays: number | null;
  };
  byDefault: { milkDays: number | null; meatDays: number | null } | undefined;
}) => {
  const { t } = useLanguage();
  const days = daysOfADoseNotPrescribed(product, {
    milkDays: byDefault?.milkDays ?? null,
    meatDays: byDefault?.meatDays ?? null,
  });
  if (!days) {
    return <p className="text-danger text-sm">{t("dose.askTheVet")}</p>;
  }
  const milk = product.milkWithdrawalDays ?? days.milkWithdrawalDays ?? 0;
  const meat = product.meatWithdrawalDays ?? days.meatWithdrawalDays ?? 0;
  const tookTheDefault =
    days.milkWithdrawalDays !== null || days.meatWithdrawalDays !== null;
  return (
    <p className="bg-muted rounded-md px-3 py-2 text-sm">
      {t(tookTheDefault ? "dose.holdsDefault" : "dose.holdsOwn", {
        milk,
        meat,
      })}
    </p>
  );
};

/**
 * A dose not prescribed as it is being written — which medicine, when, and who advised it — for one animal or a Pen.
 * One form, so the dose given to one cow and to her Pen ask the same things, offer the same medicines and say the same
 * days held.
 */
export const useDoseForm = (open: boolean) => {
  const drugs = useQuery({ ...orpc.drugs.list.queryOptions(), enabled: open });
  const byDefault = useQuery({
    ...orpc.drugs.defaultDays.queryOptions(),
    enabled: open,
  });
  const [productId, setProductId] = useState("");
  const [givenAt, setGivenAt] = useState("");
  const [advice, setAdvice] = useState("");
  const [lotNumber, setLotNumber] = useState("");
  const [beforeHerRecord, setBeforeHerRecord] = useState(false);
  const products = (drugs.data ?? []).filter((one) => one.retiredAt === null);
  const chosen = products.find((one) => one.id === productId);
  const mayBeGiven =
    chosen !== undefined &&
    daysOfADoseNotPrescribed(chosen, {
      milkDays: byDefault.data?.milkDays ?? null,
      meatDays: byDefault.data?.meatDays ?? null,
    }) !== null;
  return {
    products,
    chosen,
    byDefault: byDefault.data,
    productId,
    givenAt,
    advice,
    lotNumber,
    beforeHerRecord,
    setBeforeHerRecord,
    setLotNumber,
    setProductId,
    setGivenAt,
    setAdvice,
    // One from before the app was given on a day, and not now.
    ready: mayBeGiven && advice.trim() !== "" && !(beforeHerRecord && !givenAt),
    /** What is sent: the medicine, the advice, and when — read as the farm's day and time, not the phone's
     *  (lib/farm-moment). */
    sent: () => ({
      productId,
      advice: advice.trim(),
      ...(lotNumber.trim() ? { lotNumber: lotNumber.trim() } : {}),
      ...(beforeHerRecord ? { beforeHerRecord } : {}),
      ...(givenAt ? { givenAt: new Date(momentOfField(givenAt)) } : {}),
    }),
    handleClear: () => {
      setProductId("");
      setGivenAt("");
      setAdvice("");
      setLotNumber("");
      setBeforeHerRecord(false);
    },
  };
};

export type DoseForm = ReturnType<typeof useDoseForm>;

/** The dose form's fields: the medicine and the days it holds her, when it was given, who advised it, and its lot. */
export const DoseFields = ({ form, id }: { form: DoseForm; id: string }) => {
  const { t, language } = useLanguage();
  return (
    <>
      <FormField id={`${id}-product`} label={t("dose.product")}>
        <NativeSelect
          id={`${id}-product`}
          onChange={(event) => form.setProductId(event.target.value)}
          required
          value={form.productId}
        >
          <option value="">{t("dose.pick")}</option>
          {form.products.map((one) => (
            <option key={one.id} value={one.id}>
              {language === "en" ? (one.nameEn ?? one.nameBn) : one.nameBn}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      {form.chosen ? (
        <DoseDays byDefault={form.byDefault} product={form.chosen} />
      ) : null}
      <FormField id={`${id}-when`} label={t("dose.givenAt")}>
        <Input
          id={`${id}-when`}
          onChange={(event) => form.setGivenAt(event.target.value)}
          required={form.beforeHerRecord}
          type="datetime-local"
          value={form.givenAt}
        />
      </FormField>
      <div className="flex flex-col gap-1.5">
        <ChoiceCard htmlFor={`${id}-before`}>
          <Checkbox
            checked={form.beforeHerRecord}
            id={`${id}-before`}
            onCheckedChange={(checked) =>
              form.setBeforeHerRecord(checked === true)
            }
          />
          {t("dose.beforeHerRecord")}
        </ChoiceCard>
        {form.beforeHerRecord ? (
          <p className="text-muted-foreground text-xs">
            {t("dose.beforeHerRecordHint")}
          </p>
        ) : null}
      </div>
      <FormField id={`${id}-advice`} label={t("dose.advice")}>
        <Input
          id={`${id}-advice`}
          maxLength={300}
          onChange={(event) => form.setAdvice(event.target.value)}
          required
          value={form.advice}
        />
      </FormField>
      {/* The vial's batch, for a vaccine above all: what the vaccination register shows an inspector, and how the doses
          of a bad batch are found. */}
      <FormField
        hint={t("dose.lotNumberHint")}
        id={`${id}-lot`}
        label={t("dose.lotNumber")}
      >
        <Input
          id={`${id}-lot`}
          maxLength={60}
          onChange={(event) => form.setLotNumber(event.target.value)}
          value={form.lotNumber}
        />
      </FormField>
    </>
  );
};
