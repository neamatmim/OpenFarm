import { useMutation } from "@tanstack/react-query";

import {
  CorrectionAnswer,
  CorrectionDialog,
  useCorrecting,
} from "@/components/correction-dialog";
import { useLanguage } from "@/i18n/language-provider";
import { day } from "@/lib/correcting";
import { orpc } from "@/utils/orpc";

/** The day of a Move written by hand, put right: walked in March and written in June, she stood in her old Pen three
 *  months too long. */
export const MoveCorrection = ({
  move,
}: {
  move: {
    id: string;
    at: number;
    fromPenName: string | null;
    toPenName: string;
  };
}) => {
  const { t } = useLanguage();
  const correcting = useCorrecting({ movedOn: day(new Date(move.at)) });
  const correct = useMutation(orpc.animals.correctMove.mutationOptions({}));
  return (
    <CorrectionDialog
      description={`${move.fromPenName ?? ""} → ${move.toPenName}`}
      iconOnly
      onOpen={correcting.handleOpen}
      onSave={async (reason) => {
        const { movedOn } = correcting.changes();
        if (movedOn) {
          await correct.mutateAsync({
            id: move.id,
            reason,
            changes: {
              movedOn: {
                from: String(movedOn.from),
                to: String(movedOn.to),
              },
            },
          });
        }
      }}
      ready={correcting.changed}
      title={t("animals.correctMove")}
      trigger={t("animals.correctMove")}
    >
      <CorrectionAnswer
        label={t("animals.onDay")}
        onChange={(value) => correcting.set("movedOn", value)}
        type="date"
        value={correcting.typed.movedOn ?? ""}
      />
    </CorrectionDialog>
  );
};
