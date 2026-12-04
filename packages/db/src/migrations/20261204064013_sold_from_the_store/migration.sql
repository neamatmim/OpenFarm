CREATE TABLE "farm_product" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"name_bn" text NOT NULL,
	"name_en" text,
	"unit" text NOT NULL,
	"retired_at" timestamp with time zone,
	"created_by" text,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "farm_product_unit_known" CHECK ("unit" IN ('kg', 'sack', 'trolley'))
);
--> statement-breakpoint
CREATE TABLE "farm_product_movement" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"product_id" text NOT NULL,
	"kind" text NOT NULL,
	"quantity" numeric(12,1) NOT NULL,
	"moved_on" text NOT NULL,
	"note" text,
	"recorded_by" text,
	"recorded_by_role" text NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "farm_product_movement_kind_known" CHECK ("kind" IN ('made', 'used', 'counted')),
	CONSTRAINT "farm_product_movement_recorded_by_role_known" CHECK ("recorded_by_role" IN ('owner', 'manager', 'staff', 'vet')),
	CONSTRAINT "farm_product_movement_quantity_not_negative" CHECK ("quantity" >= 0),
	CONSTRAINT "farm_product_movement_day" CHECK ("moved_on" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
);
--> statement-breakpoint
CREATE TABLE "store_sale" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"feed_item_id" text,
	"product_id" text,
	"quantity" numeric(12,1) NOT NULL,
	"worth_money" numeric(12,2) NOT NULL,
	"counterparty_id" text NOT NULL,
	"sold_on" text NOT NULL,
	"receivable_id" text,
	"note" text,
	"recorded_by" text,
	"recorded_by_role" text NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "store_sale_recorded_by_role_known" CHECK ("recorded_by_role" IN ('owner', 'manager', 'staff', 'vet')),
	CONSTRAINT "store_sale_of_one_thing" CHECK (num_nonnulls("feed_item_id", "product_id") = 1),
	CONSTRAINT "store_sale_quantity_not_negative" CHECK ("quantity" >= 0),
	CONSTRAINT "store_sale_worth_money_not_negative" CHECK ("worth_money" >= 0),
	CONSTRAINT "store_sale_day" CHECK ("sold_on" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
);
--> statement-breakpoint
CREATE UNIQUE INDEX "farm_product_name_uidx" ON "farm_product" ("farm_id","name_bn");--> statement-breakpoint
CREATE INDEX "farm_product_movement_product_idx" ON "farm_product_movement" ("farm_id","product_id","moved_on");--> statement-breakpoint
CREATE INDEX "store_sale_sold_idx" ON "store_sale" ("farm_id","sold_on");--> statement-breakpoint
CREATE INDEX "store_sale_feed_idx" ON "store_sale" ("feed_item_id");--> statement-breakpoint
CREATE INDEX "store_sale_product_idx" ON "store_sale" ("product_id");--> statement-breakpoint
CREATE UNIQUE INDEX "store_sale_receivable_uidx" ON "store_sale" ("receivable_id");--> statement-breakpoint
ALTER TABLE "farm_product" ADD CONSTRAINT "farm_product_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "farm_product" ADD CONSTRAINT "farm_product_created_by_user_id_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "farm_product_movement" ADD CONSTRAINT "farm_product_movement_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "farm_product_movement" ADD CONSTRAINT "farm_product_movement_product_id_farm_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "farm_product"("id");--> statement-breakpoint
ALTER TABLE "farm_product_movement" ADD CONSTRAINT "farm_product_movement_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "store_sale" ADD CONSTRAINT "store_sale_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "store_sale" ADD CONSTRAINT "store_sale_feed_item_id_feed_item_id_fkey" FOREIGN KEY ("feed_item_id") REFERENCES "feed_item"("id");--> statement-breakpoint
ALTER TABLE "store_sale" ADD CONSTRAINT "store_sale_product_id_farm_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "farm_product"("id");--> statement-breakpoint
ALTER TABLE "store_sale" ADD CONSTRAINT "store_sale_counterparty_id_counterparty_id_fkey" FOREIGN KEY ("counterparty_id") REFERENCES "counterparty"("id");--> statement-breakpoint
ALTER TABLE "store_sale" ADD CONSTRAINT "store_sale_receivable_id_stated_receivable_id_fkey" FOREIGN KEY ("receivable_id") REFERENCES "stated_receivable"("id");--> statement-breakpoint
ALTER TABLE "store_sale" ADD CONSTRAINT "store_sale_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "money_event" DROP CONSTRAINT "money_event_source_known";--> statement-breakpoint
ALTER TABLE "money_event" ADD CONSTRAINT "money_event_source_known" CHECK ("source" IN ('dispatch', 'intake', 'buying_trip', 'selling_trip', 'sale', 'sale_broker', 'wage_draw', 'feed_in', 'medicine_purchase', 'vet_fee', 'internal_sale_in', 'internal_sale_out', 'reimbursement', 'settlement_adjustment', 'farm_share', 'farm_loss', 'venture_made_good', 'venture_capital_out', 'venture_capital_back', 'venture_capital_return', 'venture_prepaid', 'venture_prepaid_used', 'venture_prepaid_back', 'receivable_payment', 'supplier_payment', 'by_hand', 'supplier_refund', 'supplier_advance', 'feed_sale', 'product_sale'));--> statement-breakpoint
ALTER TABLE "money_category" DROP CONSTRAINT "money_category_key_known";--> statement-breakpoint
ALTER TABLE "money_category" ADD CONSTRAINT "money_category_key_known" CHECK ("key" IN ('dispatch', 'intake', 'buying_trip', 'selling_trip', 'sale', 'sale_broker', 'wage_draw', 'feed_in', 'medicine_purchase', 'vet_fee', 'internal_sale_in', 'internal_sale_out', 'reimbursement', 'settlement_adjustment', 'farm_share', 'farm_loss', 'venture_made_good', 'venture_capital_out', 'venture_capital_back', 'venture_capital_return', 'venture_prepaid', 'venture_prepaid_used', 'venture_prepaid_back', 'wages', 'rent', 'utilities', 'repairs', 'hygiene', 'equipment', 'transport', 'manure_sales', 'bank_charges', 'owner_money_in', 'owner_drawings', 'loan_received', 'loan_repaid', 'machine_bought', 'loan_interest', 'supplier_refund', 'feed_sale', 'product_sale'));--> statement-breakpoint
ALTER TABLE "closed_month_change" DROP CONSTRAINT "closed_month_change_source_known";--> statement-breakpoint
ALTER TABLE "closed_month_change" ADD CONSTRAINT "closed_month_change_source_known" CHECK ("source" IN ('dispatch', 'intake', 'buying_trip', 'selling_trip', 'sale', 'sale_broker', 'wage_draw', 'feed_in', 'medicine_purchase', 'vet_fee', 'internal_sale_in', 'internal_sale_out', 'reimbursement', 'settlement_adjustment', 'farm_share', 'farm_loss', 'venture_made_good', 'venture_capital_out', 'venture_capital_back', 'venture_capital_return', 'venture_prepaid', 'venture_prepaid_used', 'venture_prepaid_back', 'receivable_payment', 'supplier_payment', 'by_hand', 'handover', 'receivable_write_off', 'cash_count', 'bank_check', 'buyer_statement', 'stated_receivable', 'supplier_invoice', 'supplier_refund', 'supplier_advance', 'supplier_held', 'feed_sale', 'product_sale'));
