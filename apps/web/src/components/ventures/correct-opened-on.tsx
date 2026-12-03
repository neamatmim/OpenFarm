import { useMutation } from "@tanstack/react-query";

import {
  CorrectionAnswer,
  CorrectionDialog,
  useCorrecting,
} from "@/components/correction-dialog";
import { useLanguage } from "@/i18n/language-provider";
import { day } from "@/lib/correcting";
import { orpc } from "@/utils/orpc";

/** The day a Venture was opened put right: one running before the app, written up as opened the day it was typed in,
 *  takes no Agreement signed before then. The Owner's, until its Settlement is approved. */
export const CorrectOpenedOn = ({
  venture,
}: {
  venture: { id: string; openedOn: string };
}) => {
  const { t } = useLanguage();
  const correcting = useCorrecting({
    openedOn: day(new Date(`${venture.openedOn}T06:00:00.000Z`)),
  });
  const correct = useMutation(
    orpc.ventures.correctOpenedOn.mutationOptions({})
  );
  return (
    <CorrectionDialog
      description={t("ventures.correctOpenedOnHint")}
      iconOnly
      onOpen={correcting.handleOpen}
      onSave={async (reason) => {
        const { openedOn } = correcting.changes();
        if (openedOn) {
          await correct.mutateAsync({
            id: venture.id,
            reason,
            changes: {
              openedOn: {
                from: String(openedOn.from),
                to: String(openedOn.to),
              },
            },
          });
        }
      }}
      ready={correcting.changed}
      title={t("ventures.correctOpenedOn")}
      trigger={t("ventures.correctOpenedOn")}
    >
      <CorrectionAnswer
        label={t("ventures.openedOn")}
        onChange={(value) => correcting.set("openedOn", value)}
        type="date"
        value={correcting.typed.openedOn ?? ""}
      />
    </CorrectionDialog>
  );
};
