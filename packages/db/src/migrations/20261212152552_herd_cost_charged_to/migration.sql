ALTER TABLE "money_event" ADD COLUMN "charged_to" text;--> statement-breakpoint
ALTER TABLE "money_event" ADD COLUMN "charged_venture_id" text;--> statement-breakpoint
ALTER TABLE "money_event" ADD CONSTRAINT "money_event_charged_venture_id_venture_id_fkey" FOREIGN KEY ("charged_venture_id") REFERENCES "venture"("id");--> statement-breakpoint
ALTER TABLE "money_event" ADD CONSTRAINT "money_event_charged_to_known" CHECK ("charged_to" IN ('farm', 'venture'));--> statement-breakpoint
ALTER TABLE "money_event" ADD CONSTRAINT "money_event_charged_venture" CHECK ((coalesce("charged_to", '') = 'venture') = ("charged_venture_id" is not null));