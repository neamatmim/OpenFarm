ALTER TABLE "investment_agreement" ADD COLUMN "rescinded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "investment_agreement" ADD COLUMN "rescinded_by" text;--> statement-breakpoint
ALTER TABLE "investment_agreement" ADD COLUMN "rescinded_reason" text;--> statement-breakpoint
ALTER TABLE "investment_agreement" ADD CONSTRAINT "investment_agreement_rescinded_by_user_id_fkey" FOREIGN KEY ("rescinded_by") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "investment_agreement" ADD CONSTRAINT "investment_agreement_rescinded_with_reason" CHECK (("rescinded_at" is null) = ("rescinded_reason" is null));