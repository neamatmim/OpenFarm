CREATE TABLE "venture_plan_price_band" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"plan_id" text NOT NULL,
	"from_kg" numeric(7,2) NOT NULL,
	"low_money_per_kg" numeric(12,2) NOT NULL,
	"high_money_per_kg" numeric(12,2) NOT NULL,
	CONSTRAINT "venture_plan_price_band_from_kg_not_negative" CHECK ("from_kg" >= 0),
	CONSTRAINT "venture_plan_price_band_low_money_per_kg_not_negative" CHECK ("low_money_per_kg" >= 0),
	CONSTRAINT "venture_plan_price_band_high_money_per_kg_not_negative" CHECK ("high_money_per_kg" >= 0),
	CONSTRAINT "venture_plan_price_band_low_not_above_high" CHECK ("low_money_per_kg" <= "high_money_per_kg")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "venture_plan_price_band_from_uidx" ON "venture_plan_price_band" ("plan_id","from_kg");--> statement-breakpoint
ALTER TABLE "venture_plan_price_band" ADD CONSTRAINT "venture_plan_price_band_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "venture_plan_price_band" ADD CONSTRAINT "venture_plan_price_band_plan_id_venture_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "venture_plan"("id");