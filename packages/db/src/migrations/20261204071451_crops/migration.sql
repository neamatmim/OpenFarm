CREATE TABLE "crop" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"name" text NOT NULL,
	"field" text,
	"land_decimals" numeric(10,1),
	"started_on" text NOT NULL,
	"ended_on" text,
	"note" text,
	"created_by" text,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "crop_land_decimals_not_negative" CHECK ("land_decimals" >= 0),
	CONSTRAINT "crop_days" CHECK ("started_on" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and ("ended_on" is null or "ended_on" >= "started_on"))
);
--> statement-breakpoint
CREATE TABLE "crop_line" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"crop_id" text NOT NULL,
	"money_event_id" text,
	"supplier_invoice_id" text,
	"receivable_id" text,
	"feed_in_id" text,
	"store_sale_id" text,
	"product_movement_id" text,
	"recorded_by" text,
	"recorded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "crop_line_of_one_record" CHECK (num_nonnulls("money_event_id", "supplier_invoice_id", "receivable_id", "feed_in_id", "store_sale_id", "product_movement_id") = 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "crop_name_uidx" ON "crop" ("farm_id","name");--> statement-breakpoint
CREATE INDEX "crop_line_crop_idx" ON "crop_line" ("farm_id","crop_id");--> statement-breakpoint
CREATE UNIQUE INDEX "crop_line_money_uidx" ON "crop_line" ("money_event_id");--> statement-breakpoint
CREATE UNIQUE INDEX "crop_line_bill_uidx" ON "crop_line" ("supplier_invoice_id");--> statement-breakpoint
CREATE UNIQUE INDEX "crop_line_receivable_uidx" ON "crop_line" ("receivable_id");--> statement-breakpoint
CREATE UNIQUE INDEX "crop_line_feed_in_uidx" ON "crop_line" ("feed_in_id");--> statement-breakpoint
CREATE UNIQUE INDEX "crop_line_store_sale_uidx" ON "crop_line" ("store_sale_id");--> statement-breakpoint
CREATE UNIQUE INDEX "crop_line_movement_uidx" ON "crop_line" ("product_movement_id");--> statement-breakpoint
ALTER TABLE "crop" ADD CONSTRAINT "crop_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "crop" ADD CONSTRAINT "crop_created_by_user_id_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "crop_line" ADD CONSTRAINT "crop_line_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "crop_line" ADD CONSTRAINT "crop_line_crop_id_crop_id_fkey" FOREIGN KEY ("crop_id") REFERENCES "crop"("id");--> statement-breakpoint
ALTER TABLE "crop_line" ADD CONSTRAINT "crop_line_money_event_id_money_event_id_fkey" FOREIGN KEY ("money_event_id") REFERENCES "money_event"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "crop_line" ADD CONSTRAINT "crop_line_supplier_invoice_id_supplier_invoice_id_fkey" FOREIGN KEY ("supplier_invoice_id") REFERENCES "supplier_invoice"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "crop_line" ADD CONSTRAINT "crop_line_receivable_id_stated_receivable_id_fkey" FOREIGN KEY ("receivable_id") REFERENCES "stated_receivable"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "crop_line" ADD CONSTRAINT "crop_line_feed_in_id_feed_in_id_fkey" FOREIGN KEY ("feed_in_id") REFERENCES "feed_in"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "crop_line" ADD CONSTRAINT "crop_line_store_sale_id_store_sale_id_fkey" FOREIGN KEY ("store_sale_id") REFERENCES "store_sale"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "crop_line" ADD CONSTRAINT "crop_line_product_movement_id_farm_product_movement_id_fkey" FOREIGN KEY ("product_movement_id") REFERENCES "farm_product_movement"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "crop_line" ADD CONSTRAINT "crop_line_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "money_category" DROP CONSTRAINT "money_category_key_known";--> statement-breakpoint
ALTER TABLE "money_category" ADD CONSTRAINT "money_category_key_known" CHECK ("key" IN ('dispatch', 'intake', 'buying_trip', 'selling_trip', 'sale', 'sale_broker', 'wage_draw', 'feed_in', 'medicine_purchase', 'vet_fee', 'internal_sale_in', 'internal_sale_out', 'reimbursement', 'settlement_adjustment', 'farm_share', 'farm_loss', 'venture_made_good', 'venture_capital_out', 'venture_capital_back', 'venture_capital_return', 'venture_prepaid', 'venture_prepaid_used', 'venture_prepaid_back', 'wages', 'rent', 'utilities', 'repairs', 'hygiene', 'equipment', 'transport', 'manure_sales', 'bank_charges', 'owner_money_in', 'owner_drawings', 'loan_received', 'loan_repaid', 'machine_bought', 'loan_interest', 'supplier_refund', 'feed_sale', 'product_sale', 'crop_inputs', 'crop_work', 'land_lease'));
