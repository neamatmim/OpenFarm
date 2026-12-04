ALTER TABLE "supplier_invoice" RENAME COLUMN "opening_money" TO "stated_money";--> statement-breakpoint
ALTER TABLE "supplier_invoice" RENAME CONSTRAINT "supplier_invoice_opening_money_not_negative" TO "supplier_invoice_stated_money_not_negative";--> statement-breakpoint
ALTER TABLE "medicine_purchase" ADD COLUMN "supplier_invoice_id" text;--> statement-breakpoint
ALTER TABLE "medicine_purchase" ADD COLUMN "paid_at_delivery_money" numeric(12,2);--> statement-breakpoint
ALTER TABLE "supplier_invoice" ADD COLUMN "category_id" text;--> statement-breakpoint
ALTER TABLE "supplier_invoice" ADD COLUMN "side" text;--> statement-breakpoint
CREATE INDEX "medicine_purchase_invoice_idx" ON "medicine_purchase" ("farm_id","supplier_invoice_id");--> statement-breakpoint
ALTER TABLE "medicine_purchase" ADD CONSTRAINT "medicine_purchase_supplier_invoice_id_supplier_invoice_id_fkey" FOREIGN KEY ("supplier_invoice_id") REFERENCES "supplier_invoice"("id");--> statement-breakpoint
ALTER TABLE "supplier_invoice" ADD CONSTRAINT "supplier_invoice_category_id_money_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "money_category"("id");--> statement-breakpoint
ALTER TABLE "medicine_purchase" ADD CONSTRAINT "medicine_purchase_paid_at_delivery_money_not_negative" CHECK ("paid_at_delivery_money" >= 0);--> statement-breakpoint
ALTER TABLE "medicine_purchase" ADD CONSTRAINT "medicine_purchase_payment_check" CHECK (("supplier_invoice_id" IS NULL AND "paid_at_delivery_money" IS NULL) OR ("supplier_invoice_id" IS NOT NULL AND "paid_at_delivery_money" IS NOT NULL AND "paid_at_delivery_money" <= "price_money"));--> statement-breakpoint
ALTER TABLE "supplier_invoice" ADD CONSTRAINT "supplier_invoice_side_known" CHECK ("side" IN ('dairy', 'fattening'));--> statement-breakpoint
ALTER TABLE "supplier_invoice" DROP CONSTRAINT "supplier_invoice_stated_money_not_negative", ADD CONSTRAINT "supplier_invoice_stated_money_not_negative" CHECK ("stated_money" >= 0);--> statement-breakpoint
ALTER TABLE "closed_month_change" DROP CONSTRAINT "closed_month_change_source_known";--> statement-breakpoint
ALTER TABLE "closed_month_change" ADD CONSTRAINT "closed_month_change_source_known" CHECK ("source" IN ('dispatch', 'intake', 'buying_trip', 'selling_trip', 'sale', 'sale_broker', 'wage_draw', 'feed_in', 'medicine_purchase', 'vet_fee', 'internal_sale_in', 'internal_sale_out', 'reimbursement', 'settlement_adjustment', 'farm_share', 'farm_loss', 'venture_made_good', 'venture_capital_out', 'venture_capital_back', 'venture_capital_return', 'venture_prepaid', 'venture_prepaid_used', 'venture_prepaid_back', 'receivable_payment', 'supplier_payment', 'by_hand', 'handover', 'receivable_write_off', 'cash_count', 'bank_check', 'buyer_statement', 'opening_balance', 'supplier_invoice'));
