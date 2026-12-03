ALTER TABLE "venture" ADD COLUMN "opened_on" text;--> statement-breakpoint
-- Every Venture written up before its opening day was asked was opened the farm day it was written up on.
UPDATE "venture" SET "opened_on" = to_char("created_at" AT TIME ZONE 'Asia/Dhaka', 'YYYY-MM-DD');--> statement-breakpoint
ALTER TABLE "venture" ALTER COLUMN "opened_on" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "venture" ADD CONSTRAINT "venture_opened_on_day" CHECK ("opened_on" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$');
