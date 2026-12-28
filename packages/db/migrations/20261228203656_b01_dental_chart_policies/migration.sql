-- B-01-02 (expand): row security, grants and guards of the dental chart (20261228203654_b01_dental_chart).
-- Runs as shifa_owner, which is NOBYPASSRLS; the triggers run as the caller, under its row security.
-- That migration also rebuilds one partial index of audit_event with one more event name, and
-- widens one word check of clinical_command (both hold for every row there is).
-- * tooth_event (tenant, append-only): read and add only. visit_content_guard (A-07-07) refuses a
--   row for a signed or deleted visit, and tooth_event_append_only any change or removal of a row,
--   to the owner too: what a dentist recorded is corrected by another event.
-- * dental_favourite (tenant): a member's own bar, replaced in place.
-- Rollback: drop the trigger, the function and the policies, disable RLS, revoke the grants; the
-- tables go with a contract migration (only the clinical module uses them).
CREATE FUNCTION public.tooth_event_append_only() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$ BEGIN RAISE EXCEPTION 'tooth_event is append-only' USING ERRCODE = '42501'; END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.tooth_event_append_only() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER tooth_event_append_only BEFORE UPDATE OR DELETE ON "tooth_event"
  FOR EACH STATEMENT EXECUTE FUNCTION public.tooth_event_append_only();
--> statement-breakpoint
CREATE TRIGGER visit_content_guard BEFORE INSERT ON "tooth_event"
  FOR EACH ROW EXECUTE FUNCTION public.visit_content_guard();
--> statement-breakpoint
ALTER TABLE "tooth_event" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "tooth_event" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "tooth_event" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "tooth_event" TO shifa_app;
--> statement-breakpoint
CREATE POLICY tooth_event_tenant_isolation ON "tooth_event"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "dental_favourite" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "dental_favourite" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "dental_favourite" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "dental_favourite" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (adult, child, updated_at) ON "dental_favourite" TO shifa_app;
--> statement-breakpoint
CREATE POLICY dental_favourite_tenant_isolation ON "dental_favourite"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
