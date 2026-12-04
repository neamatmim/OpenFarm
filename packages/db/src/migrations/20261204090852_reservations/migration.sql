CREATE TABLE "earnest_money" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"reservation_id" text NOT NULL,
	"kind" text NOT NULL,
	"amount_money" numeric(12,2) NOT NULL,
	"moved_on" text NOT NULL,
	"sale_id" text,
	"note" text,
	"recorded_by" text,
	"recorded_by_role" text NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "earnest_money_kind_known" CHECK ("kind" IN ('taken', 'used', 'returned')),
	CONSTRAINT "earnest_money_recorded_by_role_known" CHECK ("recorded_by_role" IN ('owner', 'manager', 'staff', 'vet')),
	CONSTRAINT "earnest_money_amount_money_not_negative" CHECK ("amount_money" >= 0),
	CONSTRAINT "earnest_money_day" CHECK ("moved_on" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
	CONSTRAINT "earnest_money_used_names_its_sale" CHECK (("kind" = 'used') = ("sale_id" is not null))
);
--> statement-breakpoint
CREATE TABLE "reservation" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"counterparty_id" text NOT NULL,
	"reserved_on" text NOT NULL,
	"hand_over_on" text,
	"note" text,
	"recorded_by" text,
	"recorded_by_role" text NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "reservation_recorded_by_role_known" CHECK ("recorded_by_role" IN ('owner', 'manager', 'staff', 'vet')),
	CONSTRAINT "reservation_days" CHECK ("reserved_on" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and ("hand_over_on" is null or "hand_over_on" >= "reserved_on"))
);
--> statement-breakpoint
CREATE TABLE "reserved_animal" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"reservation_id" text NOT NULL,
	"animal_id" text NOT NULL,
	"price_money" numeric(12,2),
	"per_kg_money" numeric(12,2),
	"sale_id" text,
	"let_go_on" text,
	"let_go_why" text,
	CONSTRAINT "reserved_animal_one_way_priced" CHECK (num_nonnulls("price_money", "per_kg_money") = 1),
	CONSTRAINT "reserved_animal_price_money_not_negative" CHECK ("price_money" >= 0),
	CONSTRAINT "reserved_animal_per_kg_money_not_negative" CHECK ("per_kg_money" >= 0),
	CONSTRAINT "reserved_animal_one_end" CHECK (num_nonnulls("sale_id", "let_go_on") <= 1 and ("let_go_on" is null) = ("let_go_why" is null))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "earnest_money_sale_uidx" ON "earnest_money" ("sale_id");--> statement-breakpoint
CREATE INDEX "earnest_money_reservation_idx" ON "earnest_money" ("farm_id","reservation_id");--> statement-breakpoint
CREATE INDEX "reservation_buyer_idx" ON "reservation" ("farm_id","counterparty_id");--> statement-breakpoint
CREATE UNIQUE INDEX "reserved_animal_promised_once_uidx" ON "reserved_animal" ("animal_id") WHERE "sale_id" is null and "let_go_on" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "reserved_animal_sale_uidx" ON "reserved_animal" ("sale_id");--> statement-breakpoint
CREATE INDEX "reserved_animal_reservation_idx" ON "reserved_animal" ("farm_id","reservation_id");--> statement-breakpoint
ALTER TABLE "earnest_money" ADD CONSTRAINT "earnest_money_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "earnest_money" ADD CONSTRAINT "earnest_money_reservation_id_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "reservation"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "earnest_money" ADD CONSTRAINT "earnest_money_sale_id_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sale"("id");--> statement-breakpoint
ALTER TABLE "earnest_money" ADD CONSTRAINT "earnest_money_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_counterparty_id_counterparty_id_fkey" FOREIGN KEY ("counterparty_id") REFERENCES "counterparty"("id");--> statement-breakpoint
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "reserved_animal" ADD CONSTRAINT "reserved_animal_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "reserved_animal" ADD CONSTRAINT "reserved_animal_reservation_id_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "reservation"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "reserved_animal" ADD CONSTRAINT "reserved_animal_animal_id_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animal"("id");--> statement-breakpoint
ALTER TABLE "reserved_animal" ADD CONSTRAINT "reserved_animal_sale_id_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sale"("id");--> statement-breakpoint
ALTER TABLE "money_event" DROP CONSTRAINT "money_event_source_known";--> statement-breakpoint
ALTER TABLE "money_event" ADD CONSTRAINT "money_event_source_known" CHECK ("source" IN ('dispatch', 'intake', 'buying_trip', 'selling_trip', 'sale', 'sale_broker', 'wage_draw', 'feed_in', 'medicine_purchase', 'vet_fee', 'internal_sale_in', 'internal_sale_out', 'reimbursement', 'settlement_adjustment', 'farm_share', 'farm_loss', 'venture_made_good', 'venture_capital_out', 'venture_capital_back', 'venture_capital_return', 'venture_prepaid', 'venture_prepaid_used', 'venture_prepaid_back', 'receivable_payment', 'supplier_payment', 'by_hand', 'supplier_refund', 'supplier_advance', 'feed_sale', 'product_sale', 'earnest_taken', 'earnest_used', 'earnest_returned'));--> statement-breakpoint
ALTER TABLE "money_category" DROP CONSTRAINT "money_category_key_known";--> statement-breakpoint
ALTER TABLE "money_category" ADD CONSTRAINT "money_category_key_known" CHECK ("key" IN ('dispatch', 'intake', 'buying_trip', 'selling_trip', 'sale', 'sale_broker', 'wage_draw', 'feed_in', 'medicine_purchase', 'vet_fee', 'internal_sale_in', 'internal_sale_out', 'reimbursement', 'settlement_adjustment', 'farm_share', 'farm_loss', 'venture_made_good', 'venture_capital_out', 'venture_capital_back', 'venture_capital_return', 'venture_prepaid', 'venture_prepaid_used', 'venture_prepaid_back', 'wages', 'rent', 'utilities', 'repairs', 'hygiene', 'equipment', 'transport', 'manure_sales', 'bank_charges', 'owner_money_in', 'owner_drawings', 'loan_received', 'loan_repaid', 'machine_bought', 'loan_interest', 'supplier_refund', 'feed_sale', 'product_sale', 'crop_inputs', 'crop_work', 'land_lease', 'earnest_taken', 'earnest_used', 'earnest_returned'));--> statement-breakpoint
ALTER TABLE "closed_month_change" DROP CONSTRAINT "closed_month_change_source_known";--> statement-breakpoint
ALTER TABLE "closed_month_change" ADD CONSTRAINT "closed_month_change_source_known" CHECK ("source" IN ('dispatch', 'intake', 'buying_trip', 'selling_trip', 'sale', 'sale_broker', 'wage_draw', 'feed_in', 'medicine_purchase', 'vet_fee', 'internal_sale_in', 'internal_sale_out', 'reimbursement', 'settlement_adjustment', 'farm_share', 'farm_loss', 'venture_made_good', 'venture_capital_out', 'venture_capital_back', 'venture_capital_return', 'venture_prepaid', 'venture_prepaid_used', 'venture_prepaid_back', 'receivable_payment', 'supplier_payment', 'by_hand', 'handover', 'receivable_write_off', 'cash_count', 'bank_check', 'buyer_statement', 'stated_receivable', 'supplier_invoice', 'supplier_refund', 'supplier_advance', 'supplier_held', 'feed_sale', 'product_sale', 'earnest_taken', 'earnest_used', 'earnest_returned'));
