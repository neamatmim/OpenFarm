CREATE TABLE "attendance" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"wage_earner_id" text NOT NULL,
	"day" text NOT NULL,
	"mark" text NOT NULL,
	"day_money" numeric(12,2),
	"note" text,
	"recorded_by" text,
	"recorded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "attendance_mark_known" CHECK ("mark" IN ('present', 'half', 'off', 'absent')),
	CONSTRAINT "attendance_day_money_not_negative" CHECK ("day_money" >= 0),
	CONSTRAINT "attendance_day_shape" CHECK ("day" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
);
--> statement-breakpoint
CREATE TABLE "wage_earner" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"counterparty_id" text NOT NULL,
	"work" text,
	"side" text,
	"paid_by" text NOT NULL,
	"rate_money" numeric(12,2) NOT NULL,
	"paid_days_off" integer,
	"started_on" text NOT NULL,
	"left_on" text,
	"recorded_by" text,
	"recorded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "wage_earner_side_known" CHECK ("side" IN ('dairy', 'fattening')),
	CONSTRAINT "wage_earner_paid_by_known" CHECK ("paid_by" IN ('month', 'day')),
	CONSTRAINT "wage_earner_rate_money_not_negative" CHECK ("rate_money" >= 0),
	CONSTRAINT "wage_earner_paid_days_off" CHECK ("paid_days_off" between 0 and 31 and ("paid_days_off" is null or "paid_by" = 'month')),
	CONSTRAINT "wage_earner_days" CHECK ("started_on" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and ("left_on" is null or "left_on" >= "started_on"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_day_uidx" ON "attendance" ("wage_earner_id","day");--> statement-breakpoint
CREATE INDEX "attendance_farm_day_idx" ON "attendance" ("farm_id","day");--> statement-breakpoint
CREATE UNIQUE INDEX "wage_earner_person_uidx" ON "wage_earner" ("farm_id","counterparty_id");--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_wage_earner_id_wage_earner_id_fkey" FOREIGN KEY ("wage_earner_id") REFERENCES "wage_earner"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "wage_earner" ADD CONSTRAINT "wage_earner_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "wage_earner" ADD CONSTRAINT "wage_earner_counterparty_id_counterparty_id_fkey" FOREIGN KEY ("counterparty_id") REFERENCES "counterparty"("id");--> statement-breakpoint
ALTER TABLE "wage_earner" ADD CONSTRAINT "wage_earner_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by") REFERENCES "user"("id");