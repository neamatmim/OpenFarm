ALTER TABLE "opening_receivable" RENAME TO "stated_receivable";--> statement-breakpoint
ALTER TABLE "stated_receivable" RENAME CONSTRAINT "opening_receivable_kind_known" TO "stated_receivable_kind_known";--> statement-breakpoint
ALTER TABLE "stated_receivable" RENAME CONSTRAINT "opening_receivable_amount_check" TO "stated_receivable_amount_check";--> statement-breakpoint
ALTER TABLE "stated_receivable" RENAME CONSTRAINT "opening_receivable_amount_money_not_negative" TO "stated_receivable_amount_money_not_negative";--> statement-breakpoint
ALTER TABLE "stated_receivable" RENAME CONSTRAINT "opening_receivable_days" TO "stated_receivable_days";--> statement-breakpoint
ALTER INDEX "opening_receivable_buyer_idx" RENAME TO "stated_receivable_buyer_idx";--> statement-breakpoint
ALTER TABLE "receivable_payment" ADD COLUMN "category_id" text;--> statement-breakpoint
ALTER TABLE "stated_receivable" ADD COLUMN "category_id" text;--> statement-breakpoint
ALTER TABLE "receivable_payment" ADD CONSTRAINT "receivable_payment_category_id_money_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "money_category"("id");--> statement-breakpoint
ALTER TABLE "stated_receivable" ADD CONSTRAINT "stated_receivable_category_id_money_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "money_category"("id");--> statement-breakpoint
ALTER TABLE "receivable_payment" ADD CONSTRAINT "receivable_payment_category" CHECK (("kind" = 'other') = ("category_id" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "stated_receivable" ADD CONSTRAINT "stated_receivable_category" CHECK (("kind" = 'other') = ("category_id" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "stated_receivable" DROP CONSTRAINT "stated_receivable_kind_known", ADD CONSTRAINT "stated_receivable_kind_known" CHECK ("kind" IN ('cattle', 'milk', 'other'));--> statement-breakpoint
ALTER TABLE "receivable_payment" DROP CONSTRAINT "receivable_payment_kind_known";--> statement-breakpoint
ALTER TABLE "receivable_payment" ADD CONSTRAINT "receivable_payment_kind_known" CHECK ("kind" IN ('cattle', 'milk', 'other'));--> statement-breakpoint
ALTER TABLE "receivable_write_off" DROP CONSTRAINT "receivable_write_off_source_known";--> statement-breakpoint
UPDATE "receivable_write_off" SET "source" = 'stated' WHERE "source" = 'opening';--> statement-breakpoint
ALTER TABLE "receivable_write_off" ADD CONSTRAINT "receivable_write_off_source_known" CHECK ("source" IN ('sale', 'dispatch', 'stated'));--> statement-breakpoint
ALTER TABLE "closed_month_change" DROP CONSTRAINT "closed_month_change_source_known";--> statement-breakpoint
UPDATE "closed_month_change" SET "source" = 'stated_receivable' WHERE "source" = 'opening_balance';--> statement-breakpoint
ALTER TABLE "closed_month_change" ADD CONSTRAINT "closed_month_change_source_known" CHECK ("source" IN ('dispatch', 'intake', 'buying_trip', 'selling_trip', 'sale', 'sale_broker', 'wage_draw', 'feed_in', 'medicine_purchase', 'vet_fee', 'internal_sale_in', 'internal_sale_out', 'reimbursement', 'settlement_adjustment', 'farm_share', 'farm_loss', 'venture_made_good', 'venture_capital_out', 'venture_capital_back', 'venture_capital_return', 'venture_prepaid', 'venture_prepaid_used', 'venture_prepaid_back', 'receivable_payment', 'supplier_payment', 'by_hand', 'handover', 'receivable_write_off', 'cash_count', 'bank_check', 'buyer_statement', 'stated_receivable', 'supplier_invoice', 'supplier_refund', 'supplier_advance', 'supplier_held'));
