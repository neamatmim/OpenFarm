CREATE TABLE "data_erasure" (
	"id" text PRIMARY KEY,
	"farm_id" text NOT NULL,
	"investor_id" text,
	"link_id" text,
	"asked_on" text NOT NULL,
	"asked_how" text NOT NULL,
	"scope" text NOT NULL,
	"kept_until" text,
	"erased_by" text NOT NULL,
	"erased_at" timestamp with time zone NOT NULL,
	"trail_erased" boolean DEFAULT false NOT NULL,
	CONSTRAINT "data_erasure_asked_how_known" CHECK ("asked_how" IN ('letter', 'message')),
	CONSTRAINT "data_erasure_scope_known" CHECK ("scope" IN ('whole', 'kept_by_law')),
	CONSTRAINT "data_erasure_of_one_person" CHECK (num_nonnulls("investor_id", "link_id") = 1),
	CONSTRAINT "data_erasure_days" CHECK ("asked_on" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and "kept_until" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
	CONSTRAINT "data_erasure_kept_until_a_day" CHECK (("scope" = 'kept_by_law') = ("kept_until" is not null))
);
--> statement-breakpoint
ALTER TABLE "investor" ADD COLUMN "erased_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "data_erasure_farm_idx" ON "data_erasure" ("farm_id","erased_at");--> statement-breakpoint
CREATE INDEX "data_erasure_investor_idx" ON "data_erasure" ("investor_id");--> statement-breakpoint
ALTER TABLE "data_erasure" ADD CONSTRAINT "data_erasure_farm_id_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farm"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "data_erasure" ADD CONSTRAINT "data_erasure_investor_id_investor_id_fkey" FOREIGN KEY ("investor_id") REFERENCES "investor"("id");--> statement-breakpoint
ALTER TABLE "data_erasure" ADD CONSTRAINT "data_erasure_link_id_application_link_id_fkey" FOREIGN KEY ("link_id") REFERENCES "application_link"("id");--> statement-breakpoint
ALTER TABLE "data_erasure" ADD CONSTRAINT "data_erasure_erased_by_user_id_fkey" FOREIGN KEY ("erased_by") REFERENCES "user"("id");--> statement-breakpoint

-- The trail is kept as it was written, but for one thing: what it says of somebody who asked the farm to erase them
-- (Personal Data Protection Act 2026 s.13; ADR 0050). Who did what and when stays; only what the event said of them goes.
-- Let through here only while "erase_from_the_trail" is at work, which is the one way in: the app's own login may not
-- change the trail at all.
CREATE FUNCTION "audit_event_kept"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE'
    AND coalesce(current_setting('openfarm.erasing', true), '') <> ''
    AND to_jsonb(NEW) - 'before' - 'after' - 'reason' = to_jsonb(OLD) - 'before' - 'after' - 'reason'
  THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'audit_event is kept as it was written: it is never changed or removed'
    USING ERRCODE = 'restrict_violation';
END
$$;--> statement-breakpoint

DROP TRIGGER "audit_event_kept" ON "audit_event";--> statement-breakpoint
CREATE TRIGGER "audit_event_kept" BEFORE UPDATE OR DELETE ON "audit_event"
  FOR EACH ROW EXECUTE FUNCTION "audit_event_kept"();--> statement-breakpoint

-- And the proof that they agreed to a paper nobody approved goes with them: it proves nothing, and says where they were.
CREATE OR REPLACE FUNCTION "signing_proof_kept"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND coalesce(current_setting('openfarm.erasing', true), '') <> '' THEN
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE'
    AND (OLD."withdrawn_at" IS NULL OR NEW."withdrawn_at" = OLD."withdrawn_at")
    AND to_jsonb(NEW) - 'confirmed_at' - 'confirmed_by_sms' - 'confirmed_by_email' - 'withdrawn_at'
      = to_jsonb(OLD) - 'confirmed_at' - 'confirmed_by_sms' - 'confirmed_by_email' - 'withdrawn_at'
  THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'signing_proof is kept as it was written: only its confirmation and its withdrawal are added'
    USING ERRCODE = 'restrict_violation';
END
$$;--> statement-breakpoint

-- Empties the trail of one person, for one Data Erasure, once. It finds what is theirs by itself, from whom the erasure
-- names, so nothing can be handed to it to be forgotten. Run as the database's owner whoever calls it, before the app
-- removes the records it finds them by.
CREATE FUNCTION "erase_from_the_trail"("erasure" text) RETURNS integer
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  asked "data_erasure"%ROWTYPE;
  everything boolean;
  links text[];
  applications text[];
  unapproved text[];
  theirs text[];
  emptied integer;
  shortened integer := 0;
BEGIN
  SELECT * INTO asked FROM "data_erasure" WHERE "id" = "erasure" AND NOT "trail_erased" FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'no Data Erasure is waiting for the trail under %', "erasure"
      USING ERRCODE = 'restrict_violation';
  END IF;
  everything := asked."scope" = 'whole';

  applications := ARRAY(
    SELECT "id" FROM "investor_application"
    WHERE "farm_id" = asked."farm_id"
      AND ("link_id" = asked."link_id" OR "investor_id" = asked."investor_id")
  );
  links := ARRAY(
    SELECT "link_id" FROM "investor_application" WHERE "id" = ANY (applications)
    UNION SELECT asked."link_id" WHERE asked."link_id" IS NOT NULL
  );
  -- A paper offered in the app and never approved bound nobody: it is not one the law keeps.
  unapproved := ARRAY(
    SELECT "id" FROM "agreement_offer" WHERE "investor_id" = asked."investor_id" AND "agreement_id" IS NULL
    UNION SELECT "id" FROM "nomination_offer" WHERE "investor_id" = asked."investor_id" AND "nomination_id" IS NULL
  );
  theirs := links || applications || unapproved || ARRAY(
    SELECT "id" FROM "request_to_join" WHERE "investor_id" = asked."investor_id"
  );
  IF everything AND asked."investor_id" IS NOT NULL THEN
    theirs := theirs || asked."investor_id";
  END IF;

  PERFORM set_config('openfarm.erasing', "erasure", true);

  UPDATE "audit_event" SET
    "before" = CASE WHEN "before" IS NULL THEN NULL ELSE '{"erased": true}'::jsonb END,
    "after" = CASE
      WHEN "after" IS NULL THEN NULL
      -- An Export still says which paper was made.
      ELSE jsonb_strip_nulls(jsonb_build_object(
        'erased', true, 'paper', "after" -> 'paper', 'registrationNumber', "after" -> 'registrationNumber'
      ))
    END,
    "reason" = NULL
  WHERE "farm_id" = asked."farm_id"
    AND (
      "entity_id" = ANY (theirs)
      OR ("entity" = 'investor_access' AND "entity_id" = asked."investor_id")
      OR (everything AND "after" ->> 'investorId' = asked."investor_id")
    );
  GET DIAGNOSTICS emptied = ROW_COUNT;

  IF NOT everything THEN
    -- Who they are is kept with their Agreements; the email they were written to at is on none of them.
    UPDATE "audit_event" SET
      "before" = "before" - 'email' - 'emailConfirmedAt',
      "after" = "after" - 'email' - 'emailConfirmedAt'
    WHERE "farm_id" = asked."farm_id"
      AND "entity" = 'investor'
      AND "entity_id" = asked."investor_id"
      AND ("before" ? 'email' OR "after" ? 'email');
    GET DIAGNOSTICS shortened = ROW_COUNT;
  END IF;

  DELETE FROM "signing_proof"
  WHERE "investor_id" = asked."investor_id" AND (everything OR "offer_id" = ANY (unapproved));

  PERFORM set_config('openfarm.erasing', '', true);
  UPDATE "data_erasure" SET "trail_erased" = true WHERE "id" = "erasure";
  RETURN emptied + shortened;
END
$$;--> statement-breakpoint

-- Nobody's by default: the app's own login is given it by name (scripts/app-login-grants.sql).
REVOKE ALL ON FUNCTION "erase_from_the_trail"(text) FROM PUBLIC;
