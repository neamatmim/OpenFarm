CREATE TABLE "counterparty_phone" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"counterparty_id" text NOT NULL,
	"phone" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "counterparty_phone_owner_idx" ON "counterparty_phone" ("counterparty_id");--> statement-breakpoint
ALTER TABLE "counterparty_phone" ADD CONSTRAINT "counterparty_phone_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "counterparty_phone" ADD CONSTRAINT "counterparty_phone_counterparty_id_counterparty_id_fkey" FOREIGN KEY ("counterparty_id") REFERENCES "counterparty"("id") ON DELETE CASCADE;