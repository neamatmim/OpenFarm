-- The farm's proof that an Investor agreed to a paper in the app is its whole case (ADR 0022). The app never rewrites or
-- removes one; now the database refuses it too. Three things are written on a proof after it is made, and nothing else:
-- that the farm told them it was approved, which ways that went, and — once, and never taken back — that they withdrew.
CREATE FUNCTION "signing_proof_kept"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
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

CREATE TRIGGER "signing_proof_kept" BEFORE UPDATE OR DELETE ON "signing_proof"
  FOR EACH ROW EXECUTE FUNCTION "signing_proof_kept"();--> statement-breakpoint
CREATE TRIGGER "signing_proof_not_emptied" BEFORE TRUNCATE ON "signing_proof"
  FOR EACH STATEMENT EXECUTE FUNCTION "kept_as_written"();
