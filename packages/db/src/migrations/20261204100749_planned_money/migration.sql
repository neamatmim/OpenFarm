CREATE TABLE "planned_money" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"name" text NOT NULL,
	"direction" text NOT NULL,
	"amount_money" numeric(12,2) NOT NULL,
	"planned_on" text NOT NULL,
	"recorded_by" text,
	"recorded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "planned_money_direction_known" CHECK ("direction" IN ('in', 'out')),
	CONSTRAINT "planned_money_amount_money_not_negative" CHECK ("amount_money" >= 0),
	CONSTRAINT "planned_money_day" CHECK ("planned_on" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
);
--> statement-breakpoint
CREATE INDEX "planned_money_farm_idx" ON "planned_money" ("farm_id","planned_on");--> statement-breakpoint
ALTER TABLE "planned_money" ADD CONSTRAINT "planned_money_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "planned_money" ADD CONSTRAINT "planned_money_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by") REFERENCES "user"("id");