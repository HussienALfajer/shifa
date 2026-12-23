-- A-07-02 (expand): row security and grants of visits (20261223011525_a07_visits). Runs as
-- shifa_owner, which is NOBYPASSRLS. That migration also rebuilds one partial index of
-- audit_event with a wider predicate (the read log's clinical reads): brief on today's table, and
-- the release runs before opening hours.
-- * visit (tenant): shifa_app reads, adds and updates its own clinic's visits; no DELETE (an empty
--   unsigned visit's deletion comes with its own grant in A-07-07).
-- * visit_section (tenant): a draft's text by section, updated in place; never deleted.
-- * visit_section_revision, clinical_command (tenant, append-only): the texts a save replaced and
--   the command ids of clinical writes; read and add only.
-- * patient_merged_child_guard on visit: a merged chart takes no new or changed visit (A-03-08);
--   the merge step moves its visits to the kept chart first.
-- Rollback: drop the trigger and the policies, disable RLS, revoke the grants; the tables go with a
-- contract migration (only the clinical module uses them).
ALTER TABLE "visit" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "visit" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "visit" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "visit" TO shifa_app;
--> statement-breakpoint
CREATE POLICY visit_tenant_isolation ON "visit"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE ON "visit"
  FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
--> statement-breakpoint
ALTER TABLE "visit_section" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "visit_section" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "visit_section" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "visit_section" TO shifa_app;
--> statement-breakpoint
CREATE POLICY visit_section_tenant_isolation ON "visit_section"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "visit_section_revision" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "visit_section_revision" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "visit_section_revision" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "visit_section_revision" TO shifa_app;
--> statement-breakpoint
CREATE POLICY visit_section_revision_tenant_isolation ON "visit_section_revision"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "clinical_command" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "clinical_command" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "clinical_command" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "clinical_command" TO shifa_app;
--> statement-breakpoint
CREATE POLICY clinical_command_tenant_isolation ON "clinical_command"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
