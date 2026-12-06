CREATE TABLE "farm_earlier_keep" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"for_month" text NOT NULL,
	"feed_money" numeric(12,2) NOT NULL,
	"medicine_money" numeric(12,2) NOT NULL,
	"recorded_by" text,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "farm_earlier_keep_month" CHECK ("for_month" ~ '^[0-9]{4}-[0-9]{2}$'),
	CONSTRAINT "farm_earlier_keep_feed_money_not_negative" CHECK ("feed_money" >= 0),
	CONSTRAINT "farm_earlier_keep_medicine_money_not_negative" CHECK ("medicine_money" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "farm_earlier_keep_month_uidx" ON "farm_earlier_keep" ("farm_id","for_month");--> statement-breakpoint
ALTER TABLE "farm_earlier_keep" ADD CONSTRAINT "farm_earlier_keep_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "farm_earlier_keep" ADD CONSTRAINT "farm_earlier_keep_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by") REFERENCES "user"("id");