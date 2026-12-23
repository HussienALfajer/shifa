-- A-07-08 (expand): row security, grants and guards of the file tables (20261223082537_a07_files).
-- Runs as shifa_owner; the triggers run as the caller, under its row security.
-- * tenant_storage (tenant): the clinic's bucket; only its Garage key changes (a new root key).
-- * upload_session (tenant): goes forward, ends, and moves with its chart in a merge; deleted once
--   it expired. patient_merged_child_guard: a merged chart takes no new upload, nor one moved to it
--   (A-03-08; an expense photo has no chart, so it finds none). Not on a change of offset or state:
--   it locks the chart, after the upload's row, and a merge locks them the other way round.
-- * stored_file (tenant): written once; `claimed_at` is set by what uses the file, once. From then
--   on stored_file_guard refuses its deletion: the row holds the only key to the file.
-- Rollback: drop the triggers, the function and the policies, disable RLS, revoke the grants; the
-- tables go with a contract migration (only the files module uses them).
ALTER TABLE "tenant_storage" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "tenant_storage" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "tenant_storage" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "tenant_storage" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (access_key_id, key_id, provisioned_at) ON "tenant_storage" TO shifa_app;
--> statement-breakpoint
CREATE POLICY tenant_storage_tenant_isolation ON "tenant_storage"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "upload_session" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "upload_session" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "upload_session" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "upload_session" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (received, state, patient_id) ON "upload_session" TO shifa_app;
--> statement-breakpoint
CREATE POLICY upload_session_tenant_isolation ON "upload_session"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE OF "patient_id" ON "upload_session"
  FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
--> statement-breakpoint
ALTER TABLE "stored_file" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "stored_file" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "stored_file" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "stored_file" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (claimed_at) ON "stored_file" TO shifa_app;
--> statement-breakpoint
CREATE POLICY stored_file_tenant_isolation ON "stored_file"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
CREATE FUNCTION public.stored_file_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF OLD.claimed_at IS NULL THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;
  -- In use: only its key moves (ADR-0054, rotation), and it is never deleted.
  IF TG_OP = 'UPDATE' AND (to_jsonb(NEW) - ARRAY['key_id', 'wrapped_key'])
                        = (to_jsonb(OLD) - ARRAY['key_id', 'wrapped_key']) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'a file in use does not change' USING ERRCODE = '42501';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER stored_file_guard BEFORE UPDATE OR DELETE ON "stored_file"
  FOR EACH ROW EXECUTE FUNCTION public.stored_file_guard();
