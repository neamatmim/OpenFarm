/* oxlint-disable no-await-in-loop */
/**
 * The three months, as a script: the routine that fills every day and the things that made those months this
 * farm's own. Each builder adds its part to the list of happenings the days are lived through.
 */
import type { StandardDrugKey } from "@OpenFarm/domain";
import { ROUND_WORDS, monthBefore } from "@OpenFarm/domain";

import { A_DEATH_PHOTO } from "./death-photo";
import type { Cow, Herd } from "./herd";
import { takeInBulls } from "./herd";
import type { Happening } from "./history";
import type { ApiClient } from "./runtime";
import { DAY, addDays, onFarm } from "./runtime";
import type { FeedSeller } from "./shared";
import {
  CATTLE_BUYERS,
  FEED_SELLERS,
  MILK_BUYERS,
  calvings,
  daysBetween,
  moveBull,
  moveCow,
  penHolds,
  pickFrom,
  raise,
  see,
  shelfCount,
  shelfReason,
} from "./shared";
import { HERD_SUNDRIES, paidBy } from "./standing";
import "./responders";
import type { Farm, PenKey } from "./standing";

interface Script {
  farm: Farm;
  herd: Herd;
  days: string[];
  cows: Cow[];
  on: (day: string, time: string, what: string, run: Happening["run"]) => void;
}

type FeedKey = keyof Farm["feeds"];

/** The store: opening stock, napier cut daily, silage from the pit, and the rest bought weekly. */
const keepTheStore = ({ farm, days, on }: Script) => {
  const { start, today, random } = farm;
  // What the farm's own fodder is worth to whoever eats it, said before the first cut comes in: the
  // fields are the farm's, but the grass is not free to the animals standing in front of it.
  //
  // Before the napier at 06:30, and it used to be after. A Harvest keeps the price in force when it was
  // recorded, so that one cut stayed unpriced for good — harmless in the farm's own reports, and enough
  // to stop a Venture ever settling, because a Settlement will not close over feed nobody has priced.
  on(start, "05:30", "what our own fodder is worth", async (f) => {
    for (const [key, price] of [
      ["napier", 3],
      ["silage", 6.5],
    ] as [FeedKey, number][]) {
      await f.as.owner.feed.items.setFodderPrice({
        feedItemId: f.feeds[key],
        fodderPriceMoney: price,
      });
    }
  });
  // Before the first morning's Feedings, and it used to be after. A delivery written down on its own day comes into the
  // store at the moment it was written down (`cameInAt`, 2026-10-06), so a store opened at 08:00 was empty, with no
  // price, for the Feedings at seven — and that first morning's feed, unpriced for good, stopped the Venture's July
  // from ever being repaid.
  on(start, "05:45", "opening stock", async (f) => {
    const opening: [
      FeedKey,
      "purchase" | "harvest",
      number,
      number | undefined,
      FeedSeller | undefined,
    ][] = [
      ["concentrate", "purchase", 3000, 58, FEED_SELLERS.mill],
      ["mustardCake", "purchase", 800, 62, FEED_SELLERS.bazaar],
      ["bran", "purchase", 1500, 48, FEED_SELLERS.bazaar],
      ["maize", "purchase", 1500, 36, FEED_SELLERS.bazaar],
      ["pulseHusk", "purchase", 800, 30, FEED_SELLERS.bazaar],
      ["minerals", "purchase", 100, 140, FEED_SELLERS.mill],
      ["salt", "purchase", 60, 42, FEED_SELLERS.bazaar],
      ["straw", "purchase", 3000, 9, FEED_SELLERS.straw],
      ["silage", "harvest", 12_000, undefined, undefined],
      ["napier", "harvest", 6000, undefined, undefined],
    ];
    for (const [key, kind, quantity, price, seller] of opening) {
      await f.as.manager.stock.receive({
        feedItemId: f.feeds[key],
        kind,
        quantity,
        priceMoney: price ? price * quantity : undefined,
        seller,
        receivedOn: start,
        ...paidBy(f, "bank"),
      });
    }
  });

  for (const [index, day] of days.entries()) {
    on(day, "06:30", "napier harvest", async (f) => {
      await f.as.manager.stock.receive({
        feedItemId: f.feeds.napier,
        kind: "harvest",
        quantity: random.int(1750, 1950),
        receivedOn: day,
      });
    });
    if (index % 10 === 4) {
      on(day, "12:00", "silage", async (f) => {
        await f.as.manager.stock.receive({
          feedItemId: f.feeds.silage,
          kind: "harvest",
          quantity: 3500,
          receivedOn: day,
        });
      });
    }
    if (index % 7 !== 3) {
      continue;
    }
    // What the Rations eat in a week, bought with a margin.
    on(day, "11:00", "weekly feed purchase", async (f) => {
      const weekly: [FeedKey, number, number, FeedSeller][] = [
        ["concentrate", 1500, random.int(57, 61), FEED_SELLERS.mill],
        ["mustardCake", 500, random.int(60, 66), FEED_SELLERS.bazaar],
        ["bran", 950, random.int(46, 51), FEED_SELLERS.bazaar],
        ["maize", 750, random.int(34, 39), FEED_SELLERS.bazaar],
        ["pulseHusk", 380, random.int(28, 33), FEED_SELLERS.bazaar],
        ["salt", 15, random.int(40, 45), FEED_SELLERS.bazaar],
        ["straw", 2300, random.int(8, 11), FEED_SELLERS.straw],
      ];
      // The last order of minerals did not come, so the store is running low on them now.
      if (day < addDays(today, -12)) {
        weekly.push(["minerals", 55, 140, FEED_SELLERS.mill]);
      }
      for (const [key, quantity, price, seller] of weekly) {
        await f.as.manager.stock.receive({
          feedItemId: f.feeds[key],
          kind: "purchase",
          quantity,
          priceMoney: price * quantity,
          seller,
          receivedOn: day,
          // A lorry of feed is paid in cash at the gate or by bank: more than a mobile money number moves in a month.
          ...paidBy(f, random.chance(0.5) ? "cash" : "bank"),
        });
      }
    });
    // The last fortnight, the Manager mixes a little concentrate himself from what the lorry brought (ADR 0031): a Feed
    // Making on the Feed page's «Made on the farm», its inputs out of the store and the mix in at what went in.
    if (day >= addDays(today, -14)) {
      on(day, "11:30", "home mix", async (f) => {
        await f.as.manager.feedMaking.make({
          outputFeedItemId: f.feeds.concentrate,
          madeAt: onFarm(day, "11:30"),
          inputs: [
            { feedItemId: f.feeds.bran, quantity: 100 },
            { feedItemId: f.feeds.maize, quantity: 60 },
            { feedItemId: f.feeds.mustardCake, quantity: 30 },
            { feedItemId: f.feeds.salt, quantity: 2 },
          ],
          cameOut: { quantity: 190 },
          note: "ঘরে মেশানো দানাদার",
        });
      });
    }
  }
};

/** Milk leaves every morning: the tank to the chilling center, a can to the sweet shop — which, these last ten days,
 *  has taken its can on credit and not said when it will pay. */
const sendTheMilk = ({ farm, days, on }: Script) => {
  const { random, today } = farm;
  for (const day of days) {
    on(day, "08:45", "milk dispatch", async (f) => {
      const since = new Date(onFarm(day, "08:45").getTime() - DAY);
      const records = await f.db.query.milkRecord.findMany({
        where: {
          farmId: f.farmId,
          destination: "bulk",
          recordedAt: { gte: since },
        },
        columns: { liters: true },
      });
      const liters = records.reduce((sum, row) => sum + Number(row.liters), 0);
      if (liters < 20) {
        return;
      }
      const sweets = Math.round(Math.min(40, liters * 0.1));
      const deliveryNote = `চালান-${day.replaceAll("-", "").slice(2)}`;
      const toPran = random.chance(0.8);
      const note = `${deliveryNote}-${random.int(10, 99)}`;
      const price = random.int(56, 60);
      // Milk Vita tests fat and SNF and pays by its own statement: its milk goes with the price to follow (ADR 0033).
      await f.as.manager.milk.dispatch({
        dispatchedAt: onFarm(day, "08:45"),
        liters: Math.round(liters - sweets),
        buyer: toPran ? MILK_BUYERS.pran : MILK_BUYERS.milkVita,
        deliveryNote: note,
        ...(toPran
          ? { pricePerLiterMoney: price, ...paidBy(f, "bank") }
          : { priceToFollow: true as const }),
        fatPercent: Math.round(random.between(3.8, 4.4) * 10) / 10,
        snfPercent: Math.round(random.between(8.1, 8.6) * 10) / 10,
      });
      f.clock.set(onFarm(day, "09:10"));
      if (day === addDays(today, -3)) {
        // A round five thousand from the sweet shop, which clears its oldest few days and leaves the rest owing.
        await f.as.manager.receivables.pay({
          buyer: MILK_BUYERS.sweets.name,
          kind: "milk",
          amountMoney: 5000,
          paidOn: day,
          paymentMethod: "cash",
        });
      }
      await f.as.manager.milk.dispatch({
        dispatchedAt: onFarm(day, "09:10"),
        liters: sweets,
        buyer: MILK_BUYERS.sweets,
        deliveryNote: `${deliveryNote}-মি`,
        pricePerLiterMoney: 70,
        paymentMethod: "cash",
        ...(day > addDays(today, -10) ? { paidNowMoney: 0 } : {}),
      });
    });
  }
  // Milk Vita's statement for an older fortnight came: its count half a percent short of the farm's, at its own rate,
  // pricing the milk sent it then. The milk since still waits for its next statement.
  const fromDay = addDays(today, -35);
  const toDay = addDays(today, -21);
  const statedOn = addDays(today, -18);
  if (fromDay < farm.start) {
    return;
  }
  on(statedOn, "11:00", "milk vita statement", async (f) => {
    const buyers = await f.as.manager.milk.buyers();
    const vita = buyers.find((one) => one.name === MILK_BUYERS.milkVita.name);
    if (!vita) {
      return;
    }
    const sent = await f.as.manager.milk.statementBeside({
      counterpartyId: vita.counterpartyId,
      fromDay,
      toDay,
      liters: 1,
      amountMoney: 0,
    });
    if (sent.toFollowCount === 0) {
      return;
    }
    const theirLiters = Math.round(sent.farmLiters * 0.995 * 10) / 10;
    await f.as.manager.milk.recordStatement({
      id: crypto.randomUUID(),
      counterpartyId: vita.counterpartyId,
      number: `MV-${toDay.replaceAll("-", "").slice(2)}`,
      fromDay,
      toDay,
      statedOn,
      // Its center pays on its round, a few days from now: owed, not yet late.
      payBy: addDays(today, 3),
      liters: theirLiters,
      amountMoney: Math.round(theirLiters * 58.4),
      fatPercent: 4.1,
      snfPercent: 8.4,
      ratePerLiterMoney: 58.4,
    });
  });
};

/** Each cow due inside the three months calves within a few days of her date, and goes back to milking. */
const calveTheCows = ({ farm, cows, on }: Script) => {
  const { start, today, random } = farm;
  for (const cow of cows) {
    if (!cow.expectedCalving) {
      continue;
    }
    const day = addDays(cow.expectedCalving, random.int(-4, 3));
    if (day <= start || day > addDays(today, -1)) {
      continue;
    }
    on(day, "05:50", `calving ${cow.tag}`, async (f, h) => {
      const her = h.cows.get(cow.tag);
      if (!her) {
        return;
      }
      if (her.pen !== "calving") {
        await moveCow(f, her, "calving", "প্রসবের সময় হয়েছে");
      }
      const planned = calvings.get(day) ?? new Set<string>();
      planned.add(her.tag);
      calvings.set(day, planned);
      await raise(f, "calvingRecord", "calving");
    });
    on(addDays(day, 2), "10:00", `back to milking ${cow.tag}`, async (f, h) => {
      const her = h.cows.get(cow.tag);
      if (her?.state !== "milking") {
        return;
      }
      const herd = [...h.cows.values()];
      const inOne = herd.filter((one) => one.pen === "milking1").length;
      const inTwo = herd.filter((one) => one.pen === "milking2").length;
      await moveCow(
        f,
        her,
        inOne <= inTwo ? "milking1" : "milking2",
        "প্রসবের পর দোহন পেনে"
      );
      const calves = await f.db.query.animal.findMany({
        where: {
          farmId: f.farmId,
          damId: { isNotNull: true },
          penId: f.pens.calving,
          state: "calf",
        },
        columns: { tagNumber: true },
      });
      for (const calf of calves) {
        await f.as.manager.animals.move({
          tagNumber: calf.tagNumber,
          toPenId: f.pens.calves,
          reason: "মায়ের সাথে দুই দিন রাখার পর বাছুর পেনে",
        });
      }
    });
  }
};

/**
 * Lorries from the hat, and the fortnightly weigh-in. What happens to a bull between — his arrival check, his drench
 * and his vaccines on his own days, his release thirty days on to the Pen whose Ration suits his weight — is the
 * Playbook's, answered by the responders as the work falls due.
 */
const fattenTheBulls = ({ farm, on }: Script) => {
  const { start, today } = farm;
  const lorries: [number, number][] = [
    [18, 12],
    [52, 10],
    [daysBetween(start, today) - 4, 8],
  ];
  for (const [offset, count] of lorries) {
    const day = addDays(start, offset);
    // The second lorry is a heavier lot for the Eid market: these reach the target first.
    on(day, "15:30", "a lorry of bulls", async (f, h) => {
      await takeInBulls(f, h, {
        on: day,
        count,
        pen: "quarantine",
        heavier: offset === 18 ? 60 : 0,
        oneTypedHeavy: offset === 52,
      });
    });
  }
  for (let offset = 2; offset <= daysBetween(start, today); offset += 14) {
    on(
      addDays(start, offset),
      "07:30",
      "fortnightly weigh-in",
      async (f, h) => {
        for (const pen of [
          "bullsA",
          "bullsB",
          "bullsC",
          "quarantine",
        ] as PenKey[]) {
          if (penHolds(h, pen)) {
            await raise(f, "weighIn", pen);
          }
        }
      }
    );
  }
};

/**
 * Two heifer calves walked across to Fattening on a weigh-in morning, before the crush: they join the next Eid's
 * Season, the morning's round weighs them, and the Owner prices one at noon — ৳380 a kilo, what a calf of hers would
 * fetch — leaving the other waiting on a price, so the Returns page has a crossing priced and one to price.
 */
const crossTwoCalves = ({ farm, on }: Script) => {
  const day = addDays(farm.start, 2 + 14 * 4);
  // Chosen on the morning, from the herd as it stands then: a calf the script loses before this day is not walked.
  const crossed: string[] = [];
  on(day, "06:40", "two calves walked across to Fattening", async (f, h) => {
    const calves = [];
    for (const one of h.cows.values()) {
      if (one.state !== "calf" || one.pen !== "calves" || calves.length === 2) {
        continue;
      }
      // The farm's own word on whether she is still here: a calf the script lost earlier is gone from the pens.
      // oxlint-disable-next-line no-await-in-loop -- one calf at a time
      const her = await f.as.manager.animals.get({ tagNumber: one.tag });
      if (her.state === "calf") {
        calves.push(one);
      }
    }
    for (const calf of calves) {
      // oxlint-disable-next-line no-await-in-loop -- one calf at a time through the gate
      await f.as.manager.animals.move({
        tagNumber: calf.tag,
        toPenId: f.pens.bullsA,
        toSide: "fattening",
        reason: "বকনা বাছুর মোটাতাজা করা হবে",
      });
      h.cows.delete(calf.tag);
      crossed.push(calf.tag);
      h.bulls.set(calf.tag, {
        tag: calf.tag,
        pen: "bullsA",
        breed: calf.breed,
        weightKg: 110,
        dailyGainKg: 0.55,
        arrivedOn: day,
        state: "fattening",
      });
    }
  });
  on(day, "12:00", "the Owner prices the first crossing", async (f) => {
    const [first] = crossed;
    if (!first) {
      return;
    }
    const { crossings } = await f.as.owner.returns.list();
    const hers = crossings.find((one) => one.tagNumber === first);
    if (hers?.weightKg) {
      await f.as.owner.returns.priceCrossing({
        joiningId: hers.id,
        rateMoneyPerKg: 380,
        note: "বাছুরের এ সপ্তাহের হাটের দর",
      });
    }
  });
};

/**
 * The dairy side's campaigns: FMD before the rains, deworming, and lumpy skin. A bought bull's vaccines and drenches are
 * his own, counted from the day he came, so no campaign here reaches the fattening pens — and none can clash with the
 * day a Venture's bulls are made ready for sale.
 */
const runTheCampaigns = ({ farm, on }: Script) => {
  const campaigns: [
    number,
    "fmdVaccination" | "lsdVaccination" | "deworming",
    PenKey[],
  ][] = [
    // The dairy side's campaigns: a bought bull has his own, counted from the day he came.
    [9, "fmdVaccination", ["milking1", "milking2", "dry", "heifers", "calves"]],
    [24, "deworming", ["heifers", "calves"]],
    [40, "lsdVaccination", ["milking1", "milking2", "dry", "heifers"]],
  ];
  for (const [offset, sop, pens] of campaigns) {
    on(addDays(farm.start, offset), "10:30", sop, async (f, h) => {
      for (const pen of pens) {
        if (penHolds(h, pen)) {
          await raise(f, sop, pen);
        }
      }
    });
  }
};

const payTheMonth = async (
  f: Farm,
  payday: string,
  { withRepair, last }: { withRepair: boolean; last: boolean }
) => {
  const { random } = f;
  const categories = await f.as.manager.money.categories.list();
  const id = (key: string) =>
    categories.find((category) => category.key === key)?.id ?? "";
  // Paid for the month before payday's, as the farm pays: counting back a fixed number of days lands two paydays in one
  // month whenever the seed starts late in a month.
  const wageMonth = monthBefore(payday);
  // The month's mobile money money moved from the bank first, so the office number pays the wages and the Vet without
  // running dry: a Handover between two Farm Accounts.
  await f.as.owner.cash.handOver({
    from: { farmAccountId: f.farmAccounts.bank },
    to: { farmAccountId: f.farmAccounts.mobile_money },
    amountMoney: 55_000,
    reference: paidBy(f, "bank").reference,
    note: "ব্যাংক থেকে অফিস বিকাশে মাসের টাকা",
  });
  const wages: [string, number][] = [
    ["জাহিদ হাসান", 14_000],
    ["মিনারা বেগম", 12_000],
    ["শফিকুল ইসলাম", 13_000],
    ["নাইট গার্ড — আব্দুল মালেক", 9000],
  ];
  // The night guard left before the last month, so their wage for it is never entered and the Manager's home names them
  // once — and the last month's rent is not entered yet either, so a Monthly Cost is named too.
  for (const [name, amount] of last ? wages.slice(0, -1) : wages) {
    await f.as.manager.money.enter({
      categoryId: id("wages"),
      amountMoney: amount,
      occurredOn: payday,
      counterparty: { name },
      ...paidBy(f, "mobile_money"),
      wageMonth,
    });
  }
  // Fly spray, lime for the troughs, a lab test: money on the animals that names none of them. The Owner
  // marked the Category, so the month's worth of it is split across the animals standing that month.
  const sundries =
    categories.find((category) => category.nameBn === HERD_SUNDRIES)?.id ?? "";
  if (sundries !== "") {
    await f.as.manager.money.enter({
      categoryId: sundries,
      amountMoney: random.int(2800, 4600),
      occurredOn: payday,
      counterparty: { name: "পশু ওষুধের দোকান — সদর" },
      paymentMethod: "cash",
      side: "fattening",
      note: "মাছি স্প্রে, চুন ও পরীক্ষার খরচ",
    });
  }
  const bills: [string, number, string, "bank" | "cash", string][] = [
    ...(last
      ? []
      : [
          [
            "rent",
            18_000,
            "জমির মালিক — হাজী নুরুল আমিন",
            "cash",
            "শেড ও জমির মাসিক ভাড়া",
          ] as [string, number, string, "bank" | "cash", string],
        ]),
    [
      "utilities",
      random.int(17_500, 22_800),
      "ঢাকা পল্লী বিদ্যুৎ সমিতি-১",
      "bank",
      "মিল্কিং মেশিন, ফ্যান ও পাম্পের বিদ্যুৎ বিল",
    ],
    [
      "transport",
      random.int(6000, 9500),
      "পিকআপ ভাড়া — মোঃ রাসেল",
      "cash",
      "খাদ্য ও দুধ পরিবহন",
    ],
  ];
  if (withRepair) {
    bills.push([
      "repairs",
      23_500,
      "মেশিন মিস্ত্রি — আলাউদ্দিন",
      "cash",
      "মিল্কিং মেশিনের ভ্যাকুয়াম পাম্প মেরামত",
    ]);
  }
  for (const [key, amountMoney, name, paymentMethod, note] of bills) {
    await f.as.manager.money.enter({
      categoryId: id(key),
      amountMoney,
      occurredOn: payday,
      counterparty: { name },
      ...paidBy(f, paymentMethod),
      note,
    });
  }
};

/** What the store's shelves really hold before the Friday count: perishables lose weight and rot, sacks come up a
 *  little short. The count itself is raised by the clock and walked with the rest of the day's work. */
const weighTheShelves = async (f: Farm) => {
  const { random } = f;
  const onHand = await f.as.manager.stock.onHand();
  for (const line of onHand) {
    const book = Number((line as { onHand?: number }).onHand ?? 0);
    const shelf = Math.max(0, book);
    const perishable =
      line.feedItemId === f.feeds.napier || line.feedItemId === f.feeds.silage;
    let loss = 0;
    if (perishable) {
      loss = random.between(0.02, 0.06);
    } else if (random.chance(0.5)) {
      loss = random.between(0.002, 0.015);
    }
    shelfCount.set(
      line.feedItemId,
      loss === 0 ? shelf : Math.round(shelf * (1 - loss) * 10) / 10
    );
    let reason = shelf === book ? "মিলেছে" : "খাতায় কম দেখাচ্ছিল, আগমন লেখা বাকি ছিল";
    if (loss > 0) {
      reason = perishable
        ? "শুকিয়ে ওজন কমেছে ও কিছু পচে নষ্ট হয়েছে"
        : "বস্তা মাপার সময় সামান্য কম পাওয়া গেছে";
    }
    shelfReason.set(line.feedItemId, reason);
  }
};

/** Below this the Manager asks for cash: a day's feed and sundries can come to more. */
const HAND_LOW_MONEY = 150_000;
/** What the Owner draws the Manager's hand back up to, and leaves in it when the takings go over. */
const HAND_FLOAT_MONEY = 300_000;
/** Above this the Manager hands the takings to the Owner rather than carry them. */
const HAND_FULL_MONEY = 500_000;
/** Cash moves in round thousands. */
const HAND_ROUNDS_TO_MONEY = 1000;

/**
 * Each morning the Manager's hand is put right before the day's buying: drawn up from the bank when it runs low, the
 * milk and cattle takings handed to the Owner when it holds too much. The weekly Cash Count then finds what the book
 * says, because the hand is never asked to pay what it does not hold.
 */
const settleTheHand = async (f: Farm) => {
  const managerId = f.accounts.manager.session.user.id;
  const [hand] = await f.as.manager.cash.inHand();
  const holds = hand?.amount ?? 0;
  if (holds < HAND_LOW_MONEY) {
    await f.as.owner.cash.handOver({
      from: { farmAccountId: f.farmAccounts.bank },
      to: { userId: managerId },
      amountMoney:
        Math.ceil((HAND_FLOAT_MONEY - holds) / HAND_ROUNDS_TO_MONEY) *
        HAND_ROUNDS_TO_MONEY,
      reference: `চেক নং ${f.random.int(100_000, 999_999)}`,
      note: "ম্যানেজারের হাতখরচ",
    });
    return;
  }
  if (holds > HAND_FULL_MONEY) {
    await f.as.manager.cash.handOver({
      from: { userId: managerId },
      to: { userId: f.accounts.owner.session.user.id },
      amountMoney:
        Math.floor((holds - HAND_FLOAT_MONEY) / HAND_ROUNDS_TO_MONEY) *
        HAND_ROUNDS_TO_MONEY,
      note: "বিক্রির টাকা মালিকের হাতে",
    });
  }
};

/** Friday, as JavaScript counts the days of the week: the store's count day. */
const FRIDAY = 5;

/** Every month: wages and bills, the Vet's visit billed; every Friday, the store's shelves; the Owner approves as she goes. */
const keepTheBooks = ({ farm, days, on }: Script) => {
  const { start, today } = farm;
  // The rent and the electricity are paid every month: the Owner marks them so a month with nothing under either is
  // named.
  on(start, "09:00", "monthly costs marked", async (f) => {
    const categories = await f.as.owner.money.categories.list();
    for (const key of ["rent", "utilities"]) {
      const categoryId = categories.find((one) => one.key === key)?.id;
      if (categoryId) {
        await f.as.owner.money.categories.setPaidMonthly({
          categoryId,
          paidMonthly: true,
        });
      }
    }
  });
  for (const day of days) {
    on(day, "07:00", "the Manager's hand settled", settleTheHand);
  }
  // The store is counted every Friday morning (Standard Playbook): its shelves are weighed just before.
  for (const day of days) {
    if (new Date(`${day}T00:00:00.000Z`).getUTCDay() === FRIDAY) {
      on(day, "08:30", "shelves weighed", weighTheShelves);
    }
  }
  for (let month = 0; month < 3; month += 1) {
    const payday = addDays(start, 14 + month * 30);
    on(payday, "17:00", "wages and bills", (f) =>
      payTheMonth(f, payday, { withRepair: month === 1, last: month === 2 })
    );
    const visit = addDays(start, 12 + month * 30);
    on(visit, "18:00", "vet visit fee", async (f) => {
      await f.as.vet.money.vetFee({
        amountMoney: 3000,
        visitedOn: visit,
        note: "মাসিক খামার পরিদর্শন ও গর্ভ পরীক্ষা",
        ...paidBy(f, "mobile_money"),
      });
    });
  }
  // The Owner goes through what is waiting every few days; the last week's is still waiting for her.
  for (let offset = 5; offset < daysBetween(start, today) - 6; offset += 4) {
    on(addDays(start, offset), "21:00", "owner approvals", async (f) => {
      const waiting = await f.db.query.moneyEvent.findMany({
        where: { farmId: f.farmId, approval: "awaiting" },
        columns: { id: true, amountMoney: true },
      });
      for (const row of waiting) {
        await f.as.owner.money.approve({
          id: row.id,
          amountMoney: row.amountMoney,
        });
      }
    });
  }
};

/** A phone for the dairy shed, the staff's PINs and training; lately a newcomer and a proposed change. */
const organizeThePeople = ({ farm, on }: Script) => {
  const { start, today } = farm;
  on(start, "07:00", "shed phone, PINs and training", async (f) => {
    await f.as.owner.devices.enroll({ name: "গাভীর শেডের ফোন" });
    const staff: [keyof Farm["accounts"], string, (keyof Farm["sops"])[]][] = [
      [
        "milker",
        "1357",
        [
          "morningMilking",
          "eveningMilking",
          "healthRound",
          "calvingRecord",
          "newbornCalfCare",
          "newbornSecondFeed",
          "dryOff",
          "mastitisTest",
        ],
      ],
      ["feeder", "2468", ["feeding"]],
      [
        "stockman",
        "3690",
        [
          "weighIn",
          "heiferWeighIn",
          "weaning",
          "treatmentDose",
          "fmdVaccination",
          "lsdVaccination",
          "deworming",
          "burial",
          "healthRound",
          "arrivalCheck",
          "arrivalDeworming",
          "arrivalFmd",
          "arrivalLsd",
          "hsVaccination",
          "bqVaccination",
          "tickSpray",
          "shedDisinfection",
          "fmdBooster",
          "dewormBooster",
          "herdHsVaccination",
          "herdBqVaccination",
        ],
      ],
    ];
    for (const [key, pin, sops] of staff) {
      const userId = f.accounts[key].session.user.id;
      await f.as.owner.people.setPin({ userId, pin });
      for (const sop of sops) {
        const definition = await f.db.query.sopDefinition.findFirst({
          where: { id: f.sops[sop] },
          columns: { currentVersionId: true },
        });
        await f.as.manager.sops.recordTraining({
          userId,
          versionId: definition?.currentVersionId ?? "",
        });
      }
    }
  });
  on(addDays(today, -3), "19:00", "a newcomer invited", async (f) => {
    await f.as.manager.people.invite({
      email: "rakib@openfarm.test",
      name: "মোঃ রাকিব হোসেন",
      roles: ["staff"],
    });
  });
  on(
    addDays(today, -2),
    "20:00",
    "a change to the Playbook proposed",
    async (f) => {
      const definition = await f.db.query.sopDefinition.findFirst({
        where: { id: f.sops.feeding },
        with: { currentVersion: true },
      });
      const content = definition?.currentVersion?.content as Parameters<
        ApiClient["sops"]["proposals"]["create"]
      >[0]["content"];
      await f.as.manager.sops.proposals.create({
        definitionId: f.sops.feeding,
        content: {
          ...content,
          triggers: [{ kind: "schedule", times: ["06:30", "12:30", "18:00"] }],
          purpose: {
            bn: "গরমের মাসে তিন বেলা ভাগ করে রেশন দিন, আর আগের বেলার বেঁচে যাওয়া খাবার লিখুন",
            en: "In the hot months split the ration over three feeds, and record what was left from the last feed",
          },
        },
        note: "গরমে গাভী দুপুরে কম খাচ্ছে — তিন বেলা ভাগ করে দিলে অপচয় কমবে",
      });
    }
  );
};

/** The round's Observation of this animal on this day, which the Vet's Diagnosis answers. */
const observationsOf = async (f: Farm, tag: string, day: string) => {
  const seen = await f.db.query.observation.findMany({
    where: {
      farmId: f.farmId,
      seenAt: {
        gte: onFarm(day, "00:00"),
        lt: onFarm(addDays(day, 1), "00:00"),
      },
    },
    columns: { id: true },
    with: { animal: { columns: { tagNumber: true } } },
  });
  return seen.find((row) => row.animal.tagNumber === tag)?.id;
};

interface Case {
  offset: number;
  tag: () => string | undefined;
  sighting: string;
  disease: { bn: string; en: string };
  note: string;
  course: {
    drug: StandardDrugKey;
    dose: string;
    route: "intramammary" | "intramuscular" | "intravenous" | "subcutaneous";
    times: string[];
    days: number;
  }[];
  isolate?: boolean;
}

/** What the rounds saw, what the Vet concluded, and what she prescribed. */
const nurseTheSick = ({ farm, herd, cows, on }: Script) => {
  const { start, today } = farm;
  const milkingIn = (pen: PenKey) =>
    cows.filter(
      (cow) =>
        cow.state === "milking" && cow.pen === pen && !cow.expectedCalving
    );
  const mastitis = {
    bn: "ক্লিনিক্যাল ম্যাস্টাইটিস (ওলান প্রদাহ)",
    en: "Clinical mastitis",
  };
  const tube = {
    drug: "intramammary",
    dose: "আক্রান্ত বাঁটে ১ টিউব",
    route: "intramammary",
    times: ["07:00", "19:00"],
    days: 3,
  } as const;
  const lumpyLorry = addDays(start, 52);
  const cases: Case[] = [
    {
      offset: 6,
      tag: () => pickFrom(milkingIn("milking1"), 2)?.tag,
      sighting: ROUND_WORDS.mastitis,
      disease: mastitis,
      note: "সামনের ডান বাঁট শক্ত ও গরম, দুধে ছানা। সিএমটি +++",
      course: [
        { ...tube, times: [...tube.times] },
        {
          drug: "meloxicam",
          dose: "১৫ মিলি",
          route: "intramuscular",
          times: ["09:00"],
          days: 1,
        },
      ],
    },
    {
      offset: 19,
      tag: () => pickFrom(milkingIn("milking2"), 4)?.tag,
      sighting: ROUND_WORDS.lame,
      disease: { bn: "খুরের পচা ঘা (ফুট রট)", en: "Foot rot" },
      note: "পেছনের বাম পায়ের খুরের ফাঁকে দুর্গন্ধযুক্ত ঘা। খুর পরিষ্কার করে কপার সালফেট দেওয়া হয়েছে",
      course: [
        {
          drug: "oxytet",
          dose: "২০ মিলি",
          route: "intramuscular",
          times: ["09:30"],
          days: 3,
        },
      ],
    },
    {
      offset: 33,
      tag: () =>
        [...herd.bulls.values()].find((bull) => bull.pen === "bullsA")?.tag,
      sighting: ROUND_WORDS.cough,
      disease: { bn: "নিউমোনিয়া", en: "Pneumonia" },
      note: "জ্বর ১০৪.৫°F, দ্রুত শ্বাস, নাক দিয়ে পানি। আলাদা করে রাখুন",
      course: [
        {
          drug: "ceftiofur",
          dose: "১২ মিলি",
          route: "intramuscular",
          times: ["10:00"],
          days: 3,
        },
      ],
      isolate: true,
    },
    {
      offset: 61,
      tag: () =>
        [...herd.bulls.values()].find((bull) => bull.arrivedOn === lumpyLorry)
          ?.tag,
      sighting: ROUND_WORDS.offFeed,
      disease: { bn: "লাম্পি স্কিন ডিজিজ", en: "Lumpy skin disease" },
      note: "সারা গায়ে শক্ত গুটি, জ্বর ১০৫°F, খাবারে অরুচি। আলাদা পেনে রাখুন, মশা-মাছি নিয়ন্ত্রণ করুন। উপজেলা অফিসে জানানো হবে",
      course: [
        {
          drug: "meloxicam",
          dose: "১৫ মিলি",
          route: "intramuscular",
          times: ["09:00"],
          days: 3,
        },
      ],
      isolate: true,
    },
    {
      offset: daysBetween(start, today) - 2,
      tag: () => pickFrom(milkingIn("milking2"), 7)?.tag,
      sighting: ROUND_WORDS.mastitis,
      disease: mastitis,
      note: "পেছনের বাম বাঁট ফোলা, দুধ পানির মতো। সিএমটি ++",
      course: [{ ...tube, times: [...tube.times] }],
    },
  ];

  for (const sick of cases) {
    const day = addDays(start, sick.offset);
    let tag: string | undefined;
    on(day, "07:55", "something to see", () => {
      tag = sick.tag();
      if (tag) {
        see(day, tag, sick.sighting);
      }
      return Promise.resolve();
    });
    on(day, "11:00", `the Vet sees ${sick.disease.en}`, async (f, h) => {
      if (!tag) {
        return;
      }
      const bull = sick.isolate ? h.bulls.get(tag) : undefined;
      if (bull) {
        const home = bull.pen;
        await moveBull(f, bull, "isolation", "অসুস্থ — আলাদা করে রাখা");
        on(addDays(day, 10), "10:00", "back from isolation", async (g) => {
          if (bull.pen === "isolation") {
            await moveBull(g, bull, home, "সুস্থ হয়ে পেনে ফেরত");
          }
        });
      }
      const diagnosis = await f.as.vet.diagnoses.record({
        animalTag: tag,
        answers: await observationsOf(f, tag, day),
        disease: sick.disease,
        note: sick.note,
      });
      for (const course of sick.course) {
        await f.as.vet.prescriptions.prescribe({
          animalTag: tag,
          diagnosisId: diagnosis.id,
          productId: f.drugs[course.drug] ?? "",
          dose: course.dose,
          route: course.route,
          times: course.times,
          days: course.days,
        });
      }
    });
  }
};

/** A calf that did not make it: seen off her feed, treated, dead three days later and buried. */
const loseACalf = ({ farm, cows, on }: Script) => {
  const dies = addDays(farm.start, 50);
  const sick = addDays(dies, -3);
  let calfTag: string | undefined;
  on(sick, "07:55", "a calf off her feed", () => {
    calfTag = cows.find(
      (cow) => cow.state === "calf" && cow.pen === "calves"
    )?.tag;
    if (calfTag) {
      see(sick, calfTag, ROUND_WORDS.offFeed);
    }
    return Promise.resolve();
  });
  on(sick, "11:30", "the Vet sees the calf", async (f) => {
    if (!calfTag) {
      return;
    }
    const diagnosis = await f.as.vet.diagnoses.record({
      animalTag: calfTag,
      answers: await observationsOf(f, calfTag, sick),
      disease: { bn: "বাছুরের ডায়রিয়া", en: "Calf scours" },
      note: "পাতলা পায়খানা, পানিশূন্যতা। স্যালাইন খাওয়াতে থাকুন",
    });
    await f.as.vet.prescriptions.prescribe({
      animalTag: calfTag,
      diagnosisId: diagnosis.id,
      productId: f.drugs.oxytet ?? "",
      dose: "৩ মিলি",
      route: "intramuscular",
      times: ["09:00"],
      days: 3,
    });
  });
  on(dies, "06:40", "the calf died", async (f, h) => {
    if (!calfTag) {
      return;
    }
    await f.as.manager.animals.recordMortality({
      photo: A_DEATH_PHOTO,
      tagNumber: calfTag,
      kind: "died",
      cause: "ডায়রিয়া ও পানিশূন্যতা, চিকিৎসায় সাড়া দেয়নি",
      disposal: "buried",
      disposalNote: "খামারের পূর্ব কোণে ছয় ফুট গভীরে চুন দিয়ে",
      happenedAt: onFarm(dies, "04:30"),
    });
    h.cows.delete(calfTag);
  });
};

/** What a bull will weigh three months after he came. */
const projected = (bull: { weightKg: number; dailyGainKg: number }) =>
  bull.weightKg + bull.dailyGainKg * 90;

/** The heaviest of the first lorry go to the Eid buyers, two still waiting; an old cow goes to the butcher. */
const sellTheReady = ({ farm, on }: Script) => {
  const { start, today, random } = farm;
  on(addDays(today, -14), "12:00", "bulls confirmed ready", async (f, h) => {
    const first = [...h.bulls.values()]
      .filter(
        (bull) =>
          bull.state === "fattening" &&
          bull.arrivedOn === addDays(start, -6) &&
          bull.pen !== "isolation"
      )
      .toSorted((a, b) => projected(b) - projected(a))
      .slice(0, 6);
    for (const bull of first) {
      await f.as.manager.readyForSale.confirm({ tagNumber: bull.tag });
      bull.state = "ready_for_sale";
    }
  });
  // The day at the livestock market: four bulls went, and what the day cost is split across all of them — the two
  // that came home again took a place on the lorry too.
  on(
    addDays(today, -9),
    "05:30",
    "off to the livestock market",
    async (f, h) => {
      const going = [...h.bulls.values()]
        .filter((bull) => bull.state === "ready_for_sale")
        .slice(0, 6)
        .map((bull) => bull.tag);
      if (going.length === 0) {
        return;
      }
      await f.as.manager.sellingTrips.record({
        wentTo: "গাবতলী পশুর হাট, ঢাকা",
        transportMoney: random.int(7000, 9000),
        keepMoney: random.int(1200, 2200),
        animals: going,
        wentOn: onFarm(addDays(today, -9), "05:30"),
        paymentMethod: "cash",
      });
    }
  );
  // The quarter's Restore Drill, three weeks ago: last night's copy restored by the Owner on a scratch server and
  // written down by her. The farm opens with the next one some ten weeks off, not overdue.
  on(
    addDays(today, -20),
    "16:00",
    "the restore drill written down",
    async (f) => {
      await f.as.owner.backups.recordDrill({
        doneOn: addDays(today, -20),
        wentWell: true,
        backupUsed: "nightly",
        note: "পাল, দুধ, পশুর ইতিহাস আর অডিট লগ সব ফিরে এসেছে",
      });
    }
  );
  // Home from the livestock market, the Owner writes down what a kilo went for there: what the farm's own bulls are priced at, and
  // what keeping each one another fortnight is weighed against.
  on(addDays(today, -9), "20:00", "the Owner prices the market", async (f) => {
    await f.as.owner.fattening.setMarketPrice({
      lowMoneyPerKg: 560,
      highMoneyPerKg: 620,
    });
  });
  for (const [index, offset] of [-9, -9, -6, -4].entries()) {
    const day = addDays(today, offset);
    // Two of the four go to traders who pay the last twenty thousand later, as Eid buyers do: one promised a day
    // already gone, one a day still ahead.
    const onCredit = index === 1 || index === 3;
    on(day, `${10 + index}:30`, "a bull sold", async (f, h) => {
      const bull = [...h.bulls.values()].find(
        (one) => one.state === "ready_for_sale"
      );
      if (!bull) {
        return;
      }
      // The third is written 14% under what the scale said a fortnight ago, and priced on it at the low end: the Owner
      // is told he shrank past the allowance, and that he went under his last weighing at the low price a kilo.
      const typedLow = index === 2;
      const weightKg = Math.round(
        (bull.weightKg + bull.dailyGainKg * daysBetween(bull.arrivedOn, day)) *
          (typedLow ? 0.86 : 1)
      );
      const buyer = random.pick(CATTLE_BUYERS);
      const priceMoney =
        Math.round(
          (weightKg * (typedLow ? 565 : random.between(560, 620))) / 1000
        ) * 1000;
      await f.as.manager.sales.record({
        tagNumber: bull.tag,
        buyer,
        priceMoney,
        ...(onCredit
          ? { paidNowMoney: priceMoney - 20_000, promisedBy: addDays(day, 7) }
          : {}),
        weightKg,
        destination: buyer.address,
        vehicle: `ঢাকা মেট্রো-ন ${random.int(11, 19)}-${random.int(1000, 9999)}`,
        driver: random.pick(["মোঃ হাবিব", "সোহেল রানা", "আব্দুর রহিম"]),
        ...paidBy(f, random.chance(0.5) ? "bank" : "cash"),
      });
      bull.state = "sold";
    });
  }
  // The trader who promised a day now gone pays half of what he owes, late; the other has not paid yet.
  on(
    addDays(today, -1),
    "16:00",
    "a trader pays half his receivable",
    async (f) => {
      const owing = await f.as.manager.receivables.list();
      const late = owing.find((one) =>
        one.kinds.some((kind) => kind.kind === "cattle" && kind.owingMoney > 0)
      );
      if (!late) {
        return;
      }
      await f.as.manager.receivables.pay({
        buyer: late.name,
        kind: "cattle",
        amountMoney: 10_000,
        paidOn: addDays(today, -1),
        ...paidBy(f, "mobile_money"),
      });
    }
  );
  on(addDays(start, 70), "11:00", "a cull", async (f, h) => {
    const old = [...h.cows.values()].find(
      (cow) => cow.state === "milking" && !cow.expectedCalving && cow.peak < 8
    );
    const [butcher] = CATTLE_BUYERS;
    if (!(old && butcher)) {
      return;
    }
    await f.as.manager.sales.record({
      tagNumber: old.tag,
      buyer: butcher,
      priceMoney: 78_000,
      weightKg: 285,
      destination: butcher.address,
      vehicle: "ঢাকা মেট্রো-ন ১৫-৪৪১৮",
      driver: "মোঃ হাবিব",
      note: "দুধ কমে গেছে, তিনবার প্রজনন করেও গর্ভধারণ করেনি — বাছাই করে বিক্রি",
      paymentMethod: "cash",
    });
    h.cows.delete(old.tag);
  });
};

/** The script of the three months. */
export const scriptTheDays = (farm: Farm, herd: Herd): Happening[] => {
  const happenings: Happening[] = [];
  const days: string[] = [];
  for (let day = farm.start; day <= farm.today; day = addDays(day, 1)) {
    days.push(day);
  }
  const script: Script = {
    farm,
    herd,
    days,
    cows: [...herd.cows.values()],
    on: (day, time, what, run) => {
      if (day >= farm.start && day <= farm.today) {
        happenings.push({ day, time, what, run });
      }
    },
  };
  for (const part of [
    keepTheStore,
    sendTheMilk,
    calveTheCows,
    fattenTheBulls,
    crossTwoCalves,
    runTheCampaigns,
    keepTheBooks,
    organizeThePeople,
    nurseTheSick,
    loseACalf,
    sellTheReady,
  ]) {
    part(script);
  }
  return happenings;
};
