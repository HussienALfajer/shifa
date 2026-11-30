-- A-04-03 (expand): row security and grants of schedule_exception
-- (20261130191006_a04_schedule_exceptions). Runs as shifa_owner, which is NOBYPASSRLS.
-- * schedule_exception (tenant): a doctor's leave and extra shifts and a branch's closures (spec
--   A-04 criteria 6, 30). shifa_app reads, adds and updates its own clinic's rows; a removal is
--   soft (removed_at), so no DELETE.
-- shifa_auth and shifa_platform hold nothing on it.
-- Rollback: drop the policy, disable RLS and revoke the grants; the table goes with a contract
-- migration.
ALTER TABLE "schedule_exception" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "schedule_exception" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "schedule_exception" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "schedule_exception" TO shifa_app;
--> statement-breakpoint
CREATE POLICY schedule_exception_tenant_isolation ON "schedule_exception"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
