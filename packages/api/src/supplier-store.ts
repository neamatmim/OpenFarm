import type { Database } from "@OpenFarm/db";
import { uuidv7 } from "@OpenFarm/db/ids";
import { and, eq, sql } from "@OpenFarm/db/operators";
import { counterparty } from "@OpenFarm/db/schema/fattening";
import type { PaymentMethod } from "@OpenFarm/db/schema/money";
import {
  supplierInvoice,
  supplierPayment,
  supplierProfile,
} from "@OpenFarm/db/schema/supplier";
import { farmDayOf, isAFarmDay, startOfFarmDay } from "@OpenFarm/domain";
import {
  supplierAging,
  supplierBalance,
  supplierPaymentsFit,
  whatABillIsFor,
  whatWasPaid,
} from "@OpenFarm/domain/supplier-credit";
import { ORPCError } from "@orpc/server";

import type { Tx } from "./audit";
import { audited } from "./audit";
import type { Context } from "./context";
import { counterpartyNamed, knownAs } from "./counterparty-store";
import { lockTheFarm } from "./farm-lock";
import { accountSaid, bookingOf, bookMoney } from "./money-store";
import { seenWhenDone } from "./writes-seen";

export const supplierRefused: (refusal: string) => never = (refusal) => {
  throw new ORPCError("BAD_REQUEST", { data: { refusal } });
};

/** Called under the farm lock. Supplier roles extend the existing trader identity, preserving every old purchase. */
export const supplierNamed = async (
  tx: Tx,
  farmId: string,
  said: { name: string; address?: string; phone?: string },
  now: Date,
  chosenId?: string
) => {
  let id: string;
  if (chosenId) {
    const chosen = await tx.query.counterparty.findFirst({
      where: { id: chosenId, farmId },
    });
    if (!chosen) {
      supplierRefused("supplier_missing");
    }
    ({ id } = chosen);
  } else {
    id = await counterpartyNamed(tx, farmId, said, now);
  }
  await tx
    .insert(supplierProfile)
    .values({ farmId, counterpartyId: id, createdAt: now })
    .onConflictDoNothing();
  const profile = await tx.query.supplierProfile.findFirst({
    where: { counterpartyId: id, farmId },
  });
  if (profile?.retiredAt) {
    supplierRefused("supplier_retired");
  }
  return id;
};

export const invoiceInputOf = async (
  tx: Tx,
  farmId: string,
  supplierId: string,
  input: { number: string; invoicedOn: string; dueOn: string },
  receivedOn: string,
  actorId: string,
  now: Date,
  /** What it is for, by its Category: null for feed. */
  categoryId: string | null = null
) => {
  if (
    !isAFarmDay(input.invoicedOn) ||
    !isAFarmDay(input.dueOn) ||
    input.invoicedOn > receivedOn ||
    input.dueOn < input.invoicedOn
  ) {
    supplierRefused("supplier_invoice_days");
  }
  const number = input.number.normalize("NFC").trim();
  const [existing] = await tx
    .select()
    .from(supplierInvoice)
    .where(
      and(
        eq(supplierInvoice.farmId, farmId),
        eq(supplierInvoice.counterpartyId, supplierId),
        sql`lower(${supplierInvoice.number}) = lower(${number})`
      )
    );
  if (existing) {
    if (
      existing.invoicedOn !== input.invoicedOn ||
      existing.dueOn !== input.dueOn
    ) {
      supplierRefused("supplier_invoice_changed");
    }
    // What is paid on a bill books under one Category: feed and medicine on one paper are written as two bills.
    if (existing.categoryId !== categoryId) {
      supplierRefused("supplier_invoice_other_kind");
    }
    // A bill written by its sum is for the goods on it already: one of them joined to it would have it owed twice, once as
    // the sum and once as the goods (ADR 0041).
    if (existing.statedMoney !== null) {
      supplierRefused("supplier_invoice_stated");
    }
    return { invoice: existing, created: false };
  }
  const [invoice] = await tx
    .insert(supplierInvoice)
    .values({
      id: uuidv7(now),
      farmId,
      counterpartyId: supplierId,
      number,
      invoicedOn: input.invoicedOn,
      dueOn: input.dueOn,
      categoryId,
      recordedBy: actorId,
      recordedAt: now,
    })
    .returning();
  if (!invoice) {
    throw new Error("The supplier invoice was not recorded");
  }
  return { invoice, created: true };
};

export const deliveryInvoice = async (
  tx: Tx,
  context: Context,
  input: {
    invoice?: { number: string; invoicedOn: string; dueOn: string };
    priceMoney?: number;
    paidAtDeliveryMoney?: number;
    receivedOn: string;
  },
  sellerId: string | null,
  now: Date,
  categoryId: string | null = null
) => {
  if (!input.invoice || !sellerId || !context.actor || !context.farm) {
    return { supplierInvoiceId: null, paidAtDeliveryMoney: null };
  }
  const { invoice, created } = await invoiceInputOf(
    tx,
    context.farm.id,
    sellerId,
    input.invoice,
    input.receivedOn,
    context.actor.id,
    now,
    categoryId
  );
  if (created) {
    await audited(context).recordEvent(tx, {
      entity: "supplier_invoice",
      entityId: invoice.id,
      action: "create",
      after: invoice,
    });
  }
  return {
    supplierInvoiceId: invoice.id,
    paidAtDeliveryMoney: input.paidAtDeliveryMoney ?? input.priceMoney ?? 0,
  };
};

export const invoiceDetails = async (
  db: Database | Tx,
  farmId: string,
  id: string,
  now: Date
) => {
  const row = await db.query.supplierInvoice.findFirst({
    where: { id, farmId },
    with: {
      supplier: true,
      deliveries: {
        orderBy: { receivedOn: "asc", id: "asc" },
        with: { feedItem: { columns: { nameBn: true, nameEn: true } } },
      },
      medicines: {
        orderBy: { purchasedOn: "asc", id: "asc" },
        with: { product: { columns: { nameBn: true, nameEn: true } } },
      },
      category: { columns: { nameBn: true, nameEn: true } },
      payments: { orderBy: { paidOn: "asc", id: "asc" } },
      heldUses: { orderBy: { usedOn: "asc", id: "asc" } },
      photo: { columns: { updatedAt: true } },
    },
  });
  if (!row) {
    throw new ORPCError("NOT_FOUND", { message: "No such supplier invoice" });
  }
  const { photo, deliveries, medicines, ...invoice } = row;
  // Feed and medicine alike, as the bill lists what came on it.
  const loads = [
    ...deliveries.map((one) => ({
      id: one.id,
      source: "feed_in" as const,
      receivedOn: one.receivedOn,
      what: one.feedItem,
      priceMoney: one.priceMoney,
      paidAtDeliveryMoney: one.paidAtDeliveryMoney,
    })),
    ...medicines.map((one) => ({
      id: one.id,
      source: "medicine_purchase" as const,
      receivedOn: one.purchasedOn,
      what: one.product,
      priceMoney: one.priceMoney,
      paidAtDeliveryMoney: one.paidAtDeliveryMoney,
    })),
  ];
  const events = await db.query.moneyEvent.findMany({
    where: {
      farmId,
      source: { in: ["feed_in", "medicine_purchase", "supplier_payment"] },
      sourceId: {
        in: [
          ...loads.map((one) => one.id),
          ...row.payments.map((one) => one.id),
        ],
      },
    },
    columns: {
      sourceId: true,
      source: true,
      reference: true,
      farmAccountId: true,
      paymentMethod: true,
    },
  });
  const accountIds = events.flatMap((event) =>
    event.farmAccountId ? [event.farmAccountId] : []
  );
  const accounts = accountIds.length
    ? await db.query.farmAccount.findMany({
        where: { farmId, id: { in: accountIds } },
        columns: { id: true, name: true },
      })
    : [];
  const paymentFacts = (
    source: "feed_in" | "medicine_purchase" | "supplier_payment",
    paymentId: string
  ) => {
    const event = events.find(
      (one) => one.source === source && one.sourceId === paymentId
    );
    return {
      reference: event?.reference ?? null,
      accountName:
        accounts.find((account) => account.id === event?.farmAccountId)?.name ??
        null,
      paymentMethod: event?.paymentMethod ?? ("cash" as const),
    };
  };
  return {
    ...invoice,
    deliveries: loads.map((one) => ({
      ...one,
      initialPayment: one.paidAtDeliveryMoney
        ? {
            id: one.id,
            amountMoney: one.paidAtDeliveryMoney,
            paidOn: farmDayOf(one.receivedOn),
            note: null,
            ...paymentFacts(one.source, one.id),
          }
        : null,
    })),
    payments: row.payments.map((one) => ({
      ...one,
      ...paymentFacts("supplier_payment", one.id),
    })),
    ...supplierBalance(whatABillIsFor(row), whatWasPaid(row)),
    aging: supplierAging(row.dueOn, farmDayOf(now)),
    photoKeptAt: photo?.updatedAt ?? null,
  };
};

/** Under the shared farm lock, enforce amount and date bounds against receipts and every other payment. */
export const assertInvoicePayments = async (
  tx: Tx,
  farmId: string,
  id: string,
  change?: {
    delivery?:
      | {
          id: string;
          receivedOn: Date;
          priceMoney: number | null;
          paidAtDeliveryMoney: number | null;
        }
      | { id: string; voided: true };
    payment?: { id: string; paidOn: string; amountMoney: number };
  }
) => {
  const invoice = await tx.query.supplierInvoice.findFirst({
    where: { id, farmId },
    with: {
      deliveries: true,
      medicines: true,
      payments: true,
      heldUses: true,
    },
  });
  if (!invoice) {
    throw new ORPCError("NOT_FOUND", { message: "No such supplier invoice" });
  }
  /** As it will stand: the load being put right in place of itself, and one being voided gone. */
  const asItWillStand = <Load extends { id: string }>(
    row: Load,
    put: (one: {
      receivedOn: Date;
      priceMoney: number | null;
      paidAtDeliveryMoney: number | null;
    }) => Partial<Load>
  ): Load[] => {
    const replacement =
      change?.delivery?.id === row.id ? change.delivery : undefined;
    if (!replacement) {
      return [row];
    }
    return "voided" in replacement ? [] : [{ ...row, ...put(replacement) }];
  };
  const deliveries = whatABillIsFor({
    ...invoice,
    deliveries: invoice.deliveries.flatMap((row) =>
      asItWillStand(row, (one) => one)
    ),
    medicines: invoice.medicines.flatMap((row) =>
      asItWillStand(row, ({ receivedOn, priceMoney, paidAtDeliveryMoney }) => ({
        purchasedOn: receivedOn,
        priceMoney: priceMoney ?? 0,
        paidAtDeliveryMoney,
      }))
    ),
  }).map((one) => ({ ...one, receivedOn: farmDayOf(one.receivedOn) }));
  const payments: { id: string; paidOn: string; amountMoney: number }[] = [
    ...invoice.payments.filter((row) => row.id !== change?.payment?.id),
    // What was taken off it of what he held is paid on it as money is.
    ...invoice.heldUses.map((row) => ({
      id: row.id,
      paidOn: row.usedOn,
      amountMoney: row.amountMoney,
    })),
  ];
  if (change?.payment) {
    payments.push(change.payment);
  }
  if (
    deliveries.some((row) => row.receivedOn < invoice.invoicedOn) ||
    payments.some((row) => row.paidOn < invoice.invoicedOn) ||
    !supplierPaymentsFit(deliveries, payments)
  ) {
    supplierRefused("supplier_payment_limit");
  }
  return invoice;
};

export const verifyDeliveryInvoice = async (
  tx: Tx,
  farmId: string,
  invoiceId: string | null
) => {
  if (invoiceId) {
    await assertInvoicePayments(tx, farmId, invoiceId);
  }
};

export const verifyCorrectedInvoice = async (
  tx: Tx,
  row: {
    id: string;
    farmId: string;
    supplierInvoiceId: string | null;
    receivedOn: Date;
    priceMoney: number | null;
    paidAtDeliveryMoney: number | null;
    counterpartyId: string | null;
  },
  paidWasChanged: boolean,
  owner: boolean
) => {
  if (!row.supplierInvoiceId) {
    if (paidWasChanged) {
      supplierRefused("supplier_invoice_required");
    }
    return;
  }
  if (paidWasChanged && !owner) {
    throw new ORPCError("FORBIDDEN", { data: { refusal: "owner_only" } });
  }
  const invoice = await assertInvoicePayments(
    tx,
    row.farmId,
    row.supplierInvoiceId,
    { delivery: row }
  );
  if (row.counterpartyId !== invoice.counterpartyId) {
    supplierRefused("supplier_invoice_supplier");
  }
};

/** And what every such read asks of what was paid on it. */
export const WHAT_WAS_PAID = {
  payments: { columns: { paidOn: true, amountMoney: true } },
  heldUses: { columns: { usedOn: true, amountMoney: true } },
} as const;

/** What every read of a bill's balance asks of it beside its payments. */
export const WHAT_IT_IS_FOR = {
  deliveries: {
    columns: { receivedOn: true, priceMoney: true, paidAtDeliveryMoney: true },
  },
  medicines: {
    columns: { purchasedOn: true, priceMoney: true, paidAtDeliveryMoney: true },
  },
} as const;

/**
 * Every Supplier Invoice the farm keeps, with its Supplier's name, its dates, the loads come against it and what was
 * paid on it — read once, for as many days' ends as a report asks (`billsOwingAt`; CONTEXT.md: **Owed to Suppliers**).
 * Only invoices with something still to pay at some time are worth reading, but a bill paid up today was owing at an
 * earlier month's end, so all are read: one farm's bills, a few a week.
 */
export const supplierBillsOf = async (db: Database | Tx, farmId: string) => {
  const invoices = await db.query.supplierInvoice.findMany({
    where: { farmId },
    columns: {
      invoicedOn: true,
      dueOn: true,
      statedMoney: true,
      categoryId: true,
    },
    with: {
      supplier: { columns: { name: true } },
      ...WHAT_IT_IS_FOR,
      ...WHAT_WAS_PAID,
    },
  });
  return invoices.map(({ supplier, ...bill }) => ({
    ...bill,
    deliveries: whatABillIsFor(bill),
    payments: whatWasPaid(bill),
    supplierName: supplier.name,
  }));
};

export const suppliersList = async (
  db: Database | Tx,
  farmId: string,
  now: Date
) => {
  const [profiles, feed, invoices, medicines, orders] = await Promise.all([
    db.query.supplierProfile.findMany({
      where: { farmId },
      with: { counterparty: true },
      orderBy: { createdAt: "asc", counterpartyId: "asc" },
    }),
    db.query.feedIn.findMany({
      where: { farmId, kind: "purchase" },
      columns: {
        counterpartyId: true,
        priceMoney: true,
        paidAtDeliveryMoney: true,
        receivedOn: true,
      },
    }),
    db.query.supplierInvoice.findMany({
      where: { farmId },
      with: {
        ...WHAT_IT_IS_FOR,
        ...WHAT_WAS_PAID,
      },
    }),
    db.query.medicinePurchase.findMany({
      where: { farmId },
      columns: {
        counterpartyId: true,
        priceMoney: true,
        paidAtDeliveryMoney: true,
        purchasedOn: true,
      },
    }),
    db.query.feedPurchaseOrder.findMany({
      where: { farmId, state: { in: ["requested", "approved", "ordered"] } },
      columns: { counterpartyId: true },
    }),
  ]);
  const today = farmDayOf(now);
  const deliveries = [
    ...feed,
    ...medicines.map(({ purchasedOn, ...one }) => ({
      ...one,
      receivedOn: purchasedOn,
    })),
  ];
  return profiles.map(({ counterparty: contacts, ...profile }) => {
    const theirs = deliveries.filter(
      (row) => row.counterpartyId === profile.counterpartyId
    );
    const paid = invoices
      .filter((row) => row.counterpartyId === profile.counterpartyId)
      .flatMap(whatWasPaid);
    const standing = invoices
      .filter((row) => row.counterpartyId === profile.counterpartyId)
      .flatMap((row) =>
        whatABillIsFor({ ...row, deliveries: [], medicines: [] })
      );
    const overdueMoney = invoices
      .filter(
        (row) =>
          row.counterpartyId === profile.counterpartyId && row.dueOn < today
      )
      .reduce(
        (sum, row) =>
          sum +
          supplierBalance(whatABillIsFor(row), whatWasPaid(row)).owingMoney,
        0
      );
    return {
      ...contacts,
      ...profile,
      // Every load of theirs, on a bill or paid at the gate, and what stood owing on their bills before the books.
      ...supplierBalance([...theirs, ...standing], paid),
      overdueMoney: Math.round(overdueMoney * 100) / 100,
      purchaseCount: theirs.length,
      activeOrders: orders.filter(
        (row) => row.counterpartyId === profile.counterpartyId
      ).length,
      lastPurchasedOn:
        theirs
          .map((row) => farmDayOf(row.receivedOn))
          .toSorted()
          .at(-1) ?? null,
    };
  });
};

/** Who keeps the farm's suppliers, on which farm, under which Role. */
type Keeping = Context & {
  farm: NonNullable<Context["farm"]>;
  actor: NonNullable<Context["actor"]>;
};

const supplierContacts = (input: {
  name: string;
  address?: string;
  phone?: string;
}) => ({
  name: input.name.normalize("NFC"),
  address: input.address || null,
  phone: input.phone || null,
});
const supplierTerms = (input: {
  contactPerson?: string;
  creditDays: number;
  note?: string;
}) => ({
  contactPerson: input.contactPerson || null,
  creditDays: input.creditDays,
  note: input.note || null,
});

/** A supplier as the Owner or the Manager names them: who they are, how to reach them, and the credit they give. */
export interface SupplierSaid {
  id: string;
  /** The version the change was made against; none for a new supplier. */
  version?: number;
  name: string;
  address?: string;
  phone?: string;
  contactPerson?: string;
  creditDays: number;
  note?: string;
  retired: boolean;
  reason?: string;
}

/** Adds a supplier or changes one, once however often the same new one arrives; retiring or restoring is the Owner's,
 *  and a supplier with orders still open is not retired. */
export const saveSupplier = async (context: Keeping, input: SupplierSaid) => {
  const now = context.clock.now();
  return await seenWhenDone(
    context.db.transaction(async (tx) => {
      await lockTheFarm(tx, context.farm.id);
      const existing = await tx.query.supplierProfile.findFirst({
        where: { farmId: context.farm.id, counterpartyId: input.id },
      });
      if (existing && input.version === undefined) {
        return { id: existing.counterpartyId };
      }
      if (existing && (input.version !== existing.version || !input.reason)) {
        supplierRefused("supplier_changed");
      }
      if (!existing && input.version !== undefined) {
        supplierRefused("supplier_missing");
      }
      if (
        Boolean(existing?.retiredAt) !== input.retired &&
        !context.roles.includes("owner")
      ) {
        throw new ORPCError("FORBIDDEN", {
          data: { refusal: "owner_only" },
        });
      }
      if (input.retired) {
        const pending = await tx.query.feedPurchaseOrder.findFirst({
          where: {
            farmId: context.farm.id,
            counterpartyId: input.id,
            state: { in: ["requested", "approved", "ordered"] },
          },
          columns: { id: true },
        });
        if (pending) {
          supplierRefused("supplier_open_orders");
        }
      }
      const known = await knownAs(tx, context.farm.id, input.name);
      if (known && known.id !== input.id) {
        supplierRefused("supplier_exists");
      }
      const { id } = input;
      const listed = await suppliersList(tx, context.farm.id, now);
      const before = existing ? listed.find((row) => row.id === id) : null;
      if (!existing) {
        await tx.insert(counterparty).values({
          id,
          farmId: context.farm.id,
          name: input.name.normalize("NFC"),
          createdAt: now,
        });
        await tx.insert(supplierProfile).values({
          counterpartyId: id,
          farmId: context.farm.id,
          createdAt: now,
        });
      }
      await tx
        .update(counterparty)
        .set(supplierContacts(input))
        .where(eq(counterparty.id, id));
      await tx
        .update(supplierProfile)
        .set({
          ...supplierTerms(input),
          retiredAt: input.retired ? now : null,
          version: existing ? existing.version + 1 : 1,
        })
        .where(eq(supplierProfile.counterpartyId, id));
      const afterList = await suppliersList(tx, context.farm.id, now);
      await audited(context).recordEvent(tx, {
        entity: "supplier",
        entityId: id,
        action: existing ? "update" : "create",
        reason: input.reason,
        before,
        after: afterList.find((row) => row.id === id),
      });
      return { id };
    })
  );
};

/** Money paid to a supplier against one invoice. */
export interface SupplierPaymentSaid {
  id: string;
  invoiceId: string;
  amountMoney: number;
  paidOn: string;
  paymentMethod: PaymentMethod;
  farmAccountId?: string;
  reference?: string;
  note?: string;
}

/** What a payment on a bill books under, and the Side it falls to: the bill's own Category, or feed. */
export const paidFor = (bill: {
  categoryId: string | null;
  side: "dairy" | "fattening" | null;
}) =>
  bill.categoryId === null
    ? ({ categoryKey: "feed_in" } as const)
    : ({
        category: { id: bill.categoryId, direction: "out" },
        side: bill.side,
      } as const);

/** Pays one invoice, once however often the same payment arrives: within what the invoice still owes, on a day it
 *  could have been paid, and booked as the money it is. */
export const paySupplier = async (
  context: Keeping & { roleUsed: NonNullable<Context["roleUsed"]> },
  input: SupplierPaymentSaid
) => {
  const now = context.clock.now();
  return await seenWhenDone(
    context.db.transaction(async (tx) => {
      await lockTheFarm(tx, context.farm.id);
      const existing = await tx.query.supplierPayment.findFirst({
        where: { id: input.id },
      });
      if (existing) {
        if (
          existing.farmId !== context.farm.id ||
          existing.invoiceId !== input.invoiceId ||
          existing.recordedBy !== context.actor.id
        ) {
          supplierRefused("supplier_changed");
        }
        return { id: existing.id };
      }
      if (!isAFarmDay(input.paidOn, { notAfter: farmDayOf(now) })) {
        supplierRefused("supplier_invoice_days");
      }
      const invoice = await assertInvoicePayments(
        tx,
        context.farm.id,
        input.invoiceId,
        {
          payment: {
            id: input.id,
            amountMoney: input.amountMoney,
            paidOn: input.paidOn,
          },
        }
      );
      await tx.insert(supplierPayment).values({
        ...input,
        farmId: context.farm.id,
        note: input.note || null,
        recordedBy: context.actor.id,
        recordedByRole: context.roleUsed,
        recordedAt: now,
      });
      await bookMoney(
        tx,
        bookingOf(
          context,
          context.roleUsed,
          now,
          accountSaid(["supplier_payment"], input)
        ),
        {
          source: "supplier_payment",
          sourceId: input.id,
          amountMoney: input.amountMoney,
          occurredAt: startOfFarmDay(input.paidOn),
          counterpartyId: invoice.counterpartyId,
          paymentMethod: input.paymentMethod,
          ...paidFor(invoice),
        }
      );
      await audited(context).recordEvent(tx, {
        entity: "supplier_payment",
        entityId: input.id,
        action: "create",
        after: await tx.query.supplierPayment.findFirst({
          where: { id: input.id },
        }),
      });
      return { id: input.id };
    })
  );
};
