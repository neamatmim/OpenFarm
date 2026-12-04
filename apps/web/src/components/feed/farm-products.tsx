import { farmDayOf } from "@OpenFarm/domain";
import { formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Archive,
  ArchiveRestore,
  ClipboardList,
  Leaf,
  PackagePlus,
  Plus,
  Sprout,
} from "lucide-react";
import { useId, useState } from "react";

import {
  CorrectionDialog,
  useCorrecting,
} from "@/components/correction-dialog";
import { CropField, useCropsToName } from "@/components/crops/crop-field";
import { SellButton } from "@/components/feed/store-sale";
import { SaidDate } from "@/components/list-cells";
import {
  EmptyState,
  Loaded,
  RecordList,
  RecordRow,
  Section,
  StatusBadge,
} from "@/components/page";
import {
  FormDialog,
  FormField,
  NativeSelect,
  RowMenu,
} from "@/components/page-kit";
import { StandardPicks } from "@/components/standard-picks";
import { useLanguage } from "@/i18n/language-provider";
import { namesIn } from "@/lib/names-in";
import { useRefused } from "@/lib/refused";
import { useSaveKey } from "@/lib/save-key";
import { storeUnit } from "@/lib/store-units";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

// Farm Products on the screens (ADR 0043): organic manure and whatever else the farm makes that no animal eats.

type Product = Awaited<ReturnType<typeof orpc.farmProducts.list.call>>[number];
type Move = keyof typeof MOVES;

const UNITS = ["kg", "sack", "trolley"] as const;

/** What each thing done to a product is called: its button, what its amount asks and what its note asks. */
const MOVES = {
  made: {
    act: "farmProduct.made",
    amount: "farmProduct.howMuchMade",
    note: "farmProduct.whichHeap",
    icon: PackagePlus,
  },
  used: {
    act: "farmProduct.used",
    amount: "farmProduct.howMuchUsed",
    note: "farmProduct.whichField",
    icon: Sprout,
  },
  counted: {
    act: "farmProduct.counted",
    amount: "farmProduct.howMuchThere",
    note: "held.note",
    icon: ClipboardList,
  },
} as const;

/** One of them written: how much, the day, and which heap or field. */
const MoveButton = ({ product, kind }: { product: Product; kind: Move }) => {
  const { t, language } = useLanguage();
  const id = useId();
  const once = useSaveKey();
  const words = MOVES[kind];
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState("");
  const [day, setDay] = useState(() => farmDayOf(new Date()));
  const [note, setNote] = useState("");
  const [cropId, setCropId] = useState("");
  const crops = useCropsToName();
  const write = useMutation(
    orpc.farmProducts.move.mutationOptions({
      onError: once.refused,
      onSuccess: () => {
        once.saved();
        setQuantity("");
        setNote("");
        setOpen(false);
        toast.success(t("farmProduct.saved"));
      },
    })
  );
  const amount = Number(quantity);
  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        size="sm"
        type="button"
        variant="outline"
      >
        <words.icon aria-hidden data-icon="inline-start" />
        {t(words.act)}
      </Button>
      <FormDialog
        onOpenChange={setOpen}
        onSubmit={() =>
          write.mutate({
            key: once.key,
            productId: product.id,
            kind,
            quantity: amount,
            movedOn: day,
            cropId: (kind === "used" && cropId) || undefined,
            note: note.trim() || undefined,
          })
        }
        open={open}
        pending={write.isPending}
        ready={
          quantity.trim() !== "" &&
          day !== "" &&
          (kind === "counted" ? amount >= 0 : amount > 0)
        }
        submitLabel={t("farmProduct.save")}
        title={`${t(words.act)} · ${namesIn(product, language).shown}`}
      >
        <FormField
          id={`${id}-amount`}
          label={t(words.amount, { unit: storeUnit(product.unit, language) })}
        >
          <Input
            id={`${id}-amount`}
            inputMode="decimal"
            min={0}
            onChange={(event) => setQuantity(event.target.value)}
            required
            step="0.1"
            type="number"
            value={quantity}
          />
        </FormField>
        <FormField id={`${id}-day`} label={t("held.day")}>
          <Input
            id={`${id}-day`}
            max={farmDayOf(new Date())}
            onChange={(event) => setDay(event.target.value)}
            required
            type="date"
            value={day}
          />
        </FormField>
        {kind === "used" ? (
          <CropField
            crops={crops}
            id={`${id}-crop`}
            onChange={setCropId}
            value={cropId}
          />
        ) : null}
        <FormField id={`${id}-note`} label={t(words.note)}>
          <Input
            id={`${id}-note`}
            maxLength={300}
            onChange={(event) => setNote(event.target.value)}
            value={note}
          />
        </FormField>
      </FormDialog>
    </>
  );
};

/** One line of what became of it taken back, with why. */
const TakeMoveBack = ({ id }: { id: string }) => {
  const { t } = useLanguage();
  const correcting = useCorrecting({});
  const take = useMutation(orpc.farmProducts.correctMove.mutationOptions({}));
  return (
    <CorrectionDialog
      description={t("farmProduct.takeBackHint")}
      onOpen={correcting.handleOpen}
      onSave={async (reason) => {
        await take.mutateAsync({
          id,
          reason,
          changes: { voided: { from: false, to: true } },
        });
      }}
      ready
      title={t("held.takeBack")}
      trigger={t("held.takeBack")}
    >
      {null}
    </CorrectionDialog>
  );
};

/** Taken off the list, or put back on it: what became of it stays. */
const ProductMenu = ({ product }: { product: Product }) => {
  const { t, language } = useLanguage();
  const refused = useRefused();
  const retire = useMutation(
    orpc.farmProducts.retire.mutationOptions({ onError: refused })
  );
  const restore = useMutation(
    orpc.farmProducts.restore.mutationOptions({ onError: refused })
  );
  return (
    <RowMenu
      actions={[
        product.retiredAt
          ? {
              label: t("byHand.restore"),
              icon: ArchiveRestore,
              handleSelect: () => restore.mutate({ id: product.id }),
            }
          : {
              label: t("byHand.retire"),
              icon: Archive,
              handleSelect: () => retire.mutate({ id: product.id }),
            },
      ]}
      label={namesIn(product, language).shown}
    />
  );
};

const ProductSection = ({ product }: { product: Product }) => {
  const { t, language } = useLanguage();
  const unit = storeUnit(product.unit, language);
  return (
    <Section
      action={<ProductMenu product={product} />}
      title={
        <span className="flex flex-wrap items-baseline gap-x-3">
          {namesIn(product, language).shown}
          <span className="text-sm font-semibold tabular-nums">
            {t("farmProduct.onHand", {
              amount: formatNumber(product.onHand, language),
              unit,
            })}
          </span>
          {product.retiredAt ? (
            <StatusBadge tone="neutral">{t("byHand.retired")}</StatusBadge>
          ) : null}
        </span>
      }
    >
      <div className="flex flex-col gap-4">
        {product.retiredAt ? null : (
          <div className="flex flex-wrap gap-2">
            <MoveButton kind="made" product={product} />
            <MoveButton kind="used" product={product} />
            {product.onHand > 0 ? (
              <SellButton small startWith={`product:${product.id}`} />
            ) : null}
            <MoveButton kind="counted" product={product} />
          </div>
        )}
        {product.moves.length > 0 ? (
          <RecordList>
            {product.moves.map((one) => (
              <RecordRow
                key={one.id}
                meta={
                  <>
                    <SaidDate at={one.movedOn} />
                    {one.note ? <span>{one.note}</span> : null}
                    {one.byName ? <span>{one.byName}</span> : null}
                  </>
                }
                title={t(
                  one.kind === "sold" ? "farmProduct.sold" : MOVES[one.kind].act
                )}
                trailing={
                  <span className="flex flex-col items-end gap-0.5">
                    <span className="text-sm tabular-nums">
                      {formatNumber(one.quantity, language)} {unit}
                    </span>
                    {one.kind === "sold" ? null : <TakeMoveBack id={one.id} />}
                  </span>
                }
              />
            ))}
          </RecordList>
        ) : null}
      </div>
    </Section>
  );
};

/** A product put on the list: its name, and what it is counted in. */
const AddProduct = () => {
  const { t, language } = useLanguage();
  const id = useId();
  const refused = useRefused();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [unit, setUnit] = useState<(typeof UNITS)[number]>("kg");
  const add = useMutation(
    orpc.farmProducts.create.mutationOptions({
      onError: refused,
      onSuccess: () => {
        setName("");
        setOpen(false);
        toast.success(t("farmProduct.added"));
      },
    })
  );
  return (
    <>
      <Button onClick={() => setOpen(true)} type="button">
        <Plus aria-hidden data-icon="inline-start" />
        {t("farmProduct.add")}
      </Button>
      <FormDialog
        description={t("farmProduct.addHint")}
        onOpenChange={setOpen}
        onSubmit={() => add.mutate({ nameBn: name.trim(), unit })}
        open={open}
        pending={add.isPending}
        ready={name.trim() !== ""}
        submitLabel={t("farmProduct.add")}
        title={t("farmProduct.add")}
      >
        <FormField id={`${id}-name`} label={t("farmProduct.name")}>
          <Input
            id={`${id}-name`}
            maxLength={120}
            onChange={(event) => setName(event.target.value)}
            placeholder={t("farmProduct.nameLike")}
            required
            value={name}
          />
        </FormField>
        <FormField id={`${id}-unit`} label={t("feed.unit")}>
          <NativeSelect
            id={`${id}-unit`}
            onChange={(event) =>
              setUnit(UNITS.find((one) => one === event.target.value) ?? "kg")
            }
            value={unit}
          >
            {UNITS.map((one) => (
              <option key={one} value={one}>
                {storeUnit(one, language)}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      </FormDialog>
    </>
  );
};

/** The standard products the farm does not have yet, to be ticked. */
const StandardProducts = () => {
  const { t, language } = useLanguage();
  const refused = useRefused();
  const missing = useQuery(orpc.farmProducts.standardMissing.queryOptions());
  const add = useMutation(
    orpc.farmProducts.addStandard.mutationOptions({ onError: refused })
  );
  const offered = missing.data ?? [];
  return (
    <StandardPicks
      hint={t("farmProduct.addStandardHint")}
      label={t("farmProduct.addStandard")}
      onAdd={(keys, close) =>
        add.mutate(
          {
            keys: offered
              .map((one) => one.key)
              .filter((key) => keys.includes(key)),
          },
          {
            onSuccess: () => {
              toast.success(t("farmProduct.added"));
              close();
            },
          }
        )
      }
      pending={add.isPending}
      picks={offered.map((one) => ({
        key: one.key,
        name: language === "bn" ? one.bn : one.en,
        note: storeUnit(one.unit, language),
        usual: false,
      }))}
    />
  );
};

/** What the farm makes and no animal eats, each with how much there is and what became of it. */
export const ProductsTab = () => {
  const { t } = useLanguage();
  const products = useQuery(orpc.farmProducts.list.queryOptions());
  const all = products.data ?? [];
  return (
    <div className="flex flex-col gap-6">
      <Section
        action={
          <>
            <StandardProducts />
            <AddProduct />
          </>
        }
        description={t("farmProduct.hint")}
        title={t("feed.tab.products")}
      >
        <Loaded query={products}>
          {all.length === 0 ? (
            <EmptyState bare icon={Leaf} title={t("farmProduct.none")} />
          ) : null}
        </Loaded>
      </Section>
      {[
        ...all.filter((one) => !one.retiredAt),
        ...all.filter((one) => one.retiredAt),
      ].map((one) => (
        <ProductSection key={one.id} product={one} />
      ))}
    </div>
  );
};
