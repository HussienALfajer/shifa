-- A-07-03 (expand): row security and grants of vitals and the clinical settings
-- (20261223023754_a07_vitals). Runs as shifa_owner, which is NOBYPASSRLS. That migration also adds
-- one partial index of audit_event (the settings' change log): brief on today's table, and the
-- release runs before opening hours.
-- * vital_set (tenant): recorded, and corrected in place while its visit is a draft; no DELETE.
-- * vital_set_revision (tenant, append-only): the values a correction replaced; read and add only.
-- * vital_range (tenant): the clinic's own reference ranges, restored in place; no DELETE.
-- * clinical_setup (tenant): one row per clinic; no DELETE.
-- Rollback: drop the policies, disable RLS, revoke the grants; the tables go with a contract
-- migration (only the clinical module uses them).
ALTER TABLE "vital_set" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "vital_set" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "vital_set" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "vital_set" TO shifa_app;
--> statement-breakpoint
CREATE POLICY vital_set_tenant_isolation ON "vital_set"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "vital_set_revision" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "vital_set_revision" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "vital_set_revision" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "vital_set_revision" TO shifa_app;
--> statement-breakpoint
CREATE POLICY vital_set_revision_tenant_isolation ON "vital_set_revision"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "vital_range" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "vital_range" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "vital_range" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "vital_range" TO shifa_app;
--> statement-breakpoint
CREATE POLICY vital_range_tenant_isolation ON "vital_range"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "clinical_setup" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "clinical_setup" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "clinical_setup" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "clinical_setup" TO shifa_app;
--> statement-breakpoint
CREATE POLICY clinical_setup_tenant_isolation ON "clinical_setup"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
