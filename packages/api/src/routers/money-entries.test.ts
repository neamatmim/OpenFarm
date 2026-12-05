import { FakeClock } from "@OpenFarm/test-harness";
import { describe, expect, it } from "vitest";

import { createTestClient } from "../test/client";
import { appRouter } from "./index";

// Money entered by hand: wages, and what no other record catches — electricity, repairs, manure sold —
// under the farm's own list of Categories.

const suffix = `${Date.now()}`;
const YEAR = { from: "2038-01-01", to: "2038-12-31" };

const as = (
  role: "owner" | "manager" | "staff" | "vet",
  instant: string,
  onShedPhone = false
) =>
  createTestClient(appRouter, {
    as: role,
    clock: new FakeClock(instant),
    onShedPhone,
  });

/** The Category with this standard key, as the Manager reads the list. */
const categoryKeyed = async (key: string) => {
  const manager = await as("manager", "2038-01-01T04:00:00.000Z");
  const all = await manager.client.money.categories.list();
  const found = all.find((one) => one.key === key);
  if (!found) {
    throw new Error(`No ${key} Category`);
  }
  return found;
};

/** A Money Event of this file's, as the Owner reads the year. */
const eventOf = async (id: string) => {
  const owner = await as("owner", "2038-12-31T12:00:00.000Z");
  const year = await owner.client.money.list(YEAR);
  return year.events.find((one) => one.id === id);
};

describe("money entered by hand", () => {
  it("starts from the standard Categories, the records' own among them", async () => {
    const manager = await as("manager", "2038-01-01T04:00:00.000Z");
    const all = await manager.client.money.categories.list();
    expect(all.map((one) => one.key)).toEqual(
      expect.arrayContaining([
        "dispatch",
        "sale",
        "intake",
        "feed_in",
        "medicine_purchase",
        "vet_fee",
        "wages",
        "utilities",
        "repairs",
        "transport",
        "manure_sales",
      ])
    );
  });

  it("takes an expense with its receipt, and an income", async () => {
    const utilities = await categoryKeyed("utilities");
    const manure = await categoryKeyed("manure_sales");
    const manager = await as("manager", "2038-01-10T04:00:00.000Z");

    const bill = await manager.client.money.enter({
      categoryId: utilities.id,
      amountMoney: 3500,
      occurredOn: "2038-01-10",
      counterparty: { name: `পল্লী বিদ্যুৎ ${suffix}` },
      paymentMethod: "bank",
      note: "জানুয়ারির বিল",
      side: "dairy",
      receipt: { contentType: "image/jpeg", data: "AAAA" },
    });
    expect(await eventOf(bill.id)).toMatchObject({
      source: "by_hand",
      direction: "out",
      amountMoney: 3500,
      categoryKey: "utilities",
      counterpartyName: `পল্লী বিদ্যুৎ ${suffix}`,
      paymentMethod: "bank",
      note: "জানুয়ারির বিল",
      side: "dairy",
      hasReceipt: true,
      approval: "not_needed",
    });
    expect(await manager.client.money.receipt({ id: bill.id })).toEqual({
      contentType: "image/jpeg",
      data: "AAAA",
    });

    const dung = await manager.client.money.enter({
      categoryId: manure.id,
      amountMoney: 2000,
      occurredOn: "2038-01-10",
      counterparty: { name: `বায়োগ্যাস ${suffix}` },
    });
    expect(await eventOf(dung.id)).toMatchObject({
      direction: "in",
      amountMoney: 2000,
      paymentMethod: "cash",
      side: null,
      hasReceipt: false,
    });

    // The receipt came later: kept by a Correction, which says why.
    await manager.client.money.correctEntered({
      id: dung.id,
      receipt: { contentType: "image/png", data: "BBBB" },
      reason: "রসিদ পরে পাওয়া গেল",
    });
    expect(await eventOf(dung.id)).toMatchObject({ hasReceipt: true });

    // A visiting vet with no login is paid all the same, by hand under Vet fees.
    const vetFees = await categoryKeyed("vet_fee");
    const visit = await manager.client.money.enter({
      categoryId: vetFees.id,
      amountMoney: 1000,
      occurredOn: "2038-01-10",
      counterparty: { name: `ডাঃ রহমান ${suffix}` },
    });
    expect(await eventOf(visit.id)).toMatchObject({ categoryKey: "vet_fee" });
  });

  it("takes one wage per person per month, naming the person", async () => {
    const wages = await categoryKeyed("wages");
    const manager = await as("manager", "2038-02-01T04:00:00.000Z");
    const karim = { name: `করিম মিয়া ${suffix}` };
    const january = await manager.client.money.enter({
      categoryId: wages.id,
      amountMoney: 12_000,
      occurredOn: "2038-02-01",
      counterparty: karim,
      wageMonth: "2038-01",
    });
    expect(await eventOf(january.id)).toMatchObject({
      categoryKey: "wages",
      counterpartyName: karim.name,
      wageMonth: "2038-01",
    });

    await expect(
      manager.client.money.enter({
        categoryId: wages.id,
        amountMoney: 12_000,
        occurredOn: "2038-02-01",
        counterparty: karim,
        wageMonth: "2038-01",
      })
    ).rejects.toMatchObject({ data: { refusal: "wage_already_entered" } });
    await expect(
      manager.client.money.enter({
        categoryId: wages.id,
        amountMoney: 12_000,
        occurredOn: "2038-02-01",
        counterparty: karim,
      })
    ).rejects.toMatchObject({ data: { refusal: "wage_needs_month" } });
    const repairs = await categoryKeyed("repairs");
    await expect(
      manager.client.money.enter({
        categoryId: repairs.id,
        amountMoney: 500,
        occurredOn: "2038-02-01",
        counterparty: karim,
        wageMonth: "2038-01",
      })
    ).rejects.toMatchObject({ data: { refusal: "month_is_for_wages" } });

    const inMarch = await as("manager", "2038-03-01T04:00:00.000Z");
    const february = await inMarch.client.money.enter({
      categoryId: wages.id,
      amountMoney: 12_000,
      occurredOn: "2038-03-01",
      counterparty: karim,
      wageMonth: "2038-02",
    });
    expect(await eventOf(february.id)).toMatchObject({ wageMonth: "2038-02" });
  });

  it("keeps the farm's own Categories, retiring one rather than removing it", async () => {
    const manager = await as("manager", "2038-03-01T04:00:00.000Z");
    const insurance = await manager.client.money.categories.create({
      nameBn: `পশু বীমা ${suffix}`,
      nameEn: "Cattle insurance",
      direction: "out",
    });
    await expect(
      manager.client.money.categories.create({
        nameBn: `পশু বীমা ${suffix}`,
        direction: "out",
      })
    ).rejects.toMatchObject({ data: { refusal: "category_exists" } });
    const premium = await manager.client.money.enter({
      categoryId: insurance.id,
      amountMoney: 4000,
      occurredOn: "2038-03-01",
      counterparty: { name: `সাধারণ বীমা ${suffix}` },
    });

    // A farm's own Category may not take a standard one's name, which the records book under.
    await expect(
      manager.client.money.categories.create({
        nameBn: "দুধ বিক্রি",
        direction: "in",
      })
    ).rejects.toMatchObject({ data: { refusal: "category_exists" } });

    const owner = await as("owner", "2038-03-02T04:00:00.000Z");
    await owner.client.money.categories.retire({ id: insurance.id });
    const listed = await manager.client.money.categories.list();
    expect(listed.find((one) => one.id === insurance.id)).toMatchObject({
      retiredAt: expect.any(Date),
    });
    // What was entered under it keeps it, and can still be put right where it is.
    await manager.client.money.correctEntered({
      id: premium.id,
      changes: { amountMoney: { from: 4000, to: 4200 } },
      reason: "প্রিমিয়াম বেড়েছে",
    });
    expect(await eventOf(premium.id)).toMatchObject({
      categoryBn: `পশু বীমা ${suffix}`,
      amountMoney: 4200,
    });
    await expect(
      manager.client.money.enter({
        categoryId: insurance.id,
        amountMoney: 4000,
        occurredOn: "2038-03-01",
        counterparty: { name: `সাধারণ বীমা ${suffix}` },
      })
    ).rejects.toMatchObject({ data: { refusal: "category_retired" } });

    // A record's own Category is not the farm's to retire: the milk would have nowhere to go.
    const milkSales = await categoryKeyed("dispatch");
    // Nor is milk entered by hand: its Dispatch books it, and twice would be the same money twice.
    await expect(
      manager.client.money.enter({
        categoryId: milkSales.id,
        amountMoney: 500,
        occurredOn: "2038-03-01",
        counterparty: { name: `ঘোষ ${suffix}` },
      })
    ).rejects.toMatchObject({ data: { refusal: "category_kept_by_records" } });
    await expect(
      owner.client.money.categories.retire({ id: milkSales.id })
    ).rejects.toMatchObject({ data: { refusal: "category_kept_by_records" } });
    // Nor Wages, which the one-wage-a-month rule is kept by.
    const wages = await categoryKeyed("wages");
    await expect(
      owner.client.money.categories.retire({ id: wages.id })
    ).rejects.toMatchObject({ data: { refusal: "category_kept_for_wages" } });
  });

  it("holds an entry over the threshold for the Owner, and corrects one as a Correction", async () => {
    const repairs = await categoryKeyed("repairs");
    const manager = await as("manager", "2038-04-01T04:00:00.000Z");
    const pump = await manager.client.money.enter({
      categoryId: repairs.id,
      amountMoney: 30_000,
      occurredOn: "2038-04-01",
      counterparty: { name: `মোটর মেকানিক ${suffix}` },
      note: "দুধের পাম্প",
    });
    expect(await eventOf(pump.id)).toMatchObject({ approval: "awaiting" });
    const owner = await as("owner", "2038-04-01T05:00:00.000Z");
    await owner.client.money.approve({ id: pump.id, amountMoney: 30_000 });

    // Approved for the mechanic; paid to somebody else, it is a new thing to approve.
    await manager.client.money.correctEntered({
      id: pump.id,
      changes: {
        counterparty: {
          from: `মোটর মেকানিক ${suffix}`,
          to: { name: `অন্য মেকানিক ${suffix}` },
        },
      },
      reason: "অন্য লোক কাজটা করেছে",
    });
    expect(await eventOf(pump.id)).toMatchObject({ approval: "awaiting" });
    // A note while it waits changes nothing the Owner is being asked: the same notice stands.
    const [asked] = await owner.client.alerts.mine({ about: pump.id });
    await manager.client.money.correctEntered({
      id: pump.id,
      changes: { note: { from: "দুধের পাম্প", to: "মোটর বদলানো হয়েছে" } },
      reason: "কী মেরামত হয়েছে লেখা",
    });
    const told = await owner.client.alerts.mine({ about: pump.id });
    expect(told.map((notice) => notice.id)).toEqual([asked?.id]);
    await owner.client.money.approve({ id: pump.id, amountMoney: 30_000 });

    await expect(
      manager.client.money.correctEntered({
        id: pump.id,
        changes: { amountMoney: { from: 30_000, to: 3000 } },
        reason: " ",
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await manager.client.money.correctEntered({
      id: pump.id,
      changes: {
        amountMoney: { from: 30_000, to: 3000 },
        note: { from: "মোটর বদলানো হয়েছে", to: null },
      },
      reason: "একটা শূন্য বেশি লেখা হয়েছিল",
    });
    expect(await eventOf(pump.id)).toMatchObject({
      amountMoney: 3000,
      note: null,
      approval: "not_needed",
    });
    const trail = await manager.client.audit.list({
      entity: "money_event",
      entityId: pump.id,
    });
    expect(trail.map((event) => event.action)).toEqual(
      expect.arrayContaining(["create", "update", "correct"])
    );
    // Only an entry made by hand is corrected here; a record's money is put right on the record.
    const milk = await manager.client.milk.dispatch({
      dispatchedAt: new Date("2038-04-01T02:00:00.000Z"),
      liters: 40,
      buyer: { name: `ঘোষ ${suffix}` },
      pricePerLiterMoney: 50,
    });
    const year = await owner.client.money.list(YEAR);
    const fromTheRecord = year.events.find((one) => one.sourceId === milk.id);
    await expect(
      manager.client.money.correctEntered({
        id: fromTheRecord?.id ?? "",
        changes: { amountMoney: { from: 2000, to: 1 } },
        reason: "ভুল",
      })
    ).rejects.toMatchObject({ data: { refusal: "correct_the_record" } });
  });

  it("is the Owner's and Manager's, from their own phones, and never Barn Staff's or the Vet's", async () => {
    const repairs = await categoryKeyed("repairs");
    const entry = {
      categoryId: repairs.id,
      amountMoney: 100,
      occurredOn: "2038-05-01",
      counterparty: { name: `দোকান ${suffix}` },
    };
    for (const role of ["staff", "vet"] as const) {
      // oxlint-disable-next-line no-await-in-loop
      const other = await as(role, "2038-05-01T04:00:00.000Z");
      // oxlint-disable-next-line no-await-in-loop
      await expect(other.client.money.categories.list()).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
      // oxlint-disable-next-line no-await-in-loop
      await expect(other.client.money.enter(entry)).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    }
    // Entering money is the Manager's and the Owner's; the Owner's own, even over the threshold, waits for nobody.
    const owner = await as("owner", "2038-05-01T04:00:00.000Z");
    const ownersRepair = await owner.client.money.enter({
      ...entry,
      amountMoney: 90_000,
    });
    expect(await eventOf(ownersRepair.id)).toMatchObject({
      amountMoney: 90_000,
      approval: "not_needed",
    });
    const onShedPhone = await as("manager", "2038-05-01T04:00:00.000Z", true);
    await expect(onShedPhone.client.money.enter(entry)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    const manager = await as("manager", "2038-05-01T04:00:00.000Z");
    await expect(
      manager.client.money.enter({ ...entry, occurredOn: "2038-05-02" })
    ).rejects.toMatchObject({ data: { refusal: "entered_in_the_future" } });
  });

  it("says whom money under a Category was written with, so the sheet offers them first", async () => {
    const repairs = await categoryKeyed("repairs");
    const utilities = await categoryKeyed("utilities");
    const manager = await as("manager", "2038-03-10T04:00:00.000Z");
    const mason = `বাঁশের দোকান ${suffix}`;
    const power = `পল্লী বিদ্যুৎ অফিস ${suffix}`;
    const bamboo = {
      categoryId: repairs.id,
      counterparty: { name: mason },
    };
    await manager.client.money.enter({
      ...bamboo,
      amountMoney: 800,
      occurredOn: "2038-03-02",
    });
    await manager.client.money.enter({
      ...bamboo,
      amountMoney: 450,
      occurredOn: "2038-03-05",
    });
    await manager.client.money.enter({
      categoryId: utilities.id,
      amountMoney: 3200,
      occurredOn: "2038-03-06",
      counterparty: { name: power },
    });
    const people = await manager.client.counterparties.list();
    const idOf = (name: string) =>
      people.find((one) => one.name === name)?.id ?? "";

    const underRepairs = await manager.client.money.peopleIn({
      categoryId: repairs.id,
    });
    expect(underRepairs).toContainEqual({ id: idOf(mason), many: 2 });
    expect(underRepairs.map((one) => one.id)).not.toContain(idOf(power));
    const underUtilities = await manager.client.money.peopleIn({
      categoryId: utilities.id,
    });
    expect(underUtilities).toContainEqual({ id: idOf(power), many: 1 });

    // The farm's people and its money are the Owner's and the Manager's to read.
    const staff = await as("staff", "2038-03-10T04:00:00.000Z");
    await expect(
      staff.client.money.peopleIn({ categoryId: repairs.id })
    ).rejects.toThrow();
  });

  it("keeps somebody new's mobile and area, and never writes over what the farm has of him", async () => {
    const transport = await categoryKeyed("transport");
    const manager = await as("manager", "2038-04-10T04:00:00.000Z");
    const driver = `ভ্যানচালক সবুজ ${suffix}`;
    await manager.client.money.enter({
      categoryId: transport.id,
      amountMoney: 300,
      occurredOn: "2038-04-02",
      counterparty: { name: driver, phone: "01712-345678", address: "কাশিনাথপুর" },
    });
    // Written with again, another number typed for him: the farm keeps the one it has.
    await manager.client.money.enter({
      categoryId: transport.id,
      amountMoney: 350,
      occurredOn: "2038-04-03",
      counterparty: { name: driver, phone: "01899-000000", address: "বেড়া" },
    });
    const people = await manager.client.counterparties.list();
    expect(people.find((one) => one.name === driver)).toMatchObject({
      phone: "01712-345678",
      address: "কাশিনাথপুর",
    });
  });
});
