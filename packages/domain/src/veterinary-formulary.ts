/**
 * The withdrawal days the Veterinary Formulary gives for cattle: the Bangladesh National Veterinary Formulary 2023, the
 * Directorate General of Drug Administration's own book, read page by page (docs/research/withdrawal-days.md). They are
 * shown to the Vet beside the boxes the days are written in, with the page each is on, and never written for them: the
 * bottle's own label comes first, and the days are the Vet's alone.
 *
 * Where a label from elsewhere says far longer for the same ingredient, it is given too, so a short figure is not taken
 * for a settled one. Only labels that were opened and read are here.
 */
interface Named {
  bn: string;
  en: string;
}

/** Days as the book gives them: one figure, or from a low one to a high one. Hours are rounded up to whole days. */
export interface FormularyDays {
  low: number;
  high: number;
}

/** A label from another country that holds an animal longer than the Formulary does. */
export interface LongerLabel {
  product: string;
  country: Named;
  meatDays: number;
  /** Null where the label gives none for a cow in milk. */
  milkDays: number | null;
  link: string;
}

/** One ingredient: what the book says, where, and the words a product's name holds it by. */
export interface FormularyEntry {
  name: Named;
  /** Parts of names it is known by, in either script and in the spellings a label may use. */
  words: readonly string[];
  /** Null where the book gives none for cattle. */
  meat: FormularyDays | null;
  milk: FormularyDays | null;
  /** The page number printed on it. */
  page: number;
  longer?: LongerLabel;
}

export const VETERINARY_FORMULARY = {
  title: {
    bn: "জাতীয় ভেটেরিনারি ফর্মুলারি ২০২৩",
    en: "Bangladesh National Veterinary Formulary 2023",
  },
  link: "https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-dgda/2024/12/31bf9a32447e4f02861b0a0605ac0dde.pdf",
} as const satisfies { title: Named; link: string };

const IRELAND: Named = { bn: "আয়ারল্যান্ড", en: "Ireland" };
const BELGIUM: Named = { bn: "বেলজিয়াম", en: "Belgium" };

const days = (low: number, high: number = low): FormularyDays => ({
  low,
  high,
});

const EU_LABELS = "https://medicines.health.europa.eu/veterinary/en";

/** One label for the two together: either half of it brings the same animal under it. */
const PEN_STREP: LongerLabel = {
  product: "PEN/STREP Injection",
  country: IRELAND,
  meatDays: 21,
  milkDays: 2,
  link: `${EU_LABELS}/600000064463`,
};

/** In the order a reader looks for them: the antibiotics, the worm and fluke medicines, the blood parasites', the rest. */
export const FORMULARY_ENTRIES: readonly FormularyEntry[] = [
  {
    name: { bn: "পেনিসিলিন (প্রোকেইন)", en: "Penicillin (procaine)" },
    words: ["পেনিসিলিন", "penicillin", "penstrep", "pen strep", "pen/strep"],
    meat: days(4, 10),
    milk: days(2, 3),
    page: 6,
    longer: PEN_STREP,
  },
  {
    name: { bn: "স্ট্রেপটোমাইসিন", en: "Streptomycin" },
    words: [
      "স্ট্রেপটো",
      "স্ট্রেপ্টো",
      "strepto",
      "penstrep",
      "pen strep",
      "pen/strep",
    ],
    meat: days(5),
    milk: null,
    page: 22,
    longer: PEN_STREP,
  },
  {
    name: { bn: "অ্যামোক্সিসিলিন ইনজেকশন", en: "Amoxicillin injection" },
    words: ["অ্যামোক্সি", "এমোক্সি", "amoxi", "amoxy"],
    meat: days(25),
    // 3 days and 6 hours in the book.
    milk: days(4),
    page: 7,
  },
  {
    name: { bn: "অ্যাম্পিসিলিন ইনজেকশন", en: "Ampicillin injection" },
    words: ["অ্যাম্পিসিলিন", "এম্পিসিলিন", "ampicillin"],
    meat: days(6),
    milk: days(2),
    page: 9,
  },
  {
    name: {
      bn: "ক্লক্সাসিলিন (ওলানের টিউব, দুধের গাভী)",
      en: "Cloxacillin (udder tube, a cow in milk)",
    },
    words: ["ক্লক্সাসিলিন", "cloxacillin"],
    meat: days(10),
    milk: days(2),
    page: 13,
  },
  {
    name: { bn: "সেফটিওফার", en: "Ceftiofur" },
    words: ["সেফটিওফার", "ceftiofur"],
    meat: days(4, 8),
    milk: days(0),
    page: 13,
  },
  {
    name: { bn: "সেফকুইনোম", en: "Cefquinome" },
    words: ["সেফকুইনোম", "cefquinome"],
    meat: days(5),
    milk: days(1),
    page: 12,
  },
  {
    name: { bn: "সেফট্রায়াক্সোন", en: "Ceftriaxone" },
    words: ["সেফট্রায়াক্স", "সেফট্রিয়াক্স", "ceftriaxone"],
    meat: null,
    milk: null,
    page: 10,
  },
  {
    name: { bn: "অক্সিটেট্রাসাইক্লিন", en: "Oxytetracycline" },
    words: ["অক্সিটেট্রা", "oxytetra"],
    meat: days(21),
    milk: days(6),
    page: 17,
  },
  {
    name: { bn: "জেন্টামাইসিন", en: "Gentamicin" },
    words: ["জেন্টামাইসিন", "জেন্টামিসিন", "gentamicin", "gentamycin"],
    meat: days(12),
    milk: days(3),
    page: 21,
    longer: {
      product: "Genta 50 mg/ml",
      country: IRELAND,
      meatDays: 214,
      milkDays: 7,
      link: `${EU_LABELS}/600000080522`,
    },
  },
  {
    name: { bn: "সালফাডিমিডিন", en: "Sulfadimidine" },
    words: ["সালফাডিমিডিন", "sulfadimidin", "sulphadimidin"],
    meat: days(15),
    milk: days(3),
    page: 32,
  },
  {
    name: { bn: "সিপ্রোফ্লক্সাসিন", en: "Ciprofloxacin" },
    words: ["সিপ্রোফ্লক্স", "ciproflox"],
    meat: days(10),
    milk: days(5),
    page: 39,
  },
  {
    name: { bn: "এনরোফ্লক্সাসিন", en: "Enrofloxacin" },
    words: ["এনরোফ্লক্স", "enroflox"],
    meat: days(21),
    milk: days(4),
    page: 40,
  },
  {
    name: { bn: "অ্যালবেনডাজল", en: "Albendazole" },
    words: ["অ্যালবেনডাজ", "এলবেনডাজ", "অ্যালবেন্ডাজ", "এলবেন্ডাজ", "albendazol"],
    meat: days(12),
    milk: null,
    page: 71,
  },
  {
    name: { bn: "ফেনবেনডাজল", en: "Fenbendazole" },
    words: ["ফেনবেনডাজ", "ফেনবেন্ডাজ", "fenbendazol"],
    meat: days(14),
    milk: days(3),
    page: 72,
  },
  {
    name: { bn: "লেভামিসল", en: "Levamisole" },
    words: ["লেভামিস", "levamisol"],
    meat: days(7),
    milk: days(4),
    page: 74,
  },
  {
    name: { bn: "পাইরান্টেল", en: "Pyrantel" },
    words: ["পাইরান্টেল", "pyrantel"],
    meat: days(30),
    milk: null,
    page: 75,
  },
  {
    name: { bn: "আইভারমেকটিন ইনজেকশন", en: "Ivermectin injection" },
    words: ["আইভারমেক", "ivermec"],
    meat: days(35),
    milk: null,
    page: 76,
    longer: {
      product: "Ivomec 1%",
      country: BELGIUM,
      meatDays: 49,
      milkDays: null,
      link: `${EU_LABELS}/600000086014`,
    },
  },
  {
    name: { bn: "ট্রাইক্লাবেনডাজল", en: "Triclabendazole" },
    words: ["ট্রাইক্লাবেন", "triclabendazol"],
    meat: days(28),
    milk: days(10),
    page: 79,
    longer: {
      product: "Fasinex 240",
      country: IRELAND,
      meatDays: 56,
      // 37 days, and only for a cow treated while dry: not a figure for one in milk.
      milkDays: null,
      link: `${EU_LABELS}/600000064283`,
    },
  },
  {
    name: { bn: "নাইট্রক্সিনিল", en: "Nitroxynil" },
    words: ["নাইট্রক্সিনিল", "নাইট্রোক্সিনিল", "nitroxynil", "nitroxinil"],
    meat: days(30),
    milk: null,
    page: 80,
    longer: {
      product: "Trodax 340 mg/ml",
      country: IRELAND,
      meatDays: 60,
      milkDays: null,
      link: `${EU_LABELS}/600000064368`,
    },
  },
  {
    name: { bn: "অক্সিক্লোজানাইড", en: "Oxyclozanide" },
    words: ["অক্সিক্লোজা", "oxyclozanid"],
    meat: days(28),
    milk: days(4),
    page: 81,
  },
  {
    name: { bn: "ইমিডোকার্ব", en: "Imidocarb" },
    words: ["ইমিডোকার্ব", "imidocarb"],
    meat: days(28),
    milk: days(3),
    page: 54,
  },
  {
    name: { bn: "বুপারভাকুওন", en: "Buparvaquone" },
    words: ["বুপারভাক", "buparvaquon"],
    meat: days(42),
    milk: days(2),
    page: 55,
  },
  {
    name: { bn: "মেলোক্সিক্যাম", en: "Meloxicam" },
    words: ["মেলোক্সিক", "meloxicam"],
    meat: null,
    milk: null,
    page: 85,
  },
  {
    name: { bn: "কিটোপ্রোফেন", en: "Ketoprofen" },
    words: ["কিটোপ্রোফেন", "কেটোপ্রোফেন", "ketoprofen"],
    meat: days(1, 4),
    milk: days(0),
    page: 88,
  },
  {
    name: { bn: "টলফেনামিক অ্যাসিড", en: "Tolfenamic acid" },
    words: ["টলফেনামিক", "tolfenamic"],
    meat: days(14),
    milk: null,
    page: 87,
  },
];

/** A name as it is compared: one spelling of each Bangla letter, and no capitals. */
const compared = (name: string) => name.normalize("NFC").toLowerCase();

/**
 * What the Formulary says of a product, read from its names: every ingredient they hold, since one bottle may be two
 * medicines. None for a name that says no ingredient — a brand's own.
 */
export const formularyEntriesFor = (
  names: readonly (string | null)[]
): FormularyEntry[] => {
  const said = names
    .filter((name): name is string => name !== null)
    .map(compared);
  return FORMULARY_ENTRIES.filter((entry) =>
    entry.words.some((word) =>
      said.some((name) => name.includes(compared(word)))
    )
  );
};
