-- A-08-04 (expand): row security, grants and guards of what follows an issued document
-- (20261224002504_a08_document_copies). Runs as shifa_owner, which is NOBYPASSRLS; the triggers run
-- as the caller, under its row security. That migration also widens the word checks of
-- clinical_command and stored_file (each scanned once).
-- * document_pdf (tenant, never deleted): the file is named once; document_pdf_guard lets nothing
--   replace it, and the row keeps its document.
-- * document_print (tenant): append-only.
-- * clinical_document: clinical_document_guard, replaced, also lets a cancelled document be marked
--   recovered, once.
-- Rollback: put the guard of 20261223222531 back, revoke the two column grants, drop the triggers,
-- functions and policies of the new tables; the tables and columns go with a contract migration.
CREATE OR REPLACE FUNCTION public.clinical_document_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  moves constant text[] := ARRAY['patient_id', 'from_patient_id', 'version'];
  cancels constant text[] := ARRAY['state', 'cancelled_at', 'cancelled_by', 'cancel_reason', 'cancel_note', 'version'];
  recovers constant text[] := ARRAY['recovered_at', 'recovered_by', 'version'];
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.version >= OLD.version THEN
    -- A move to another chart says where the document was first issued.
    IF (to_jsonb(NEW) - moves) = (to_jsonb(OLD) - moves)
       AND ((NEW.patient_id = OLD.patient_id
             AND NEW.from_patient_id IS NOT DISTINCT FROM OLD.from_patient_id)
            OR (NEW.patient_id <> OLD.patient_id
                AND NEW.version > OLD.version
                AND NEW.from_patient_id = coalesce(OLD.from_patient_id, OLD.patient_id))) THEN
      RETURN NEW;
    END IF;
    IF OLD.state = 'issued' AND NEW.state = 'cancelled' AND NEW.version > OLD.version
       AND (to_jsonb(NEW) - cancels) = (to_jsonb(OLD) - cancels) THEN
      RETURN NEW;
    END IF;
    IF OLD.state = 'cancelled' AND OLD.recovered_at IS NULL AND NEW.recovered_at IS NOT NULL
       AND NEW.version > OLD.version
       AND (to_jsonb(NEW) - recovers) = (to_jsonb(OLD) - recovers) THEN
      RETURN NEW;
    END IF;
  END IF;
  RAISE EXCEPTION 'an issued document does not change' USING ERRCODE = '42501';
END;
$$;
--> statement-breakpoint
GRANT UPDATE (recovered_at, recovered_by) ON "clinical_document" TO shifa_app;
--> statement-breakpoint
CREATE FUNCTION public.document_pdf_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.file_id IS NULL AND NEW.document_id = OLD.document_id THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'the copy kept with a document does not change' USING ERRCODE = '42501';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER document_pdf_guard BEFORE UPDATE OR DELETE ON "document_pdf"
  FOR EACH ROW EXECUTE FUNCTION public.document_pdf_guard();
--> statement-breakpoint
ALTER TABLE "document_pdf" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "document_pdf" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "document_pdf" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "document_pdf" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (file_id, stored_at, attempts, next_attempt_at) ON "document_pdf" TO shifa_app;
--> statement-breakpoint
CREATE POLICY document_pdf_tenant_isolation ON "document_pdf"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "document_print" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "document_print" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "document_print" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "document_print" TO shifa_app;
--> statement-breakpoint
CREATE POLICY document_print_tenant_isolation ON "document_print"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
