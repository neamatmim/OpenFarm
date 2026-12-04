import { farmDayOf } from "@OpenFarm/domain";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { FormField, FormSheet } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

export type CropRow = Awaited<ReturnType<typeof orpc.crops.list.call>>[number];

/** What a Crop's form is filled with: what is said of it now, or nothing for a new one. */
type Said = Pick<
  CropRow,
  "name" | "field" | "landDecimals" | "startedOn" | "endedOn" | "note"
> & { id: string };

/** What the form starts with. */
const typedOf = (crop: Said | undefined, today: string) => ({
  name: crop?.name ?? "",
  field: crop?.field ?? "",
  land: crop?.landDecimals ? String(crop.landDecimals) : "",
  startedOn: crop?.startedOn ?? today,
  endedOn: crop?.endedOn ?? "",
  note: crop?.note ?? "",
});

/** What it sends: a box left empty says nothing. */
const saidOf = (typed: ReturnType<typeof typedOf>) => ({
  name: typed.name.trim(),
  field: typed.field.trim() || null,
  landDecimals: Number(typed.land) > 0 ? Number(typed.land) : null,
  startedOn: typed.startedOn,
  endedOn: typed.endedOn || null,
  note: typed.note.trim() || null,
});

/** A Crop begun, or what is said of one put right: its name, its land, its days. A new one opens on its own page. */
export const CropSheet = ({
  crop,
  onClose,
}: {
  crop?: Said;
  onClose: () => void;
}) => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const refused = useRefused();
  const today = farmDayOf(new Date());
  const [typed, setTyped] = useState(() => typedOf(crop, today));
  const set = (key: keyof typeof typed) => (value: string) =>
    setTyped((current) => ({ ...current, [key]: value }));
  const saved = () => {
    toast.success(t("crops.saved"));
    onClose();
  };
  const create = useMutation(
    orpc.crops.create.mutationOptions({
      onError: refused,
      onSuccess: async (made) => {
        saved();
        await navigate({ to: "/crops/$cropId", params: { cropId: made.id } });
      },
    })
  );
  const update = useMutation(
    orpc.crops.update.mutationOptions({ onError: refused, onSuccess: saved })
  );
  const said = saidOf(typed);
  return (
    <FormSheet
      description={t("crops.sheetHint")}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      onSubmit={() =>
        crop ? update.mutate({ id: crop.id, ...said }) : create.mutate(said)
      }
      open
      pending={create.isPending || update.isPending}
      ready={said.name !== "" && said.startedOn !== ""}
      submitLabel={t(crop ? "crops.saveIt" : "crops.begin")}
      title={t(crop ? "crops.edit" : "crops.begin")}
    >
      <FormField id="crop-name" label={t("crops.name")}>
        <Input
          autoComplete="off"
          id="crop-name"
          maxLength={120}
          onChange={(event) => set("name")(event.target.value)}
          placeholder={t("crops.nameLike")}
          required
          value={typed.name}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="crop-field" label={t("crops.field")}>
          <Input
            autoComplete="off"
            id="crop-field"
            maxLength={120}
            onChange={(event) => set("field")(event.target.value)}
            value={typed.field}
          />
        </FormField>
        <FormField
          hint={t("crops.landHint")}
          id="crop-land"
          label={t("crops.land")}
        >
          <Input
            id="crop-land"
            inputMode="decimal"
            min={0}
            onChange={(event) => set("land")(event.target.value)}
            step="0.1"
            type="number"
            value={typed.land}
          />
        </FormField>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="crop-started" label={t("crops.startedOn")}>
          <Input
            id="crop-started"
            max={today}
            onChange={(event) => set("startedOn")(event.target.value)}
            required
            type="date"
            value={typed.startedOn}
          />
        </FormField>
        {crop ? (
          <FormField
            hint={t("crops.endedHint")}
            id="crop-ended"
            label={t("crops.endedOn")}
          >
            <Input
              id="crop-ended"
              max={today}
              min={typed.startedOn}
              onChange={(event) => set("endedOn")(event.target.value)}
              type="date"
              value={typed.endedOn}
            />
          </FormField>
        ) : null}
      </div>
      <FormField id="crop-note" label={t("held.note")}>
        <Input
          id="crop-note"
          maxLength={300}
          onChange={(event) => set("note")(event.target.value)}
          value={typed.note}
        />
      </FormField>
    </FormSheet>
  );
};
