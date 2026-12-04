CREATE TABLE "opening_receivable" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"counterparty_id" text NOT NULL,
	"kind" text NOT NULL,
	"amount_money" numeric(12,2) NOT NULL,
	"owed_on" text NOT NULL,
	"promised_by" text,
	"note" text,
	"recorded_by" text,
	"recorded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "opening_receivable_kind_known" CHECK ("kind" IN ('cattle', 'milk')),
	CONSTRAINT "opening_receivable_amount_check" CHECK ("amount_money" > 0),
	CONSTRAINT "opening_receivable_amount_money_not_negative" CHECK ("amount_money" >= 0),
	CONSTRAINT "opening_receivable_days" CHECK ("owed_on" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND ("promised_by" IS NULL OR "promised_by" >= "owed_on"))
);
--> statement-breakpoint
ALTER TABLE "treatment" ADD COLUMN "before_her_record" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "supplier_invoice" ADD COLUMN "opening_money" numeric(12,2);--> statement-breakpoint
CREATE INDEX "opening_receivable_buyer_idx" ON "opening_receivable" ("farm_id","counterparty_id");--> statement-breakpoint
ALTER TABLE "opening_receivable" ADD CONSTRAINT "opening_receivable_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "opening_receivable" ADD CONSTRAINT "opening_receivable_counterparty_id_counterparty_id_fkey" FOREIGN KEY ("counterparty_id") REFERENCES "counterparty"("id");--> statement-breakpoint
ALTER TABLE "opening_receivable" ADD CONSTRAINT "opening_receivable_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "supplier_invoice" ADD CONSTRAINT "supplier_invoice_opening_money_not_negative" CHECK ("opening_money" >= 0);--> statement-breakpoint
ALTER TABLE "receivable_write_off" DROP CONSTRAINT "receivable_write_off_source_known";--> statement-breakpoint
ALTER TABLE "receivable_write_off" ADD CONSTRAINT "receivable_write_off_source_known" CHECK ("source" IN ('sale', 'dispatch', 'opening'));--> statement-breakpoint
ALTER TABLE "closed_month_change" DROP CONSTRAINT "closed_month_change_source_known";--> statement-breakpoint
ALTER TABLE "closed_month_change" ADD CONSTRAINT "closed_month_change_source_known" CHECK ("source" IN ('dispatch', 'intake', 'buying_trip', 'selling_trip', 'sale', 'sale_broker', 'wage_draw', 'feed_in', 'medicine_purchase', 'vet_fee', 'internal_sale_in', 'internal_sale_out', 'reimbursement', 'settlement_adjustment', 'farm_share', 'farm_loss', 'venture_made_good', 'venture_capital_out', 'venture_capital_back', 'venture_capital_return', 'venture_prepaid', 'venture_prepaid_used', 'venture_prepaid_back', 'receivable_payment', 'supplier_payment', 'by_hand', 'handover', 'receivable_write_off', 'cash_count', 'bank_check', 'buyer_statement', 'opening_balance'));
