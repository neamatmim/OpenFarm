import { supplierInvoicePhoto } from "@OpenFarm/db/schema/supplier";
import { farmDayOf } from "@OpenFarm/domain";
import {
  supplierBalance,
  whatABillIsFor,
} from "@OpenFarm/domain/supplier-credit";
import { supplierPaymentPlan } from "@OpenFarm/domain/supplier-payment-plan";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { audited } from "../audit";
import { correct } from "../corrections/correction";
import {
  statedBillCorrection,
  statedBillCorrectionInput,
} from "../corrections/supplier-bill";
import {
  supplierPaymentCorrection,
  supplierPaymentCorrectionInput,
} from "../corrections/supplier-payment";
import { farmDay } from "../farm-clock";
import { lockTheFarm } from "../farm-lock";
import { protectedProcedure } from "../index";
import {
  amountInput,
  counterpartyInput,
  farmAccountIdInput,
  paymentMethodInput,
  receiptInput,
  referenceInput,
  sideInput,
} from "../money-inputs";
import { requirePersonalSession, requireRole } from "../roles";
import { saveKeyInput } from "../saved-once";
import { billCategories, writeBills } from "../supplier-bill-store";
import {
  supplierPaymentPaper,
  supplierStatementPaper,
} from "../supplier-papers";
import {
  WHAT_IT_IS_FOR,
  invoiceDetails,
  paySupplier,
  saveSupplier,
  suppliersList,
} from "../supplier-store";

const read = protectedProcedure.use(requireRole("owner", "manager"));
const write = read.use(requirePersonalSession());
const owner = protectedProcedure
  .use(requireRole("owner"))
  .use(requirePersonalSession());
/** The most bills one form takes. */
const BILLS_MOST = 60;
const reasonInput = z.string().trim().min(3).max(500);
const profileInput = {
  ...counterpartyInput.shape,
  contactPerson: z.string().trim().max(120).optional(),
  creditDays: z.number().int().min(0).max(365),
  note: z.string().trim().max(500).optional(),
};

const paymentOnInvoice = (
  invoice: Awaited<ReturnType<typeof invoiceDetails>>,
  id: string
) =>
  invoice.payments.find((payment) => payment.id === id) ??
  invoice.deliveries.find((delivery) => delivery.id === id)?.initialPayment ??
  null;

export const suppliersRouter = {
  paymentPlan: read.handler(async ({ context }) => {
    const today = farmDayOf(context.clock.now());
    const [rows, profiles] = await Promise.all([
      context.db.query.supplierInvoice.findMany({
        where: { farmId: context.farm.id },
        columns: {
          id: true,
          number: true,
          invoicedOn: true,
          dueOn: true,
          statedMoney: true,
        },
        with: {
          supplier: { columns: { id: true, name: true, phone: true } },
          category: { columns: { nameBn: true, nameEn: true } },
          ...WHAT_IT_IS_FOR,
          payments: { columns: { amountMoney: true } },
        },
      }),
      context.db.query.supplierProfile.findMany({
        where: { farmId: context.farm.id },
        columns: { counterpartyId: true, retiredAt: true },
      }),
    ]);
    const retired = new Set(
      profiles
        .filter((profile) => !!profile.retiredAt)
        .map((profile) => profile.counterpartyId)
    );
    return supplierPaymentPlan(
      rows.map(
        ({
          deliveries,
          medicines,
          payments,
          supplier,
          statedMoney,
          ...invoice
        }) => ({
          ...invoice,
          ...supplierBalance(
            whatABillIsFor({ ...invoice, statedMoney, deliveries, medicines }),
            payments
          ),
          supplier: { ...supplier, retired: retired.has(supplier.id) },
        })
      ),
      today
    );
  }),
  invoice: read
    .input(z.object({ id: z.string().min(1) }))
    .handler(({ context, input }) =>
      invoiceDetails(context.db, context.farm.id, input.id, context.clock.now())
    ),
  invoices: read
    .input(z.object({ supplierId: z.string().min(1) }))
    .handler(async ({ context, input }) => {
      const supplier = await context.db.query.supplierProfile.findFirst({
        where: { farmId: context.farm.id, counterpartyId: input.supplierId },
        columns: { counterpartyId: true },
      });
      if (!supplier) {
        throw new ORPCError("NOT_FOUND", { message: "No such supplier" });
      }
      const rows = await context.db.query.supplierInvoice.findMany({
        // A feed lorry's bill is one for feed: another bill of his, for a repair, is not offered to it.
        where: {
          farmId: context.farm.id,
          counterpartyId: input.supplierId,
          categoryId: { isNull: true },
        },
        columns: {
          id: true,
          number: true,
          invoicedOn: true,
          dueOn: true,
          statedMoney: true,
        },
        with: {
          ...WHAT_IT_IS_FOR,
          payments: { columns: { amountMoney: true } },
        },
        orderBy: { invoicedOn: "desc", id: "desc" },
      });
      return rows.map(
        ({ deliveries, medicines, payments, statedMoney, ...invoice }) => ({
          ...invoice,
          ...supplierBalance(
            whatABillIsFor({ ...invoice, statedMoney, deliveries, medicines }),
            payments
          ),
        })
      );
    }),
  paper: write
    .input(
      z.object({ supplierId: z.string(), paymentId: z.string().optional() })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const supplier = await context.db.query.counterparty.findFirst({
        where: { farmId: context.farm.id, id: input.supplierId },
      });
      if (!supplier) {
        throw new ORPCError("NOT_FOUND", { message: "No such supplier" });
      }
      const rows = await context.db.query.supplierInvoice.findMany({
        where: { farmId: context.farm.id, counterpartyId: supplier.id },
        columns: { id: true },
        orderBy: { invoicedOn: "asc", id: "asc" },
      });
      const invoices = await Promise.all(
        rows.map((row) =>
          invoiceDetails(context.db, context.farm.id, row.id, now)
        )
      );
      const invoice = input.paymentId
        ? invoices.find((one) => !!paymentOnInvoice(one, input.paymentId ?? ""))
        : undefined;
      const payment =
        invoice && input.paymentId
          ? paymentOnInvoice(invoice, input.paymentId)
          : null;
      if (input.paymentId && (!invoice || !payment)) {
        throw new ORPCError("NOT_FOUND", { message: "No such payment" });
      }
      const document =
        invoice && payment
          ? supplierPaymentPaper(context.farm, invoice, payment, now)
          : supplierStatementPaper(context.farm, supplier.name, invoices, now);
      await audited(context).write(
        {
          entity: input.paymentId ? "supplier_payment" : "supplier",
          entityId: input.paymentId ?? supplier.id,
          action: "export",
          after: { document },
        },
        () => Promise.resolve(null)
      );
      return { document };
    }),
  list: read.handler(({ context }) =>
    suppliersList(context.db, context.farm.id, context.clock.now())
  ),
  details: read
    .input(z.object({ id: z.string() }))
    .handler(async ({ context, input }) => {
      const listed = await suppliersList(
        context.db,
        context.farm.id,
        context.clock.now()
      );
      const supplier = listed.find((row) => row.id === input.id);
      if (!supplier) {
        throw new ORPCError("NOT_FOUND", { message: "No such supplier" });
      }
      const [invoices, purchases, medicines, orders] = await Promise.all([
        context.db.query.supplierInvoice.findMany({
          where: { farmId: context.farm.id, counterpartyId: input.id },
          columns: { id: true },
          orderBy: { invoicedOn: "desc", id: "desc" },
        }),
        context.db.query.feedIn.findMany({
          where: {
            farmId: context.farm.id,
            counterpartyId: input.id,
            kind: "purchase",
          },
          with: {
            feedItem: { columns: { nameBn: true, nameEn: true, unit: true } },
          },
          orderBy: { receivedOn: "desc", id: "desc" },
        }),
        context.db.query.medicinePurchase.findMany({
          where: { farmId: context.farm.id, counterpartyId: input.id },
          columns: {
            id: true,
            quantity: true,
            priceMoney: true,
            purchasedOn: true,
            supplierInvoiceId: true,
          },
          with: { product: { columns: { nameBn: true, nameEn: true } } },
          orderBy: { purchasedOn: "desc", id: "desc" },
        }),
        context.db.query.feedPurchaseOrder.findMany({
          where: { farmId: context.farm.id, counterpartyId: input.id },
          columns: {
            id: true,
            state: true,
            orderReference: true,
            neededOn: true,
            budgetMoney: true,
          },
          orderBy: { requestedAt: "desc" },
          limit: 100,
        }),
      ]);
      return {
        supplier,
        invoices: await Promise.all(
          invoices.map((row) =>
            invoiceDetails(
              context.db,
              context.farm.id,
              row.id,
              context.clock.now()
            )
          )
        ),
        purchases: purchases.map((row) => ({
          ...row,
          quantity: Number(row.quantity),
        })),
        medicines,
        orders,
      };
    }),
  save: write
    .input(
      z.object({
        id: z.string().uuid(),
        version: z.number().int().positive().optional(),
        ...profileInput,
        retired: z.boolean().default(false),
        reason: reasonInput.optional(),
      })
    )
    .handler(({ context, input }) => saveSupplier(context, input)),
  /**
   * Bills that stand by what they say, with no load of feed or medicine written here behind them: a repair done on
   * credit, the medicine shop's khata, what was owed before the farm used the app. Many in one form, all or none, each
   * for a Category what is paid on it will book under. The Owner's or the Manager's to write; the Owner pays it.
   */
  writeBills: write
    .input(
      z.object({
        key: saveKeyInput,
        rows: z
          .array(
            counterpartyInput.extend({
              amountMoney: amountInput.multipleOf(0.01),
              owedOn: farmDay,
              dueOn: farmDay.optional(),
              number: z.string().trim().min(1).max(120).optional(),
              /** Left out, feed. */
              categoryId: z.string().optional(),
              side: sideInput.optional(),
            })
          )
          .min(1)
          .max(BILLS_MOST),
      })
    )
    .handler(({ context, input }) =>
      writeBills(context, { key: input.key, rows: input.rows })
    ),
  /** What a bill may be for: the Categories a supplier may be owed under, feed and medicine first. */
  billCategories: read.handler(({ context }) =>
    billCategories(context.db, context.farm.id)
  ),
  correctBill: write
    .input(statedBillCorrectionInput)
    .handler(({ context, input }) =>
      correct(context, statedBillCorrection, input)
    ),
  pay: owner
    .input(
      z.object({
        id: z.string().uuid(),
        invoiceId: z.string(),
        amountMoney: z.number().positive().max(100_000_000).multipleOf(0.01),
        paidOn: farmDay,
        paymentMethod: paymentMethodInput,
        farmAccountId: farmAccountIdInput,
        reference: referenceInput,
        note: z.string().trim().max(500).optional(),
      })
    )
    .handler(({ context, input }) => paySupplier(context, input)),
  correctPayment: owner
    .input(supplierPaymentCorrectionInput)
    .handler(({ context, input }) =>
      correct(context, supplierPaymentCorrection, input)
    ),
  keepInvoicePhoto: write
    .input(
      z.object({
        invoiceId: z.string(),
        photo: receiptInput,
        reason: reasonInput,
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      await audited(context).write(
        {
          entity: "supplier_invoice",
          entityId: input.invoiceId,
          action: "update",
          reason: input.reason,
          before: (tx) =>
            invoiceDetails(tx, context.farm.id, input.invoiceId, now),
          after: (tx) =>
            invoiceDetails(tx, context.farm.id, input.invoiceId, now),
        },
        async (tx) => {
          await lockTheFarm(tx, context.farm.id);
          await invoiceDetails(tx, context.farm.id, input.invoiceId, now);
          await tx
            .insert(supplierInvoicePhoto)
            .values({
              invoiceId: input.invoiceId,
              farmId: context.farm.id,
              ...input.photo,
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: supplierInvoicePhoto.invoiceId,
              set: { ...input.photo, updatedAt: now },
            });
        }
      );
      return { invoiceId: input.invoiceId };
    }),
  invoicePhoto: read
    .input(z.object({ invoiceId: z.string() }))
    .handler(async ({ context, input }) => {
      const photo = await context.db.query.supplierInvoicePhoto.findFirst({
        where: { invoiceId: input.invoiceId, farmId: context.farm.id },
        columns: { contentType: true, data: true },
      });
      if (!photo) {
        throw new ORPCError("NOT_FOUND", { message: "No invoice copy kept" });
      }
      return photo;
    }),
};
