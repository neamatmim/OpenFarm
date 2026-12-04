CREATE TABLE "supplier_held" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"counterparty_id" text NOT NULL,
	"kind" text NOT NULL,
	"category_id" text,
	"amount_money" numeric(12,2) NOT NULL,
	"held_on" text NOT NULL,
	"feed_in_id" text,
	"medicine_purchase_id" text,
	"feed_quantity" numeric(12,1),
	"doses" integer,
	"note" text,
	"recorded_by" text,
	"recorded_by_role" text NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "supplier_held_kind_known" CHECK ("kind" IN ('advance', 'returned', 'allowance')),
	CONSTRAINT "supplier_held_recorded_by_role_known" CHECK ("recorded_by_role" IN ('owner', 'manager', 'staff', 'vet')),
	CONSTRAINT "supplier_held_amount_money_not_negative" CHECK ("amount_money" >= 0),
	CONSTRAINT "supplier_held_feed_quantity_not_negative" CHECK ("feed_quantity" >= 0),
	CONSTRAINT "supplier_held_doses_not_negative" CHECK ("doses" >= 0),
	CONSTRAINT "supplier_held_day" CHECK ("held_on" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
	CONSTRAINT "supplier_held_goods" CHECK (("kind" = 'returned' AND (("feed_in_id" IS NOT NULL AND "feed_quantity" > 0 AND "medicine_purchase_id" IS NULL AND "doses" IS NULL) OR ("medicine_purchase_id" IS NOT NULL AND "doses" > 0 AND "feed_in_id" IS NULL AND "feed_quantity" IS NULL))) OR ("kind" <> 'returned' AND "feed_in_id" IS NULL AND "medicine_purchase_id" IS NULL AND "feed_quantity" IS NULL AND "doses" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "supplier_held_use" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"counterparty_id" text NOT NULL,
	"category_id" text,
	"invoice_id" text,
	"amount_money" numeric(12,2) NOT NULL,
	"used_on" text NOT NULL,
	"recorded_by" text,
	"recorded_by_role" text NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "supplier_held_use_recorded_by_role_known" CHECK ("recorded_by_role" IN ('owner', 'manager', 'staff', 'vet')),
	CONSTRAINT "supplier_held_use_amount_money_not_negative" CHECK ("amount_money" >= 0),
	CONSTRAINT "supplier_held_use_day" CHECK ("used_on" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
);
--> statement-breakpoint
CREATE INDEX "supplier_held_supplier_idx" ON "supplier_held" ("farm_id","counterparty_id");--> statement-breakpoint
CREATE INDEX "supplier_held_feed_in_idx" ON "supplier_held" ("feed_in_id");--> statement-breakpoint
CREATE INDEX "supplier_held_medicine_idx" ON "supplier_held" ("medicine_purchase_id");--> statement-breakpoint
CREATE INDEX "supplier_held_use_supplier_idx" ON "supplier_held_use" ("farm_id","counterparty_id");--> statement-breakpoint
CREATE INDEX "supplier_held_use_invoice_idx" ON "supplier_held_use" ("invoice_id");--> statement-breakpoint
ALTER TABLE "supplier_held" ADD CONSTRAINT "supplier_held_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "supplier_held" ADD CONSTRAINT "supplier_held_counterparty_id_counterparty_id_fkey" FOREIGN KEY ("counterparty_id") REFERENCES "counterparty"("id");--> statement-breakpoint
ALTER TABLE "supplier_held" ADD CONSTRAINT "supplier_held_category_id_money_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "money_category"("id");--> statement-breakpoint
ALTER TABLE "supplier_held" ADD CONSTRAINT "supplier_held_feed_in_id_feed_in_id_fkey" FOREIGN KEY ("feed_in_id") REFERENCES "feed_in"("id");--> statement-breakpoint
ALTER TABLE "supplier_held" ADD CONSTRAINT "supplier_held_medicine_purchase_id_medicine_purchase_id_fkey" FOREIGN KEY ("medicine_purchase_id") REFERENCES "medicine_purchase"("id");--> statement-breakpoint
ALTER TABLE "supplier_held" ADD CONSTRAINT "supplier_held_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "supplier_held_use" ADD CONSTRAINT "supplier_held_use_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "supplier_held_use" ADD CONSTRAINT "supplier_held_use_counterparty_id_counterparty_id_fkey" FOREIGN KEY ("counterparty_id") REFERENCES "counterparty"("id");--> statement-breakpoint
ALTER TABLE "supplier_held_use" ADD CONSTRAINT "supplier_held_use_category_id_money_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "money_category"("id");--> statement-breakpoint
ALTER TABLE "supplier_held_use" ADD CONSTRAINT "supplier_held_use_invoice_id_supplier_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "supplier_invoice"("id");--> statement-breakpoint
ALTER TABLE "supplier_held_use" ADD CONSTRAINT "supplier_held_use_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "money_event" DROP CONSTRAINT "money_event_source_known";--> statement-breakpoint
ALTER TABLE "money_event" ADD CONSTRAINT "money_event_source_known" CHECK ("source" IN ('dispatch', 'intake', 'buying_trip', 'selling_trip', 'sale', 'sale_broker', 'wage_draw', 'feed_in', 'medicine_purchase', 'vet_fee', 'internal_sale_in', 'internal_sale_out', 'reimbursement', 'settlement_adjustment', 'farm_share', 'farm_loss', 'venture_made_good', 'venture_capital_out', 'venture_capital_back', 'venture_capital_return', 'venture_prepaid', 'venture_prepaid_used', 'venture_prepaid_back', 'receivable_payment', 'supplier_payment', 'by_hand', 'supplier_refund', 'supplier_advance'));--> statement-breakpoint
ALTER TABLE "money_category" DROP CONSTRAINT "money_category_key_known";--> statement-breakpoint
ALTER TABLE "money_category" ADD CONSTRAINT "money_category_key_known" CHECK ("key" IN ('dispatch', 'intake', 'buying_trip', 'selling_trip', 'sale', 'sale_broker', 'wage_draw', 'feed_in', 'medicine_purchase', 'vet_fee', 'internal_sale_in', 'internal_sale_out', 'reimbursement', 'settlement_adjustment', 'farm_share', 'farm_loss', 'venture_made_good', 'venture_capital_out', 'venture_capital_back', 'venture_capital_return', 'venture_prepaid', 'venture_prepaid_used', 'venture_prepaid_back', 'wages', 'rent', 'utilities', 'repairs', 'hygiene', 'equipment', 'transport', 'manure_sales', 'bank_charges', 'owner_money_in', 'owner_drawings', 'loan_received', 'loan_repaid', 'machine_bought', 'loan_interest', 'supplier_refund'));--> statement-breakpoint
ALTER TABLE "closed_month_change" DROP CONSTRAINT "closed_month_change_source_known";--> statement-breakpoint
ALTER TABLE "closed_month_change" ADD CONSTRAINT "closed_month_change_source_known" CHECK ("source" IN ('dispatch', 'intake', 'buying_trip', 'selling_trip', 'sale', 'sale_broker', 'wage_draw', 'feed_in', 'medicine_purchase', 'vet_fee', 'internal_sale_in', 'internal_sale_out', 'reimbursement', 'settlement_adjustment', 'farm_share', 'farm_loss', 'venture_made_good', 'venture_capital_out', 'venture_capital_back', 'venture_capital_return', 'venture_prepaid', 'venture_prepaid_used', 'venture_prepaid_back', 'receivable_payment', 'supplier_payment', 'by_hand', 'handover', 'receivable_write_off', 'cash_count', 'bank_check', 'buyer_statement', 'opening_balance', 'supplier_invoice', 'supplier_refund', 'supplier_advance', 'supplier_held'));
