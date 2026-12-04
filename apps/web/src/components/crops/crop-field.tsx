import { useQuery } from "@tanstack/react-query";

import { FormField, NativeSelect } from "@/components/page-kit";
import { useLanguage } from "@/i18n/language-provider";
import { orpc } from "@/utils/orpc";

/** The farm's Crops a record may be said to be of: those that gave a feed, where it is feed sold; nothing until read. */
export const useCropsToName = (gaveFeedItemId?: string) => {
  const crops = useQuery(orpc.crops.list.queryOptions());
  const all = crops.data ?? [];
  return gaveFeedItemId === undefined
    ? all
    : all.filter((one) =>
        one.feeds.some((feed) => feed.feedItemId === gaveFeedItemId)
      );
};

/** Which Crop it is of, or none: not asked of a farm that keeps no Crops. */
export const CropField = ({
  id,
  value,
  onChange,
  crops,
}: {
  id: string;
  value: string;
  onChange: (cropId: string) => void;
  crops: ReturnType<typeof useCropsToName>;
}) => {
  const { t } = useLanguage();
  return crops.length === 0 ? null : (
    <FormField id={id} label={t("crops.whichCrop")}>
      <NativeSelect
        id={id}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        <option value="">{t("crops.noCrop")}</option>
        {crops.map((one) => (
          <option key={one.id} value={one.id}>
            {one.endedOn ? `${one.name} (${t("crops.ended")})` : one.name}
          </option>
        ))}
      </NativeSelect>
    </FormField>
  );
};
