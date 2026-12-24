-- A-08-05 (expand): row security, grants and guards of reports being written and of plan bundles
-- (20261224020446_a08_reports_and_bundles). Runs as shifa_owner, which is NOBYPASSRLS; the triggers
-- run as the caller, under its row security. That migration also widens the word check of
-- clinical_command and the size check of clinical_document (each scanned once).
-- * report_draft (tenant): a draft is written and its doctor may delete it. report_draft_guard: once
--   issued it only follows a chart merge (its chart and version), whoever writes.
--   patient_merged_child_guard: a merged chart takes none.
-- * plan_bundle (tenant): a doctor's own, changed and deleted.
-- * plan_bundle_application (tenant, never deleted): only its undoing is written later, by column
--   privilege; what it added stays named.
-- Rollback: drop the triggers, functions and policies, disable RLS, revoke the grants; the tables
-- go with a contract migration (only the clinical module uses them). The two widened checks may stay.
CREATE FUNCTION public.report_draft_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  moves constant text[] := ARRAY['patient_id', 'version'];
BEGIN
  IF OLD.state = 'issued' THEN
    IF TG_OP = 'UPDATE' AND NEW.version > OLD.version
       AND (to_jsonb(NEW) - moves) = (to_jsonb(OLD) - moves) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'an issued report does not change' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER report_draft_guard BEFORE UPDATE OR DELETE ON "report_draft"
  FOR EACH ROW EXECUTE FUNCTION public.report_draft_guard();
--> statement-breakpoint
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE OF "patient_id" ON "report_draft"
  FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
--> statement-breakpoint
ALTER TABLE "report_draft" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "report_draft" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "report_draft" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "report_draft" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (patient_id, answers, state, document_id, version, updated_at, updated_by)
  ON "report_draft" TO shifa_app;
--> statement-breakpoint
CREATE POLICY report_draft_tenant_isolation ON "report_draft"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "plan_bundle" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "plan_bundle" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "plan_bundle" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "plan_bundle" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (name, match_key, shared, diagnoses, lines, advice, follow_up, use_count,
  last_used_at, version, updated_at) ON "plan_bundle" TO shifa_app;
--> statement-breakpoint
CREATE POLICY plan_bundle_tenant_isolation ON "plan_bundle"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "plan_bundle_application" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "plan_bundle_application" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "plan_bundle_application" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "plan_bundle_application" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (undone_at, undone_by) ON "plan_bundle_application" TO shifa_app;
--> statement-breakpoint
CREATE POLICY plan_bundle_application_tenant_isolation ON "plan_bundle_application"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
