import type { GuideSection, Said } from "@/lib/guide";
import { ROLE_SAID } from "@/lib/guide";

// How a Venture is run from opening it to its last payout, as the farm reads it in the app (the Owner, 2026-12-03).

const DASH: Said = { bn: "–", en: "–" };

const EVERY_DAY: Said = { bn: "প্রতিদিন", en: "Every day" };
const FORTNIGHTLY: Said = { bn: "১৫ দিনে একবার", en: "Every 15 days" };
const MONTH_START: Said = { bn: "মাসের শুরুতে", en: "Start of the month" };
const TO_THE_FARM: Said = {
  bn: "ভেঞ্চারের হিসাব → খামারের হিসাব",
  en: "Venture's account → farm's account",
};
const ONCE_APPROVED: Said = {
  bn: "হিসাব অনুমোদনের পর",
  en: "Once the settlement is approved",
};

export const VENTURE_GUIDE: readonly GuideSection[] = [
  {
    id: "stages",
    title: { bn: "এক নজরে পাঁচটি ধাপ", en: "The five stages" },
    lead: {
      bn: "ধাপ শুধু সামনে যায়, পেছনে ফেরে না। পরের ধাপে নেওয়ার বোতাম চাপার আগে শেষ কলামটি দেখে নিন।",
      en: "A venture only goes forward. Read the last column before pressing the button that moves it on.",
    },
    table: {
      heads: [
        { bn: "ধাপ", en: "Stage" },
        { bn: "কী হয়", en: "What happens" },
        { bn: "পরের ধাপে যায়", en: "Moves on when" },
        { bn: "এরপর যা আর হয় না", en: "What ends with it" },
      ],
      rows: [
        [
          {
            bn: "১. [[ventures.state.open]]",
            en: "1. [[ventures.state.open]]",
          },
          {
            bn: "পরিকল্পনা, চুক্তি সই, মূলধন জমা",
            en: "The plan, the agreements, the capital",
          },
          {
            bn: "মালিক “[[ventures.startBuying]]” চাপলে",
            en: "The owner presses “[[ventures.startBuying]]”",
          },
          {
            bn: "ভেঞ্চার আর বাতিল করা যায় না",
            en: "It can no longer be called off",
          },
        ],
        [
          {
            bn: "২. [[ventures.state.buying]]",
            en: "2. [[ventures.state.buying]]",
          },
          {
            bn: "হাটে যাত্রা, গরু তোলা",
            en: "Trips to the livestock market, animals taken in",
          },
          {
            bn: "মালিক “[[ventures.startFattening]]” চাপলে",
            en: "The owner presses “[[ventures.startFattening]]”",
          },
          {
            bn: "হাটের {currencySum} তোলা আর নতুন গরু কেনা",
            en: "Drawing a float, and buying animals in",
          },
        ],
        [
          {
            bn: "৩. [[ventures.state.fattening]]",
            en: "3. [[ventures.state.fattening]]",
          },
          {
            bn: "খাওয়ানো, ওজন, চিকিৎসা, মাসের হিসাব",
            en: "Feeding, weighing, treating, the month's accounts",
          },
          {
            bn: "প্রথম গরুটি বিক্রি হলে নিজে থেকে",
            en: "By itself, with the first sale",
          },
          {
            bn: "খাবার-ওষুধের অগ্রিম, আর গরু এক পার্স থেকে আরেক পার্সে নেওয়া",
            en: "Money ahead for feed and medicine, and moving animals between purses",
          },
        ],
        [
          {
            bn: "৪. [[ventures.state.selling]]",
            en: "4. [[ventures.state.selling]]",
          },
          { bn: "সব গরু বিক্রি", en: "Every animal is sold" },
          {
            bn: "হিসাব অনুমোদনের পর শেষ {currencySum} পাঠানো হলে নিজে থেকে",
            en: "By itself, with the last payout after the settlement is approved",
          },
          {
            bn: "অনুমোদনের পর হিসাবের অঙ্ক আর বদলায় না",
            en: "Once approved, its figures never change",
          },
        ],
        [
          {
            bn: "৫. [[ventures.state.settled]]",
            en: "5. [[ventures.state.settled]]",
          },
          {
            bn: "কাগজ রাখা, পরে আসা খরচ সমন্বয়",
            en: "Papers kept, late costs adjusted",
          },
          DASH,
          DASH,
        ],
      ],
    },
  },
  {
    id: "before",
    title: { bn: "শুরুর আগে যা তৈরি থাকবে", en: "Before you start" },
    lead: {
      bn: "এগুলোর কোনোটি বাকি থাকলে মাঝপথে কাজ আটকে যায়।",
      en: "Anything missing here stops the work halfway.",
    },
    checks: {
      items: [
        {
          bn: "ভেঞ্চারের জন্য মালিকের নামে আলাদা একটি ব্যাংক হিসাব। খামারের {currencySum} এই হিসাবে রাখা যাবে না।",
          en: "A bank account of the venture's own, in the owner's name. The farm's money never goes into it.",
        },
        {
          bn: "খামারের ডিএলএস নিবন্ধন নম্বর অ্যাপে লেখা। এটি না থাকলে বিনিয়োগকারীর কাগজ ছাপা যায় না।",
          en: "The farm's DLS registration number in the app. Without it no investor's paper can be printed.",
        },
        {
          bn: "প্রত্যেক বিনিয়োগকারীর নাম, ফোন, ঠিকানা, এনআইডি, ব্যাংক হিসাব আর নমিনি: “[[nav.investors]]” পাতায় “[[investors.record]]”।",
          en: "Each investor's name, phone, address, NID, bank account and nominee: “[[investors.record]]” on the “[[nav.investors]]” page.",
        },
        {
          bn: "বিনিয়োগকারী মালিকের নিজের চেনা, বা চেনা কারও মাধ্যমে আসা। একসঙ্গে মোট খামারের ঠিক করা সীমার বেশি নয়, সাধারণত ২০ জন।",
          en: "Investors the owner knows, or who come through somebody the owner knows. No more at a time than the farm's limit, usually 20.",
        },
        {
          bn: "চুক্তির স্ট্যাম্প কাগজ, সাক্ষী, আর দুই পক্ষের মানা একজন সালিস।",
          en: "Stamp paper for the agreements, witnesses, and an arbitrator both sides accept.",
        },
        {
          bn: "কোয়ারেন্টাইন পেন খালি। কেনা গরু আগে এখানেই ওঠে।",
          en: "An empty quarantine pen. Animals bought in go there first.",
        },
        {
          bn: "খাবার আর ওষুধের কেনা দাম লেখা। দাম না থাকলে মাসের খরচ ফেরত আটকে যায়।",
          en: "What feed and medicine cost, written down. Without a price the month cannot be reimbursed.",
        },
        {
          bn: "ওজন মাপার যন্ত্র ঠিক আছে কি না দেখা।",
          en: "The scale checked.",
        },
      ],
    },
  },
  {
    id: "open",
    title: {
      bn: "ধাপ ১: ভেঞ্চার খোলা ও মূলধন তোলা",
      en: "Stage 1: open it and gather the capital",
    },
    lead: {
      bn: "এই ধাপের সব কাজ মালিকের। কেউ সই করার আগে পর্যন্ত “[[ventures.changeTerms]]” দিয়ে শর্ত ঠিক করা যায়, তাই প্রথম সইয়ের আগে সব অঙ্ক মিলিয়ে নিন।",
      en: "All of this is the owner's. The terms can be put right with “[[ventures.changeTerms]]” until somebody signs, so check every figure before the first signature.",
    },
    steps: [
      {
        title: { bn: "ভেঞ্চার খুলুন", en: "Open the venture" },
        text: {
          bn: "“[[nav.ventures]]” পাতায় “[[ventures.open]]”। কত {currencySum} দরকার, এক ইউনিটের দাম, সিদ্ধান্তের দিন, বিক্রি শুরু ও শেষের দিন লিখুন।",
          en: "“[[ventures.open]]” on the “[[nav.ventures]]” page. Write how much it needs, the price of a unit, the decision day, and when selling starts and ends.",
        },
      },
      {
        title: {
          bn: "কীভাবে {currencySum} দেওয়া হবে বাছুন",
          en: "Choose how units are paid for",
        },
        text: {
          bn: "হয় কেনা শুরুর আগে পুরোটা, নয়তো আগে গরু কেনার অংশ আর পরে প্রতি মাসের ১০ তারিখে মাসের {currencySum}।",
          en: "Either all of it before buying, or the cattle part first and a monthly sum on the 10th of each month after.",
        },
      },
      {
        title: { bn: "ব্যাংক হিসাব লিখুন", en: "Write its bank account" },
        text: {
          bn: "ভেঞ্চারের পাতায় “[[ventures.account.write]]”।",
          en: "“[[ventures.account.write]]” on the venture's page.",
        },
      },
      {
        title: { bn: "পরিকল্পনা লিখুন", en: "Write the plan" },
        text: {
          bn: "“[[plan.write]]”: কত ওজনের কয়টি গরু, কেজি কত দামে কিনবেন, দিনে কত ওজন বাড়বে, কেজি কত দামে বিক্রি হবে। ভারী আর হালকা গরুর বিক্রির দাম আলাদা রাখা যায়। কেনা শুরুর আগের পরিকল্পনার সঙ্গেই পরে ফল মেলানো হয়।",
          en: "“[[plan.write]]”: how many animals of what weight, what a kg costs, what each puts on a day, and what a kg sells for. Heavy and light animals may sell at different prices. The result is measured against the plan as it stood before buying.",
        },
      },
      {
        title: { bn: "চুক্তি সই করান", en: "Have the agreements signed" },
        text: {
          bn: "কাগজ ছাপিয়ে স্ট্যাম্পে সই নিন, তারপর “[[ventures.sign]]” থেকে ইউনিট, লাভের ভাগ, সালিস আর স্ট্যাম্পের নম্বর লিখুন। সই করা কাগজের ছবি না রাখলে {currencySum} জমা নেওয়া যায় না।",
          en: "Print the paper and have it signed on the stamp, then “[[ventures.sign]]” with the units, the split, the arbitrator and the stamp's number. No capital is taken without a photo of the signed paper.",
        },
      },
      {
        title: { bn: "মূলধন জমা লিখুন", en: "Record the capital" },
        text: {
          bn: "ব্যাংকে এসেছে দেখে বিনিয়োগকারীর সারি থেকে “[[ventures.takeCapital]]”। নগদ নেওয়া যায় না।",
          en: "Once the bank has it, “[[ventures.takeCapital]]” from the investor's row. Never cash.",
        },
      },
      {
        title: {
          bn: "“[[statements.joining]]” দিন",
          en: "Give the “[[statements.joining]]”",
        },
        text: {
          bn: "জমার পর “[[statements.title]]” থেকে ছাপিয়ে দিন।",
          en: "Print it from “[[statements.title]]” once the capital is in.",
        },
      },
      {
        title: { bn: "কেনা শুরু করুন", en: "Start buying" },
        text: {
          bn: "সর্বনিম্ন সীমা পূরণ হলে “[[ventures.startBuying]]” বোতামটি খোলে। চাপলে যা যা বন্ধ হবে তা দেখায়, পড়ে তবেই হ্যাঁ দিন।",
          en: "“[[ventures.startBuying]]” opens once the floor is met. It shows everything it closes: read that before saying yes.",
        },
      },
    ],
    notes: [
      {
        title: {
          bn: "সর্বনিম্ন সীমা পূরণ না হলে",
          en: "If the floor is not met",
        },
        text: {
          bn: "সিদ্ধান্তের দিনের মধ্যে “[[ventures.callOff]]” দিয়ে প্রত্যেকের সব {currencySum} ব্যাংকে ফেরত দিন।",
          en: "By the decision day, “[[ventures.callOff]]” and send everybody's money back by bank.",
        },
      },
    ],
  },
  {
    id: "buying",
    title: { bn: "ধাপ ২: গরু কেনা", en: "Stage 2: buy the cattle" },
    lead: {
      bn: "প্রতিটি হাটের যাত্রা একই নিয়মে চলে: {currencySum} তোলা, কেনা, সেদিনই হিসাব মেলানো।",
      en: "Every trip goes the same way: draw the float, buy, and count it home the same day.",
    },
    steps: [
      {
        who: "manager",
        title: { bn: "যাত্রা লিখুন", en: "Write the trip" },
        text: {
          bn: "“[[nav.trips]]” পাতায় “[[trips.newBuying]]”।",
          en: "“[[trips.newBuying]]” on the “[[nav.trips]]” page.",
        },
      },
      {
        who: "owner",
        title: { bn: "হাটের {currencySum} তুলুন", en: "Draw the float" },
        text: {
          bn: "ভেঞ্চারের পাতায় “[[ventures.drawFloat]]”। ওই যাত্রার জন্য কত, আর কার হাতে যাচ্ছে লিখুন।",
          en: "“[[ventures.drawFloat]]” on the venture's page: how much for that trip, and whose hand it goes in.",
        },
      },
      {
        who: "manager",
        title: { bn: "গরু তুলুন", en: "Take the animals in" },
        text: {
          bn: "“[[nav.intake]]” পাতায় প্রতিটি গরুর দাম, হাসিল, ওজন, বিক্রেতা আর ছবি। কোন যাত্রা আর কোন ভেঞ্চারের গরু তা ঠিকমতো বাছুন।",
          en: "On the “[[nav.intake]]” page: each animal's price, toll, weight, seller and photo. Choose the right trip and the right venture.",
        },
      },
      {
        who: "owner",
        title: { bn: "হাটে কম পড়লে আরও পাঠান", en: "Send more if it runs short" },
        text: {
          bn: "ওই যাত্রার জন্যই আরও {currencySum} পাঠান। নিজের পকেট থেকে দিয়ে কিনবেন না, হিসাব মেলে না।",
          en: "Send it on that same trip. Never buy with money from a pocket: the count will not agree.",
        },
      },
      {
        who: "owner",
        title: { bn: "হিসাব মেলান", en: "Count it home" },
        text: {
          bn: "ফিরে এসে বাকি {currencySum} ব্যাংকে জমা দিন, তারপর স্লিপের নম্বর দিয়ে “[[ventures.countFloat]]”।",
          en: "Bank what came back, then “[[ventures.countFloat]]” with the slip's number.",
        },
      },
      {
        who: "owner",
        title: { bn: "কেনা শেষ করুন", en: "Close the buying" },
        text: {
          bn: "সব যাত্রার হিসাব মিললে “[[ventures.startFattening]]”। গরু কেনার যা বাঁচে তা খাওয়ানোর {currencyIn} যোগ হয়।",
          en: "“[[ventures.startFattening]]” once every trip is counted. Cattle money left over becomes feeding money.",
        },
      },
    ],
    notes: [
      {
        title: { bn: "খামারের গেটে কেনা গরু", en: "Bought at the farm gate" },
        text: {
          bn: "মালিককেই তুলতে হয়, দাম যায় ভেঞ্চারের ব্যাংক হিসাব থেকে।",
          en: "The owner takes it in, and the price goes from the venture's bank account.",
        },
      },
      {
        title: { bn: "কেনার সময় দেখবেন", en: "Look before buying" },
        text: {
          bn: "কেজিতে কত পড়ল তা পরিকল্পনার কাছাকাছি কি না; চলাফেরা, চোখ, নাক, জ্বর, চামড়া আর গোবর; বিক্রেতার নাম আর ফোন। অসুস্থ গরু সস্তা হলেও নেবেন না।",
          en: "What a kg comes to against the plan; how it walks, its eyes, nose, fever, skin and dung; the seller's name and phone. Never a sick animal, however cheap.",
        },
      },
    ],
  },
  {
    id: "fattening",
    title: { bn: "ধাপ ৩: মোটাতাজাকরণ", en: "Stage 3: fatten them" },
    lead: {
      bn: "লাভ-ক্ষতির বেশিটা এই ধাপেই ঠিক হয়। কাজগুলো সময়মতো হলে মাসের হিসাবও আটকায় না।",
      en: "Most of the profit or loss is made here. Done on time, this work also keeps the month's accounts moving.",
    },
    table: {
      heads: [
        { bn: "কখন", en: "When" },
        { bn: "কে", en: "Who" },
        { bn: "কাজ", en: "What" },
      ],
      rows: [
        [
          EVERY_DAY,
          ROLE_SAID.staff,
          {
            bn: "“[[nav.today]]” থেকে পেনে দেওয়া খাবারের কেজি, পানি আর কেউ অসুস্থ কি না লেখা",
            en: "From “[[nav.today]]”: the feed given to each pen, water, and whether any animal is sick",
          },
        ],
        [
          EVERY_DAY,
          ROLE_SAID.manager,
          {
            bn: "বাকি থাকা কাজ, অসুস্থ আর না পাওয়া গরু দেখা",
            en: "Work not done, sick animals, and any not found",
          },
        ],
        [
          { bn: "প্রথম ৩০ দিন", en: "First 30 days" },
          ROLE_SAID.managerAndVet,
          {
            bn: "কোয়ারেন্টাইনে রাখা, কৃমির ওষুধ আর টিকা শেষ করে মোটাতাজার পেনে ছাড়া",
            en: "Quarantine, deworming and vaccines, then out to a fattening pen",
          },
        ],
        [
          FORTNIGHTLY,
          ROLE_SAID.staffAndManager,
          { bn: "প্রতিটি গরুর ওজন নেওয়া", en: "Weigh every animal" },
        ],
        [
          FORTNIGHTLY,
          ROLE_SAID.manager,
          {
            bn: "“[[nav.fattening]]” পাতায় কম বাড়া আর ভুল পেনের গরু দেখে ব্যবস্থা নেওয়া",
            en: "On the “[[nav.fattening]]” page, act on animals gaining too little or in the wrong pen",
          },
        ],
        [
          MONTH_START,
          ROLE_SAID.owner,
          {
            bn: "“[[ventures.reimburse]]”: খামার যা খাইয়েছে আর চিকিৎসা করেছে, তার খরচ ভেঞ্চারের হিসাব থেকে",
            en: "“[[ventures.reimburse]]”: what the farm fed and treated them with, from the venture's account",
          },
        ],
        [
          MONTH_START,
          ROLE_SAID.owner,
          {
            bn: "“[[ventures.checkTheBank]]”: মাসের শেষে স্টেটমেন্টে কত ছিল তা লেখা",
            en: "“[[ventures.checkTheBank]]”: what the statement said at the month's end",
          },
        ],
        [
          MONTH_START,
          ROLE_SAID.owner,
          {
            bn: "প্রত্যেক বিনিয়োগকারীকে “[[statements.progress]]” কাগজ দেওয়া",
            en: "Give every investor the “[[statements.progress]]” paper",
          },
        ],
        [
          { bn: "মাসের ১০ তারিখের পর", en: "After the 10th" },
          ROLE_SAID.owner,
          {
            bn: "মাসে মাসে দেওয়ার ভেঞ্চারে “[[ventures.monthGrid]]” লেখা, আর যাঁর বাকি তাঁকে ফোন করা",
            en: "Where units are paid by the month, “[[ventures.monthGrid]]”, and ring whoever is behind",
          },
        ],
      ],
    },
    notes: [
      {
        title: {
          bn: "খাবার-ওষুধের {currencySum} আগে লাগলে",
          en: "If feed and medicine money is needed first",
        },
        text: {
          bn: "“[[ventures.prepay.act]]”। এক মাসের খরচের বেশি না নেওয়াই ভালো। পরের মাসের খরচ আগে এখান থেকে কাটা হয়। প্রথমবার নেওয়ার আগে আইনজীবী ও শরিয়াহ উপদেষ্টাকে জানিয়ে নিন।",
          en: "“[[ventures.prepay.act]]”. Better no more than a month's cost. The next month is taken from it first. Tell the lawyer and the Shariah adviser before the first time.",
        },
      },
      {
        title: {
          bn: "খাওয়ানোর {currencySum} কমে গেলে",
          en: "If feeding money runs low",
        },
        text: {
          bn: "“[[ventures.advance]]”। এতে সুদ বা লাভ নেই, আর শেষ হিসাবে বিনিয়োগকারীদের মূলধনের আগেই ফেরত আসে।",
          en: "“[[ventures.advance]]”. It earns nothing, and comes back before the investors' capital.",
        },
      },
      {
        title: {
          bn: "গরু কাছাকাছি ওজনের রাখুন",
          en: "Keep animals of a size together",
        },
        text: {
          bn: "পেনের খাবারের খরচ মাথা গুনে সমান ভাগ হয়, ওজন দেখে নয়। ছোট-বড় একসঙ্গে থাকলে ছোটটির ভাগে বেশি পড়ে।",
          en: "A pen's feed is shared by the head, not by weight. Mixed sizes charge the small ones too much.",
        },
      },
    ],
  },
  {
    id: "selling",
    title: { bn: "ধাপ ৪: বিক্রি", en: "Stage 4: sell them" },
    lead: {
      bn: "বিক্রি শুরুর অন্তত এক মাস আগে থেকে প্রস্তুতি নিন। ওষুধের অপেক্ষার দিন শেষ না হলে গরু বিক্রি করা যায় না।",
      en: "Get ready at least a month before. No animal is sold while a medicine's withdrawal days are running.",
    },
    steps: [
      {
        who: "manager",
        title: { bn: "ওষুধ হিসাব করে দিন", en: "Mind the medicine" },
        text: {
          bn: "আগের মাসে যে ওষুধে মাংসের অপেক্ষার দিন বেশি, ভেটকে জিজ্ঞেস না করে দেবেন না।",
          en: "In the month before, give nothing with long meat withdrawal days without asking the vet.",
        },
      },
      {
        who: "manager",
        title: { bn: "প্রস্তুত করুন", en: "Mark them ready" },
        text: {
          bn: "“[[nav.ready]]” পাতায় প্রস্তাব করা গরু দেখে “[[ready.confirm]]”, নয়তো কারণ লিখে “[[ready.setAside]]”।",
          en: "On the “[[nav.ready]]” page, “[[ready.confirm]]” for an animal suggested there, or “[[ready.setAside]]” with why.",
        },
      },
      {
        who: "manager",
        title: { bn: "নতুন ওজন নিন", en: "Weigh them again" },
        text: {
          bn: "দর করার আগে ওজন নিন। শেষ ওজনের চেয়ে অনেক কমে বিক্রি লিখলে মালিকের কাছে খবর যায়।",
          en: "Before naming a price. A sale written far under the last weight is told to the owner.",
        },
      },
      {
        who: "manager",
        title: { bn: "বিক্রি লিখুন", en: "Record the sale" },
        text: {
          bn: "“[[sale.record]]”: ক্রেতা, দাম, ওজন, গন্তব্য, গাড়ি আর চালক।",
          en: "“[[sale.record]]”: the buyer, price, weight, destination, vehicle and driver.",
        },
      },
      {
        who: "manager",
        title: {
          bn: "দাম ভেঞ্চারের হিসাবে আনুন",
          en: "Bring the price to the venture's account",
        },
        text: {
          bn: "ক্রেতা ব্যাংকে দিলে সোজা ভেঞ্চারের হিসাবে। নগদ দিলে ব্যাংকে জমা দিয়ে স্লিপ লিখুন। মোবাইলে নেওয়া যায় না, বাকিতেও দেওয়া যায় না।",
          en: "By bank, straight to it. Cash is banked, with its slip. Never mobile money, and never on credit.",
        },
      },
    ],
    notes: [
      {
        title: { bn: "গরু থেকে গেলে", en: "If any are left" },
        text: {
          bn: "বিক্রির সময় শেষ হওয়ার পর চুক্তিতে লেখা গুটিয়ে আনার দিন থাকে, সাধারণত ৩০। তারপরও গরু থাকলে মালিক “[[ventures.buyWhatIsLeft]]” থেকে ওজন দরে খামারের জন্য কিনে নেন। প্রতিটি গরুর সাম্প্রতিক ওজন লাগে।",
          en: "After the selling window come the wind-up days in the agreements, usually 30. After those the owner buys the rest for the farm by weight, with “[[ventures.buyWhatIsLeft]]”. Each needs a recent weight.",
        },
      },
    ],
  },
  {
    id: "settled",
    title: {
      bn: "ধাপ ৫: শেষ হিসাব ও পাওনা পাঠানো",
      en: "Stage 5: settle up and pay out",
    },
    lead: {
      bn: "“[[ventures.settlement]]” খুললেই কী আটকে আছে তা দেখায়। সব মিটলে তবেই অনুমোদন করা যায়।",
      en: "“[[ventures.settlement]]” shows what still stands in the way. It can be approved once nothing does.",
    },
    checks: {
      title: { bn: "আগে মেটাতে হবে", en: "First" },
      items: [
        {
          bn: "কোনো গরু আর নেই: সব বিক্রি, মৃত বা হারানো হিসেবে লেখা।",
          en: "No animal is left: each sold, dead or written off as lost.",
        },
        {
          bn: "সব খাবার ও ওষুধের দাম লেখা।",
          en: "Every feed and medicine has its price.",
        },
        {
          bn: "হাটের সব {currencyOf} হিসাব মেলানো।",
          en: "Every float is counted home.",
        },
        {
          bn: "নগদে বিক্রির সব {currencySum} ব্যাংকে জমা।",
          en: "All cash from sales is banked.",
        },
        {
          bn: "সব মাসের খরচ ফেরত নেওয়া, শেষ মাসটিও। মাস শেষ না হলে সেই মাসের ফেরত নেওয়া যায় না।",
          en: "Every month is reimbursed, the last one too, and a month can be only once it is over.",
        },
        {
          bn: "খামারের হাতে অগ্রিম থাকলে “[[ventures.prepayBack.act]]”।",
          en: "“[[ventures.prepayBack.act]]” if the farm holds any.",
        },
        {
          bn: "প্রতিটি মাস ব্যাংকের স্টেটমেন্টের সঙ্গে মেলানো।",
          en: "Every month agrees with the bank's statement.",
        },
      ],
    },
    steps: [
      {
        title: { bn: "হিসাব পড়ুন", en: "Read it through" },
        text: {
          bn: "লাইন ধরে: বিক্রি, কেনা দাম, খাবার, ওষুধ, অন্য খরচ, লাভ, কে কত পাবেন।",
          en: "Line by line: sales, purchase prices, feed, medicine, other costs, the profit, and who is paid what.",
        },
      },
      {
        title: { bn: "অনুমোদন করুন", en: "Approve it" },
        text: {
          bn: "“[[ventures.approve]]”। এরপর অঙ্ক আর বদলায় না।",
          en: "“[[ventures.approve]]”. Its figures never change after that.",
        },
      },
      {
        title: { bn: "পাওনা পাঠান", en: "Pay out" },
        text: {
          bn: "আগে নিজের দেওয়া {currencySum} ফেরত নিন, তারপর প্রত্যেকের পাওনা ব্যাংকে পাঠিয়ে রেফারেন্স লিখুন। “[[ventures.allShares]]” দিয়ে একবারেও লেখা যায়।",
          en: "The owner's own money first, then each investor's by bank with its reference. “[[ventures.allShares]]” writes them all at once.",
        },
      },
      {
        title: { bn: "পেয়েছেন কি না লিখুন", en: "Write down that it arrived" },
        text: {
          bn: "বিনিয়োগকারী জানালে “[[ventures.acknowledge]]”।",
          en: "“[[ventures.acknowledge]]” when the investor says so.",
        },
      },
      {
        title: {
          bn: "“[[statements.settlement]]” দিন",
          en: "Give the “[[statements.settlement]]”",
        },
        text: {
          bn: "ছাপিয়ে প্রত্যেককে দিন। খামারের লাভের ভাগ খামারের হিসাবে নিন।",
          en: "Printed, to each of them. Take the farm's share of the profit to the farm's account.",
        },
      },
    ],
    notes: [
      {
        title: { bn: "লোকসান হলে", en: "If it lost money" },
        text: {
          bn: "একই শতাংশে ভাগ হয়। বিনিয়োগকারীর ভাগ তাঁর মূলধন থেকে কমে, আর খামার নিজের ভাগ ভেঞ্চারের হিসাবে জমা দেয়।",
          en: "The loss is split by the same percentages. An investor's part comes off the capital, and the farm pays its own part into the venture's account.",
        },
      },
      {
        title: {
          bn: "পরে কোনো খরচ বা ভুল ধরা পড়লে",
          en: "If a cost or a mistake turns up later",
        },
        text: {
          bn: "পুরোনো হিসাব বদলায় না। “[[ventures.settlementAdjustments]]” আসে, আর কারও পাওনা বাড়লে সেখান থেকে পাঠানো যায়।",
          en: "The old figures stay. It shows under “[[ventures.settlementAdjustments]]”, and more can be sent from there to whoever is owed it.",
        },
      },
    ],
  },
  {
    id: "money",
    title: { bn: "{currencyOf} নিয়ম", en: "Where money goes" },
    lead: {
      bn: "বিনিয়োগকারীর আর খামারের {currencySum} আলাদা হিসাবে থাকে, আর প্রতিটি লেনদেনের ব্যাংক রেফারেন্স লেখা হয়। একমাত্র ব্যতিক্রম খাবার-ওষুধের অগ্রিম: সেটা খামারের হাতে থাকে, তবে খরচ না হওয়া পর্যন্ত অ্যাপ তা ভেঞ্চারের বলেই গোনে।",
      en: "The investors' money and the farm's are kept in separate accounts, and every transfer has its bank reference. The one exception is money ahead for feed and medicine: the farm holds it, and the app counts it as the venture's until it is used.",
    },
    table: {
      heads: [
        { bn: "কোনটি", en: "Which" },
        { bn: "কোথা থেকে কোথায়", en: "From and to" },
        { bn: "শর্ত", en: "When" },
      ],
      rows: [
        [
          { bn: "মূলধন", en: "Capital" },
          {
            bn: "বিনিয়োগকারী → ভেঞ্চারের হিসাব",
            en: "Investor → venture's account",
          },
          {
            bn: "সই করা কাগজের ছবি থাকতে হবে",
            en: "A photo of the signed paper is kept",
          },
        ],
        [
          { bn: "হাটের {currencySum}", en: "The float" },
          {
            bn: "ভেঞ্চারের হিসাব → যাত্রার নগদ",
            en: "Venture's account → cash for the trip",
          },
          {
            bn: "শুধু গরু কেনার {currencySum} থেকে",
            en: "From cattle money only",
          },
        ],
        [
          { bn: "[[ventures.reimburse]]", en: "[[ventures.reimburse]]" },
          TO_THE_FARM,
          {
            bn: "মাস শেষ হলে, মাসে একবার",
            en: "Once a month, after it is over",
          },
        ],
        [
          { bn: "খাবার-ওষুধের অগ্রিম", en: "Feed and medicine money ahead" },
          TO_THE_FARM,
          {
            bn: "শুধু খাওয়ানোর {currencySum} থেকে, বিক্রি শুরুর আগে",
            en: "From feeding money only, before selling starts",
          },
        ],
        [
          { bn: "গরু বিক্রির দাম", en: "Sale prices" },
          {
            bn: "ক্রেতা → ভেঞ্চারের হিসাব",
            en: "Buyer → venture's account",
          },
          { bn: "ব্যাংকে, নয়তো নগদ জমা দিয়ে", en: "By bank, or cash banked" },
        ],
        [
          { bn: "বিনিয়োগকারীর পাওনা", en: "An investor's payout" },
          {
            bn: "ভেঞ্চারের হিসাব → বিনিয়োগকারী",
            en: "Venture's account → investor",
          },
          ONCE_APPROVED,
        ],
        [
          { bn: "খামারের লাভের ভাগ", en: "The farm's share of the profit" },
          TO_THE_FARM,
          ONCE_APPROVED,
        ],
      ],
    },
    notes: [
      {
        title: { bn: "ভেঞ্চারের খরচ", en: "The venture pays for" },
        text: {
          bn: "গরুর দাম, হাসিল, যাত্রার খরচ, খাবার, ওষুধ, ভেটের ফি আর পালের খরচের ভাগ।",
          en: "The animals, market tolls, trips, feed, medicine, vet fees and its share of herd costs.",
        },
      },
      {
        title: { bn: "খামারের নিজের খরচ", en: "The farm pays for" },
        text: {
          bn: "বেতন, শেড ভাড়া, বিদ্যুৎ, মেরামত আর যন্ত্রপাতি। লাভের ভাগ পাওয়ার বদলে খামার এগুলো দেয়।",
          en: "Wages, shed rent, electricity, repairs and equipment. That is what it earns its share for.",
        },
      },
    ],
  },
  {
    id: "already-running",
    title: {
      bn: "আগে থেকে চলা ভেঞ্চার তোলা",
      en: "Bringing in a venture already running",
    },
    lead: {
      bn: "অ্যাপ ব্যবহারের আগেই শুরু হওয়া ভেঞ্চার এই ক্রমে তুলুন। ক্রম ভাঙলে মাঝপথে আটকে যেতে পারে।",
      en: "Enter a venture that began before the app in this order. Out of order, a later step may be refused.",
    },
    checks: {
      title: { bn: "হাতের কাছে রাখুন", en: "Have beside you" },
      items: [
        {
          bn: "চুক্তির কাগজ আর ব্যাংকের বিবরণী, শুরু থেকে আজ পর্যন্ত।",
          en: "The agreements, and the bank statements from the start to today.",
        },
        {
          bn: "প্রতিটি গরু কেনার দিন, দাম, ওজন আর বিক্রেতার নাম।",
          en: "Each animal's buying day, price, weight and seller.",
        },
        {
          bn: "ওজনের খাতা, ওষুধের খাতা, আর কোন মাসে খাবার ও ওষুধে কত গেছে।",
          en: "The weighing book, the medicine book, and what each month's feed and medicine came to.",
        },
      ],
    },
    steps: [
      {
        who: "owner",
        title: { bn: "খোলার আসল দিন দিন", en: "Give the day it really opened" },
        text: {
          bn: "“[[nav.ventures]]” পাতায় ভেঞ্চার খোলার সময় “[[ventures.openedOn]]” ঘরে আসল দিন লিখুন। পরে মনে পড়লে ভেঞ্চারের পাতায় “[[ventures.correctOpenedOn]]”।",
          en: "Write it under “[[ventures.openedOn]]” when you open the venture on the “[[nav.ventures]]” page. Remembered later, “[[ventures.correctOpenedOn]]” is on the venture's page.",
        },
      },
      {
        who: "owner",
        title: { bn: "চুক্তিগুলো লিখুন", en: "Write the agreements" },
        text: {
          bn: "“[[ventures.sign]]” চেপে কাগজের আসল স্ট্যাম্প নম্বর আর সইয়ের দিন দিন। টাকা তোলার আগে দিনটি মিলিয়ে নিন, মূলধন উঠে গেলে আর বদলায় না।",
          en: "“[[ventures.sign]]”, with the stamp number and signing day that are on the paper. Check the day before taking any money: once capital is in, it cannot be changed.",
        },
      },
      {
        who: "owner",
        title: { bn: "মূলধন তুলুন", en: "Take the capital" },
        text: {
          bn: "প্রত্যেকের টাকা “[[ventures.takeCapital]]” দিয়ে, যেদিন ব্যাংকে এসেছে সেই দিনে, স্লিপের নম্বরসহ।",
          en: "Each investor's money with “[[ventures.takeCapital]]”, on the day the bank had it and with the slip's number.",
        },
      },
      {
        who: "owner",
        title: { bn: "কেনা শুরু করুন", en: "Start buying" },
        text: {
          bn: "সব সই আর টাকা উঠলে “[[ventures.startBuying]]”। মাসে মাসে টাকা দেওয়ার ভেঞ্চারে শুধু গরু কেনার অংশটি উঠলেই হয়।",
          en: "“[[ventures.startBuying]]” once every signature and sum is in. Where investors pay by the month, only the cattle part need be.",
        },
      },
      {
        who: "manager",
        title: { bn: "গরু তুলুন", en: "Take the animals in" },
        text: {
          bn: "হাটের যাত্রা, হাটের টাকা, তারপর “[[nav.intake]]” পাতায় প্রতিটি গরু তার আসল দিনে। গরুটি কোন ভেঞ্চারের তা অবশ্যই বাছুন। “[[herd.import]]” দিয়ে ভেঞ্চারের গরু তুলবেন না, ওটা খামারের নিজের গরুর জন্য।",
          en: "The trip, its float, then each animal on the “[[nav.intake]]” page on its real day. Always choose whose venture it is. Never bring a venture's animal in by “[[herd.import]]”: that is for the farm's own.",
        },
      },
      {
        who: "manager",
        title: {
          bn: "আগে দেওয়া ওষুধ লিখুন",
          en: "Write the medicine already given",
        },
        text: {
          bn: "গরুর পাতায় “[[dose.give]]”, আসল দিনসহ, আর “[[dose.beforeHerRecord]]” ঘরে টিক দিন। গত দুই মাসের ওষুধ আর শেষ টিকা ও কৃমিনাশক লিখলেই চলে, বিক্রি আটকে রাখার হিসাব এখান থেকে হয়।",
          en: "“[[dose.give]]” on the animal's page, with the real day and “[[dose.beforeHerRecord]]” ticked. The last two months, and the last vaccine and deworming, are enough: what may be sold is worked out from them.",
        },
      },
      {
        who: "manager",
        title: {
          bn: "কোয়ারেন্টিন থেকে ছাড়ুন, পেন বদল লিখুন",
          en: "Out of quarantine, and from pen to pen",
        },
        text: {
          bn: "সবচেয়ে পুরোনোটি আগে। দিন লিখুন “[[animals.onDay]]” ঘরে। কয়েকটি গরু একসঙ্গে গেলে “[[nav.animals]]” পাতায় টিক দিয়ে একবারে করুন।",
          en: "The earliest first, with its day under “[[animals.onDay]]”. For several at once, tick them on the “[[nav.animals]]” page.",
        },
      },
      {
        who: "manager",
        title: { bn: "পুরোনো ওজন তুলুন", en: "Add the old weights" },
        text: {
          bn: "“[[nav.animals]]” পাতায় “[[weighSheet.title]]” চেপে এক্সেলের ঘরগুলো পেস্ট করুন। আগে “[[weighSheet.check]]” চেপে দেখে নিন।",
          en: "“[[weighSheet.title]]” on the “[[nav.animals]]” page: paste the cells from your spreadsheet. Press “[[weighSheet.check]]” first.",
        },
      },
      {
        who: "manager",
        title: {
          bn: "কোন পেনে কোন রেশন চলেছে লিখুন",
          en: "Write which ration each pen was on",
        },
        text: {
          bn: "“[[nav.feed]]” পাতার “[[feed.tab.rations]]” ভাগে পেনের ইতিহাস খুলে “[[rationSpells.add]]”।",
          en: "Open the pen's history under “[[feed.tab.rations]]” on the “[[nav.feed]]” page, then “[[rationSpells.add]]”.",
        },
      },
      {
        who: "owner",
        title: { bn: "কেনা শেষ করুন", en: "Close the buying" },
        text: {
          bn: "সব গরু ওঠার পরেই “[[ventures.startFattening]]”, বিক্রি লেখার আগে। এরপর আর গরু তোলা যায় না; প্রথম বিক্রি লিখলেও একই কথা।",
          en: "“[[ventures.startFattening]]” only once every animal is in, and before any sale is written. None can be taken in after it, nor after a first sale.",
        },
      },
      {
        who: "manager",
        title: {
          bn: "বিক্রি বা মারা যাওয়া গরু লিখুন",
          en: "Write the animals sold or dead",
        },
        text: {
          bn: "গরুটির ওজন আর ওষুধ আগে, তারপর বিক্রি বা মৃত্যু তার আসল দিনে। একবার গেলে তার আগের ওজন আর তোলা যায় না।",
          en: "The animal's weights and medicine first, then the sale or the death on its real day. Once it has gone, no earlier weight can be added.",
        },
      },
      {
        who: "owner",
        title: {
          bn: "আগের মাসের খরচ লিখুন",
          en: "Write the earlier months' costs",
        },
        text: {
          bn: "ভেঞ্চারের মেনুতে “[[ventures.earlierKeep.act]]”। প্রতি মাসে খাবার কত, ওষুধ কত, আর ভেঞ্চার থেকে খামারকে টাকা দেওয়া হয়ে থাকলে তার দিন ও নম্বর। সব মাস এক ফর্মেই।",
          en: "“[[ventures.earlierKeep.act]]” in the venture's menu: each month's feed, its medicine and, if the venture has already paid the farm, that transfer's day and reference. Every month is in the one form.",
        },
      },
      {
        who: "owner",
        title: { bn: "ব্যাংকের সঙ্গে মেলান", en: "Check it with the bank" },
        text: {
          bn: "“[[ventures.checkTheBank]]”: সবচেয়ে পুরোনো মাস থেকে শুরু করে এক এক মাস।",
          en: "“[[ventures.checkTheBank]]”, a month at a time from the earliest.",
        },
      },
    ],
    notes: [
      {
        title: {
          bn: "সব শেষ না হলে মাস বন্ধ করবেন না",
          en: "Close no month until all of it is in",
        },
        text: {
          bn: "বন্ধ মাসে কিছু লিখতে গেলে মালিককে কারণ লিখে করতে হয়, আর তা আলাদা তালিকায় থাকে।",
          en: "Anything written into a closed month is the owner's alone, with a reason, and is listed apart.",
        },
      },
      {
        title: { bn: "আগে একটি গরু দিয়ে দেখুন", en: "Try one animal first" },
        text: {
          bn: "একটি গরু কেনা থেকে ওজন পর্যন্ত তুলে তার পাতা মিলিয়ে নিন। ঠিক থাকলে বাকিগুলো তুলুন।",
          en: "Enter one from its buying to its weights and read its page. If it is right, enter the rest.",
        },
      },
    ],
  },
  {
    id: "trouble",
    title: { bn: "সমস্যা হলে কী করবেন", en: "When something goes wrong" },
    lead: {
      bn: "ফেলে রাখলে বেশির ভাগ সমস্যা শেষ হিসাবে গিয়ে আটকায়।",
      en: "Most of these, left alone, stop the settlement in the end.",
    },
    table: {
      heads: [
        { bn: "যা হলো", en: "What happened" },
        { bn: "যা করবেন", en: "What to do" },
      ],
      rows: [
        [
          { bn: "গরু অসুস্থ", en: "An animal is sick" },
          {
            bn: "আলাদা পেনে নিন, ভেটকে দেখান, ওষুধ অ্যাপে লিখুন",
            en: "Move it to a pen of its own, show the vet, and record the medicine",
          },
        ],
        [
          { bn: "গরু মারা গেল", en: "An animal died" },
          {
            bn: "“[[mortality.record]]”: কারণ আর মাটিচাপা দেওয়ার কথাও। ক্ষতি ভেঞ্চারের হিসাবে ধরা হয়",
            en: "“[[mortality.record]]”, with the cause and the burial. The loss is the venture's",
          },
        ],
        [
          { bn: "গরু পাওয়া যাচ্ছে না", en: "An animal cannot be found" },
          {
            bn: "রাউন্ডে “পশু পাওয়া যায়নি” বাছুন ও খুঁজুন। চুরি হলে থানায় জিডি করুন। মালিক হারানো হিসেবে লিখলে খামার নিজের {currencyIn} ভেঞ্চারকে সেই গরুর খরচ দিয়ে দেয়",
            en: "Choose “Animal not found” on the round and look. A theft goes to the police. Once the owner writes it off as lost, the farm pays the venture what it had cost",
          },
        ],
        [
          {
            bn: "কেউ মাসের {currencySum} দিচ্ছেন না",
            en: "Somebody is not paying the monthly sum",
          },
          {
            bn: "সাত দিন পর বাকি ধরা হয়। ফোন করুন। না দিলে যত দিয়েছেন সেই অনুপাতে ভাগ পাবেন",
            en: "It is missed after seven days. Ring them. Unpaid, they share by what they did pay",
          },
        ],
        [
          {
            bn: "কেউ গরু কেনার অংশ দেননি",
            en: "Somebody has not paid the cattle part",
          },
          {
            bn: "“[[ventures.rescind.act]]” করে যা দিয়েছেন ফেরত দিন, নয়তো কমেই কেনা শুরু করুন। চুক্তির কাগজে দুটোর কোনোটিই লেখা নেই, তাই আগে আইনজীবীকে জিজ্ঞেস করুন",
            en: "“[[ventures.rescind.act]]” and send back what they paid, or start buying short. The agreement provides for neither, so ask the lawyer first",
          },
        ],
        [
          { bn: "ব্যাংকের সঙ্গে মিলছে না", en: "The bank does not agree" },
          {
            bn: "সেই মাসের লেনদেন একটি একটি করে মেলান, কারণ পেলে লিখে রাখুন",
            en: "Go through that month's movements one by one, and write down what you find",
          },
        ],
        [
          {
            bn: "বিক্রির সময় বা লাভের ভাগ বদলাতে হবে",
            en: "The selling window or the split must change",
          },
          {
            bn: "“[[ventures.amend]]”, সব বিনিয়োগকারীর সই লাগবে",
            en: "“[[ventures.amend]]”, signed by every investor",
          },
        ],
        [
          { bn: "ভুল অঙ্ক লেখা হয়েছে", en: "A wrong figure was written" },
          {
            bn: "কারণ লিখে সংশোধন করুন। আবার নতুন করে লিখবেন না",
            en: "Correct it, with why. Never write it a second time",
          },
        ],
        [
          { bn: "বিনিয়োগকারী মারা গেলেন", en: "An investor died" },
          {
            bn: "পাওনা নমিনির হাতে যায়, নমিনি তা ওয়ারিশদের বুঝিয়ে দেন",
            en: "The nominee collects what is owed, and hands it to the heirs",
          },
        ],
      ],
    },
    notes: [
      {
        title: {
          bn: "বিনিয়োগকারীকে কখনো বলবেন না",
          en: "Never tell an investor",
        },
        text: {
          bn: "যে লাভ নিশ্চিত, বা নির্দিষ্ট হারে পাবেন। লাভ-লোকসান দুটোই হতে পারে, চুক্তিতেও তা-ই লেখা।",
          en: "That a profit is certain, or at a fixed rate. It may gain or lose, as the agreement says.",
        },
      },
    ],
  },
];

/** Where in the guide a Venture in each state is. One called off has only its beginning to read. */
export const GUIDE_OF_STATE = {
  open: "open",
  buying: "buying",
  fattening: "fattening",
  selling: "selling",
  settled: "settled",
  canceled: "open",
} as const;
