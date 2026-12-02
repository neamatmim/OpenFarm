CREATE TABLE "saved_once" (
	"key" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"saved_by" text NOT NULL,
	"entity" text NOT NULL,
	"record_id" text NOT NULL,
	"request_hash" text NOT NULL,
	"saved_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "saved_once" ADD CONSTRAINT "saved_once_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "saved_once" ADD CONSTRAINT "saved_once_saved_by_user_id_fkey" FOREIGN KEY ("saved_by") REFERENCES "user"("id");