-- A-11b-03 (expand): row security, grants and the guard of what the clinic lets the patient see
-- (20261224234246_a11_patient_releases). Runs as shifa_owner, which is NOBYPASSRLS; the trigger runs
-- as the caller, under its row security. That migration also widens the word check of
-- clinical_command (scanned once).
-- * patient_release (tenant, never deleted): patient_release_guard keeps its subject, moves it one
--   version at a time, and shows neither a document cancelled as another patient's, nor a file hidden
--   in the chart, nor a summary of an unsigned visit. What was shown is withdrawn, never `hidden`. At
--   the same version only checked_at changes: a doctor read the summary again and left it.
-- * patient_release_version (tenant, append-only): each version, a summary's words with it.
-- * patient_app_setup (tenant): the owner's settings, changed in place.
-- shifa_auth and shifa_platform reach none of them; the patient's own reads come with A-11b-04.
-- Rollback: drop the trigger, function and policies, disable RLS, revoke the grants; the tables go
-- with a contract migration (only the clinical module uses them).
CREATE FUNCTION public.patient_release_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  moves constant text[] := ARRAY['state', 'how', 'version', 'at', 'by', 'checked_at'];
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'a release is never deleted' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.version <> 1 OR NEW.state = 'withdrawn' OR NEW.checked_at IS NOT NULL THEN
      RAISE EXCEPTION 'a release starts at its first version' USING ERRCODE = '23514';
    END IF;
  ELSIF NEW.version = OLD.version THEN
    IF NEW.checked_at IS NULL
       OR (to_jsonb(NEW) - 'checked_at') IS DISTINCT FROM (to_jsonb(OLD) - 'checked_at') THEN
      RAISE EXCEPTION 'a release changes one version at a time' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.version <> OLD.version + 1 OR NEW.checked_at IS NOT NULL
     OR (to_jsonb(NEW) - moves) IS DISTINCT FROM (to_jsonb(OLD) - moves) THEN
    RAISE EXCEPTION 'a release changes one version at a time' USING ERRCODE = '42501';
  ELSIF OLD.state <> 'hidden' AND NEW.state = 'hidden' THEN
    RAISE EXCEPTION 'what was shown is withdrawn' USING ERRCODE = '23514';
  END IF;
  IF NEW.state = 'shown' AND (
    EXISTS (SELECT 1 FROM public.clinical_document d
             WHERE d.tenant_id = NEW.tenant_id AND d.id = NEW.document_id
               AND d.cancel_reason = 'wrong_patient')
    OR EXISTS (SELECT 1 FROM public.attachment a
                WHERE a.tenant_id = NEW.tenant_id AND a.id = NEW.attachment_id
                  AND a.hidden_at IS NOT NULL)
    OR EXISTS (SELECT 1 FROM public.visit v
                WHERE v.tenant_id = NEW.tenant_id AND v.id = NEW.visit_id
                  AND v.state <> 'signed')) THEN
    RAISE EXCEPTION 'not a thing the patient may see' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER patient_release_guard BEFORE INSERT OR UPDATE OR DELETE ON "patient_release"
  FOR EACH ROW EXECUTE FUNCTION public.patient_release_guard();
--> statement-breakpoint
ALTER TABLE "patient_release" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "patient_release" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "patient_release" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "patient_release" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (state, how, version, at, by, checked_at) ON "patient_release" TO shifa_app;
--> statement-breakpoint
CREATE POLICY patient_release_tenant_isolation ON "patient_release"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "patient_release_version" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "patient_release_version" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "patient_release_version" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "patient_release_version" TO shifa_app;
--> statement-breakpoint
CREATE POLICY patient_release_version_tenant_isolation ON "patient_release_version"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "patient_app_setup" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "patient_app_setup" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "patient_app_setup" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "patient_app_setup" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (prescription, sick_leave, medical_report, referral, near_default, self_check_in,
  version, last_command_id, updated_by, updated_at) ON "patient_app_setup" TO shifa_app;
--> statement-breakpoint
CREATE POLICY patient_app_setup_tenant_isolation ON "patient_app_setup"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
