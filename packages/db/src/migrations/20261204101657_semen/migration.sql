CREATE TABLE "semen" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"code" text NOT NULL,
	"code_key" text NOT NULL,
	"about" text,
	"keep_at_least" integer,
	"retired_at" timestamp with time zone,
	"created_by" text,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "semen_keep_at_least" CHECK ("keep_at_least" >= 0)
);
--> statement-breakpoint
CREATE TABLE "straw_movement" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"semen_id" text NOT NULL,
	"kind" text NOT NULL,
	"straws" integer NOT NULL,
	"moved_on" text NOT NULL,
	"price_money" numeric(12,2),
	"money_event_id" text,
	"note" text,
	"recorded_by" text,
	"recorded_by_role" text NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "straw_movement_kind_known" CHECK ("kind" IN ('bought', 'lost', 'counted')),
	CONSTRAINT "straw_movement_recorded_by_role_known" CHECK ("recorded_by_role" IN ('owner', 'manager', 'staff', 'vet')),
	CONSTRAINT "straw_movement_straws" CHECK ("straws" >= 0),
	CONSTRAINT "straw_movement_price_money_not_negative" CHECK ("price_money" >= 0),
	CONSTRAINT "straw_movement_day" CHECK ("moved_on" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
);
--> statement-breakpoint
CREATE UNIQUE INDEX "semen_code_uidx" ON "semen" ("farm_id","code_key");--> statement-breakpoint
CREATE INDEX "straw_movement_semen_idx" ON "straw_movement" ("farm_id","semen_id");--> statement-breakpoint
ALTER TABLE "semen" ADD CONSTRAINT "semen_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "semen" ADD CONSTRAINT "semen_created_by_user_id_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "straw_movement" ADD CONSTRAINT "straw_movement_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "straw_movement" ADD CONSTRAINT "straw_movement_semen_id_semen_id_fkey" FOREIGN KEY ("semen_id") REFERENCES "semen"("id");--> statement-breakpoint
ALTER TABLE "straw_movement" ADD CONSTRAINT "straw_movement_money_event_id_money_event_id_fkey" FOREIGN KEY ("money_event_id") REFERENCES "money_event"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "straw_movement" ADD CONSTRAINT "straw_movement_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "money_category" DROP CONSTRAINT "money_category_key_known";--> statement-breakpoint
ALTER TABLE "money_category" ADD CONSTRAINT "money_category_key_known" CHECK ("key" IN ('dispatch', 'intake', 'buying_trip', 'selling_trip', 'sale', 'sale_broker', 'wage_draw', 'feed_in', 'medicine_purchase', 'vet_fee', 'internal_sale_in', 'internal_sale_out', 'reimbursement', 'settlement_adjustment', 'farm_share', 'farm_loss', 'venture_made_good', 'venture_capital_out', 'venture_capital_back', 'venture_capital_return', 'venture_prepaid', 'venture_prepaid_used', 'venture_prepaid_back', 'wages', 'rent', 'utilities', 'repairs', 'hygiene', 'equipment', 'transport', 'manure_sales', 'bank_charges', 'owner_money_in', 'owner_drawings', 'loan_received', 'loan_repaid', 'machine_bought', 'loan_interest', 'supplier_refund', 'feed_sale', 'product_sale', 'crop_inputs', 'crop_work', 'land_lease', 'earnest_taken', 'earnest_used', 'earnest_returned', 'breeding_costs'));
