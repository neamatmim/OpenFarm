import { STANDARD_RATIONS } from "@OpenFarm/domain";
import { formatNumber } from "@OpenFarm/i18n";

import type { GuideSection, Said } from "@/lib/guide";
import { ROLE_SAID } from "@/lib/guide";

// How cattle are fattened with the app, from setting it up to the sale (the Owner, 2026-12-03). What the farm's standard
// Rations say is read off them, never typed a second time.

/** A weight or a gain in both languages. */
const inBoth = (say: (figure: (value: number) => string) => Said): Said => ({
  bn: say((value) => formatNumber(value, "bn")).bn,
  en: say((value) => formatNumber(value, "en")).en,
});

/** The standard Rations a bull grows through: each with the weights it is for and what it should put on him. */
const RATIONS_BY_WEIGHT: Said[][] = [
  STANDARD_RATIONS.bullStarter,
  STANDARD_RATIONS.bullGrower,
  STANDARD_RATIONS.bullFinisher,
  STANDARD_RATIONS.bullLateFinisher,
  STANDARD_RATIONS.heavyBull,
].map(({ name, band, gain }) => [
  inBoth((n) =>
    band.toKg === null
      ? { bn: `${n(band.fromKg)} কেজির বেশি`, en: `Over ${n(band.fromKg)} kg` }
      : {
          bn: `${n(band.fromKg)} থেকে ${n(band.toKg)} কেজি`,
          en: `${n(band.fromKg)} to ${n(band.toKg)} kg`,
        }
  ),
  name,
  inBoth((n) => ({
    bn: `${n(gain.lowKg)} থেকে ${n(gain.highKg)} কেজি`,
    en: `${n(gain.lowKg)} to ${n(gain.highKg)} kg`,
  })),
]);

export const FATTENING_GUIDE: readonly GuideSection[] = [
  {
    id: "whole",
    title: { bn: "পুরো কাজ এক নজরে", en: "The whole of it" },
    lead: {
      bn: "অ্যাপ হিসাব করে তিনটি জিনিস থেকে: গরু তোলার তথ্য, খাওয়ানোর কেজি আর ওজন। এই তিনটি ঠিকমতো লিখলে বাকিটা অ্যাপ নিজেই বলে।",
      en: "The app works from three things: how each animal came in, the feed given, and its weights. Write those well and it works out the rest.",
    },
    table: {
      heads: [
        { bn: "কাজ", en: "Work" },
        { bn: "অ্যাপে কোথায়", en: "Where in the app" },
        { bn: "কে", en: "Who" },
      ],
      rows: [
        [
          { bn: "গরু তোলা", en: "Take an animal in" },
          { bn: "“[[nav.intake]]”", en: "“[[nav.intake]]”" },
          ROLE_SAID.manager,
        ],
        [
          {
            bn: "খাওয়ানো, পর্যবেক্ষণ, ওজন, ডোজ",
            en: "Feeding, observing, weighing, doses",
          },
          { bn: "“[[nav.today]]”", en: "“[[nav.today]]”" },
          ROLE_SAID.staffAndManager,
        ],
        [
          {
            bn: "যা আটকে আছে বা প্রশ্ন আছে",
            en: "What is stuck or doubted",
          },
          { bn: "“[[nav.signOff]]”", en: "“[[nav.signOff]]”" },
          ROLE_SAID.manager,
        ],
        [
          {
            bn: "কে কেমন বাড়ছে, কাকে কোথায় সরাতে হবে",
            en: "Who is gaining, and who to move where",
          },
          { bn: "“[[nav.fattening]]”", en: "“[[nav.fattening]]”" },
          ROLE_SAID.manager,
        ],
        [
          {
            bn: "বাজারদর, রাখবেন না বেচবেন",
            en: "The market price, and keep or sell",
          },
          { bn: "“[[nav.fattening]]”", en: "“[[nav.fattening]]”" },
          ROLE_SAID.owner,
        ],
        [
          { bn: "প্রস্তুত করা ও বিক্রি", en: "Make ready and sell" },
          {
            bn: "“[[nav.ready]]”, “[[nav.sale]]”",
            en: "“[[nav.ready]]”, “[[nav.sale]]”",
          },
          ROLE_SAID.manager,
        ],
      ],
    },
  },
  {
    id: "setup",
    title: { bn: "শুরুতে একবার সাজিয়ে নিন", en: "Set it up once" },
    lead: {
      bn: "এগুলো ঠিক থাকলে প্রতিদিনের কাজ অ্যাপ নিজেই তুলে দেয়।",
      en: "With these in place the app raises each day's work by itself.",
    },
    steps: [
      {
        who: "manager",
        title: { bn: "শেড আর পেন", en: "Sheds and pens" },
        text: {
          bn: "“[[nav.herd]]” পাতায় “[[herd.addShed]]” আর “[[herd.addPen]]”। অন্তত একটি পেনকে “[[herd.quarantinePen]]” হিসেবে চিহ্নিত করুন, নইলে কেনা গরু তোলা যায় না। ওজন অনুযায়ী আলাদা পেন রাখুন।",
          en: "“[[herd.addShed]]” and “[[herd.addPen]]” on the “[[nav.herd]]” page. Mark at least one as a “[[herd.quarantinePen]]”, or no bought animal can be taken in. Keep a pen for each size.",
        },
      },
      {
        who: "manager",
        title: { bn: "খাবার আর তার দাম", en: "Feeds and what they cost" },
        text: {
          bn: "“[[nav.feed]]” পাতার “[[feed.tab.items]]” থেকে খাবারের নাম, আর খাবার এলে “[[stock.recordArrival]]”। দাম না লিখলে গরুর খরচ কম দেখায়।",
          en: "Name each feed under “[[feed.tab.items]]” on the “[[nav.feed]]” page, and “[[stock.recordArrival]]” when it comes. Without a price an animal's cost reads too low.",
        },
      },
      {
        who: "manager",
        title: {
          bn: "রেশন, আর কোন পেনে কোনটি",
          en: "Rations, and which pen eats which",
        },
        text: {
          bn: "“[[feed.tab.rations]]” থেকে প্রতিটি রেশনে কত ওজনের পশুর জন্য আর দিনে কতটা বাড়ার কথা লিখুন, তারপর পেনে “[[feed.assign]]”। প্রচলিত রেশন নিয়ে শুরু করতে পারেন।",
          en: "Under “[[feed.tab.rations]]” say what weights each ration is for and what it should put on a day, then “[[feed.assign]]”. The standard rations are a place to start.",
        },
      },
      {
        who: "owner",
        title: { bn: "কার্যপ্রণালী চালু করুন", en: "Publish the procedures" },
        text: {
          bn: "“[[nav.sops]]” পাতায় “[[sop.standard.title]]” দেখে “[[sop.standard.adopt]]”। খাওয়ানো, প্রতিদিন দেখা, ওজন, নতুন গরু আসার দিন, কোয়ারেন্টিন শেষ আর বিক্রির আগের যাচাই, এগুলো অবশ্যই।",
          en: "On the “[[nav.sops]]” page, “[[sop.standard.adopt]]” under “[[sop.standard.title]]”. At least feeding, the daily round, weighing, the arrival check, the quarantine release and the pre-sale check.",
        },
      },
      {
        who: "vet",
        title: { bn: "ওষুধের অপেক্ষার দিন", en: "Withdrawal days" },
        text: {
          bn: "“[[nav.drugs]]” পাতায় প্রতিটি ওষুধে মাংসের অপেক্ষার দিন ভেট লেখেন। না লেখা পর্যন্ত সেই ওষুধের কৃমি বা টিকার কাজ চালু হয় না।",
          en: "The vet writes each medicine's meat withdrawal days on the “[[nav.drugs]]” page. Until then its deworming or vaccine work cannot start.",
        },
      },
      {
        who: "owner",
        title: { bn: "বাজারদর আর ঈদের দিন", en: "The market price and the Eid" },
        text: {
          bn: "“[[nav.fattening]]” পাতায় “[[market.set]]”, আর ঘোষণা হলে “[[eid.announce]]”। ভারী আর হালকা গরুর দর আলাদা রাখা যায়।",
          en: "On the “[[nav.fattening]]” page, “[[market.set]]”, and “[[eid.announce]]” once it is. Heavy and light animals may have prices of their own.",
        },
      },
    ],
  },
  {
    id: "intake",
    title: { bn: "গরু তোলা", en: "Take an animal in" },
    lead: {
      bn: "তোলার দিনের ওজন থেকেই পরে সব বৃদ্ধি মাপা হয়। আন্দাজে লিখবেন না, যন্ত্রে তুলে লিখুন।",
      en: "Every gain is measured from the weight written that day. Use the scale, never a guess.",
    },
    steps: [
      {
        title: { bn: "লরি থেকে নামিয়েই তুলুন", en: "Straight off the lorry" },
        text: {
          bn: "“[[nav.intake]]” পাতায় লিঙ্গ, জাত, বিক্রেতা, দাম, হাসিল, ওজন, বয়স আর ছবি। একসঙ্গে অনেক গরু এলে “[[intake.manyMode]]”।",
          en: "On the “[[nav.intake]]” page: sex, breed, seller, price, toll, weight, age and a photo. “[[intake.manyMode]]” for a full lorry.",
        },
      },
      {
        title: { bn: "জাত ঠিকমতো বাছুন", en: "Choose the right breed" },
        text: {
          bn: "দেশি গরুর কাছে অ্যাপ সংকর গরুর সমান বৃদ্ধি আশা করে না। জাত না দিলে সংকর ধরেই বিচার করে।",
          en: "A deshi is not expected to gain like a cross. With no breed, the app judges it as one.",
        },
      },
      {
        title: {
          bn: "লক্ষ্য ওজন আর বিক্রির সময়",
          en: "The target weight and when to sell",
        },
        text: {
          bn: "দুটোই খালি রাখা যায়। তখন রেশন থেকে লক্ষ্য ওজন আর আগামী ঈদুল আজহা ধরা হয়।",
          en: "Both may be left out: the target then comes from the rations, and the time is the next Eid-ul-Adha.",
        },
      },
    ],
    notes: [
      {
        title: { bn: "কোন দামে কিনলেন দেখুন", en: "See what you paid" },
        text: {
          bn: "দাম আর ওজন লিখলেই কেজিতে কত পড়ল দেখায়, আর কাছাকাছি ওজনের আগের কেনা গরুর চেয়ে বেশি না কম।",
          en: "The price a kg shows as you type, beside what animals of about that weight cost lately.",
        },
      },
    ],
  },
  {
    id: "quarantine",
    title: {
      bn: "প্রথম ২১ দিন: কোয়ারেন্টিন",
      en: "The first 21 days: quarantine",
    },
    lead: {
      bn: "কেনা গরুর বেশির ভাগ অসুখ আর মৃত্যু এই সময়েই হয়। কার্যপ্রণালী চালু থাকলে নিচের কাজগুলো গরু তোলার দিন থেকেই “[[nav.today]]” পাতায় আসে।",
      en: "Most bought animals that fall sick or die do it now. With the procedures published, this work comes up under “[[nav.today]]” from the day of arrival.",
    },
    table: {
      heads: [
        { bn: "কবে", en: "When" },
        { bn: "কাজ", en: "Work" },
      ],
      rows: [
        [
          { bn: "আসার দিন", en: "The day it arrives" },
          {
            bn: "পানি আর স্যালাইন, প্রথম খাবার শুধু খড় বা ঘাস, ধুয়ে দেওয়া, মুখ আর ক্ষুরে ঘা দেখা, গোবরের নমুনা",
            en: "Water and electrolytes, only straw or grass at first, a wash, a look at mouth and feet for sores, a dung sample",
          },
        ],
        [
          { bn: "প্রায় ৭ দিনে", en: "About day 7" },
          { bn: "কৃমির ওষুধ", en: "Deworming" },
        ],
        [
          { bn: "প্রায় ১০ থেকে ২১ দিনে", en: "About days 10 to 21" },
          {
            bn: "ভেটের ঠিক করা টিকা, যেমন ক্ষুরা রোগ, লাম্পি, গলাফুলা, বাদলা",
            en: "The vaccines the vet settled on: FMD, lumpy skin, hemorrhagic septicemia, blackquarter",
          },
        ],
        [
          { bn: "প্রথম তিন সপ্তাহ", en: "The first three weeks" },
          {
            bn: "দানাদার খাবার ধীরে ধীরে বাড়ানো। হঠাৎ বেশি দিলে পেট ফাঁপে, গরু মারাও যেতে পারে",
            en: "Bring concentrate up slowly. Too much at once bloats an animal, and can kill it",
          },
        ],
        [
          { bn: "২১ দিনে", en: "Day 21" },
          {
            bn: "সুস্থ থাকলে ছাড়া। অ্যাপ তার ওজনে মানায় এমন রেশনের পেনে পাঠায়। লাম্পির টিকার সুরক্ষা আসে আরও প্রায় দশ দিন পরে, সে কয়দিন চামড়ায় গুটি খেয়াল রাখুন",
            en: "Released if well. The app sends it to the pen whose ration suits its weight. The lumpy skin vaccine protects some ten days later: watch the skin for nodules till then",
          },
        ],
      ],
    },
  },
  {
    id: "feeding",
    title: { bn: "প্রতিদিনের খাওয়ানো", en: "Feed them every day" },
    lead: {
      bn: "প্রতি বেলায় কত কেজি দিতে হবে অ্যাপ বলে দেয়। যতটা সত্যিই দিলেন, ততটাই লিখুন।",
      en: "The app says how many kg each session calls for. Write what was really given.",
    },
    steps: [
      {
        who: "staff",
        title: { bn: "পড়ে থাকা খাবার মাপুন", en: "Weigh what is left" },
        text: {
          bn: "খাবার দেওয়ার আগে আগের বেলার পড়ে থাকা খাবার সরিয়ে ওজন লিখুন।",
          en: "Clear the last session's leftovers and write their weight before feeding again.",
        },
      },
      {
        who: "staff",
        title: { bn: "খাবার দিন ও লিখুন", en: "Feed, and write it" },
        text: {
          bn: "“[[nav.today]]” থেকে খাওয়ানোর কাজ খুলে প্রতিটি খাবারের কেজি লিখুন। সব পেনে আলাদা করে।",
          en: "Open the feeding under “[[nav.today]]” and write the kg of each feed, pen by pen.",
        },
      },
      {
        who: "staff",
        title: { bn: "পানি", en: "Water" },
        text: {
          bn: "পাত্র পরিষ্কার করে ভরে দিন। গরমের দিনে পিঠে পানি ছিটান, মাথায় নয়।",
          en: "Clean the trough and fill it. On hot days wet their backs, not their heads.",
        },
      },
      {
        who: "manager",
        title: { bn: "সপ্তাহে একবার দেখুন", en: "Look once a week" },
        text: {
          bn: "“[[nav.feed]]” পাতার “[[feed.tab.leftovers]]”। বেশি পড়ে থাকলে রেশন কমান, চাড়ি একেবারে খালি থাকলে একটু বাড়িয়ে দেখুন।",
          en: "“[[feed.tab.leftovers]]” on the “[[nav.feed]]” page. Much left over: cut the ration. A trough always bare: try a little more.",
        },
      },
    ],
    notes: [
      {
        title: {
          bn: "পেনে একই মাপের গরু রাখুন",
          en: "Keep animals of a size together",
        },
        text: {
          bn: "বড় গরু ছোটকে খেতে দেয় না, আর খাবারের খরচও মাথা গুনে সমান ভাগ হয়।",
          en: "Big ones push small ones off the trough, and the pen's feed is charged by the head.",
        },
      },
      {
        title: {
          bn: "মোটাতাজার ট্যাবলেট বা স্টেরয়েড দেবেন না",
          en: "Never fattening tablets or steroids",
        },
        text: {
          bn: "গরুর শরীরে পানি জমে, কলিজা আর কিডনি নষ্ট হয়, আর মাংস মানুষের জন্য ক্ষতিকর।",
          en: "They fill an animal with water, ruin its liver and kidneys, and the meat harms people.",
        },
      },
    ],
  },
  {
    id: "rations",
    title: { bn: "কোন ওজনে কোন রেশন", en: "Which ration at which weight" },
    lead: {
      bn: "এগুলো সংকর ষাঁড়ের জন্য প্রচলিত রেশন। দেশি গরু এর চেয়ে কম বাড়ে। সূত্র আর কতটা নির্ভরযোগ্য তা “[[nav.standards]]” পাতায় আছে।",
      en: "The standard rations, as a crossbred bull does on them. A deshi gains less. Their sources, and how firm they are, are on the “[[nav.standards]]” page.",
    },
    table: {
      heads: [
        { bn: "ওজন", en: "Weight" },
        { bn: "রেশন", en: "Ration" },
        { bn: "দিনে বাড়ার কথা", en: "Should gain a day" },
      ],
      rows: RATIONS_BY_WEIGHT,
    },
    notes: [
      {
        title: { bn: "নিজের খামারের হিসাব দেখুন", en: "Read your own farm's" },
        text: {
          bn: "কয়েক মাস পর অ্যাপ দেখায় আপনার গরু আপনার রেশনে সত্যিই কত বাড়ছে। তখন সেই হিসাব ধরে রেশনের লক্ষ্য ঠিক করুন।",
          en: "After some months the app shows what your own animals gain on each ration. Set the ration's figure by that.",
        },
      },
    ],
  },
  {
    id: "weighing",
    title: { bn: "১৫ দিনে একবার ওজন", en: "Weigh every 15 days" },
    lead: {
      bn: "ওজন না নিলে অ্যাপ বলতে পারে না গরু বাড়ছে কি না, লক্ষ্যে পৌঁছাবে কি না, বা বেচা উচিত কি না।",
      en: "Without weights the app cannot say whether an animal is gaining, will make its target, or should be sold.",
    },
    steps: [
      {
        who: "staff",
        title: { bn: "একই সময়ে, খালি পেটে", en: "Same hour, before feeding" },
        text: {
          bn: "সকালে খাবার দেওয়ার আগে। ভরা পেট আর খালি পেটের ওজনে কয়েক কেজি তফাত হয়।",
          en: "In the morning, before they eat. A full gut is worth several kg.",
        },
      },
      {
        who: "staff",
        title: { bn: "ওজনের কাজ থেকে লিখুন", en: "Write it in the round" },
        text: {
          bn: "“[[nav.today]]” থেকে ওজনের কাজ খুলে ট্যাগ ধরে ধরে লিখুন। চোখে দেখে “[[bodyCondition.title]]” দিতে পারেন।",
          en: "Open the weighing under “[[nav.today]]” and go tag by tag. Add “[[bodyCondition.title]]” if you have the eye for it.",
        },
      },
      {
        who: "manager",
        title: { bn: "প্রশ্ন থাকা ওজন দেখুন", en: "Settle the doubted ones" },
        text: {
          bn: "হঠাৎ অনেক বদলালে ওজনটি “[[nav.signOff]]” পাতায় আসে। আবার মেপে ঠিক করুন, ফেলে রাখবেন না।",
          en: "One that changed too much comes up under “[[nav.signOff]]”. Weigh it again and settle it.",
        },
      },
    ],
    notes: [
      {
        title: { bn: "কখন বিচার শুরু হয়", en: "When judging starts" },
        text: {
          bn: "আসার প্রথম তিন সপ্তাহ গরু থিতু হয়, সেই সময়ের বৃদ্ধি ধরা হয় না। তারপর কয়েক সপ্তাহের দুটি ওজন লাগে।",
          en: "The first three weeks are for settling in and are not counted. After that it takes two weights some weeks apart.",
        },
      },
    ],
  },
  {
    id: "board",
    title: {
      bn: "“[[nav.fattening]]” পাতা কীভাবে পড়বেন",
      en: "Reading the “[[nav.fattening]]” page",
    },
    lead: {
      bn: "ওজন নেওয়ার পরদিন এই পাতা দেখুন। যা দেখায়, তার মানে আর করণীয়:",
      en: "Read it the day after weighing. What it says, what that means, and what to do:",
    },
    table: {
      heads: [
        { bn: "যা দেখায়", en: "It says" },
        { bn: "মানে", en: "It means" },
        { bn: "যা করবেন", en: "Do this" },
      ],
      rows: [
        [
          { bn: "[[gain.onTrack]]", en: "[[gain.onTrack]]" },
          {
            bn: "এখনকার হারে বিক্রির আগেই লক্ষ্য ওজন হবে",
            en: "At this rate it makes its target in time",
          },
          { bn: "যেমন চলছে চলুক", en: "Carry on" },
        ],
        [
          { bn: "[[gain.behind]]", en: "[[gain.behind]]" },
          {
            bn: "সময়মতো লক্ষ্য ওজন হবে না",
            en: "It will not make its target in time",
          },
          {
            bn: "খাবার আর স্বাস্থ্য দেখুন, নয়তো কম ওজনেই বেচার কথা ভাবুন",
            en: "Check its feed and health, or plan to sell it lighter",
          },
        ],
        [
          { bn: "[[band.title]]", en: "[[band.title]]" },
          {
            bn: "পেনের রেশন তার ওজনের জন্য নয়",
            en: "Its pen's ration is not for its weight",
          },
          {
            bn: "পাশে দেখানো পেনে সরান",
            en: "Move it to a pen named beside it",
          },
        ],
        [
          { bn: "[[gainOnRation.title]]", en: "[[gainOnRation.title]]" },
          {
            bn: "রেশনের হিসাবে বা সঙ্গীদের তুলনায় পিছিয়ে",
            en: "Behind its ration, or behind its penmates",
          },
          {
            bn: "কৃমি, দাঁত, পা দেখুন, আর চাড়িতে ভাগ পাচ্ছে কি না",
            en: "Look for worms, at its teeth and feet, and whether it gets its share",
          },
        ],
        [
          { bn: "[[gain.noRate]]", en: "[[gain.noRate]]" },
          {
            bn: "দুটি ওজন এখনো নেই",
            en: "It has not been weighed twice yet",
          },
          { bn: "পরের বার ওজন নিন", en: "Weigh it next time" },
        ],
      ],
    },
  },
  {
    id: "health",
    title: { bn: "অসুখ আর ওষুধ", en: "Sickness and medicine" },
    lead: {
      bn: "ওষুধ দিয়ে না লিখলে দুটো ক্ষতি: গরুর খরচ কম দেখায়, আর মাংসে ওষুধ থাকতেই বিক্রি হয়ে যেতে পারে।",
      en: "A dose not written costs twice: the animal looks cheaper than it was, and it may be sold with medicine still in the meat.",
    },
    steps: [
      {
        who: "staff",
        title: { bn: "প্রতিদিন সবাইকে দেখুন", en: "Look at every one, every day" },
        text: {
          bn: "খাচ্ছে না, খোঁড়াচ্ছে, কাশি, পাতলা পায়খানা, পেট ফাঁপা, শ্বাসকষ্ট, যা দেখবেন পর্যবেক্ষণের কাজে লিখুন। পেট ফাঁপা আর শ্বাসকষ্টে সঙ্গে সঙ্গে ফোন করুন।",
          en: "Off feed, lame, coughing, scours, bloat, hard breathing: write it in the round. For bloat or hard breathing, ring at once.",
        },
      },
      {
        who: "vet",
        title: { bn: "ভেট লিখে দেন", en: "The vet prescribes" },
        text: {
          bn: "কী ওষুধ, কত দিন। এরপর প্রতিটি ডোজের কাজ অ্যাপ নিজেই তোলে।",
          en: "What, and for how long. The app then raises each dose by itself.",
        },
      },
      {
        who: "manager",
        title: { bn: "ওষুধ কেনা লিখুন", en: "Write what was bought" },
        text: {
          bn: "“[[nav.drugs]]” পাতায় “[[drugs.recordPurchase]]”: দাম, কত ডোজ, লট আর মেয়াদ।",
          en: "“[[drugs.recordPurchase]]” on the “[[nav.drugs]]” page: the price, how many doses, the lot and its expiry.",
        },
      },
    ],
  },
  {
    id: "money",
    title: { bn: "রাখবেন না বেচবেন", en: "Keep or sell" },
    lead: {
      bn: "শুধু মালিক দেখেন। প্রতিটি গরুর এ পর্যন্ত খরচ, আজকের আনুমানিক দাম, আর আরও রাখলে লাভ কি না।",
      en: "The owner's alone: what each animal has cost, what it might fetch today, and whether keeping it pays.",
    },
    table: {
      heads: [
        { bn: "যা দেখায়", en: "It says" },
        { bn: "মানে", en: "It means" },
      ],
      rows: [
        [
          { bn: "[[keep.pays]]", en: "[[keep.pays]]" },
          {
            bn: "এক কেজি বাড়াতে যা খরচ, বাজারের কম দামেও তার চেয়ে বেশি পাবেন",
            en: "A kg costs less to put on than it fetches, even at the low price",
          },
        ],
        [
          { bn: "[[keep.close]]", en: "[[keep.close]]" },
          {
            bn: "ভালো দাম পেলে লাভ, কম দামে লোকসান",
            en: "It pays at a good price and loses at a poor one",
          },
        ],
        [
          { bn: "[[keep.costsMore]]", en: "[[keep.costsMore]]" },
          {
            bn: "বাড়ছে না, বা বাড়াতে বেশি খরচ হচ্ছে। বেচার কথা ভাবুন",
            en: "It is not gaining, or gaining too dearly. Think of selling",
          },
        ],
      ],
    },
    notes: [
      {
        title: {
          bn: "বাজারদর নিজে বদলাতে হয়",
          en: "The market price is yours to keep",
        },
        text: {
          bn: "হাট থেকে ফিরে “[[market.change]]”। পুরোনো দরে সব হিসাব ভুল দেখাবে।",
          en: "“[[market.change]]” when you are back from the market. An old price makes all of this wrong.",
        },
      },
      {
        title: { bn: "ঈদের আগে দাম বাড়ে", en: "Prices rise before Eid" },
        text: {
          bn: "অ্যাপ শুধু আজকের দর ধরে, ঈদের বাড়তি দাম জানে না। সেই সিদ্ধান্ত আপনার।",
          en: "The app knows today's price and not what Eid will add. That judgment is yours.",
        },
      },
    ],
  },
  {
    id: "selling",
    title: { bn: "বিক্রি", en: "Sell" },
    lead: {
      bn: "লক্ষ্য ওজন হলে বা বিক্রির সময় কাছে এলে অ্যাপ নিজেই গরুর নাম প্রস্তাব করে।",
      en: "The app names an animal when it makes its target, or its selling time is near.",
    },
    steps: [
      {
        who: "manager",
        title: { bn: "প্রস্তুত নিশ্চিত করুন", en: "Confirm it is ready" },
        text: {
          bn: "“[[nav.ready]]” পাতায় “[[ready.confirm]]”, নয়তো কারণ লিখে “[[ready.setAside]]”। ওষুধের অপেক্ষার দিন বাকি থাকলে অ্যাপ আটকে দেয়।",
          en: "“[[ready.confirm]]” on the “[[nav.ready]]” page, or “[[ready.setAside]]” with why. The app refuses while withdrawal days run.",
        },
      },
      {
        who: "manager",
        title: { bn: "শেষ যাচাই", en: "The last check" },
        text: {
          bn: "শেষ ওজন, ভেটের স্বাস্থ্য সনদ আর চলাচলের অনুমতি। গাড়িতে তুলুন ঠান্ডা সময়ে।",
          en: "A last weight, the vet's health certificate and the movement permit. Load in the cool of the day.",
        },
      },
      {
        who: "manager",
        title: { bn: "বিক্রি লিখুন", en: "Record the sale" },
        text: {
          bn: "“[[sale.record]]”: ক্রেতা, দাম, সেদিনের ওজন আর কীভাবে {currencySum} পেলেন।",
          en: "“[[sale.record]]”: the buyer, the price, the day's weight and how it was paid.",
        },
      },
      {
        who: "owner",
        title: { bn: "ফল দেখুন", en: "Read the result" },
        text: {
          bn: "“[[nav.returns]]” পাতায় “[[returns.openBy]]”: কোন হাট, কোন ব্যাপারী, কোন জাত আর কত ওজনে কেনা গরু ভালো লাভ দিল। পরের বার সেভাবে কিনুন।",
          en: "“[[returns.openBy]]” on the “[[nav.returns]]” page: which market, trader, breed and buying weight paid best. Buy by that next time.",
        },
      },
    ],
  },
  {
    id: "mistakes",
    title: { bn: "যে ভুলগুলো বেশি হয়", en: "Mistakes to keep out of" },
    lead: {
      bn: "ভুল হয়ে গেলে সেই লেখাটিই কারণ দিয়ে সংশোধন করুন, নতুন করে আরেকটি লিখবেন না।",
      en: "Once made, correct that same record and say why. Never write a second one.",
    },
    table: {
      heads: [
        { bn: "ভুল", en: "Mistake" },
        { bn: "ফল", en: "What it does" },
      ],
      rows: [
        [
          { bn: "তোলার ওজন আন্দাজে লেখা", en: "Guessing the weight at intake" },
          {
            bn: "বৃদ্ধির সব হিসাব শুরু থেকেই ভুল",
            en: "Every gain after it is wrong",
          },
        ],
        [
          {
            bn: "গরু সরিয়ে অ্যাপে না লেখা",
            en: "Moving an animal and not saying so",
          },
          {
            bn: "এক পেনের খাবারের খরচ অন্য পেনের গরুর নামে যায়। “[[animals.move]]” সঙ্গে সঙ্গে লিখুন",
            en: "One pen's feed is charged to another's animals. Write the “[[animals.move]]” at once",
          },
        ],
        [
          {
            bn: "রোজ একই কেজি বসিয়ে দেওয়া",
            en: "Writing the same kg every day",
          },
          {
            bn: "গুদামের হিসাব মেলে না, আর কোন রেশন কাজ করছে বোঝা যায় না",
            en: "The store never agrees, and no ration can be judged",
          },
        ],
        [
          { bn: "খাবারের দাম না লেখা", en: "Feed without a price" },
          {
            bn: "গরুর খরচ কম দেখায়, লাভ বেশি মনে হয়",
            en: "Animals look cheap and the profit looks high",
          },
        ],
        [
          { bn: "ওজন নেওয়া বাদ দেওয়া", en: "Skipping a weighing" },
          {
            bn: "অসুস্থ বা না বাড়া গরু এক মাস পরে ধরা পড়ে",
            en: "A sick or stalled animal is found a month late",
          },
        ],
        [
          {
            bn: "ওষুধ দিয়ে না লেখা",
            en: "Giving medicine and not writing it",
          },
          {
            bn: "অপেক্ষার দিন শেষ হওয়ার আগেই বিক্রি হয়ে যেতে পারে",
            en: "The animal may be sold before its withdrawal days are over",
          },
        ],
      ],
    },
  },
];
