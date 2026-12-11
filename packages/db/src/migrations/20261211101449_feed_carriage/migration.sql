CREATE TABLE "feed_carriage" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"amount_money" numeric(12,2) NOT NULL,
	"counterparty_id" text NOT NULL,
	"paid_on" timestamp with time zone NOT NULL,
	"note" text,
	"recorded_by" text,
	"recorded_by_role" text NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "feed_carriage_recorded_by_role_known" CHECK ("recorded_by_role" IN ('owner', 'manager', 'staff', 'vet')),
	CONSTRAINT "feed_carriage_amount_money_not_negative" CHECK ("amount_money" >= 0)
);
--> statement-breakpoint
CREATE TABLE "feed_carriage_lot" (
	"carriage_id" text,
	"feed_in_id" text,
	"share_money" numeric(12,2) NOT NULL,
	CONSTRAINT "feed_carriage_lot_pkey" PRIMARY KEY("carriage_id","feed_in_id"),
	CONSTRAINT "feed_carriage_lot_share_money_not_negative" CHECK ("share_money" >= 0)
);
--> statement-breakpoint
CREATE INDEX "feed_carriage_farm_idx" ON "feed_carriage" ("farm_id","paid_on");--> statement-breakpoint
CREATE INDEX "feed_carriage_lot_feed_in_idx" ON "feed_carriage_lot" ("feed_in_id");--> statement-breakpoint
ALTER TABLE "feed_carriage" ADD CONSTRAINT "feed_carriage_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "feed_carriage" ADD CONSTRAINT "feed_carriage_counterparty_id_counterparty_id_fkey" FOREIGN KEY ("counterparty_id") REFERENCES "counterparty"("id");--> statement-breakpoint
ALTER TABLE "feed_carriage" ADD CONSTRAINT "feed_carriage_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "feed_carriage_lot" ADD CONSTRAINT "feed_carriage_lot_carriage_id_feed_carriage_id_fkey" FOREIGN KEY ("carriage_id") REFERENCES "feed_carriage"("id");--> statement-breakpoint
ALTER TABLE "feed_carriage_lot" ADD CONSTRAINT "feed_carriage_lot_feed_in_id_feed_in_id_fkey" FOREIGN KEY ("feed_in_id") REFERENCES "feed_in"("id");--> statement-breakpoint
ALTER TABLE "money_event" DROP CONSTRAINT "money_event_source_known";--> statement-breakpoint
ALTER TABLE "money_event" ADD CONSTRAINT "money_event_source_known" CHECK ("source" IN ('dispatch', 'intake', 'buying_trip', 'selling_trip', 'sale', 'sale_broker', 'wage_draw', 'feed_in', 'medicine_purchase', 'vet_fee', 'internal_sale_in', 'internal_sale_out', 'reimbursement', 'settlement_adjustment', 'farm_share', 'farm_loss', 'venture_made_good', 'venture_capital_out', 'venture_capital_back', 'venture_capital_return', 'venture_prepaid', 'venture_prepaid_used', 'venture_prepaid_back', 'receivable_payment', 'supplier_payment', 'by_hand', 'supplier_refund', 'supplier_advance', 'feed_sale', 'product_sale', 'feed_carriage', 'earnest_taken', 'earnest_used', 'earnest_returned'));--> statement-breakpoint
ALTER TABLE "closed_month_change" DROP CONSTRAINT "closed_month_change_source_known";--> statement-breakpoint
ALTER TABLE "closed_month_change" ADD CONSTRAINT "closed_month_change_source_known" CHECK ("source" IN ('dispatch', 'intake', 'buying_trip', 'selling_trip', 'sale', 'sale_broker', 'wage_draw', 'feed_in', 'medicine_purchase', 'vet_fee', 'internal_sale_in', 'internal_sale_out', 'reimbursement', 'settlement_adjustment', 'farm_share', 'farm_loss', 'venture_made_good', 'venture_capital_out', 'venture_capital_back', 'venture_capital_return', 'venture_prepaid', 'venture_prepaid_used', 'venture_prepaid_back', 'receivable_payment', 'supplier_payment', 'by_hand', 'handover', 'receivable_write_off', 'cash_count', 'bank_check', 'buyer_statement', 'stated_receivable', 'supplier_invoice', 'supplier_refund', 'supplier_advance', 'supplier_held', 'feed_sale', 'product_sale', 'feed_carriage', 'earnest_taken', 'earnest_used', 'earnest_returned'));--> statement-breakpoint
ALTER TABLE "money_category" DROP CONSTRAINT "money_category_key_known";--> statement-breakpoint
ALTER TABLE "money_category" ADD CONSTRAINT "money_category_key_known" CHECK ("key" IN ('dispatch', 'intake', 'buying_trip', 'selling_trip', 'sale', 'sale_broker', 'wage_draw', 'feed_in', 'medicine_purchase', 'vet_fee', 'internal_sale_in', 'internal_sale_out', 'reimbursement', 'settlement_adjustment', 'farm_share', 'farm_loss', 'venture_made_good', 'venture_capital_out', 'venture_capital_back', 'venture_capital_return', 'venture_prepaid', 'venture_prepaid_used', 'venture_prepaid_back', 'wages', 'rent', 'utilities', 'repairs', 'hygiene', 'equipment', 'transport', 'manure_sales', 'bank_charges', 'owner_money_in', 'owner_drawings', 'loan_received', 'loan_repaid', 'machine_bought', 'loan_interest', 'supplier_refund', 'feed_sale', 'product_sale', 'feed_carriage', 'crop_inputs', 'crop_work', 'land_lease', 'earnest_taken', 'earnest_used', 'earnest_returned', 'breeding_costs'));
