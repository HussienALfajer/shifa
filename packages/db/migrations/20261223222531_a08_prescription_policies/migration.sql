-- A-08-03 (expand): row security, grants and guards of prescriptions and issued documents
-- (20261223222530_a08_prescriptions). Runs as shifa_owner, which is NOBYPASSRLS; the triggers run as
-- the caller, under its row security. That migration also widens the word check of clinical_command
-- (scanned once) and rebuilds one partial index of audit_event with one event more (the reads of a
-- chart; writes of audit rows wait while it is built, brief on today's table).
-- * prescription, prescription_line (tenant): a draft is written, its lines are deleted and written
--   again on each save, and its doctor may delete it. prescription_guard and
--   prescription_line_guard: once issued neither changes nor goes, whoever writes. A line reads its
--   prescription `for share`, so a write and an issue at once wait for each other.
-- * prescription_template (tenant): a doctor's own, changed and deleted.
-- * clinical_document (tenant, never deleted): clinical_document_guard lets an issued one be
--   cancelled, once, and a chart merge move it (its chart, the chart it came from, the version);
--   nothing it prints ever changes. patient_merged_child_guard: a merged chart takes none.
-- * document_counter (tenant): only its last number changes, and never back.
-- Rollback: drop the triggers, functions and policies, disable RLS, revoke the grants; the tables
-- go with a contract migration (only the clinical module uses them).
CREATE FUNCTION public.prescription_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF OLD.state = 'issued' THEN
    RAISE EXCEPTION 'an issued prescription does not change' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER prescription_guard BEFORE UPDATE OR DELETE ON "prescription"
  FOR EACH ROW EXECUTE FUNCTION public.prescription_guard();
--> statement-breakpoint
CREATE FUNCTION public.prescription_line_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  -- The row as it was and as it will be: none leaves an issued prescription, and none joins one.
  written jsonb[];
  one jsonb;
  held text;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    written := written || to_jsonb(OLD);
  END IF;
  IF TG_OP <> 'DELETE' THEN
    written := written || to_jsonb(NEW);
  END IF;
  FOREACH one IN ARRAY written LOOP
    SELECT p.state INTO held FROM public.prescription p
     WHERE p.tenant_id = (one ->> 'tenant_id')::uuid AND p.id = (one ->> 'prescription_id')::uuid
       FOR SHARE;
    -- No prescription: the foreign key refuses the row.
    IF held = 'issued' THEN
      RAISE EXCEPTION 'the lines of an issued prescription do not change' USING ERRCODE = '42501';
    END IF;
  END LOOP;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER prescription_line_guard BEFORE INSERT OR UPDATE OR DELETE ON "prescription_line"
  FOR EACH ROW EXECUTE FUNCTION public.prescription_line_guard();
--> statement-breakpoint
CREATE FUNCTION public.clinical_document_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  moves constant text[] := ARRAY['patient_id', 'from_patient_id', 'version'];
  cancels constant text[] := ARRAY['state', 'cancelled_at', 'cancelled_by', 'cancel_reason', 'cancel_note', 'version'];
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
  END IF;
  RAISE EXCEPTION 'an issued document does not change' USING ERRCODE = '42501';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER clinical_document_guard BEFORE UPDATE OR DELETE ON "clinical_document"
  FOR EACH ROW EXECUTE FUNCTION public.clinical_document_guard();
--> statement-breakpoint
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE OF "patient_id" ON "clinical_document"
  FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
--> statement-breakpoint
CREATE FUNCTION public.document_counter_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.last > OLD.last
     AND (to_jsonb(NEW) - 'last') = (to_jsonb(OLD) - 'last') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'a document number is never given twice' USING ERRCODE = '42501';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER document_counter_guard BEFORE UPDATE OR DELETE ON "document_counter"
  FOR EACH ROW EXECUTE FUNCTION public.document_counter_guard();
--> statement-breakpoint
ALTER TABLE "prescription" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "prescription" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "prescription" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "prescription" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (state, advice, document_id, version, updated_at, updated_by) ON "prescription" TO shifa_app;
--> statement-breakpoint
CREATE POLICY prescription_tenant_isolation ON "prescription"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "prescription_line" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "prescription_line" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "prescription_line" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "prescription_line" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (ack_reason, ack_at, ack_by, ack_item_ids) ON "prescription_line" TO shifa_app;
--> statement-breakpoint
CREATE POLICY prescription_line_tenant_isolation ON "prescription_line"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "prescription_template" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "prescription_template" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "prescription_template" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "prescription_template" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (name, match_key, lines, use_count, last_used_at, version, updated_at)
  ON "prescription_template" TO shifa_app;
--> statement-breakpoint
CREATE POLICY prescription_template_tenant_isolation ON "prescription_template"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "clinical_document" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "clinical_document" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "clinical_document" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "clinical_document" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (patient_id, from_patient_id, state, cancelled_at, cancelled_by, cancel_reason,
  cancel_note, version) ON "clinical_document" TO shifa_app;
--> statement-breakpoint
CREATE POLICY clinical_document_tenant_isolation ON "clinical_document"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "document_counter" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "document_counter" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "document_counter" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "document_counter" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (last) ON "document_counter" TO shifa_app;
--> statement-breakpoint
CREATE POLICY document_counter_tenant_isolation ON "document_counter"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
