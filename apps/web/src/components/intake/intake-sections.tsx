import { PHOTO_FILE_MAX_BYTES, againstLastBuys } from "@OpenFarm/domain";
import type { MessageKey } from "@OpenFarm/i18n";
import { formatDate, formatNumber } from "@OpenFarm/i18n";
import { Button } from "@OpenFarm/ui/components/button";
import { Input } from "@OpenFarm/ui/components/input";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, CircleCheck, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";

import { BreedField } from "@/components/breed-field";
import { NewPersonDialog } from "@/components/counterparties/new-person-dialog";
import { NumberNotHis } from "@/components/counterparties/number-not-his";
import { PersonPicker } from "@/components/counterparties/person-picker";
import { PhoneBelongsTo } from "@/components/counterparties/phone-belongs-to";
import { Section } from "@/components/page";
import {
  FormField,
  NativeSelect,
  UploadButton,
  WorkedOut,
} from "@/components/page-kit";
import { PaymentMethodField } from "@/components/payment-method";
import { WhoseHandField } from "@/components/whose-hand";
import { useLanguage } from "@/i18n/language-provider";
import { fieldOfMoment } from "@/lib/farm-moment";
import { useMoney } from "@/lib/money";
import { toast } from "@/lib/toast";
import { orpc } from "@/utils/orpc";

import type { IntakeFields, OwningVenture } from "./intake-fields";
import {
  boughtFromTheAccount,
  outingChosen,
  regularNamed,
  sellerTyped,
  unfundedOuting,
  venturesOnTheOuting,
  whoseOnTheOuting,
} from "./intake-fields";
import { PricePerKg, VentureWindow } from "./intake-summary";
import { SuggestedTarget } from "./suggested-target";

/** One part of the form: the fields as they stand, and a way to change some of them. */
interface PartProps {
  fields: IntakeFields;
  onEdit: (patch: Partial<IntakeFields>) => void;
}

/** A number box, labeled, with an optional line beneath. */
const NumberField = ({
  id,
  label,
  value,
  onChange,
  hint,
  required = false,
  decimal = false,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string | null;
  required?: boolean;
  decimal?: boolean;
  placeholder?: string;
}) => (
  <FormField hint={hint ?? undefined} id={id} label={label}>
    <Input
      id={id}
      inputMode={decimal ? "decimal" : "numeric"}
      min={0}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      required={required}
      step={decimal ? "0.1" : undefined}
      type="number"
      value={value}
    />
  </FormField>
);

/**
 * The photograph is the animal's face and the farm's proof of what it bought. Taken here because the Manager is
 * standing next to it; optional, because a lorry at dusk in the rain is not a reason to turn an arrival away (issue 06:
 * prompted later if missing).
 */
const PhotoField = ({
  photoName,
  onPhoto,
}: {
  photoName: string | null;
  onPhoto: (file: File | null) => void;
}) => {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{t("animals.photo")}</span>
      <div className="flex flex-wrap items-center gap-3">
        {/* The browser's own file button speaks the browser's language; this one speaks the farm's. */}
        <UploadButton
          id="intake-photo"
          label={t("animals.photoTake")}
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            if (file && file.size > PHOTO_FILE_MAX_BYTES) {
              toast.error(t("photo.tooLarge"));
              return;
            }
            onPhoto(file);
          }}
        />
        <p className="text-muted-foreground inline-flex min-w-0 items-center gap-1.5 text-sm">
          {photoName ? (
            <CircleCheck aria-hidden className="text-success size-4 shrink-0" />
          ) : null}
          <span className="truncate">{photoName ?? t("intake.noPhoto")}</span>
        </p>
      </div>
    </div>
  );
};

/**
 * Boxes most animals leave empty, folded under one line until somebody wants them (the Owner, 2026-12-02): open by
 * itself whenever they hold anything — typed, kept from a draft, or filled by a seller chosen — so nothing written in
 * them is ever out of sight.
 */
const MoreDetails = ({
  label,
  filled,
  children,
}: {
  label: string;
  filled: boolean;
  children: ReactNode;
}) => {
  const [open, setOpen] = useState(filled);
  if (filled && !open) {
    setOpen(true);
  }
  return (
    <details
      className="group"
      onToggle={(event) => setOpen(event.currentTarget.open)}
      open={open}
    >
      <summary className="text-primary flex cursor-pointer list-none items-center gap-1 text-sm font-medium [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden
          className="size-4 transition-transform group-open:rotate-90"
        />
        {label}
      </summary>
      <div className="mt-3 flex flex-col gap-1.5">{children}</div>
    </details>
  );
};

/** Whose hand paid her in cash, where the Owner names another's: asked only of cash, and never of a Venture's bull paid
 *  from its account. */
const CashHandField = ({
  fields,
  onEdit,
  fromTheAccount,
}: PartProps & { fromTheAccount: boolean }) => {
  const { t } = useLanguage();
  return !fromTheAccount && fields.paymentMethod === "cash" ? (
    <WhoseHandField
      id="intake-whose-hand"
      label={t("cash.whoseHandPaid")}
      onChange={(heldBy) => onEdit({ heldBy })}
      value={fields.heldBy}
    />
  ) : null;
};

/** Where it goes first and what it is: the Quarantine Pen, its sex and breed, and its photograph. */
export const AnimalSection = ({
  fields,
  onEdit,
  pens,
  photoName,
  onPhoto,
  lorryOnly = false,
}: PartProps & {
  pens: { id: string; name: string }[];
  photoName: string | null;
  onPhoto: (file: File | null) => void;
  /** Several off one lorry written up together: only what they share — the pen and when they came — is asked here;
   *  each one's sex and breed are on her own row, and a photo is taken on her page afterwards. */
  lorryOnly?: boolean;
}) => {
  const { t } = useLanguage();
  return (
    <Section
      description={t("intake.groupAnimalHint")}
      id="intake-animal"
      title={t("intake.groupAnimal")}
    >
      <FormField
        hint={t("intake.penHint")}
        id="intake-pen"
        label={t("intake.pen")}
      >
        <NativeSelect
          id="intake-pen"
          onChange={(event) => onEdit({ penId: event.target.value })}
          required
          value={fields.penId}
        >
          <option value="">—</option>
          {pens.map((pen) => (
            <option key={pen.id} value={pen.id}>
              {pen.name}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      <FormField
        hint={t("intake.arrivedAtHint")}
        id="intake-arrived-at"
        label={t("intake.arrivedAt")}
      >
        <Input
          id="intake-arrived-at"
          max={fieldOfMoment(new Date().toISOString())}
          onChange={(event) => onEdit({ arrivedAt: event.target.value })}
          type="datetime-local"
          value={fields.arrivedAt}
        />
      </FormField>
      {lorryOnly ? null : (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="intake-sex" label={t("animals.sex")}>
            <NativeSelect
              id="intake-sex"
              onChange={(event) =>
                onEdit({
                  sex: event.target.value === "female" ? "female" : "male",
                })
              }
              value={fields.sex}
            >
              <option value="male">{t("animals.sex.male")}</option>
              <option value="female">{t("animals.sex.female")}</option>
            </NativeSelect>
          </FormField>
          <BreedField
            id="intake-breed"
            onChange={(breedId) => onEdit({ breedId })}
            value={fields.breedId}
          />
        </div>
      )}
      {lorryOnly ? null : (
        <PhotoField onPhoto={onPhoto} photoName={photoName} />
      )}
    </Section>
  );
};

/** The places a seller is offered from: the regular sellers' own, and the livestock markets the farm goes to. */
const placesOffered = (regulars?: {
  sellers: readonly { address: string | null }[];
  livestockMarkets: readonly { name: string }[];
}): string[] => [
  ...new Set([
    ...(regulars?.sellers ?? []).flatMap((one) =>
      one.address ? [one.address] : []
    ),
    ...(regulars?.livestockMarkets ?? []).map((one) => one.name),
  ]),
];

/**
 * Who the farm bought it from: a name is enough, and the rest is what anyone remembers. Most animals come from a few
 * sellers (the Owner, 2026-12-01), so the ones the farm buys from most are offered first as the name is typed, and a
 * known seller's place and phone fill themselves in where they are still blank.
 */
export const SellerSection = ({ fields, onEdit }: PartProps) => {
  const { t, language } = useLanguage();
  const regulars = useQuery(orpc.intakes.regulars.queryOptions());
  const sellers = regulars.data?.sellers ?? [];
  const known = regularNamed(fields.sellerName, sellers);
  const [adding, setAdding] = useState(false);
  return (
    <Section
      description={t("intake.groupSellerHint")}
      id="intake-seller-part"
      title={t("intake.groupSeller")}
    >
      <FormField id="intake-seller" label={t("intake.sellerName")}>
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <PersonPicker
              as="seller"
              chosenId={fields.sellerId ?? ""}
              id="intake-seller"
              name={fields.sellerName}
              onChoose={(him) =>
                onEdit({
                  sellerName: him.name,
                  sellerId: him.id,
                  sellerPlace: fields.sellerPlace || (him.address ?? ""),
                  sellerPhone: fields.sellerPhone || (him.phone ?? ""),
                })
              }
              onType={(name) => onEdit(sellerTyped(fields, name, sellers))}
              required
            />
          </div>
          <Button
            className="h-11 shrink-0 md:h-9"
            onClick={() => setAdding(true)}
            type="button"
            variant="outline"
          >
            <Plus aria-hidden data-icon="inline-start" />
            {t("counterparties.newSeller")}
          </Button>
        </div>
      </FormField>
      {known ? (
        <WorkedOut>
          {t("intake.knownSeller", {
            date: formatDate(new Date(known.lastArrivedAt), language, "date"),
            count: formatNumber(known.bought, language),
          })}
        </WorkedOut>
      ) : null}
      {/* A seller written down here, his name spelled once and right: the sheet fills itself in with him. */}
      <NewPersonDialog
        onAdded={(person) =>
          onEdit({
            sellerName: person.name,
            sellerId: person.id,
            sellerPlace: person.address ?? "",
            sellerPhone: person.phone ?? "",
          })
        }
        onOpenChange={setAdding}
        open={adding}
        who="seller"
      />
      <MoreDetails
        filled={fields.sellerPlace !== "" || fields.sellerPhone !== ""}
        label={t("intake.moreAboutSeller")}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="intake-place" label={t("intake.sellerPlace")}>
            <Input
              autoComplete="off"
              id="intake-place"
              list="intake-places"
              maxLength={200}
              onChange={(event) => onEdit({ sellerPlace: event.target.value })}
              value={fields.sellerPlace}
            />
            <datalist id="intake-places">
              {placesOffered(regulars.data).map((one) => (
                <option key={one} value={one}>
                  {one}
                </option>
              ))}
            </datalist>
          </FormField>
          <FormField id="intake-phone" label={t("intake.sellerPhone")}>
            <Input
              autoComplete="off"
              id="intake-phone"
              inputMode="tel"
              maxLength={20}
              onChange={(event) => onEdit({ sellerPhone: event.target.value })}
              value={fields.sellerPhone}
            />
          </FormField>
        </div>
      </MoreDetails>
      <PhoneBelongsTo
        name={fields.sellerName}
        onUse={(him) =>
          onEdit({
            sellerName: him.name,
            sellerId: him.id,
            sellerPlace: fields.sellerPlace || (him.address ?? ""),
          })
        }
        phone={fields.sellerPhone}
      />
      <NumberNotHis
        chosenId={fields.sellerId ?? ""}
        phone={fields.sellerPhone}
      />
    </Section>
  );
};

/** Asked of the farm at the nearest five kilos, so the scale's last figure being typed does not ask it every time. */
const ASKED_TO_KG = 5;

/**
 * What the farm's own buys near this weight cost a kilo lately, and how this price stands against them — said once the
 * price and the weight are typed. Nothing where the farm bought none near her weight.
 */
const LastBuys = ({ price, weight }: { price: number; weight: number }) => {
  const { t, language } = useLanguage();
  const askedKg = Math.max(
    ASKED_TO_KG,
    Math.round(weight / ASKED_TO_KG) * ASKED_TO_KG
  );
  const last = useQuery(
    orpc.intakes.lastBuys.queryOptions({ input: { weightKg: askedKg } })
  );
  if (!last.data) {
    return null;
  }
  const percent = againstLastBuys(price / weight, last.data.moneyPerKg);
  const said = t("intake.lastBuys", {
    animals: last.data.animals,
    days: last.data.days,
    amount: formatNumber(last.data.moneyPerKg, language),
  });
  let against = t("intake.lastBuysSame");
  if (percent > 0) {
    against = t("intake.lastBuysOver", { percent });
  } else if (percent < 0) {
    against = t("intake.lastBuysUnder", { percent: -percent });
  }
  return <span className="block">{`${said} · ${against}`}</span>;
};

/** Taka a kilo, in a quiet box under the price and the weight, once both are typed — and the farm's last buys beside. */
const PerKgLine = ({ fields }: { fields: IntakeFields }) => {
  const price = Number(fields.purchasePriceMoney);
  const weight = Number(fields.weightKg);
  if (!(price > 0 && weight > 0)) {
    return null;
  }
  return (
    <WorkedOut>
      <PricePerKg fields={fields} />
      <LastBuys price={price} weight={weight} />
    </WorkedOut>
  );
};

/** A Venture's bull with no outing: paid from its account by bank, so the transfer or check and the day it moved. */
const PaidFromTheAccount = ({ fields, onEdit }: PartProps) => {
  const { t } = useLanguage();
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium">{t("intake.paidFromTheAccount")}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="intake-reference" label={t("intake.reference")}>
          <Input
            id="intake-reference"
            onChange={(event) => onEdit({ reference: event.target.value })}
            value={fields.reference}
          />
        </FormField>
        <FormField id="intake-paid-on" label={t("intake.paidOn")}>
          <Input
            id="intake-paid-on"
            onChange={(event) => onEdit({ paidOn: event.target.value })}
            type="date"
            value={fields.paidOn}
          />
        </FormField>
      </div>
    </div>
  );
};

/** An outing as the Intake form lists it: where and when, and whose Floats went on it. */
interface OutingOffered {
  id: string;
  wentTo: string;
  wentOn: Date;
  animals: number;
  /** Its Floats counted home, so it takes no further animal. Missing from an answer cached before it was said. */
  countedHome?: boolean;
  /** The Farm's own Float went on it. Missing from an answer cached before it was said. */
  farmFloat?: boolean;
  /** The Ventures' Floats it was given, by name (ADR 0038). Missing from an answer cached before it could hold several. */
  floats?: readonly {
    ventureId: string;
    ventureName: string;
    /** What it has bought there so far, its share of the outing's cost with it. Missing from an older answer. */
    boughtMoney?: number;
    amountMoney: number;
  }[];
}

/** What the box under whose she is says, as her outing stands. */
const ownerHintKey = (
  trip: OutingOffered | undefined,
  unfunded: boolean
): MessageKey => {
  if ((trip?.floats?.length ?? 0) > 0) {
    return "intake.ownerOnFloats";
  }
  if (trip?.farmFloat === true) {
    return "intake.ownerFromFarmFloat";
  }
  return unfunded ? "intake.ownerUnfundedTrip" : "intake.ownerHint";
};

/**
 * Whose she is. On an outing, the Farm's or a Venture whose Float went on it (ADR 0038) — a Venture pays on an outing
 * only with its own Float — so only those are offered, and nothing is a choice on an outing only the Farm's money
 * went on. With no outing the Owner may name a buying Venture, which pays for her from its account by bank. On an
 * outing nobody's Float went on, the Owner is told why no Venture is offered, and the two ways one could have her.
 */
const OwnerField = ({
  fields,
  onEdit,
  trips,
  ventures,
  isOwner,
}: PartProps & {
  trips: readonly OutingOffered[];
  ventures: { id: string; name: string }[];
  isOwner: boolean;
}) => {
  const { t } = useLanguage();
  const trip = trips.find((one) => one.id === fields.buyingTripId);
  const floats = trip?.floats ?? [];
  const unfunded = unfundedOuting(trip);
  // Named, because the guard against untranslated JSX text reads a comparison's angle bracket as a tag.
  const anyVentureBuying = ventures.length !== 0;
  const anyFloat = floats.length !== 0;
  const onNoOuting = fields.buyingTripId === "";
  const offersVentures = isOwner && anyVentureBuying && onNoOuting;
  const toldWhyNot = isOwner && anyVentureBuying && unfunded;
  if (!(offersVentures || anyFloat || toldWhyNot)) {
    return null;
  }
  return (
    <FormField
      hint={t(ownerHintKey(trip, unfunded))}
      id="intake-owner"
      label={t("intake.owner")}
    >
      <NativeSelect
        disabled={!(onNoOuting || anyFloat)}
        id="intake-owner"
        onChange={(event) => onEdit({ ventureId: event.target.value })}
        value={whoseOnTheOuting(fields, trips)}
      >
        <option value="">{t("intake.theFarms")}</option>
        {(offersVentures ? ventures : []).map((one) => (
          <option key={one.id} value={one.id}>
            {one.name}
          </option>
        ))}
        {/* On an outing, the Ventures whose Floats went on it — one that no longer takes animals from anywhere else
            included: this outing still bought for it. */}
        {floats.map((one) => (
          <option key={one.ventureId} value={one.ventureId}>
            {one.ventureName}
          </option>
        ))}
      </NativeSelect>
    </FormField>
  );
};

/**
 * What is left of the Venture's Float on her outing, where she is a Venture's bull on one: and, where her price and toll
 * come to more, that the farm will refuse her until more is sent on the outing (ADR 0039). Said before the save, so the
 * Manager at the livestock market knows before the seller is paid.
 */
const FloatLeft = ({
  fields,
  trip,
}: {
  fields: IntakeFields;
  trip: OutingOffered | undefined;
}) => {
  const { t } = useLanguage();
  const asMoney = useMoney();
  const owner = whoseOnTheOuting(fields, trip ? [trip] : []);
  const float = trip?.floats?.find((one) => one.ventureId === owner);
  if (!(float && fields.buyingTripId !== "")) {
    return null;
  }
  const leftMoney = float.amountMoney - (float.boughtMoney ?? 0);
  const herMoney =
    (Number(fields.purchasePriceMoney) || 0) +
    (Number(fields.marketTollMoney) || 0);
  // Named, because the guard against untranslated JSX text reads a comparison's angle bracket as a tag.
  const tooDear = herMoney > leftMoney;
  return tooDear ? (
    <p className="text-warning text-sm">
      {t("intake.floatTooShort", {
        venture: float.ventureName,
        left: asMoney(Math.max(leftMoney, 0)),
      })}
    </p>
  ) : (
    <WorkedOut>
      {t("intake.floatLeft", {
        venture: float.ventureName,
        left: asMoney(leftMoney),
      })}
    </WorkedOut>
  );
};

/** What one animal cost and weighed, and the age the seller gave: hers alone, so asked of each one. */
const OwnFigures = ({ fields, onEdit }: PartProps) => {
  const { t } = useLanguage();
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <NumberField
        id="intake-price"
        label={t("intake.price")}
        onChange={(purchasePriceMoney) => onEdit({ purchasePriceMoney })}
        required
        value={fields.purchasePriceMoney}
      />
      <NumberField
        id="intake-market-toll"
        label={t("intake.market_toll")}
        onChange={(marketTollMoney) => onEdit({ marketTollMoney })}
        value={fields.marketTollMoney}
      />
      <NumberField
        decimal
        id="intake-weight"
        label={t("intake.weight")}
        onChange={(weightKg) => onEdit({ weightKg })}
        required
        value={fields.weightKg}
      />
      <NumberField
        id="intake-age"
        label={t("intake.age")}
        onChange={(estimatedAgeMonths) => onEdit({ estimatedAgeMonths })}
        required
        value={fields.estimatedAgeMonths}
      />
    </div>
  );
};

/** What was paid and how, what the scale read off the lorry, and the age the seller gave — with what that came to a
 *  kilo, worked out as it is typed. */
export const PriceSection = ({
  fields,
  onEdit,
  trips,
  ventures,
  isOwner,
  onNewTrip,
  lorryOnly = false,
}: PartProps & {
  trips: readonly OutingOffered[];
  /** Several off one lorry written up together: each one's price, toll, weight and age are on her own row. */
  lorryOnly?: boolean;
  /** The Ventures that are buying: the only ones that may take an animal in. */
  ventures: { id: string; name: string }[];
  /** The Owner alone buys for a Venture with no outing: it is paid from the Venture Account. */
  isOwner: boolean;
  /** Write up an outing that is not on the list yet: the first of its animals to be taken in. */
  onNewTrip: () => void;
}) => {
  const { t, language } = useLanguage();
  const asMoney = useMoney();
  // With no outing, a Venture's bull is paid from its account; on one, from the Float of whoever she is.
  const trip = trips.find((one) => one.id === fields.buyingTripId);
  const fromTheAccount = boughtFromTheAccount(fields);
  return (
    <Section
      description={t("intake.groupPriceHint")}
      id="intake-price-part"
      title={t("intake.groupPrice")}
    >
      {lorryOnly ? null : <OwnFigures fields={fields} onEdit={onEdit} />}
      <FormField id="intake-trip" label={t("intake.trip")}>
        <div className="flex gap-2">
          <NativeSelect
            className="min-w-0 flex-1"
            id="intake-trip"
            onChange={(event) =>
              onEdit(outingChosen(trips, fields, event.target.value))
            }
            value={fields.buyingTripId}
          >
            <option value="">{t("intake.noTrip")}</option>
            {/* An outing counted home takes no further animal, so it is not offered. */}
            {trips
              .filter((one) => !one.countedHome)
              .map((one) => (
                <option key={one.id} value={one.id}>
                  {one.wentTo} · {formatDate(one.wentOn, language, "date")}
                  {(one.floats ?? [])
                    .map(
                      (float) =>
                        ` · ${float.ventureName} ${asMoney(float.amountMoney)}`
                    )
                    .join("")}
                  {one.farmFloat ? ` · ${t("intake.farmFloat")}` : ""}
                </option>
              ))}
          </NativeSelect>
          <Button
            className="h-11 shrink-0 md:h-9"
            onClick={onNewTrip}
            type="button"
            variant="outline"
          >
            <Plus aria-hidden data-icon="inline-start" />
            {t("intake.newTrip")}
          </Button>
        </div>
      </FormField>
      <OwnerField
        fields={fields}
        isOwner={isOwner}
        onEdit={onEdit}
        trips={trips}
        ventures={ventures}
      />
      {lorryOnly ? null : <PerKgLine fields={fields} />}
      {lorryOnly ? null : <FloatLeft fields={fields} trip={trip} />}
      {fromTheAccount ? (
        <PaidFromTheAccount fields={fields} onEdit={onEdit} />
      ) : (
        <PaymentMethodField
          account={{
            typed: {
              farmAccountId: fields.farmAccountId,
              reference: fields.reference,
            },
            onChange: (account) =>
              onEdit({
                farmAccountId: account.farmAccountId,
                reference: account.reference,
              }),
          }}
          id="intake-paid-by"
          onChange={(paymentMethod) => onEdit({ paymentMethod })}
          value={fields.paymentMethod}
        />
      )}
      <CashHandField
        fields={fields}
        fromTheAccount={fromTheAccount}
        onEdit={onEdit}
      />
      {!isOwner &&
      ventures.length !== 0 &&
      venturesOnTheOuting(trip).length === 0 ? (
        <p className="text-muted-foreground text-xs">
          {t("intake.ventureAtTheGate")}
        </p>
      ) : null}
    </Section>
  );
};

/** The days the farm means to sell its own animal in: blank for the next Eid-ul-Adha, so folded until somebody means
 *  other days. */
const WindowFields = ({ fields, onEdit }: PartProps) => {
  const { t } = useLanguage();
  return (
    <MoreDetails
      filled={fields.targetWindowStart !== "" || fields.targetWindowEnd !== ""}
      label={t("intake.changeWindow")}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="intake-from" label={t("intake.windowStart")}>
          <Input
            id="intake-from"
            onChange={(event) =>
              onEdit({ targetWindowStart: event.target.value })
            }
            type="date"
            value={fields.targetWindowStart}
          />
        </FormField>
        <FormField id="intake-to" label={t("intake.windowEnd")}>
          <Input
            id="intake-to"
            min={fields.targetWindowStart || undefined}
            onChange={(event) =>
              onEdit({ targetWindowEnd: event.target.value })
            }
            type="date"
            value={fields.targetWindowEnd}
          />
        </FormField>
      </div>
      <p className="text-muted-foreground text-xs">{t("intake.windowNote")}</p>
    </MoreDetails>
  );
};

/**
 * What it is being fed towards, and when the farm means to sell it — both blank for the farm's own answers. A Venture's
 * animal is sold in the Venture's Target Window, so for one there are no days to type: the window is said, not asked.
 */
export const TargetSection = ({
  fields,
  onEdit,
  venture,
  lorryOnly = false,
}: PartProps & {
  venture: OwningVenture | null;
  /** Several written up together: each is fed towards what the farm's Rations suggest for her own weight. */
  lorryOnly?: boolean;
}) => {
  const { t } = useLanguage();
  return (
    <Section
      description={t("intake.groupTargetHint")}
      id="intake-target-part"
      title={t("intake.groupTarget")}
    >
      {lorryOnly ? (
        <p className="text-muted-foreground text-sm">
          {t("intake.manyTargetNote")}
        </p>
      ) : (
        <div className="space-y-1.5">
          <NumberField
            decimal
            id="intake-target"
            label={t("intake.targetWeight")}
            onChange={(targetWeightKg) => onEdit({ targetWeightKg })}
            value={fields.targetWeightKg}
          />
          <SuggestedTarget
            fields={fields}
            onUse={(targetWeightKg) => onEdit({ targetWeightKg })}
          />
        </div>
      )}
      {venture ? (
        <div className="space-y-1.5">
          <p className="text-sm font-medium">
            <VentureWindow venture={venture} />
          </p>
          <p className="text-muted-foreground text-xs">
            {t("intake.ventureWindowNote")}
          </p>
        </div>
      ) : (
        <WindowFields fields={fields} onEdit={onEdit} />
      )}
    </Section>
  );
};
