import { Button } from "@OpenFarm/ui/components/button";
import { Skeleton } from "@OpenFarm/ui/components/skeleton";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { FileUp, Plus, Warehouse } from "lucide-react";
import { useState } from "react";

import { DirectCount } from "@/components/counts/direct-count";
import { TagLink } from "@/components/fattening/fattening-words";
import { CapacityDialog } from "@/components/herd/capacity-dialog";
import { ImportRegisterSheet } from "@/components/herd/import-register-sheet";
import { NameDialog } from "@/components/herd/name-dialog";
import type { ShedActions, ShedRow } from "@/components/herd/shed-card";
import { ShedCard } from "@/components/herd/shed-card";
import { EmptyState, Notice, Page, PageHeader } from "@/components/page";
import { RegisterAnimal } from "@/components/register-animal";
import { useLanguage } from "@/i18n/language-provider";
import { onlyFor } from "@/lib/guard";
import { useRefused } from "@/lib/refused";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

/** Which name is being written: a new Shed, a new Pen in a Shed, or a new name for one the farm has. */
type Naming =
  | { kind: "newShed" }
  | { kind: "newPen"; shed: ShedRow }
  | { kind: "renameShed"; id: string; current: string }
  | { kind: "renamePen"; id: string; current: string };

/** The dialog's words for each kind of naming. */
const useNamingWords = (naming: Naming | null) => {
  const { t } = useLanguage();
  if (naming === null) {
    return { title: "", label: "", submit: "" };
  }
  switch (naming.kind) {
    case "newShed": {
      return {
        title: t("herd.addShed"),
        label: t("herd.shedName"),
        submit: t("herd.addShed"),
      };
    }
    case "newPen": {
      return {
        title: `${t("herd.addPen")} — ${naming.shed.name}`,
        label: t("herd.penName"),
        submit: t("herd.addPen"),
      };
    }
    case "renameShed": {
      return {
        title: `${t("herd.rename")}: ${naming.current}`,
        label: t("herd.shedName"),
        submit: t("common.save"),
      };
    }
    default: {
      return {
        title: `${t("herd.rename")}: ${naming.current}`,
        label: t("herd.penName"),
        submit: t("common.save"),
      };
    }
  }
};

/** Animals in Quarantine outside every quarantine pen — put there before pens were marked — for the Manager to walk in.
 *  Nothing at all once they are in. */
const QuarantineAstray = () => {
  const { t } = useLanguage();
  const astray = useQuery(orpc.sheds.quarantineAstray.queryOptions());
  const rows = astray.data ?? [];
  if (rows.length === 0) {
    return null;
  }
  return (
    <Notice title={t("herd.quarantineAstray")} tone="warning">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {rows.map((one) => (
          <li key={one.tagNumber}>
            <TagLink tagNumber={one.tagNumber} /> · {one.penName}
          </li>
        ))}
      </ul>
    </Notice>
  );
};

/**
 * The farm's Sheds and the Pens inside them, a card to each Shed with its Pens and how many animals stand in each —
 * against the head each holds, once somebody has said.
 * Registering an animal is the page's own act; a new Shed and the opening register sit over the cards, and a name —
 * new or changed — is written in a dialog. Renaming moves no animal.
 */
const HerdPage = () => {
  const { t } = useLanguage();
  const refused = useRefused();
  // Retired Pens too: this is where one is brought back. Every picker reads the list without them.
  const sheds = useQuery(
    orpc.sheds.list.queryOptions({ input: { withRetired: true } })
  );

  const [naming, setNaming] = useState<Naming | null>(null);
  const [sizing, setSizing] = useState<{
    id: string;
    name: string;
    capacity: number | null;
  } | null>(null);
  const [importing, setImporting] = useState(false);
  const words = useNamingWords(naming);

  const done = () => {
    toast.success(t("work.saved"));
    setNaming(null);
  };
  const onError = refused;
  const createShed = useMutation(
    orpc.sheds.create.mutationOptions({ onSuccess: done, onError })
  );
  const createPen = useMutation(
    orpc.sheds.pens.create.mutationOptions({ onSuccess: done, onError })
  );
  const renameShed = useMutation(
    orpc.sheds.rename.mutationOptions({ onSuccess: done, onError })
  );
  const renamePen = useMutation(
    orpc.sheds.pens.rename.mutationOptions({ onSuccess: done, onError })
  );
  const markQuarantine = useMutation(
    orpc.sheds.pens.markQuarantine.mutationOptions({ onError })
  );
  const retirePen = useMutation(
    orpc.sheds.pens.retire.mutationOptions({
      onSuccess: () => toast.success(t("herd.penRetiredDone")),
      onError,
    })
  );
  const retireShed = useMutation(
    orpc.sheds.retire.mutationOptions({
      onSuccess: () => toast.success(t("herd.shedRetiredDone")),
      onError,
    })
  );
  const restoreShed = useMutation(
    orpc.sheds.restore.mutationOptions({
      onSuccess: () => toast.success(t("herd.shedRestoredDone")),
      onError,
    })
  );
  const restorePen = useMutation(
    orpc.sheds.pens.restore.mutationOptions({
      onSuccess: () => toast.success(t("herd.penRestoredDone")),
      onError,
    })
  );
  const pending =
    createShed.isPending ||
    createPen.isPending ||
    renameShed.isPending ||
    renamePen.isPending;

  const save = (name: string) => {
    if (naming === null) {
      return;
    }
    if (naming.kind === "newShed") {
      createShed.mutate({ name });
    } else if (naming.kind === "newPen") {
      createPen.mutate({ shedId: naming.shed.id, name });
    } else if (naming.kind === "renameShed") {
      renameShed.mutate({ id: naming.id, name });
    } else {
      renamePen.mutate({ id: naming.id, name });
    }
  };

  const actions: ShedActions = {
    handleAddPen: (shed) => setNaming({ kind: "newPen", shed }),
    handleRenameShed: (shed) =>
      setNaming({ kind: "renameShed", id: shed.id, current: shed.name }),
    handleRenamePen: (pen) =>
      setNaming({ kind: "renamePen", id: pen.id, current: pen.name }),
    handleMarkQuarantine: (pen, quarantine) =>
      markQuarantine.mutate({ penId: pen.id, quarantine }),
    handleSetCapacity: setSizing,
    handleRetirePen: (pen) => retirePen.mutate({ penId: pen.id }),
    handleRestorePen: (pen) => restorePen.mutate({ penId: pen.id }),
    handleRetireShed: (shed) => retireShed.mutate({ shedId: shed.id }),
    handleRestoreShed: (shed) => restoreShed.mutate({ shedId: shed.id }),
  };

  return (
    <Page>
      <PageHeader
        actions={<RegisterAnimal />}
        description={t("herd.subtitle")}
        title={t("nav.herd")}
      />

      <QuarantineAstray />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          onClick={() => setNaming({ kind: "newShed" })}
          type="button"
          variant="outline"
        >
          <Plus aria-hidden data-icon="inline-start" />
          {t("herd.addShed")}
        </Button>
        <DirectCount kind="headCount" />
        <Button
          onClick={() => setImporting(true)}
          type="button"
          variant="outline"
        >
          <FileUp aria-hidden data-icon="inline-start" />
          {t("herd.import")}
        </Button>
      </div>

      {sheds.isError ? (
        <Notice title={t("common.loadFailed")} tone="danger" />
      ) : null}
      {sheds.data ? null : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      )}
      {sheds.data?.length === 0 ? (
        <EmptyState
          action={
            <Button
              onClick={() => setNaming({ kind: "newShed" })}
              type="button"
            >
              <Plus aria-hidden data-icon="inline-start" />
              {t("herd.addShed")}
            </Button>
          }
          description={t("herd.noShedsHint")}
          icon={Warehouse}
          title={t("herd.noSheds")}
        />
      ) : null}

      {sheds.data?.length ? (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {sheds.data.map((shed) => (
            <ShedCard actions={actions} key={shed.id} shed={shed} />
          ))}
        </div>
      ) : null}

      <NameDialog
        current={
          naming?.kind === "renameShed" || naming?.kind === "renamePen"
            ? naming.current
            : ""
        }
        handleSubmit={save}
        key={
          naming
            ? `name-${naming.kind}-${"id" in naming ? naming.id : ""}`
            : "name-none"
        }
        label={words.label}
        onOpenChange={(open) => {
          if (!open) {
            setNaming(null);
          }
        }}
        open={naming !== null}
        pending={pending}
        submitLabel={words.submit}
        title={words.title}
      />
      <CapacityDialog
        key={`size-${sizing?.id ?? "none"}`}
        onOpenChange={(open) => {
          if (!open) {
            setSizing(null);
          }
        }}
        pen={sizing}
      />
      <ImportRegisterSheet onOpenChange={setImporting} open={importing} />
    </Page>
  );
};

export const Route = createFileRoute("/_authenticated/sheds")({
  /** For those who run the farm: the Owner and the Farm Managers. */
  beforeLoad: onlyFor("runsTheFarm"),
  component: HerdPage,
});
