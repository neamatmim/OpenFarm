import type {
  ERASURE_ASKED_HOW,
  ErasureScope,
} from "@OpenFarm/db/schema/erasure";
import type { FarmIdentity, PaperDocument, Said } from "@OpenFarm/domain";
import { farmDayOf, letterheadOf } from "@OpenFarm/domain";
import type { Language } from "@OpenFarm/i18n";
import { formatDate } from "@OpenFarm/i18n";

// The farm's written answer to somebody who asked to be erased (ADR 0050): what went, what is kept, why and until when, and
// what they may do if they are not satisfied. It is the Act's own list (s.10(3), s.13), in words they can hold. Made once, as it
// is done: after it the farm has nothing left to write it from.

const onDay = (day: string, language: Language) =>
  formatDate(new Date(`${day}T00:00:00Z`), language);

/** Words said in both languages, each with its own reader's days. */
const each = (say: (language: Language) => string): Said => ({
  bn: say("bn"),
  en: say("en"),
});

const HOW = {
  letter: { bn: "সই করা চিঠিতে", en: "in a signed letter" },
  message: {
    bn: "নিজের নম্বর থেকে বার্তা পাঠিয়ে",
    en: "by a message from your own number",
  },
} as const satisfies Record<(typeof ERASURE_ASKED_HOW)[number], Said>;

/** What went of somebody who never signed: everything. */
const ALL_OF_IT: Said[] = [
  {
    bn: "আপনার নাম, মোবাইল, ইমেইল, ঠিকানা, এনআইডি নম্বর আর ব্যাংক হিসাব।",
    en: "Your name, mobile, email, address, NID number and bank account.",
  },
  {
    bn: "আপনার পাঠানো ছবি ও কাগজ, আর আপনি যাঁদের নমিনি করেছিলেন তাঁদের তথ্য।",
    en: "The photographs and papers you sent, and what you told us of your Nominees.",
  },
  {
    bn: "পোর্টালে আপনার প্রবেশ, পাসওয়ার্ড, আর সেখানে আপনার লেখা কথা।",
    en: "Your way into the portal, its password, and what you wrote there.",
  },
];

/** What went of somebody who signed: all that is on none of the papers the law has the farm keep. */
const WHAT_THE_LAW_DOES_NOT_KEEP: Said[] = [
  {
    bn: "আপনার ইমেইল, আর আবেদনের সঙ্গে পাঠানো ছবি।",
    en: "Your email, and the photographs you sent when you applied.",
  },
  {
    bn: "পোর্টালে আপনার প্রবেশ, পাসওয়ার্ড, কোন ফোন থেকে ঢুকেছেন তার তালিকা, আর আপনাকে পাঠানো খবর।",
    en: "Your way into the portal, its password, the list of phones you signed in on, and the notices you were sent.",
  },
  {
    bn: "নতুন ভেঞ্চারে যোগ দেওয়ার অনুরোধে লেখা আপনার কথা, আর যেসব প্রস্তাব চুক্তি পর্যন্ত যায়নি।",
    en: "What you wrote when asking to join a Venture, and the offers that never became an Agreement.",
  },
];

const keptByLaw = (keptUntil: string): Said[] => [
  {
    bn: "আপনার সই করা চুক্তি ও মনোনয়নপত্র, আর সেগুলোতে আপনার যে পরিচয় আছে: নাম, মোবাইল, ঠিকানা, এনআইডি।",
    en: "The Agreements and Nominations you signed, and who you are on them: your name, mobile, address and NID.",
  },
  {
    bn: "আপনার জমা দেওয়া আর ফেরত পাওয়া টাকার হিসাব, সঙ্গে যে ব্যাংক হিসাবে টাকা গেছে।",
    en: "The record of the money you put in and were paid, with the bank account it went to.",
  },
  each((language) =>
    language === "bn"
      ? `এগুলো ${onDay(keptUntil, "bn")} পর্যন্ত থাকবে। আইন খামারকে হিসাবের খাতা রাখতে বলে, তাই ব্যক্তিগত উপাত্ত সুরক্ষা আইন, ২০২৬-এর ধারা ১৩(৩)(গ) অনুযায়ী এগুলো এখন মোছা যায় না। এই সময়ে এগুলো আর কোনো কাজে ব্যবহার করা হবে না।`
      : `These are kept until ${onDay(keptUntil, "en")}. The law has the farm keep its books, so under section 13(3)(গ) of the Personal Data Protection Act 2026 they cannot be erased now. They are used for nothing else in that time.`
  ),
];

/** The nightly copies, said as they are: `scripts/backup.sh` keeps the nights' for ninety days and a month's for twelve years,
 *  locked, and an erasure does not reach into them. */
const COPIES: Said[] = [
  {
    bn: "খামারের ব্যাকআপ কপিগুলো তালাবদ্ধ। আগের কপিতে আপনার মুছে ফেলা তথ্য থেকে যায়, তবে তা খোলা বা ব্যবহার করা হয় না। রাতের কপি প্রায় তিন মাস পরে, আর মাসের কপি বারো বছর পরে মুছে যায়।",
    en: "The farm's backup copies are locked. What was erased is still in the copies made before today, but they are not opened or used. A night's copy is deleted after about three months, and a month's after twelve years.",
  },
  {
    bn: "কোনো কপি থেকে খামারের তথ্য ফেরাতে হলে, আপনার তথ্য আবার মুছে দেওয়া হবে।",
    en: "If the farm ever has to be brought back from a copy, your data is erased again.",
  },
];

const COMPLAINT: Said = {
  bn: "এই উত্তরে সন্তুষ্ট না হলে মালিককে জানান। তারপরও না হলে জাতীয় উপাত্ত ব্যবস্থাপনা কর্তৃপক্ষের কাছে অভিযোগ করতে পারেন।",
  en: "If you are not satisfied with this answer, tell the Owner. If you are still not, you may complain to the National Data Management Authority.",
};

export const erasureAnswer = (
  farm: FarmIdentity,
  {
    name,
    askedOn,
    askedHow,
    scope,
    keptUntil,
    erasureId,
    by,
    now,
  }: {
    name: string;
    askedOn: string;
    askedHow: (typeof ERASURE_ASKED_HOW)[number];
    scope: ErasureScope;
    keptUntil: string | null;
    /** What the farm finds it by again, where a copy from before it is ever brought back. */
    erasureId: string;
    by: string;
    now: Date;
  }
): PaperDocument => ({
  letterhead: letterheadOf(farm),
  title: {
    bn: "আপনার তথ্য মুছে ফেলার উত্তর",
    en: "Answer to your request to be erased",
  },
  preamble: each((language) =>
    language === "bn"
      ? `${name}, ${onDay(askedOn, "bn")} তারিখে আপনি ${HOW[askedHow].bn} খামারে রাখা আপনার তথ্য মুছে ফেলতে বলেছিলেন। ${onDay(farmDayOf(now), "bn")} তারিখে তা করা হয়েছে।`
      : `${name}, on ${onDay(askedOn, "en")} you asked ${HOW[askedHow].en} for what the farm holds about you to be erased. It was done on ${onDay(farmDayOf(now), "en")}.`
  ),
  sections: [
    {
      kind: "clauses",
      heading: { bn: "যা মোছা হয়েছে", en: "What was erased" },
      clauses: scope === "whole" ? ALL_OF_IT : WHAT_THE_LAW_DOES_NOT_KEEP,
    },
    {
      kind: "clauses",
      heading: { bn: "যা রাখা হয়েছে", en: "What is kept" },
      clauses: keptUntil
        ? keptByLaw(keptUntil)
        : [
            {
              bn: "আপনি কবে মুছতে বলেছিলেন আর কবে মোছা হলো, শুধু এটুকু, আপনার নাম ছাড়া।",
              en: "Only when you asked and when it was done, without your name.",
            },
          ],
    },
    {
      kind: "clauses",
      heading: { bn: "ব্যাকআপ কপি", en: "Backup copies" },
      clauses: COPIES,
    },
    {
      kind: "clauses",
      heading: { bn: "অভিযোগ", en: "Complaints" },
      clauses: [COMPLAINT],
    },
  ],
  closing: [],
  produced: each((language) =>
    language === "bn"
      ? `${by} · ${formatDate(now, "bn", "dateTime")} · নথি ${erasureId}`
      : `${by} · ${formatDate(now, "en", "dateTime")} · record ${erasureId}`
  ),
});
